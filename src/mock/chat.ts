// Chat entre un tutor y un negocio o una ONG (mismas reglas que backend/api/chat.ts y src/shared/chat.ts).
import { z } from 'zod'
import type { Session } from '../shared/api'
import type { ModuloPyme, Rol } from '../shared/permissions'
import { CONSULTAS_NO_DISPONIBLES } from '../shared/fichas'
import { CONVERSACION_NO_ENCONTRADA, mensajeChatSchema, NEGOCIO_NO_DISPONIBLE, nuevaConversacionSchema, ONG_NO_DISPONIBLE, porActividad, resumenChat, type LadoChat, type MensajeChat } from '../shared/chat'
import { db, now, uid, type ConversacionRow, type Ong, type Pyme, type Usuario } from './db'

type Req = { params: Record<string, string>; query: URLSearchParams; body: unknown; session: Session | null }
type Ctx = {
  on: (method: string, path: string, h: (req: Req) => unknown) => void
  auth: (req: Req, ...roles: Rol[]) => Usuario
  parse: <T extends z.ZodType>(schema: T, body: unknown) => z.infer<T>
  fail: (status: number, message: string) => never
  miPyme: (req: Req, modulo: ModuloPyme) => Pyme
  miOng: (req: Req) => Ong
  permisosEnPyme: (u: Usuario, p: Pyme) => { permisos: ModuloPyme[] } | null
}

const nombreEntidad = (c: ConversacionRow) => c.pyme_id ? db.pymes.find(p => p.id === c.pyme_id)?.nombre_comercial || 'Negocio' : db.ongs.find(o => o.id === c.ong_id)?.nombre ?? 'Negocio'
const nombreTutor = (c: ConversacionRow) => db.usuarios.find(u => u.id === c.tutor_id)?.nombre_visible ?? 'Usuario'
const mensajesDe = (c: ConversacionRow): MensajeChat[] => db.mensajes_chat.filter(m => m.conversacion_id === c.id).sort((a, b) => a.creado_en.localeCompare(b.creado_en)).map(({ id, de, texto, creado_en }) => ({ id, de, texto, creado_en }))
const resumenes = (filas: ConversacionRow[], lado: LadoChat) => filas.map(c => resumenChat(c, nombreEntidad(c), nombreTutor(c), mensajesDe(c), lado)).sort(porActividad)

function agregarMensaje(c: ConversacionRow, de: LadoChat, autorId: string, texto: string): MensajeChat {
  const m = { id: uid(), conversacion_id: c.id, de, autor_id: autorId, texto, creado_en: now() }
  db.mensajes_chat.push(m)
  c.actualizado_en = m.creado_en
  if (de === 'tutor') c.leido_tutor_en = m.creado_en; else c.leido_entidad_en = m.creado_en
  return { id: m.id, de, texto, creado_en: m.creado_en }
}

/** Para la exportación de datos personales (Ley 21.719): los mensajes de las conversaciones del tutor. */
export const mensajesDelTutor = (tutorId: string) => db.conversaciones.filter(c => c.tutor_id === tutorId)
  .flatMap(c => mensajesDe(c).map(m => ({ con: nombreEntidad(c), de: m.de, texto: m.texto, creado_en: m.creado_en })))
  .sort((a, b) => a.creado_en.localeCompare(b.creado_en))

/** Supresión de la cuenta: sus conversaciones se borran con sus mensajes. */
export function borrarConversacionesDe(tutorId: string) {
  const ids = new Set(db.conversaciones.filter(c => c.tutor_id === tutorId).map(c => c.id))
  db.conversaciones = db.conversaciones.filter(c => !ids.has(c.id))
  db.mensajes_chat = db.mensajes_chat.filter(m => !ids.has(m.conversacion_id))
}

export function registerChatRoutes({ on, auth, parse, fail, miPyme, miOng, permisosEnPyme }: Ctx) {
  const ladoDe = (u: Usuario, c: ConversacionRow): LadoChat | null => {
    if (c.tutor_id === u.id) return 'tutor'
    const p = c.pyme_id ? db.pymes.find(x => x.id === c.pyme_id) : undefined
    if (p && permisosEnPyme(u, p)?.permisos.includes('contactos')) return 'entidad'
    if (c.ong_id && u.rol === 'ong' && db.ongs.some(o => o.id === c.ong_id && o.propietario_id === u.id)) return 'entidad'
    return null
  }
  const conversacionDe = (req: Req) => {
    const u = auth(req)
    const c = db.conversaciones.find(x => x.id === req.params.id)
    const lado = c ? ladoDe(u, c) : null
    if (!c || !lado) return fail(404, CONVERSACION_NO_ENCONTRADA)
    return { u, c, lado }
  }

  // El tutor escribe a un negocio validado o a una ONG verificada. Si ya conversaban, el mensaje se agrega a esa conversación.
  on('POST', '/conversaciones', req => {
    const u = auth(req, 'tutor')
    const d = parse(nuevaConversacionSchema, req.body)
    let pymeId: string | null = null, ongId: string | null = null
    if (d.pyme_id) {
      const p = db.pymes.find(x => x.id === d.pyme_id)
      // Una ficha con información pública no tiene a nadie del local que lea los mensajes.
      if (p?.origen === 'publica') return fail(422, CONSULTAS_NO_DISPONIBLES)
      if (!p || p.estado_verificacion !== 'aprobada') return fail(404, NEGOCIO_NO_DISPONIBLE)
      pymeId = p.id
    } else {
      const o = db.ongs.find(x => x.id === d.ong_id && x.estado_verificacion === 'aprobada')
      if (!o) return fail(404, ONG_NO_DISPONIBLE)
      ongId = o.id
    }
    let c = db.conversaciones.find(x => x.tutor_id === u.id && (pymeId ? x.pyme_id === pymeId : x.ong_id === ongId))
    if (!c) {
      const t = now()
      c = { id: uid(), tutor_id: u.id, pyme_id: pymeId, ong_id: ongId, creado_en: t, actualizado_en: t, leido_tutor_en: null, leido_entidad_en: null }
      db.conversaciones.push(c)
    }
    agregarMensaje(c, 'tutor', u.id, d.texto)
    return { id: c.id }
  })

  on('GET', '/conversaciones', req => {
    const u = auth(req, 'tutor')
    return resumenes(db.conversaciones.filter(c => c.tutor_id === u.id), 'tutor')
  })

  on('GET', '/conversaciones/:id', req => {
    const { c, lado } = conversacionDe(req)
    const mensajes = mensajesDe(c)
    const leido = now()
    if (lado === 'tutor') c.leido_tutor_en = leido; else c.leido_entidad_en = leido
    return { ...resumenChat(c, nombreEntidad(c), nombreTutor(c), mensajes, lado), lado, mensajes }
  })

  on('POST', '/conversaciones/:id/mensajes', req => {
    const u = auth(req)
    const d = parse(mensajeChatSchema, req.body)
    const { c, lado } = conversacionDe(req)
    return agregarMensaje(c, lado, u.id, d.texto)
  })

  on('GET', '/pymes/:id/conversaciones', req => {
    const p = miPyme(req, 'contactos')
    return resumenes(db.conversaciones.filter(c => c.pyme_id === p.id), 'entidad')
  })

  on('GET', '/ong/conversaciones', req => {
    const o = miOng(req)
    return resumenes(db.conversaciones.filter(c => c.ong_id === o.id), 'entidad')
  })
}
