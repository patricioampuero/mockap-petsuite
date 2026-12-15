// Agenda de citas (mismas reglas que src/mock/agenda.ts y src/shared/agenda.ts).
// Los turnos libres salen del horario semanal del negocio; un índice único impide reservar dos veces el mismo turno.
import {
  AGENDA_NO_DISPONIBLE, agendaPermitida, ANTICIPACION_MIN, cancelarCitaSchema, CITA_NO_CAMBIA, CITA_NO_ENCONTRADA, correoCitaCanceladaPorTutor,
  correoCitaRespondida, correoCitaSolicitada, DEMASIADAS_CITAS, DIAS_AGENDA, DURACION_CITA, MAX_CITAS_ACTIVAS, pedirCitaSchema, rechazarCitaSchema,
  TURNO_OCUPADO, type AgendaPublica, type CitaNegocio, type CitaTutor, type EstadoCita,
} from '../../src/shared/agenda'
import { turnosDisponibles } from '../../src/modules/directory/directory-hours'
import { auth, correoDe, enviarCorreo, type Usuario } from './auth'
import { fail, idDe, now, on, parse, uid, una, type Req } from './core'
import type { Sql } from './db'
import { permisosEnPyme, pymePorId, type Pyme } from './negocio'

type Cita = { id: string; pyme_id: string; mascota_id: string; tutor_id: string; inicio: string; estado: EstadoCita; motivo: string }
const iso = (v: string | Date) => new Date(v).toISOString()
const recibeReservas = (p: Pyme) => p.origen !== 'publica' && p.estado_verificacion === 'aprobada' && agendaPermitida(p.rubro) && !!p.agenda_activa

async function turnosLibres(sql: Sql, p: Pyme) {
  const ocupados = await sql<{ inicio: string }>("select inicio from citas where pyme_id = $1 and estado in ('solicitada', 'confirmada') and inicio >= $2", [p.id, now()])
  return turnosDisponibles(p.horario, new Date(now()), { dias: DIAS_AGENDA, duracion: DURACION_CITA, anticipacionMin: ANTICIPACION_MIN, ocupados: new Set(ocupados.map(o => iso(o.inicio))) })
}

/** Quien atiende la agenda: el dueño, o un integrante con Mensajes (contactos) o Pacientes. */
async function puedeAtender(sql: Sql, u: Usuario, p: Pyme) {
  const permisos = (await permisosEnPyme(sql, u, p))?.permisos ?? []
  return permisos.includes('contactos') || permisos.includes('pacientes')
}

// Turnos libres: públicos, como el horario. Sin datos de quién reservó.
on('GET', '/pymes/:id/agenda', async req => {
  const p = await pymePorId(req.sql, req.params.id)
  if (!p || p.origen === 'publica') return fail(404, 'Pyme no encontrada')
  const activa = recibeReservas(p)
  return { activa, duracion: DURACION_CITA, turnos: activa ? await turnosLibres(req.sql, p) : [] } satisfies AgendaPublica
})

on('GET', '/pymes/:id/citas', async req => {
  const u = await auth(req, 'pyme', 'jefe_local', 'clinico')
  const p = await pymePorId(req.sql, req.params.id)
  if (!p) return fail(404, 'Pyme no encontrada')
  if (!(await puedeAtender(req.sql, u, p))) return fail(403, 'Sin permiso')
  return req.sql<CitaNegocio>(`select c.id, c.inicio, c.duracion_min, c.motivo, c.estado, c.nota, c.cancelada_por, m.nombre as mascota, m.especie, t.nombre_visible as tutor, c.creado_en
    from citas c join mascotas m on m.id = c.mascota_id join usuarios t on t.id = c.tutor_id where c.pyme_id = $1 order by c.inicio, c.creado_en`, [p.id])
})

on('POST', '/citas', async req => {
  const u = await auth(req, 'tutor')
  const d = parse(pedirCitaSchema, req.body)
  const p = await pymePorId(req.sql, d.pyme_id)
  if (!p || p.origen === 'publica') return fail(404, 'Pyme no encontrada')
  const m = await una<{ id: string; tutor_id: string; nombre: string }>(req.sql, 'select id, tutor_id, nombre from mascotas where id = $1', [idDe(d.mascota_id)])
  if (!m) return fail(404, 'Mascota no encontrada')
  if (m.tutor_id !== u.id) return fail(403, 'Sin permiso')
  if (!recibeReservas(p)) return fail(422, AGENDA_NO_DISPONIBLE)
  const [{ n }] = await req.sql<{ n: number }>("select count(*)::int as n from citas where tutor_id = $1 and pyme_id = $2 and estado in ('solicitada', 'confirmada') and inicio > $3", [u.id, p.id, now()])
  if (n >= MAX_CITAS_ACTIVAS) return fail(422, DEMASIADAS_CITAS)
  const inicio = iso(d.inicio)
  // Se bloquea el negocio para que dos solicitudes simultáneas no tomen el mismo turno.
  await req.sql('select id from pymes where id = $1 for update', [p.id])
  if (!(await turnosLibres(req.sql, p)).includes(inicio)) return fail(409, TURNO_OCUPADO)
  const id = uid()
  await req.sql(`insert into citas (id, pyme_id, mascota_id, tutor_id, inicio, duracion_min, motivo, estado, creado_en) values ($1, $2, $3, $4, $5, $6, $7, 'solicitada', $8)`,
    [id, p.id, m.id, u.id, inicio, DURACION_CITA, d.motivo, now()])
  const c = correoCitaSolicitada(p.nombre_comercial, m.nombre, inicio, d.motivo)
  await enviarCorreo(req.sql, await correoDe(req.sql, p.propietario_id), c.asunto, c.cuerpo, 'cita')
  return { id, inicio, estado: 'solicitada' as const }
})

on('GET', '/citas', async req => {
  const u = await auth(req, 'tutor')
  return req.sql<CitaTutor>(`select c.id, c.inicio, c.duracion_min, c.motivo, c.estado, c.nota, c.cancelada_por, c.mascota_id, m.nombre as mascota, c.pyme_id, p.nombre_comercial as negocio, p.direccion
    from citas c join mascotas m on m.id = c.mascota_id join pymes p on p.id = c.pyme_id where c.tutor_id = $1 order by c.inicio, c.creado_en`, [u.id])
})

/** La cita y desde qué lado la cambia quien llama. 404 si no es suya ni de su negocio. */
async function citaDe(req: Req) {
  const u = await auth(req, 'tutor', 'pyme', 'jefe_local', 'clinico')
  const c = await una<Cita>(req.sql, 'select id, pyme_id, mascota_id, tutor_id, inicio, estado, motivo from citas where id = $1 for update', [idDe(req.params.id)])
  if (!c) return fail(404, CITA_NO_ENCONTRADA)
  const p = (await pymePorId(req.sql, c.pyme_id))!
  const lado = u.rol === 'tutor' ? (c.tutor_id === u.id ? 'tutor' : null) : (await puedeAtender(req.sql, u, p)) ? 'negocio' : null
  if (!lado) return fail(404, CITA_NO_ENCONTRADA)
  return { c, p, lado, inicio: iso(c.inicio) }
}

async function avisarTutor(sql: Sql, c: Cita, p: Pyme, inicio: string, estado: 'confirmada' | 'rechazada' | 'cancelada', nota?: string | null) {
  const t = await una<{ nombre_visible: string; correo: string }>(sql, 'select nombre_visible, correo from usuarios where id = $1', [c.tutor_id])
  const m = await una<{ nombre: string }>(sql, 'select nombre from mascotas where id = $1', [c.mascota_id])
  const correo = correoCitaRespondida(t!.nombre_visible, p.nombre_comercial, m!.nombre, inicio, estado, nota)
  await enviarCorreo(sql, t!.correo, correo.asunto, correo.cuerpo, 'cita')
}

on('POST', '/citas/:id/confirmar', async req => {
  const { c, p, lado, inicio } = await citaDe(req)
  if (lado !== 'negocio') return fail(403, 'Sin permiso')
  if (c.estado !== 'solicitada' || inicio <= now()) return fail(422, CITA_NO_CAMBIA)
  await req.sql("update citas set estado = 'confirmada' where id = $1", [c.id])
  await avisarTutor(req.sql, c, p, inicio, 'confirmada')
  return { id: c.id, estado: 'confirmada' as const }
})

on('POST', '/citas/:id/rechazar', async req => {
  const { c, p, lado, inicio } = await citaDe(req)
  if (lado !== 'negocio') return fail(403, 'Sin permiso')
  const d = parse(rechazarCitaSchema, req.body)
  if (c.estado !== 'solicitada') return fail(422, CITA_NO_CAMBIA)
  await req.sql("update citas set estado = 'rechazada', nota = $2 where id = $1", [c.id, d.motivo])
  await avisarTutor(req.sql, c, p, inicio, 'rechazada', d.motivo)
  return { id: c.id, estado: 'rechazada' as const }
})

// Cualquiera de los dos lados cancela una hora pendiente o confirmada que aún no llega; se avisa al otro.
on('POST', '/citas/:id/cancelar', async req => {
  const { c, p, lado, inicio } = await citaDe(req)
  const d = parse(cancelarCitaSchema, req.body ?? {})
  if (!(c.estado === 'solicitada' || c.estado === 'confirmada') || inicio <= now()) return fail(422, CITA_NO_CAMBIA)
  await req.sql("update citas set estado = 'cancelada', cancelada_por = $2, nota = $3 where id = $1", [c.id, lado, d.motivo || null])
  if (lado === 'negocio') await avisarTutor(req.sql, c, p, inicio, 'cancelada', d.motivo)
  else {
    const m = await una<{ nombre: string }>(req.sql, 'select nombre from mascotas where id = $1', [c.mascota_id])
    const correo = correoCitaCanceladaPorTutor(p.nombre_comercial, m!.nombre, inicio, d.motivo)
    await enviarCorreo(req.sql, await correoDe(req.sql, p.propietario_id), correo.asunto, correo.cuerpo, 'cita')
  }
  return { id: c.id, estado: 'cancelada' as const }
})
