// CRM de prospectos y fichas públicas del asesor en la demo. Mismas reglas y respuestas que backend/api/prospectos.ts.
import { z } from 'zod'
import type { Session } from '../shared/api'
import { gestionProspectoSchema, prospectoCrearSchema, prospectoPatchSchema, vincularFichaSchema, type GestionVista, type ProspectoDetalle, type ProspectoVista } from '../shared/prospectos'
import type { Rol } from '../shared/permissions'
import { db, dayOffset, now, uid, type ProspectoCrm, type Usuario } from './db'

type Req = { params: Record<string, string>; query: URLSearchParams; body: unknown; session: Session | null }
type Ctx = {
  on: (method: string, path: string, h: (req: Req) => unknown) => void
  auth: (req: Req, ...roles: Rol[]) => Usuario
  parse: <T extends z.ZodType>(schema: T, body: unknown) => z.infer<T>
  fail: (status: number, message: string) => never
  comunaNombre: (id: number) => string
  nombreUsuario: (id: string) => string
}

const vista = (p: ProspectoCrm): ProspectoVista => ({
  ...p,
  comuna: comunaDe(p.comuna_id),
  responsable: p.responsable_id ? nombreDe(p.responsable_id) : null,
  gestiones: db.prospecto_gestiones.filter(g => g.prospecto_id === p.id).length,
})

// Las utilidades se completan al registrar el módulo; así las funciones de abajo usan las del servidor.
let comunaDe = (_id: number) => ''
let nombreDe = (_id: string) => ''

const ordenar = <T extends { proximo_seguimiento: string | null; nombre_negocio: string }>(filas: T[]) => filas.sort((a, b) =>
  Number(a.proximo_seguimiento === null) - Number(b.proximo_seguimiento === null)
  || (a.proximo_seguimiento ?? '').localeCompare(b.proximo_seguimiento ?? '')
  || a.nombre_negocio.localeCompare(b.nombre_negocio, 'es'))

function detalle(p: ProspectoCrm): ProspectoDetalle {
  const { gestiones: _, ...resto } = vista(p)
  const gestiones: GestionVista[] = db.prospecto_gestiones.filter(g => g.prospecto_id === p.id)
    .sort((a, b) => b.ocurrido_en.localeCompare(a.ocurrido_en))
    .map(g => ({ id: g.id, tipo: g.tipo, nota: g.nota, autor: g.autor_id ? nombreDe(g.autor_id) : null, ocurrido_en: g.ocurrido_en }))
  return { ...resto, gestiones }
}

export function registerProspectoRoutes(ctx: Ctx) {
  const { on, auth, parse, fail, comunaNombre, nombreUsuario } = ctx
  comunaDe = comunaNombre
  nombreDe = nombreUsuario

  on('GET', '/asesor/prospectos', req => {
    auth(req, 'asesor', 'admin')
    return ordenar(db.prospectos_crm.map(vista))
  })

  on('GET', '/asesor/prospectos/:id', req => {
    auth(req, 'asesor', 'admin')
    const p = db.prospectos_crm.find(x => x.id === req.params.id)
    if (!p) return fail(404, 'Prospecto no encontrado')
    return detalle(p)
  })

  on('POST', '/asesor/prospectos', req => {
    const u = auth(req, 'asesor', 'admin')
    const d = parse(prospectoCrearSchema, req.body)
    if (!db.comunas.some(c => c.id === d.comuna_id)) return fail(400, 'Comuna no válida')
    if (d.pyme_id) {
      const pyme = db.pymes.find(p => p.id === d.pyme_id)
      if (!pyme) return fail(404, 'Pyme no encontrada')
      if (pyme.origen === 'publica' && pyme.reclamada_por_pyme_id) return fail(422, 'La ficha pública ya fue reclamada')
      if (db.prospectos_crm.some(pr => pr.pyme_id === d.pyme_id && pr.estado !== 'afiliado' && pr.estado !== 'no_interesado')) return fail(409, 'Ya existe un prospecto abierto para este negocio')
    }
    const t = now()
    const p: ProspectoCrm = {
      id: uid(), pyme_id: d.pyme_id ?? null, nombre_negocio: d.nombre_negocio, comuna_id: d.comuna_id, rubro: d.rubro,
      telefono: d.telefono?.trim() || null, correo: d.correo?.trim() || null, estado: d.estado ?? 'sin_contactar',
      plan_interes: d.plan_interes ?? null, responsable_id: u.id, ultimo_contacto: null, proximo_seguimiento: d.proximo_seguimiento || null,
      observaciones: d.observaciones?.trim() || null, creado_en: t, actualizado_en: t,
    }
    db.prospectos_crm.push(p)
    return detalle(p)
  })

  on('PATCH', '/asesor/prospectos/:id', req => {
    auth(req, 'asesor', 'admin')
    const d = parse(prospectoPatchSchema, req.body)
    const p = db.prospectos_crm.find(x => x.id === req.params.id)
    if (!p) return fail(404, 'Prospecto no encontrado')
    if (d.comuna_id !== undefined && !db.comunas.some(c => c.id === d.comuna_id)) return fail(400, 'Comuna no válida')
    if (d.nombre_negocio !== undefined) p.nombre_negocio = d.nombre_negocio
    if (d.comuna_id !== undefined) p.comuna_id = d.comuna_id
    if (d.rubro !== undefined) p.rubro = d.rubro
    if (d.telefono !== undefined) p.telefono = d.telefono?.trim() || null
    if (d.correo !== undefined) p.correo = d.correo?.trim() || null
    if (d.estado !== undefined) {
      if (d.estado !== p.estado) p.ultimo_contacto = dayOffset(0)
      p.estado = d.estado
    }
    if (d.plan_interes !== undefined) p.plan_interes = d.plan_interes
    if (d.proximo_seguimiento !== undefined) p.proximo_seguimiento = d.proximo_seguimiento
    if (d.observaciones !== undefined) p.observaciones = d.observaciones?.trim() || null
    p.actualizado_en = now()
    return detalle(p)
  })

  on('POST', '/asesor/prospectos/:id/gestiones', req => {
    const u = auth(req, 'asesor', 'admin')
    const d = parse(gestionProspectoSchema, req.body)
    const p = db.prospectos_crm.find(x => x.id === req.params.id)
    if (!p) return fail(404, 'Prospecto no encontrado')
    const g = { id: uid(), ocurrido_en: now() }
    db.prospecto_gestiones.push({ id: g.id, prospecto_id: p.id, autor_id: u.id, tipo: d.tipo, nota: d.nota, ocurrido_en: g.ocurrido_en })
    p.ultimo_contacto = dayOffset(0)
    if (p.estado === 'sin_contactar') p.estado = 'contactado'
    p.actualizado_en = g.ocurrido_en
    return { id: g.id, tipo: d.tipo, nota: d.nota, autor: u.nombre_visible, ocurrido_en: g.ocurrido_en }
  })

  on('GET', '/asesor/fichas-publicas', req => {
    auth(req, 'asesor', 'admin')
    return db.pymes.filter(p => p.origen === 'publica' && !p.reclamada_por_pyme_id).map(p => ({
      id: p.id, nombre_comercial: p.nombre_comercial, rubro: p.rubro, comuna_id: p.comuna_id, comuna: comunaNombre(p.comuna_id),
      direccion: p.direccion, telefono: p.telefono, whatsapp: p.whatsapp, latitud: p.latitud, longitud: p.longitud, fuente: p.fuente, creado_en: p.creado_en,
      prospecto_id: db.prospectos_crm.filter(pr => pr.pyme_id === p.id).sort((a, b) => b.creado_en.localeCompare(a.creado_en))[0]?.id ?? null,
    })).sort((a, b) => a.nombre_comercial.localeCompare(b.nombre_comercial, 'es'))
  })

  on('POST', '/asesor/fichas-publicas/:id/vincular', req => {
    auth(req, 'asesor', 'admin')
    const d = parse(vincularFichaSchema, req.body)
    const ficha = db.pymes.find(p => p.id === req.params.id && p.origen === 'publica')
    if (!ficha) return fail(404, 'Ficha pública no encontrada')
    if (ficha.reclamada_por_pyme_id) return fail(422, 'La ficha ya fue vinculada a una Pyme')
    const destino = db.pymes.find(p => p.id === d.pyme_id && p.origen === 'registro')
    if (!destino) return fail(404, 'Pyme no encontrada')
    destino.direccion = destino.direccion || ficha.direccion
    destino.telefono = destino.telefono || ficha.telefono
    destino.whatsapp = destino.whatsapp || ficha.whatsapp
    destino.latitud = destino.latitud ?? ficha.latitud
    destino.longitud = destino.longitud ?? ficha.longitud
    destino.servicios = destino.servicios.length ? destino.servicios : [...ficha.servicios]
    destino.horario = Object.keys(destino.horario ?? {}).length ? destino.horario : { ...ficha.horario }
    const t = now()
    ficha.reclamada_por_pyme_id = destino.id
    ficha.reclamada_en = t
    for (const pr of db.prospectos_crm) if (pr.pyme_id === ficha.id) {
      pr.pyme_id = destino.id
      pr.estado = 'afiliado'
      pr.actualizado_en = t
    }
    return { ok: true, pyme_id: destino.id }
  })

  on('DELETE', '/asesor/fichas-publicas/:id', req => {
    auth(req, 'asesor', 'admin')
    const ficha = db.pymes.find(p => p.id === req.params.id && p.origen === 'publica')
    if (!ficha) return fail(404, 'Ficha pública no encontrada')
    if (ficha.reclamada_por_pyme_id) return fail(422, 'La ficha ya fue vinculada a una Pyme')
    db.pymes = db.pymes.filter(p => p.id !== ficha.id)
    db.eventos = db.eventos.filter(e => e.pyme_id !== ficha.id)
    for (const pr of db.prospectos_crm) if (pr.pyme_id === ficha.id) pr.pyme_id = null
    return { ok: true }
  })
}
