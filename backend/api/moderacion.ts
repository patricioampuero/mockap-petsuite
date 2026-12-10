// Moderación: reportes de contenido de cinco tipos (publicación, comentario, animal en adopción, negocio y mensaje de
// chat), cola de revisión del administrador, historial y restauración de lo que se quitó. Mismas reglas que el mock.
import { z } from 'zod'
import { auth } from './auth'
import { ladoDe } from './chat'
import { fail, idDe, now, on, parse, uid, una } from './core'
import type { Sql } from './db'
import { CONTENIDO_YA_ELIMINADO, HISTORIAL_MAXIMO, reporteSchema, type TipoReporte } from '../../src/shared/moderacion'
import { VISIBLE } from './adopcion'

const OBJETO = 'coalesce(publicacion_id, comentario_id, animal_id, pyme_id, mensaje_id)'
const COLUMNA: Record<TipoReporte, string> = { publicacion: 'publicacion_id', comentario: 'comentario_id', animal: 'animal_id', negocio: 'pyme_id', mensaje: 'mensaje_id' }
const COLUMNAS = Object.values(COLUMNA)

on('POST', '/reportes', async req => {
  const u = await auth(req)
  const d = parse(reporteSchema, req.body)
  const id = idDe(d.objeto_id)
  let objeto: { id: string; autor_id: string | null } | undefined
  if (d.objeto_tipo === 'publicacion') objeto = await una(req.sql, "select id, autor_id from publicaciones where id = $1 and estado = 'publicada'", [id])
  else if (d.objeto_tipo === 'comentario') objeto = await una(req.sql, "select id, autor_id from comentarios where id = $1 and estado = 'visible'", [id])
  else if (d.objeto_tipo === 'animal') objeto = await una(req.sql, `select a.id, o.propietario_id as autor_id from animales a join ongs o on o.id = a.ong_id where a.id = $1 and ${VISIBLE}`, [id])
  else if (d.objeto_tipo === 'negocio') objeto = await una(req.sql, "select id, propietario_id as autor_id from pymes where id = $1 and estado_verificacion = 'aprobada' and origen = 'registro'", [id])
  else {
    // Solo se reporta un mensaje del otro lado de una conversación en la que participas (no los chats con quien encontró una mascota).
    const m = await una<{ id: string; de: string; autor_id: string | null; tutor_id: string; pyme_id: string | null; ong_id: string | null }>(req.sql,
      `select m.id, m.de, m.autor_id, c.tutor_id, c.pyme_id, c.ong_id from mensajes_chat m join conversaciones c on c.id = m.conversacion_id
       where m.id = $1 and m.oculto_en is null and c.mascota_id is null`, [id])
    const lado = m ? await ladoDe(req.sql, u, m) : null
    if (!m || !lado) return fail(404, 'Contenido no encontrado')
    if (m.de === lado) return fail(422, 'No puedes reportar tus propios mensajes')
    objeto = { id: m.id, autor_id: m.autor_id }
  }
  if (!objeto) return fail(404, 'Contenido no encontrado')
  if (objeto.autor_id === u.id) return fail(422, 'No puedes reportar tu propio contenido')
  if (await una(req.sql, `select 1 from reportes where ${OBJETO} = $1 and reportante_id = $2 and estado = 'abierto'`, [objeto.id, u.id])) return fail(409, 'Ya reportaste este contenido; el equipo lo está revisando')
  const rid = uid()
  await req.sql(`insert into reportes (id, reportante_id, objeto_tipo, ${COLUMNAS.join(', ')}, motivo, estado, creado_en) values ($1, $2, $3, ${COLUMNAS.map((_, i) => `$${i + 4}`).join(', ')}, $9, 'abierto', $10)`,
    [rid, u.id, d.objeto_tipo, ...COLUMNAS.map(c => c === COLUMNA[d.objeto_tipo] ? objeto!.id : null), d.motivo, now()])
  return { id: rid }
})

const LISTA = `select r.id, r.objeto_tipo, coalesce(r.publicacion_id, r.comentario_id, r.animal_id, r.pyme_id, r.mensaje_id) as objeto_id, r.motivo, r.estado, r.creado_en, r.resuelto_en,
    ru.nombre_visible as reportante, rs.nombre_visible as resuelto_por,
    case r.objeto_tipo when 'publicacion' then p.texto when 'comentario' then c.texto
      when 'animal' then an.nombre || ' (' || an.especie || ')' || coalesce(' · ' || an.historia, '')
      when 'negocio' then pm.nombre_comercial || coalesce(' · ' || pm.descripcion, '') else mc.texto end as contenido,
    au.nombre_visible as autor, au.id as autor_id,
    case r.objeto_tipo when 'animal' then 'ONG ' || ao.nombre when 'negocio' then 'Rubro: ' || pm.rubro
      when 'mensaje' then 'Chat con ' || coalesce(cp.nombre_comercial, co.nombre, 'un tutor') end as contexto,
    coalesce(case when r.estado <> 'resuelto_ocultado' then false else case r.objeto_tipo
      when 'publicacion' then p.estado = 'oculta' when 'comentario' then c.estado = 'oculto' when 'animal' then an.oculto_en is not null
      when 'negocio' then pm.estado_verificacion = 'suspendida' else mc.oculto_en is not null end end, false) as restaurable
  from reportes r join usuarios ru on ru.id = r.reportante_id left join usuarios rs on rs.id = r.resuelto_por
    left join publicaciones p on p.id = r.publicacion_id left join comentarios c on c.id = r.comentario_id
    left join animales an on an.id = r.animal_id left join ongs ao on ao.id = an.ong_id
    left join pymes pm on pm.id = r.pyme_id
    left join mensajes_chat mc on mc.id = r.mensaje_id left join conversaciones cv on cv.id = mc.conversacion_id
    left join pymes cp on cp.id = cv.pyme_id left join ongs co on co.id = cv.ong_id
    left join usuarios au on au.id = coalesce(c.autor_id, p.autor_id, ao.propietario_id, pm.propietario_id, mc.autor_id)`

on('GET', '/admin/reportes', async req => {
  await auth(req, 'admin')
  if (req.query.get('estado') === 'resueltos') return req.sql(`${LISTA} where r.estado <> 'abierto' order by coalesce(r.resuelto_en, r.creado_en) desc, r.id limit ${HISTORIAL_MAXIMO}`)
  return req.sql(`${LISTA} where r.estado = 'abierto' order by r.creado_en`)
})

type Objeto = { id: string; objeto_tipo: TipoReporte; objeto_id: string }

/** Quita el contenido sin borrarlo: lo oculta, o suspende al negocio. */
async function quitar(sql: Sql, o: Objeto, t: string) {
  if (o.objeto_tipo === 'comentario') await sql("update comentarios set estado = 'oculto' where id = $1", [o.objeto_id])
  else if (o.objeto_tipo === 'publicacion') await sql("update publicaciones set estado = 'oculta' where id = $1", [o.objeto_id])
  else if (o.objeto_tipo === 'animal') await sql('update animales set oculto_en = $2 where id = $1', [o.objeto_id, t])
  else if (o.objeto_tipo === 'mensaje') await sql('update mensajes_chat set oculto_en = $2 where id = $1', [o.objeto_id, t])
  else await sql("update pymes set estado_verificacion = 'suspendida' where id = $1 and estado_verificacion = 'aprobada'", [o.objeto_id])
}

/** Devuelve el contenido a su lugar. false si ya no está quitado (su autor lo eliminó, o se repuso por otro camino). */
async function reponer(sql: Sql, o: Objeto) {
  const consulta: Record<TipoReporte, string> = {
    comentario: "update comentarios set estado = 'visible' where id = $1 and estado = 'oculto' returning id",
    publicacion: "update publicaciones set estado = 'publicada' where id = $1 and estado = 'oculta' returning id",
    animal: 'update animales set oculto_en = null where id = $1 and oculto_en is not null returning id',
    mensaje: 'update mensajes_chat set oculto_en = null where id = $1 and oculto_en is not null returning id',
    negocio: "update pymes set estado_verificacion = 'aprobada' where id = $1 and estado_verificacion = 'suspendida' returning id",
  }
  return (await sql(consulta[o.objeto_tipo], [o.objeto_id])).length > 0
}

const buscar = (sql: Sql, id: unknown, estado: string) => una<Objeto>(sql, `select id, objeto_tipo, ${OBJETO} as objeto_id from reportes where id = $1 and estado = $2 for update`, [idDe(id), estado])

on('PATCH', '/admin/reportes/:id', async req => {
  const u = await auth(req, 'admin')
  const d = parse(z.object({ decision: z.enum(['ocultar', 'mantener']) }), req.body)
  const r = await buscar(req.sql, req.params.id, 'abierto')
  if (!r) return fail(404, 'Reporte no disponible')
  const t = now()
  if (d.decision === 'ocultar') {
    await quitar(req.sql, r, t)
    // Quitar el contenido cierra también los demás reportes sobre él.
    await req.sql(`update reportes set estado = 'resuelto_ocultado', resuelto_en = $2, resuelto_por = $3 where ${OBJETO} = $1 and estado = 'abierto'`, [r.objeto_id, t, u.id])
  }
  await req.sql('update reportes set estado = $2, resuelto_en = $3, resuelto_por = $4 where id = $1', [r.id, d.decision === 'ocultar' ? 'resuelto_ocultado' : 'resuelto_mantenido', t, u.id])
  return { ok: true }
})

on('POST', '/admin/reportes/:id/restaurar', async req => {
  const u = await auth(req, 'admin')
  const r = await buscar(req.sql, req.params.id, 'resuelto_ocultado')
  if (!r) return fail(404, 'Reporte no disponible')
  if (!(await reponer(req.sql, r))) return fail(422, CONTENIDO_YA_ELIMINADO)
  await req.sql(`update reportes set estado = 'resuelto_restaurado', resuelto_en = $2, resuelto_por = $3 where ${OBJETO} = $1 and estado = 'resuelto_ocultado'`, [r.objeto_id, now(), u.id])
  return { ok: true }
})
