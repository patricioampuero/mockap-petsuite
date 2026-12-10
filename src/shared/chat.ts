// Chat entre un tutor y un negocio, una ONG o quien encontró su mascota. Lo comparten el mock, el API y el frontend.
// Hay una conversación por pareja (tutor y negocio, o tutor y ONG) y una por cada aviso de quien encuentra una
// mascota (sin cuenta, con un enlace privado). Cada lado guarda hasta cuándo leyó.
import { z } from 'zod'

export const MAX_TEXTO_CHAT = 1000
const sinEnlaces = (t: string) => !/https?|www\./i.test(t)

export const mensajeChatSchema = z.object({
  texto: z.string().trim().min(1, 'Escribe tu mensaje').max(MAX_TEXTO_CHAT, `El mensaje admite hasta ${MAX_TEXTO_CHAT} caracteres`).refine(sinEnlaces, 'No se permiten enlaces externos'),
})
/** El primer mensaje abre la conversación con un negocio o con una ONG; si ya existe, se agrega a ella. */
export const nuevaConversacionSchema = mensajeChatSchema.extend({ pyme_id: z.string().max(60).optional(), ong_id: z.string().max(60).optional() })
  .refine(d => !!d.pyme_id !== !!d.ong_id, 'Indica un negocio o una ONG')

export const NEGOCIO_NO_DISPONIBLE = 'Negocio no disponible'
export const ONG_NO_DISPONIBLE = 'Organización no disponible'
export const CONVERSACION_NO_ENCONTRADA = 'Conversación no encontrada'

// ---------- Chat con quien encontró la mascota ----------
/** Sin mensajes durante este plazo, el enlace deja de abrir el chat. */
export const DIAS_CHAT_HALLAZGO = 30
/** Como mucho un aviso por correo cada tantos minutos a cada lado, aunque lleguen varios mensajes. */
export const MINUTOS_AVISO_CHAT = 10
export const CHAT_NO_DISPONIBLE = 'Este chat no existe o ya venció'
export const CHAT_CERRADO = 'Esta conversación está cerrada'
export const SOLO_HALLAZGOS = 'Solo se cierran los chats con quien encontró a tu mascota'
export const SECRETO_CHAT = /^[0-9a-f]{32}$/

/** El contacto que deja quien encontró la mascota sirve para avisarle solo si es un correo. */
export const correoDeContacto = (contacto?: string | null) => {
  const r = z.string().trim().email().safeParse(contacto ?? '')
  return r.success ? r.data.toLowerCase() : null
}
export const chatVigente = (actualizadoEn: string, ahora = Date.now()) => ahora - new Date(actualizadoEn).getTime() < DIAS_CHAT_HALLAZGO * 86_400_000
export const avisoPermitido = (ultimo: string | null | undefined, ahora = Date.now()) => !ultimo || ahora - new Date(ultimo).getTime() >= MINUTOS_AVISO_CHAT * 60_000
export const enlaceChatHallazgo = (base: string, secreto: string) => `${base}#hallazgo/${secreto}`

/** Correo a quien encontró la mascota cuando el tutor responde. El mensaje y el enlace van solo a esa persona. */
export function correoRespuestaTutor(mascota: string, texto: string, enlace: string) {
  const privado = `«${texto}»\n\nAbre el chat para responder: ${enlace}`
  return {
    asunto: `El tutor de ${mascota} te respondió`,
    cuerpo: `Hola:\n\nEl tutor de ${mascota} respondió tu aviso en PetSuite:\n\n${privado}\n\n`
      + `Recibes este correo porque dejaste tu correo al avisar que encontraste a ${mascota}. El enlace es personal: no lo compartas.\n\nEquipo PetSuite`,
    privado,
  }
}
/** Correo al tutor cuando quien encontró su mascota le vuelve a escribir. No lleva el mensaje: se lee en PetSuite. */
export function correoMensajeHallador(tutor: string, mascota: string, base: string) {
  return {
    asunto: `Nuevo mensaje sobre ${mascota}`,
    cuerpo: `Hola, ${tutor}:\n\nQuien encontró a ${mascota} te escribió de nuevo en el chat. Lee y responde en PetSuite, en Mensajes: ${base}\n\nEquipo PetSuite`,
  }
}

// ---------- Tipos ----------
export type LadoChat = 'tutor' | 'entidad'
export type TipoChat = 'pyme' | 'ong' | 'hallazgo'
/** `oculto`: moderación quitó el mensaje; en `texto` va el aviso, no el contenido original. */
export type MensajeChat = { id: string; de: LadoChat; texto: string; creado_en: string; oculto?: boolean }
export type ResumenChat = { id: string; tipo: TipoChat; entidad_id: string; entidad: string; tutor: string; ultimo: MensajeChat | null; sin_leer: number; actualizado_en: string; cerrado: boolean }
/** visto_en: hasta cuándo leyó el otro lado. mascota y contacto: solo en el chat con quien encontró la mascota. */
export type Conversacion = ResumenChat & { lado: LadoChat; mensajes: MensajeChat[]; visto_en: string | null; mascota: string | null; contacto: string | null }
/** Lo que ve quien encontró la mascota (lista blanca: nada del tutor ni ids internos). Su lado es «entidad». */
export type ChatHallazgo = { mascota: { nombre: string; foto_url: string | null }; cerrado: boolean; visto_en: string | null; mensajes: Omit<MensajeChat, 'id'>[] }

type FilaConversacion = { id: string; pyme_id: string | null; ong_id: string | null; mascota_id?: string | null; actualizado_en: string; leido_tutor_en: string | null; leido_entidad_en: string | null; cerrado_en?: string | null }

export const tipoDe = (c: Pick<FilaConversacion, 'pyme_id' | 'ong_id'>): TipoChat => c.pyme_id ? 'pyme' : c.ong_id ? 'ong' : 'hallazgo'
/** Nombre del otro lado para el tutor: el negocio, la ONG o quien encontró la mascota (su nombre, si lo dejó). */
export const etiquetaEntidad = (e: { negocio?: string | null; ong?: string | null; hallador?: string | null; mascota?: string | null }) =>
  e.negocio || e.ong || e.hallador || (e.mascota ? `Quien encontró a ${e.mascota}` : 'Negocio')

/** Resumen de una conversación visto desde un lado: su último mensaje y cuántos del otro lado no ha leído. */
export function resumenChat(c: FilaConversacion, entidad: string, tutor: string, mensajes: MensajeChat[], lado: LadoChat): ResumenChat {
  const ultimo = mensajes.at(-1)
  const leido = lado === 'tutor' ? c.leido_tutor_en : c.leido_entidad_en
  return {
    id: c.id, tipo: tipoDe(c), entidad_id: (c.pyme_id ?? c.ong_id ?? c.mascota_id)!, entidad, tutor,
    ultimo: ultimo ? { id: ultimo.id, de: ultimo.de, texto: ultimo.texto, creado_en: ultimo.creado_en } : null,
    sin_leer: mensajes.filter(m => m.de !== lado && (!leido || m.creado_en > leido)).length,
    actualizado_en: c.actualizado_en,
    cerrado: !!c.cerrado_en,
  }
}

/** La conversación con más actividad reciente va primero. */
export const porActividad = (a: { actualizado_en: string }, b: { actualizado_en: string }) => b.actualizado_en.localeCompare(a.actualizado_en)
