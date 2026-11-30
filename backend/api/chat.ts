// Chat entre un tutor y un negocio o una ONG (reglas en src/shared/chat.ts, iguales a las del mock).
// Del lado del negocio responde quien tenga el módulo «contactos» (el dueño y el equipo con ese permiso);
// del lado de la ONG, su dueña. Abrir una conversación la marca como leída para ese lado.
import { auth, type Usuario } from './auth'
import { fail, idDe, now, on, parse, uid, una, type Req } from './core'
import type { Row, Sql } from './db'
import { miPyme, permisosEnPyme, PYME, type Pyme } from './negocio'
import { miOng } from './adopcion'
import { CONSULTAS_NO_DISPONIBLES } from '../../src/shared/fichas'
import {
  CONVERSACION_NO_ENCONTRADA, mensajeChatSchema, NEGOCIO_NO_DISPONIBLE, nuevaConversacionSchema, ONG_NO_DISPONIBLE, porActividad, resumenChat,
  type LadoChat, type MensajeChat,
} from '../../src/shared/chat'

type Fila = { id: string; tutor_id: string; pyme_id: string | null; ong_id: string | null; actualizado_en: string; leido_tutor_en: string | null; leido_entidad_en: string | null; entidad: string; tutor: string }
const SELECCION = `select c.id, c.tutor_id, c.pyme_id, c.ong_id, c.actualizado_en, c.leido_tutor_en, c.leido_entidad_en,
    coalesce(nullif(p.nombre_comercial, ''), o.nombre, 'Negocio') as entidad, t.nombre_visible as tutor
  from conversaciones c left join pymes p on p.id = c.pyme_id left join ongs o on o.id = c.ong_id join usuarios t on t.id = c.tutor_id`

/** De qué lado de la conversación está el usuario, o null si no participa. */
async function ladoDe(sql: Sql, u: Usuario, c: Fila): Promise<LadoChat | null> {
  if (c.tutor_id === u.id) return 'tutor'
  if (c.pyme_id) {
    const p = await una<Pyme>(sql, `select ${PYME} from pymes p where p.id = $1`, [c.pyme_id])
    if (p && (await permisosEnPyme(sql, u, p))?.permisos.includes('contactos')) return 'entidad'
  }
  if (c.ong_id && u.rol === 'ong' && await una(sql, 'select 1 from ongs where id = $1 and propietario_id = $2', [c.ong_id, u.id])) return 'entidad'
  return null
}

async function resumenes(sql: Sql, donde: string, valores: unknown[], lado: LadoChat) {
  const filas = await sql<Fila>(`${SELECCION} where ${donde}`, valores)
  if (!filas.length) return []
  const mensajes = await sql<MensajeChat & { conversacion_id: string }>('select id, conversacion_id, de, texto, creado_en from mensajes_chat where conversacion_id = any($1::uuid[]) order by creado_en', [filas.map(f => f.id)])
  return filas.map(f => resumenChat(f, f.entidad, f.tutor, mensajes.filter(m => m.conversacion_id === f.id), lado)).sort(porActividad)
}

async function agregarMensaje(sql: Sql, conversacionId: string, de: LadoChat, autorId: string, texto: string): Promise<MensajeChat> {
  const m = { id: uid(), de, texto, creado_en: now() }
  await sql('insert into mensajes_chat (id, conversacion_id, de, autor_id, texto, creado_en) values ($1, $2, $3, $4, $5, $6)', [m.id, conversacionId, de, autorId, texto, m.creado_en])
  await sql(`update conversaciones set actualizado_en = $2, ${de === 'tutor' ? 'leido_tutor_en' : 'leido_entidad_en'} = $2 where id = $1`, [conversacionId, m.creado_en])
  return m
}

async function conversacionDe(req: Req, bloquear = false) {
  const u = await auth(req)
  const c = await una<Fila>(req.sql, `${SELECCION} where c.id = $1${bloquear ? ' for update of c' : ''}`, [idDe(req.params.id)])
  const lado = c ? await ladoDe(req.sql, u, c) : null
  if (!c || !lado) return fail(404, CONVERSACION_NO_ENCONTRADA)
  return { u, c, lado }
}

// El tutor escribe a un negocio validado o a una ONG verificada. Si ya conversaban, el mensaje se agrega a esa conversación.
on('POST', '/conversaciones', async req => {
  const u = await auth(req, 'tutor')
  const d = parse(nuevaConversacionSchema, req.body)
  let pymeId: string | null = null, ongId: string | null = null
  if (d.pyme_id) {
    const p = await una<{ id: string; origen: string; estado_verificacion: string }>(req.sql, 'select id, origen, estado_verificacion from pymes where id = $1', [idDe(d.pyme_id)])
    // Una ficha con información pública no tiene a nadie del local que lea los mensajes.
    if (p?.origen === 'publica') return fail(422, CONSULTAS_NO_DISPONIBLES)
    if (!p || p.estado_verificacion !== 'aprobada') return fail(404, NEGOCIO_NO_DISPONIBLE)
    pymeId = p.id
  } else {
    const o = await una<{ id: string }>(req.sql, "select id from ongs where id = $1 and estado_verificacion = 'aprobada'", [idDe(d.ong_id)])
    if (!o) return fail(404, ONG_NO_DISPONIBLE)
    ongId = o.id
  }
  let c = await una<{ id: string }>(req.sql, `select id from conversaciones where tutor_id = $1 and ${pymeId ? 'pyme_id' : 'ong_id'} = $2 for update`, [u.id, pymeId ?? ongId])
  if (!c) {
    c = { id: uid() }
    const t = now()
    await req.sql('insert into conversaciones (id, tutor_id, pyme_id, ong_id, creado_en, actualizado_en) values ($1, $2, $3, $4, $5, $5)', [c.id, u.id, pymeId, ongId, t])
  }
  await agregarMensaje(req.sql, c.id, 'tutor', u.id, d.texto)
  return { id: c.id }
})

on('GET', '/conversaciones', async req => {
  const u = await auth(req, 'tutor')
  return resumenes(req.sql, 'c.tutor_id = $1', [u.id], 'tutor')
})

on('GET', '/conversaciones/:id', async req => {
  const { c, lado } = await conversacionDe(req)
  const mensajes = await req.sql<MensajeChat>('select id, de, texto, creado_en from mensajes_chat where conversacion_id = $1 order by creado_en', [c.id])
  const leido = now()
  await req.sql(`update conversaciones set ${lado === 'tutor' ? 'leido_tutor_en' : 'leido_entidad_en'} = $2 where id = $1`, [c.id, leido])
  const leida: Fila = lado === 'tutor' ? { ...c, leido_tutor_en: leido } : { ...c, leido_entidad_en: leido }
  return { ...resumenChat(leida, c.entidad, c.tutor, mensajes, lado), lado, mensajes }
})

on('POST', '/conversaciones/:id/mensajes', async req => {
  const u = await auth(req)
  const d = parse(mensajeChatSchema, req.body)
  const { c, lado } = await conversacionDe(req, true)
  return agregarMensaje(req.sql, c.id, lado, u.id, d.texto)
})

on('GET', '/pymes/:id/conversaciones', async req => {
  const p = await miPyme(req, 'contactos')
  return resumenes(req.sql, 'c.pyme_id = $1', [p.id], 'entidad')
})

on('GET', '/ong/conversaciones', async req => {
  const o = await miOng(req)
  return resumenes(req.sql, 'c.ong_id = $1', [o.id], 'entidad')
})

// Para la exportación de datos personales (Ley 21.719): los mensajes de las conversaciones del tutor.
export const mensajesDelTutor = (sql: Sql, tutorId: string) => sql<Row>(`select coalesce(nullif(p.nombre_comercial, ''), o.nombre, 'Negocio') as con, m.de, m.texto, m.creado_en
  from conversaciones c join mensajes_chat m on m.conversacion_id = c.id left join pymes p on p.id = c.pyme_id left join ongs o on o.id = c.ong_id
  where c.tutor_id = $1 order by m.creado_en`, [tutorId])
