// Moderación del mock: reportes de cinco tipos, cola del administrador, historial y restauración.
// Mismas rutas, reglas y respuestas que backend/api/moderacion.ts.
import { z } from 'zod'
import type { Session } from '../shared/api'
import type { Rol } from '../shared/permissions'
import { CONTENIDO_YA_ELIMINADO, HISTORIAL_MAXIMO, reporteSchema, type TipoReporte } from '../shared/moderacion'
import { db, now, uid, type Animal, type Reporte, type Usuario } from './db'

type Req = { params: Record<string, string>; query: URLSearchParams; body: unknown; session: Session | null }
type Ctx = {
  on: (method: string, path: string, h: (req: Req) => unknown) => void
  auth: (req: Req, ...roles: Rol[]) => Usuario
  parse: <T extends z.ZodType>(schema: T, body: unknown) => z.infer<T>
  fail: (status: number, message: string) => never
  visible: (a: Animal) => boolean
  ladoDe: (u: Usuario, c: (typeof db.conversaciones)[number]) => 'tutor' | 'entidad' | null
}

const nombreUsuario = (id: string | null | undefined) => db.usuarios.find(u => u.id === id)?.nombre_visible ?? null

/** Lo que se sabe del objeto reportado: su texto, quién lo escribió y dónde estaba. null si ya no existe. */
function objetoDe(tipo: TipoReporte, id: string) {
  if (tipo === 'publicacion') { const p = db.publicaciones.find(x => x.id === id); return p && { contenido: p.texto, autor_id: p.autor_id as string | null, contexto: null as string | null, quitado: p.estado === 'oculta' } }
  if (tipo === 'comentario') { const c = db.comentarios.find(x => x.id === id); return c && { contenido: c.texto, autor_id: c.autor_id as string | null, contexto: null, quitado: c.estado === 'oculto' } }
  if (tipo === 'animal') {
    const a = db.animales.find(x => x.id === id), o = a && db.ongs.find(x => x.id === a.ong_id)
    return a && { contenido: `${a.nombre} (${a.especie})${a.historia ? ` · ${a.historia}` : ''}`, autor_id: o?.propietario_id ?? null, contexto: o ? `ONG ${o.nombre}` : null, quitado: !!a.oculto_en }
  }
  if (tipo === 'negocio') {
    const p = db.pymes.find(x => x.id === id)
    return p && { contenido: `${p.nombre_comercial}${p.descripcion ? ` · ${p.descripcion}` : ''}`, autor_id: p.propietario_id as string | null, contexto: `Rubro: ${p.rubro}`, quitado: p.estado_verificacion === 'suspendida' }
  }
  const m = db.mensajes_chat.find(x => x.id === id), c = m && db.conversaciones.find(x => x.id === m.conversacion_id)
  if (!m || !c) return undefined
  const con = (c.pyme_id && db.pymes.find(x => x.id === c.pyme_id)?.nombre_comercial) || (c.ong_id && db.ongs.find(x => x.id === c.ong_id)?.nombre) || 'un tutor'
  return { contenido: m.texto, autor_id: m.autor_id, contexto: `Chat con ${con}`, quitado: !!m.oculto_en }
}

/** Quita el contenido sin borrarlo: lo oculta, o suspende al negocio. */
function quitar(r: Reporte, t: string) {
  if (r.objeto_tipo === 'comentario') { const c = db.comentarios.find(x => x.id === r.objeto_id); if (c) c.estado = 'oculto' }
  else if (r.objeto_tipo === 'publicacion') { const p = db.publicaciones.find(x => x.id === r.objeto_id); if (p) p.estado = 'oculta' }
  else if (r.objeto_tipo === 'animal') { const a = db.animales.find(x => x.id === r.objeto_id); if (a) a.oculto_en = t }
  else if (r.objeto_tipo === 'mensaje') { const m = db.mensajes_chat.find(x => x.id === r.objeto_id); if (m) m.oculto_en = t }
  else { const p = db.pymes.find(x => x.id === r.objeto_id); if (p?.estado_verificacion === 'aprobada') p.estado_verificacion = 'suspendida' }
}

/** Devuelve el contenido a su lugar. false si ya no está quitado (su autor lo eliminó, o se repuso por otro camino). */
function reponer(r: Reporte) {
  if (r.objeto_tipo === 'comentario') { const c = db.comentarios.find(x => x.id === r.objeto_id); if (c?.estado !== 'oculto') return false; c.estado = 'visible' }
  else if (r.objeto_tipo === 'publicacion') { const p = db.publicaciones.find(x => x.id === r.objeto_id); if (p?.estado !== 'oculta') return false; p.estado = 'publicada' }
  else if (r.objeto_tipo === 'animal') { const a = db.animales.find(x => x.id === r.objeto_id); if (!a?.oculto_en) return false; a.oculto_en = null }
  else if (r.objeto_tipo === 'mensaje') { const m = db.mensajes_chat.find(x => x.id === r.objeto_id); if (!m?.oculto_en) return false; m.oculto_en = null }
  else { const p = db.pymes.find(x => x.id === r.objeto_id); if (p?.estado_verificacion !== 'suspendida') return false; p.estado_verificacion = 'aprobada' }
  return true
}

export function registerModeracionRoutes({ on, auth, parse, fail, visible, ladoDe }: Ctx) {
  on('POST', '/reportes', req => {
    const u = auth(req)
    const d = parse(reporteSchema, req.body)
    let autorId: string | null | undefined, existe = false
    if (d.objeto_tipo === 'publicacion') { const p = db.publicaciones.find(x => x.id === d.objeto_id && x.estado === 'publicada'); existe = !!p; autorId = p?.autor_id }
    else if (d.objeto_tipo === 'comentario') { const c = db.comentarios.find(x => x.id === d.objeto_id && x.estado === 'visible'); existe = !!c; autorId = c?.autor_id }
    else if (d.objeto_tipo === 'animal') { const a = db.animales.find(x => x.id === d.objeto_id); existe = !!a && visible(a); autorId = a && db.ongs.find(o => o.id === a.ong_id)?.propietario_id }
    else if (d.objeto_tipo === 'negocio') { const p = db.pymes.find(x => x.id === d.objeto_id && x.estado_verificacion === 'aprobada' && x.origen === 'registro'); existe = !!p; autorId = p?.propietario_id }
    else {
      // Solo se reporta un mensaje del otro lado de una conversación en la que participas (no los chats con quien encontró una mascota).
      const m = db.mensajes_chat.find(x => x.id === d.objeto_id && !x.oculto_en), c = m && db.conversaciones.find(x => x.id === m.conversacion_id && !x.mascota_id)
      const lado = c ? ladoDe(u, c) : null
      if (!m || !c || !lado) return fail(404, 'Contenido no encontrado')
      if (m.de === lado) return fail(422, 'No puedes reportar tus propios mensajes')
      existe = true; autorId = m.autor_id
    }
    if (!existe) return fail(404, 'Contenido no encontrado')
    if (autorId === u.id) return fail(422, 'No puedes reportar tu propio contenido')
    if (db.reportes.some(r => r.objeto_id === d.objeto_id && r.reportante_id === u.id && r.estado === 'abierto')) return fail(409, 'Ya reportaste este contenido; el equipo lo está revisando')
    const r: Reporte = { id: uid(), reportante_id: u.id, objeto_tipo: d.objeto_tipo, objeto_id: d.objeto_id, motivo: d.motivo, estado: 'abierto', creado_en: now() }
    db.reportes.push(r)
    return { id: r.id }
  })

  on('GET', '/admin/reportes', req => {
    auth(req, 'admin')
    const resueltos = req.query.get('estado') === 'resueltos'
    const filas = resueltos
      ? db.reportes.filter(r => r.estado !== 'abierto').sort((a, b) => (b.resuelto_en ?? b.creado_en).localeCompare(a.resuelto_en ?? a.creado_en) || a.id.localeCompare(b.id)).slice(0, HISTORIAL_MAXIMO)
      : db.reportes.filter(r => r.estado === 'abierto').sort((a, b) => a.creado_en.localeCompare(b.creado_en))
    return filas.map(r => {
      const o = objetoDe(r.objeto_tipo, r.objeto_id)
      return {
        id: r.id, objeto_tipo: r.objeto_tipo, objeto_id: r.objeto_id, motivo: r.motivo, estado: r.estado, creado_en: r.creado_en, resuelto_en: r.resuelto_en ?? null,
        reportante: nombreUsuario(r.reportante_id) ?? 'Usuario', resuelto_por: nombreUsuario(r.resuelto_por),
        contenido: o?.contenido ?? null, autor: nombreUsuario(o?.autor_id), autor_id: nombreUsuario(o?.autor_id) ? o?.autor_id ?? null : null,
        contexto: o?.contexto ?? null, restaurable: r.estado === 'resuelto_ocultado' && !!o?.quitado,
      }
    })
  })

  on('PATCH', '/admin/reportes/:id', req => {
    const u = auth(req, 'admin')
    const d = parse(z.object({ decision: z.enum(['ocultar', 'mantener']) }), req.body)
    const r = db.reportes.find(x => x.id === req.params.id && x.estado === 'abierto')
    if (!r) return fail(404, 'Reporte no disponible')
    const t = now()
    if (d.decision === 'ocultar') {
      quitar(r, t)
      // Quitar el contenido cierra también los demás reportes sobre él.
      for (const x of db.reportes) if (x.objeto_id === r.objeto_id && x.estado === 'abierto') Object.assign(x, { estado: 'resuelto_ocultado', resuelto_en: t, resuelto_por: u.id })
    }
    Object.assign(r, { estado: d.decision === 'ocultar' ? 'resuelto_ocultado' : 'resuelto_mantenido', resuelto_en: t, resuelto_por: u.id })
    return { ok: true }
  })

  on('POST', '/admin/reportes/:id/restaurar', req => {
    const u = auth(req, 'admin')
    const r = db.reportes.find(x => x.id === req.params.id && x.estado === 'resuelto_ocultado')
    if (!r) return fail(404, 'Reporte no disponible')
    if (!reponer(r)) return fail(422, CONTENIDO_YA_ELIMINADO)
    const t = now()
    for (const x of db.reportes) if (x.objeto_id === r.objeto_id && x.estado === 'resuelto_ocultado') Object.assign(x, { estado: 'resuelto_restaurado', resuelto_en: t, resuelto_por: u.id })
    return { ok: true }
  })
}
