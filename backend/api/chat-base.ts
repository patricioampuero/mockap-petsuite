// Escritura de mensajes y enlaces del chat, sin depender de otros módulos del API: la usan chat.ts y la ficha
// pública (ficha.ts), que abre el chat con quien encontró una mascota.
import { createHash, randomBytes } from 'node:crypto'
import { now, uid } from './core'
import type { Sql } from './db'
import { correoDeContacto, type LadoChat, type MensajeChat } from '../../src/shared/chat'

export const huellaSecreto = (secreto: string) => createHash('sha256').update(secreto).digest('hex')

export async function agregarMensaje(sql: Sql, conversacionId: string, de: LadoChat, autorId: string | null, texto: string): Promise<MensajeChat> {
  const m = { id: uid(), de, texto, creado_en: now() }
  await sql('insert into mensajes_chat (id, conversacion_id, de, autor_id, texto, creado_en) values ($1, $2, $3, $4, $5, $6)', [m.id, conversacionId, de, autorId, texto, m.creado_en])
  await sql(`update conversaciones set actualizado_en = $2, ${de === 'tutor' ? 'leido_tutor_en' : 'leido_entidad_en'} = $2 where id = $1`, [conversacionId, m.creado_en])
  return m
}

/** Enlace privado nuevo para quien encontró la mascota. Se guarda su SHA-256. */
export async function nuevoSecreto(sql: Sql, conversacionId: string) {
  const secreto = randomBytes(16).toString('hex')
  await sql("insert into secretos_chat (secreto_hash, conversacion_id, creado_en) values (decode($1, 'hex'), $2, $3)", [huellaSecreto(secreto), conversacionId, now()])
  return secreto
}

/**
 * Abre el chat con quien avisó desde la ficha pública de la mascota (lo usa POST /qr/:token/mensajes).
 * Su aviso es el primer mensaje. Devuelve el enlace privado con que esa persona vuelve al chat.
 */
export async function abrirChatHallazgo(sql: Sql, d: { mascotaId: string; tutorId: string; texto: string; nombre?: string; contacto?: string }) {
  const id = uid(), t = now()
  await sql('insert into conversaciones (id, tutor_id, mascota_id, hallador_nombre, hallador_contacto, hallador_correo, creado_en, actualizado_en, aviso_tutor_en) values ($1, $2, $3, $4, $5, $6, $7, $7, $7)',
    [id, d.tutorId, d.mascotaId, d.nombre || null, d.contacto || null, correoDeContacto(d.contacto), t])
  await agregarMensaje(sql, id, 'entidad', null, d.texto)
  return nuevoSecreto(sql, id)
}
