// Chat entre un tutor y un negocio, una ONG o quien encontró su mascota (mismas reglas que backend/api/chat.ts y
// src/shared/chat.ts).
import { z } from 'zod'
import type { Session } from '../shared/api'
import type { ModuloPyme, Rol } from '../shared/permissions'
import { CONSULTAS_NO_DISPONIBLES } from '../shared/fichas'
import { MENSAJE_QUITADO } from '../shared/moderacion'
import {
  avisoPermitido, CHAT_CERRADO, CHAT_NO_DISPONIBLE, chatVigente, CONVERSACION_NO_ENCONTRADA, correoDeContacto, correoMensajeHallador, correoRespuestaTutor,
  enlaceChatHallazgo, etiquetaEntidad, mensajeChatSchema, NEGOCIO_NO_DISPONIBLE, nuevaConversacionSchema, ONG_NO_DISPONIBLE, porActividad, resumenChat,
  SECRETO_CHAT, SOLO_HALLAZGOS, type ChatHallazgo, type LadoChat, type MensajeChat,
} from '../shared/chat'
import { db, now, uid, type ConversacionRow, type Ong, type Pyme, type Usuario } from './db'
import { baseApp, enviarCorreo } from './suite'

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

const mascotaDe = (c: ConversacionRow) => c.mascota_id ? db.mascotas.find(m => m.id === c.mascota_id) : undefined
const nombreEntidad = (c: ConversacionRow) => etiquetaEntidad({
  negocio: c.pyme_id ? db.pymes.find(p => p.id === c.pyme_id)?.nombre_comercial : null,
  ong: c.ong_id ? db.ongs.find(o => o.id === c.ong_id)?.nombre : null,
  hallador: c.hallador_nombre, mascota: mascotaDe(c)?.nombre,
})
const tutorDe = (c: ConversacionRow) => db.usuarios.find(u => u.id === c.tutor_id)
// Un mensaje que moderación quitó se ve como un aviso; `crudos` devuelve el texto original (exportación de datos del tutor).
const mensajesDe = (c: ConversacionRow, crudos = false): MensajeChat[] => db.mensajes_chat.filter(m => m.conversacion_id === c.id).sort((a, b) => a.creado_en.localeCompare(b.creado_en))
  .map(({ id, de, texto, creado_en, oculto_en }) => ({ id, de, texto: oculto_en && !crudos ? MENSAJE_QUITADO : texto, creado_en, oculto: !!oculto_en }))
const resumenes = (filas: ConversacionRow[], lado: LadoChat) => filas.map(c => resumenChat(c, nombreEntidad(c), tutorDe(c)?.nombre_visible ?? 'Usuario', mensajesDe(c), lado)).sort(porActividad)

function agregarMensaje(c: ConversacionRow, de: LadoChat, autorId: string | null, texto: string): MensajeChat {
  const m = { id: uid(), conversacion_id: c.id, de, autor_id: autorId, texto, creado_en: now() }
  db.mensajes_chat.push(m)
  c.actualizado_en = m.creado_en
  if (de === 'tutor') c.leido_tutor_en = m.creado_en; else c.leido_entidad_en = m.creado_en
  return { id: m.id, de, texto, creado_en: m.creado_en }
}

function nuevoSecreto(conversacionId: string) {
  const secreto = uid().replace(/-/g, '')
  db.secretos_chat.push({ secreto, conversacion_id: conversacionId, creado_en: now() })
  return secreto
}

/** Abre el chat con quien avisó desde la ficha pública (lo usa POST /qr/:token/mensajes); devuelve su enlace privado. */
export function abrirChatHallazgo(d: { mascotaId: string; tutorId: string; texto: string; nombre?: string; contacto?: string }) {
  const t = now()
  const c: ConversacionRow = { id: uid(), tutor_id: d.tutorId, pyme_id: null, ong_id: null, mascota_id: d.mascotaId, hallador_nombre: d.nombre || null, hallador_contacto: d.contacto || null,
    hallador_correo: correoDeContacto(d.contacto), creado_en: t, actualizado_en: t, leido_tutor_en: null, leido_entidad_en: null, cerrado_en: null, aviso_hallador_en: null, aviso_tutor_en: t }
  db.conversaciones.push(c)
  agregarMensaje(c, 'entidad', null, d.texto)
  return nuevoSecreto(c.id)
}

/** Para la exportación de datos personales (Ley 21.719): los mensajes de las conversaciones del tutor. */
export const mensajesDelTutor = (tutorId: string) => db.conversaciones.filter(c => c.tutor_id === tutorId)
  .flatMap(c => mensajesDe(c, true).map(m => ({ con: nombreEntidad(c), de: m.de, texto: m.texto, creado_en: m.creado_en })))
  .sort((a, b) => a.creado_en.localeCompare(b.creado_en))

/** Supresión de la cuenta: sus conversaciones se borran con sus mensajes y enlaces. */
export function borrarConversacionesDe(tutorId: string) {
  const ids = new Set(db.conversaciones.filter(c => c.tutor_id === tutorId).map(c => c.id))
  db.conversaciones = db.conversaciones.filter(c => !ids.has(c.id))
  db.mensajes_chat = db.mensajes_chat.filter(m => !ids.has(m.conversacion_id))
  db.secretos_chat = db.secretos_chat.filter(s => !ids.has(s.conversacion_id))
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
    const visto_en = (lado === 'tutor' ? c.leido_entidad_en : c.leido_tutor_en) ?? null
    const leido = now()
    if (lado === 'tutor') c.leido_tutor_en = leido; else c.leido_entidad_en = leido
    return {
      ...resumenChat(c, nombreEntidad(c), tutorDe(c)?.nombre_visible ?? 'Usuario', mensajes, lado), lado, mensajes, visto_en,
      mascota: c.mascota_id ? mascotaDe(c)?.nombre ?? null : null, contacto: c.mascota_id ? c.hallador_contacto ?? null : null,
    }
  })

  on('POST', '/conversaciones/:id/mensajes', req => {
    const u = auth(req)
    const d = parse(mensajeChatSchema, req.body)
    const { c, lado } = conversacionDe(req)
    if (c.cerrado_en) return fail(409, CHAT_CERRADO)
    const m = agregarMensaje(c, lado, u.id, d.texto)
    // Quien encontró la mascota y dejó su correo recibe la respuesta con un enlace nuevo al chat.
    if (c.mascota_id && c.hallador_correo && avisoPermitido(c.aviso_hallador_en)) {
      const aviso = correoRespuestaTutor(mascotaDe(c)?.nombre ?? 'tu mascota', d.texto, enlaceChatHallazgo(baseApp(), nuevoSecreto(c.id)))
      enviarCorreo(c.hallador_correo, aviso.asunto, aviso.cuerpo, 'aviso_qr', aviso.privado)
      c.aviso_hallador_en = now()
    }
    return m
  })

  // El tutor cierra el chat con quien encontró su mascota: el enlace sigue mostrando la conversación, sin poder escribir.
  on('POST', '/conversaciones/:id/cerrar', req => {
    const { c, lado } = conversacionDe(req)
    if (!c.mascota_id || lado !== 'tutor') return fail(422, SOLO_HALLAZGOS)
    c.cerrado_en ??= now()
    return { ok: true }
  })

  on('GET', '/pymes/:id/conversaciones', req => {
    const p = miPyme(req, 'contactos')
    return resumenes(db.conversaciones.filter(c => c.pyme_id === p.id), 'entidad')
  })

  on('GET', '/ong/conversaciones', req => {
    const o = miOng(req)
    return resumenes(db.conversaciones.filter(c => c.ong_id === o.id), 'entidad')
  })

  // ---------- Quien encontró la mascota (sin cuenta, con su enlace privado) ----------
  const chatDeSecreto = (req: Req) => {
    const secreto = req.params.secreto
    if (!SECRETO_CHAT.test(secreto)) return fail(404, CHAT_NO_DISPONIBLE)
    const s = db.secretos_chat.find(x => x.secreto === secreto)
    const c = s && db.conversaciones.find(x => x.id === s.conversacion_id)
    if (!c || !c.mascota_id || !chatVigente(c.actualizado_en)) return fail(404, CHAT_NO_DISPONIBLE)
    return c
  }

  // Lista blanca: la mascota, si está cerrado, hasta cuándo leyó el tutor y los mensajes. Nada del tutor ni ids internos.
  on('GET', '/qr-chat/:secreto', req => {
    const c = chatDeSecreto(req)
    const mascota = mascotaDe(c)
    const respuesta: ChatHallazgo = { mascota: { nombre: mascota?.nombre ?? '', foto_url: mascota?.foto_url ?? null }, cerrado: !!c.cerrado_en, visto_en: c.leido_tutor_en, mensajes: mensajesDe(c).map(({ de, texto, creado_en }) => ({ de, texto, creado_en })) }
    c.leido_entidad_en = now()
    return respuesta
  })

  on('POST', '/qr-chat/:secreto/mensajes', req => {
    const d = parse(mensajeChatSchema, req.body)
    const c = chatDeSecreto(req)
    if (c.cerrado_en) return fail(409, CHAT_CERRADO)
    const m = agregarMensaje(c, 'entidad', null, d.texto)
    const tutor = tutorDe(c)
    if (tutor?.estado === 'activo' && avisoPermitido(c.aviso_tutor_en)) {
      const aviso = correoMensajeHallador(tutor.nombre_visible, mascotaDe(c)?.nombre ?? 'tu mascota', baseApp())
      enviarCorreo(tutor.correo, aviso.asunto, aviso.cuerpo, 'aviso_qr')
      c.aviso_tutor_en = now()
    }
    return { de: m.de, texto: m.texto, creado_en: m.creado_en }
  })
  return { ladoDe }
}
