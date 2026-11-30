// Chat entre un tutor y un negocio o una ONG. Lo comparten el mock, el API y el frontend.
// Hay una conversación por pareja (tutor y negocio, o tutor y ONG); cada lado guarda hasta cuándo leyó.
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

export type LadoChat = 'tutor' | 'entidad'
export type MensajeChat = { id: string; de: LadoChat; texto: string; creado_en: string }
export type ResumenChat = { id: string; tipo: 'pyme' | 'ong'; entidad_id: string; entidad: string; tutor: string; ultimo: MensajeChat | null; sin_leer: number; actualizado_en: string }
export type Conversacion = ResumenChat & { lado: LadoChat; mensajes: MensajeChat[] }

type FilaConversacion = { id: string; pyme_id: string | null; ong_id: string | null; actualizado_en: string; leido_tutor_en: string | null; leido_entidad_en: string | null }

/** Resumen de una conversación visto desde un lado: su último mensaje y cuántos del otro lado no ha leído. */
export function resumenChat(c: FilaConversacion, entidad: string, tutor: string, mensajes: MensajeChat[], lado: LadoChat): ResumenChat {
  const ultimo = mensajes.at(-1)
  const leido = lado === 'tutor' ? c.leido_tutor_en : c.leido_entidad_en
  return {
    id: c.id, tipo: c.pyme_id ? 'pyme' : 'ong', entidad_id: (c.pyme_id ?? c.ong_id)!, entidad, tutor,
    ultimo: ultimo ? { id: ultimo.id, de: ultimo.de, texto: ultimo.texto, creado_en: ultimo.creado_en } : null,
    sin_leer: mensajes.filter(m => m.de !== lado && (!leido || m.creado_en > leido)).length,
    actualizado_en: c.actualizado_en,
  }
}

/** La conversación con más actividad reciente va primero. */
export const porActividad = (a: { actualizado_en: string }, b: { actualizado_en: string }) => b.actualizado_en.localeCompare(a.actualizado_en)
