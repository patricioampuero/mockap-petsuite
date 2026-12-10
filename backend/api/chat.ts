// Chat entre un tutor y un negocio, una ONG o quien encontró su mascota (reglas en src/shared/chat.ts, iguales a
// las del mock). Del lado del negocio responde quien tenga el módulo «contactos» (el dueño y el equipo con ese
// permiso); del lado de la ONG, su dueña; quien encontró la mascota no tiene cuenta y entra con un enlace privado.
// Abrir una conversación la marca como leída para ese lado.
import { auth, baseApp, enviarCorreo, type Usuario } from './auth'
import { agregarMensaje, huellaSecreto, nuevoSecreto } from './chat-base'
import { fail, idDe, now, on, parse, uid, una, type Req } from './core'
import type { Row, Sql } from './db'
import { miPyme, permisosEnPyme, PYME, type Pyme } from './negocio'
import { miOng } from './adopcion'
import { CONSULTAS_NO_DISPONIBLES } from '../../src/shared/fichas'
import { MENSAJE_QUITADO } from '../../src/shared/moderacion'
import {
  avisoPermitido, CHAT_CERRADO, CHAT_NO_DISPONIBLE, chatVigente, CONVERSACION_NO_ENCONTRADA, correoMensajeHallador, correoRespuestaTutor,
  enlaceChatHallazgo, etiquetaEntidad, mensajeChatSchema, NEGOCIO_NO_DISPONIBLE, nuevaConversacionSchema, ONG_NO_DISPONIBLE, porActividad, resumenChat,
  SECRETO_CHAT, SOLO_HALLAZGOS, type ChatHallazgo, type LadoChat, type MensajeChat,
} from '../../src/shared/chat'

type Fila = {
  id: string; tutor_id: string; pyme_id: string | null; ong_id: string | null; mascota_id: string | null; actualizado_en: string
  leido_tutor_en: string | null; leido_entidad_en: string | null; cerrado_en: string | null
  hallador_contacto: string | null; hallador_correo: string | null; aviso_hallador_en: string | null; aviso_tutor_en: string | null
  negocio: string | null; ong: string | null; hallador: string | null; mascota: string | null; mascota_foto: string | null
  tutor: string; tutor_correo: string; tutor_estado: string
}
const SELECCION = `select c.id, c.tutor_id, c.pyme_id, c.ong_id, c.mascota_id, c.actualizado_en, c.leido_tutor_en, c.leido_entidad_en, c.cerrado_en,
    c.hallador_contacto, c.hallador_correo, c.aviso_hallador_en, c.aviso_tutor_en,
    p.nombre_comercial as negocio, o.nombre as ong, c.hallador_nombre as hallador, m.nombre as mascota, m.foto_url as mascota_foto,
    t.nombre_visible as tutor, t.correo as tutor_correo, t.estado as tutor_estado
  from conversaciones c left join pymes p on p.id = c.pyme_id left join ongs o on o.id = c.ong_id left join mascotas m on m.id = c.mascota_id
  join usuarios t on t.id = c.tutor_id`
// Un mensaje que moderación quitó se ve como un aviso, con el texto original guardado solo para el administrador.
const TEXTO_VISIBLE = `case when oculto_en is null then texto else '${MENSAJE_QUITADO}' end as texto`
const QUITADO = '(oculto_en is not null) as oculto'
const OCULTO_HALLADOR = '[mensaje y enlace enviados solo a quien encontró la mascota]'

/** De qué lado de la conversación está el usuario, o null si no participa. Quien encontró una mascota no tiene cuenta. */
export async function ladoDe(sql: Sql, u: Usuario, c: Pick<Fila, 'tutor_id' | 'pyme_id' | 'ong_id'>): Promise<LadoChat | null> {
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
  const mensajes = await sql<MensajeChat & { conversacion_id: string }>(`select id, conversacion_id, de, ${TEXTO_VISIBLE}, creado_en, ${QUITADO} from mensajes_chat where conversacion_id = any($1::uuid[]) order by creado_en`, [filas.map(f => f.id)])
  return filas.map(f => resumenChat(f, etiquetaEntidad(f), f.tutor, mensajes.filter(m => m.conversacion_id === f.id), lado)).sort(porActividad)
}

/** Correo que no debe deshacer el mensaje si falla: va en un punto de guardado y solo se anota en el registro. */
async function avisar(sql: Sql, nombre: string, enviar: () => Promise<void>) {
  await sql(`savepoint ${nombre}`)
  try {
    await enviar()
    await sql(`release savepoint ${nombre}`)
  } catch (error) {
    await sql(`rollback to savepoint ${nombre}`)
    console.error('No se pudo registrar el aviso del chat:', error)
  }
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
  const mensajes = await req.sql<MensajeChat>(`select id, de, ${TEXTO_VISIBLE}, creado_en, ${QUITADO} from mensajes_chat where conversacion_id = $1 order by creado_en`, [c.id])
  const leido = now()
  await req.sql(`update conversaciones set ${lado === 'tutor' ? 'leido_tutor_en' : 'leido_entidad_en'} = $2 where id = $1`, [c.id, leido])
  const leida: Fila = lado === 'tutor' ? { ...c, leido_tutor_en: leido } : { ...c, leido_entidad_en: leido }
  return {
    ...resumenChat(leida, etiquetaEntidad(c), c.tutor, mensajes, lado), lado, mensajes,
    visto_en: lado === 'tutor' ? c.leido_entidad_en : c.leido_tutor_en,
    mascota: c.mascota_id ? c.mascota : null, contacto: c.mascota_id ? c.hallador_contacto : null,
  }
})

on('POST', '/conversaciones/:id/mensajes', async req => {
  const u = await auth(req)
  const d = parse(mensajeChatSchema, req.body)
  const { c, lado } = await conversacionDe(req, true)
  if (c.cerrado_en) return fail(409, CHAT_CERRADO)
  const m = await agregarMensaje(req.sql, c.id, lado, u.id, d.texto)
  // Quien encontró la mascota y dejó su correo recibe la respuesta con un enlace nuevo al chat.
  if (c.mascota_id && c.hallador_correo && avisoPermitido(c.aviso_hallador_en)) {
    const correo = c.hallador_correo
    await avisar(req.sql, 'aviso_hallador', async () => {
      const aviso = correoRespuestaTutor(c.mascota ?? 'tu mascota', d.texto, enlaceChatHallazgo(baseApp(), await nuevoSecreto(req.sql, c.id)))
      await enviarCorreo(req.sql, correo, aviso.asunto, aviso.cuerpo, 'aviso_qr', aviso.privado, { obligatorio: false, oculto: OCULTO_HALLADOR })
      await req.sql('update conversaciones set aviso_hallador_en = $2 where id = $1', [c.id, now()])
    })
  }
  return m
})

// El tutor cierra el chat con quien encontró su mascota (por ejemplo, cuando ya la recuperó): el enlace sigue
// mostrando la conversación, pero nadie puede escribir más.
on('POST', '/conversaciones/:id/cerrar', async req => {
  const { c, lado } = await conversacionDe(req, true)
  if (!c.mascota_id || lado !== 'tutor') return fail(422, SOLO_HALLAZGOS)
  if (!c.cerrado_en) await req.sql('update conversaciones set cerrado_en = $2 where id = $1', [c.id, now()])
  return { ok: true }
})

on('GET', '/pymes/:id/conversaciones', async req => {
  const p = await miPyme(req, 'contactos')
  return resumenes(req.sql, 'c.pyme_id = $1', [p.id], 'entidad')
})

on('GET', '/ong/conversaciones', async req => {
  const o = await miOng(req)
  return resumenes(req.sql, 'c.ong_id = $1', [o.id], 'entidad')
})

// ---------- Quien encontró la mascota (sin cuenta, con su enlace privado) ----------
async function chatDeSecreto(req: Req, bloquear = false) {
  const secreto = req.params.secreto
  if (!SECRETO_CHAT.test(secreto)) return fail(404, CHAT_NO_DISPONIBLE)
  const c = await una<Fila>(req.sql, `${SELECCION} join secretos_chat s on s.conversacion_id = c.id where s.secreto_hash = decode($1, 'hex')${bloquear ? ' for update of c' : ''}`, [huellaSecreto(secreto)])
  if (!c || !c.mascota_id || !chatVigente(c.actualizado_en)) return fail(404, CHAT_NO_DISPONIBLE)
  return c
}

// Lista blanca: la mascota, si está cerrado, hasta cuándo leyó el tutor y los mensajes. Nada del tutor ni ids internos.
on('GET', '/qr-chat/:secreto', async req => {
  const c = await chatDeSecreto(req)
  const mensajes = await req.sql<ChatHallazgo['mensajes'][number]>('select de, texto, creado_en from mensajes_chat where conversacion_id = $1 order by creado_en', [c.id])
  await req.sql('update conversaciones set leido_entidad_en = $2 where id = $1', [c.id, now()])
  return { mascota: { nombre: c.mascota ?? '', foto_url: c.mascota_foto }, cerrado: !!c.cerrado_en, visto_en: c.leido_tutor_en, mensajes } satisfies ChatHallazgo
})

on('POST', '/qr-chat/:secreto/mensajes', async req => {
  const d = parse(mensajeChatSchema, req.body)
  const c = await chatDeSecreto(req, true)
  if (c.cerrado_en) return fail(409, CHAT_CERRADO)
  const m = await agregarMensaje(req.sql, c.id, 'entidad', null, d.texto)
  if (c.tutor_estado === 'activo' && avisoPermitido(c.aviso_tutor_en)) {
    await avisar(req.sql, 'aviso_tutor', async () => {
      const aviso = correoMensajeHallador(c.tutor, c.mascota ?? 'tu mascota', baseApp())
      await enviarCorreo(req.sql, c.tutor_correo, aviso.asunto, aviso.cuerpo, 'aviso_qr', undefined, { obligatorio: false })
      await req.sql('update conversaciones set aviso_tutor_en = $2 where id = $1', [c.id, now()])
    })
  }
  return { de: m.de, texto: m.texto, creado_en: m.creado_en }
})

// Para la exportación de datos personales (Ley 21.719): los mensajes de las conversaciones del tutor.
export const mensajesDelTutor = async (sql: Sql, tutorId: string) => (await sql<Row & { negocio: string | null; ong: string | null; hallador: string | null; mascota: string | null }>(
  `select p.nombre_comercial as negocio, o.nombre as ong, c.hallador_nombre as hallador, ma.nombre as mascota, m.de, m.texto, m.creado_en
  from conversaciones c join mensajes_chat m on m.conversacion_id = c.id left join pymes p on p.id = c.pyme_id left join ongs o on o.id = c.ong_id
  left join mascotas ma on ma.id = c.mascota_id
  where c.tutor_id = $1 order by m.creado_en`, [tutorId])).map(f => ({ con: etiquetaEntidad(f), de: f.de, texto: f.texto, creado_en: f.creado_en }))
