// Gestión comercial del asesor: CRM de prospectos y fichas públicas que los negocios pueden reclamar.
import { gestionProspectoSchema, prospectoCrearSchema, prospectoPatchSchema, vincularFichaSchema } from '../../src/shared/prospectos'
import { auth } from './auth'
import { comunasDe, dayOffset, fail, idDe, now, on, parse, uid, una } from './core'
import type { Sql } from './db'
import type { GestionVista, ProspectoDetalle, ProspectoVista } from '../../src/shared/prospectos'
import { PYME, type Pyme } from './negocio'

const PROSPECTO_COLUMNAS = `pr.id, pr.pyme_id, pr.nombre_negocio, pr.comuna_id, c.nombre as comuna, pr.rubro, pr.telefono, pr.correo, pr.estado,
  pr.plan_interes, pr.responsable_id, u.nombre_visible as responsable, pr.ultimo_contacto, pr.proximo_seguimiento, pr.observaciones, pr.creado_en, pr.actualizado_en,
  (select count(*)::int from prospecto_gestiones g where g.prospecto_id = pr.id) as gestiones`
const PROSPECTO_FROM = `from prospectos_crm pr join comunas c on c.id = pr.comuna_id left join usuarios u on u.id = pr.responsable_id`

const ordenar = <T extends { proximo_seguimiento: string | null; nombre_negocio: string }>(filas: T[]) => filas.sort((a, b) =>
  Number(a.proximo_seguimiento === null) - Number(b.proximo_seguimiento === null)
  || (a.proximo_seguimiento ?? '').localeCompare(b.proximo_seguimiento ?? '')
  || a.nombre_negocio.localeCompare(b.nombre_negocio, 'es'))

async function detalle(sql: Sql, id: string): Promise<ProspectoDetalle | null> {
  const p = await una<Omit<ProspectoVista, 'gestiones'>>(sql, `select ${PROSPECTO_COLUMNAS} ${PROSPECTO_FROM} where pr.id = $1`, [id])
  if (!p) return null
  const gestiones = await sql<GestionVista>(`select g.id, g.tipo, g.nota, u.nombre_visible as autor, g.ocurrido_en
    from prospecto_gestiones g left join usuarios u on u.id = g.autor_id where g.prospecto_id = $1 order by g.ocurrido_en desc`, [id])
  return { ...p, gestiones }
}

on('GET', '/asesor/prospectos', async req => {
  await auth(req, 'asesor', 'admin')
  const filas = await req.sql<ProspectoVista>(`select ${PROSPECTO_COLUMNAS} ${PROSPECTO_FROM}`)
  return ordenar(filas)
})

on('GET', '/asesor/prospectos/:id', async req => {
  await auth(req, 'asesor', 'admin')
  const id = idDe(req.params.id)
  const p = id && await detalle(req.sql, id)
  if (!p) return fail(404, 'Prospecto no encontrado')
  return p
})

on('POST', '/asesor/prospectos', async req => {
  const u = await auth(req, 'asesor', 'admin')
  const d = parse(prospectoCrearSchema, req.body)
  if (!(await comunasDe(req.sql)).has(d.comuna_id)) return fail(400, 'Comuna no válida')
  if (d.pyme_id) {
    const pyme = await una<{ id: string; origen: string; reclamada: string | null }>(req.sql,
      'select id, origen, reclamada_por_pyme_id as reclamada from pymes where id = $1', [idDe(d.pyme_id)])
    if (!pyme) return fail(404, 'Pyme no encontrada')
    if (pyme.origen === 'publica' && pyme.reclamada) return fail(422, 'La ficha pública ya fue reclamada')
    const abierto = await una(req.sql, "select 1 from prospectos_crm where pyme_id = $1 and estado not in ('afiliado', 'no_interesado')", [d.pyme_id])
    if (abierto) return fail(409, 'Ya existe un prospecto abierto para este negocio')
  }
  const id = uid(), t = now()
  await req.sql(`insert into prospectos_crm (id, pyme_id, nombre_negocio, comuna_id, rubro, telefono, correo, estado, plan_interes,
      responsable_id, ultimo_contacto, proximo_seguimiento, observaciones, creado_en, actualizado_en)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, null, $11, $12, $13, $14)`,
    [id, d.pyme_id ?? null, d.nombre_negocio, d.comuna_id, d.rubro, d.telefono?.trim() || null, d.correo?.trim() || null,
      d.estado ?? 'sin_contactar', d.plan_interes ?? null, u.id, d.proximo_seguimiento || null, d.observaciones?.trim() || null, t, t])
  return detalle(req.sql, id)
})

on('PATCH', '/asesor/prospectos/:id', async req => {
  await auth(req, 'asesor', 'admin')
  const d = parse(prospectoPatchSchema, req.body)
  const id = idDe(req.params.id)
  const actual = id && await una<{ id: string; estado: string }>(req.sql, 'select id, estado from prospectos_crm where id = $1 for update', [id])
  if (!actual) return fail(404, 'Prospecto no encontrado')
  if (d.comuna_id !== undefined && !(await comunasDe(req.sql)).has(d.comuna_id)) return fail(400, 'Comuna no válida')
  const cambios: string[] = [], params: unknown[] = []
  const add = (columna: string, valor: unknown) => { params.push(valor); cambios.push(`${columna} = $${params.length}`) }
  if (d.nombre_negocio !== undefined) add('nombre_negocio', d.nombre_negocio)
  if (d.comuna_id !== undefined) add('comuna_id', d.comuna_id)
  if (d.rubro !== undefined) add('rubro', d.rubro)
  if (d.telefono !== undefined) add('telefono', d.telefono?.trim() || null)
  if (d.correo !== undefined) add('correo', d.correo?.trim() || null)
  if (d.estado !== undefined) {
    add('estado', d.estado)
    if (d.estado !== actual.estado) add('ultimo_contacto', dayOffset(0))
  }
  if (d.plan_interes !== undefined) add('plan_interes', d.plan_interes)
  if (d.proximo_seguimiento !== undefined) add('proximo_seguimiento', d.proximo_seguimiento)
  if (d.observaciones !== undefined) add('observaciones', d.observaciones?.trim() || null)
  add('actualizado_en', now())
  params.push(id)
  await req.sql(`update prospectos_crm set ${cambios.join(', ')} where id = $${params.length}`, params)
  return detalle(req.sql, actual.id)
})

on('POST', '/asesor/prospectos/:id/gestiones', async req => {
  const u = await auth(req, 'asesor', 'admin')
  const d = parse(gestionProspectoSchema, req.body)
  const id = idDe(req.params.id)
  const p = id && await una<{ id: string; estado: string }>(req.sql, 'select id, estado from prospectos_crm where id = $1 for update', [id])
  if (!p) return fail(404, 'Prospecto no encontrado')
  const g = { id: uid(), ocurrido_en: now() }
  await req.sql('insert into prospecto_gestiones (id, prospecto_id, autor_id, tipo, nota, ocurrido_en) values ($1, $2, $3, $4, $5, $6)',
    [g.id, p.id, u.id, d.tipo, d.nota, g.ocurrido_en])
  const estado = p.estado === 'sin_contactar' ? 'contactado' : p.estado
  await req.sql('update prospectos_crm set ultimo_contacto = $2, estado = $3, actualizado_en = $4 where id = $1', [p.id, dayOffset(0), estado, g.ocurrido_en])
  return { id: g.id, tipo: d.tipo, nota: d.nota, autor: u.nombre_visible, ocurrido_en: g.ocurrido_en }
})

// ---------- Fichas públicas sin reclamar ----------
type FichaPublica = {
  id: string; nombre_comercial: string; rubro: string; comuna_id: number; comuna: string; direccion: string | null
  telefono: string | null; whatsapp: string | null; latitud: string | null; longitud: string | null; fuente: string | null
  creado_en: string; prospecto_id: string | null
}

on('GET', '/asesor/fichas-publicas', async req => {
  await auth(req, 'asesor', 'admin')
  const filas = await req.sql<FichaPublica>(`select p.id, p.nombre_comercial, p.rubro, p.comuna_id, c.nombre as comuna, p.direccion, p.telefono, p.whatsapp,
      p.latitud, p.longitud, p.fuente, p.creado_en,
      (select pr.id from prospectos_crm pr where pr.pyme_id = p.id order by pr.creado_en desc limit 1) as prospecto_id
    from pymes p join comunas c on c.id = p.comuna_id
    where p.origen = 'publica' and p.reclamada_por_pyme_id is null`)
  return filas.sort((a, b) => a.nombre_comercial.localeCompare(b.nombre_comercial, 'es'))
})

on('POST', '/asesor/fichas-publicas/:id/vincular', async req => {
  await auth(req, 'asesor', 'admin')
  const d = parse(vincularFichaSchema, req.body)
  const id = idDe(req.params.id)
  const ficha = id && await una<Pyme>(req.sql, `select ${PYME} from pymes p where p.id = $1 for update`, [id])
  if (!ficha || ficha.origen !== 'publica') return fail(404, 'Ficha pública no encontrada')
  if (ficha.reclamada_por_pyme_id) return fail(422, 'La ficha ya fue vinculada a una Pyme')
  const destino = await una<Pyme>(req.sql, `select ${PYME} from pymes p where p.id = $1 for update`, [idDe(d.pyme_id)])
  if (!destino || destino.origen !== 'registro') return fail(404, 'Pyme no encontrada')
  const direccion = destino.direccion || ficha.direccion
  const telefono = destino.telefono || ficha.telefono
  const whatsapp = destino.whatsapp || ficha.whatsapp
  const latitud = destino.latitud ?? ficha.latitud
  const longitud = destino.longitud ?? ficha.longitud
  const servicios = destino.servicios.length ? destino.servicios : ficha.servicios
  const horario = Object.keys(destino.horario ?? {}).length ? destino.horario : ficha.horario
  await req.sql('update pymes set direccion = $2, telefono = $3, whatsapp = $4, latitud = $5, longitud = $6, servicios = $7, horario = $8::jsonb where id = $1',
    [destino.id, direccion, telefono, whatsapp, latitud, longitud, servicios, JSON.stringify(horario)])
  const t = now()
  await req.sql('update pymes set reclamada_por_pyme_id = $2, reclamada_en = $3 where id = $1', [ficha.id, destino.id, t])
  await req.sql("update prospectos_crm set pyme_id = $2, estado = 'afiliado', actualizado_en = $3 where pyme_id = $1", [ficha.id, destino.id, t])
  return { ok: true, pyme_id: destino.id }
})

on('DELETE', '/asesor/fichas-publicas/:id', async req => {
  await auth(req, 'asesor', 'admin')
  const id = idDe(req.params.id)
  const ficha = id && await una<{ id: string; reclamada: string | null }>(req.sql,
    "select id, reclamada_por_pyme_id as reclamada from pymes where id = $1 and origen = 'publica'", [id])
  if (!ficha) return fail(404, 'Ficha pública no encontrada')
  if (ficha.reclamada) return fail(422, 'La ficha ya fue vinculada a una Pyme')
  await req.sql("delete from pymes where id = $1 and origen = 'publica'", [id])
  return { ok: true }
})
