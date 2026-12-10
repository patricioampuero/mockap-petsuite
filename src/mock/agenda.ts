// Agenda de citas (mismas reglas que backend/api/agenda.ts y src/shared/agenda.ts).
import { z } from 'zod'
import type { Session } from '../shared/api'
import type { ModuloPyme, Rol } from '../shared/permissions'
import {
  AGENDA_NO_DISPONIBLE, agendaPermitida, ANTICIPACION_MIN, cancelarCitaSchema, CITA_NO_CAMBIA, CITA_NO_ENCONTRADA, correoCitaCanceladaPorTutor,
  correoCitaRespondida, correoCitaSolicitada, DEMASIADAS_CITAS, DIAS_AGENDA, DURACION_CITA, ESTADOS_ACTIVOS, MAX_CITAS_ACTIVAS, pedirCitaSchema,
  rechazarCitaSchema, TURNO_OCUPADO, type AgendaPublica, type CitaNegocio, type CitaTutor,
} from '../shared/agenda'
import { turnosDisponibles } from '../modules/directory/directory-hours'
import { db, now, uid, type CitaRow, type Miembro, type Pyme, type Usuario } from './db'
import { enviarCorreo } from './suite'

type Req = { params: Record<string, string>; query: URLSearchParams; body: unknown; session: Session | null }
type Ctx = {
  on: (method: string, path: string, h: (req: Req) => unknown) => void
  auth: (req: Req, ...roles: Rol[]) => Usuario
  parse: <T extends z.ZodType>(schema: T, body: unknown) => z.infer<T>
  fail: (status: number, message: string) => never
  permisosEnPyme: (u: Usuario, p: Pyme) => { permisos: ModuloPyme[]; miembro: Miembro | null } | null
}

const recibeReservas = (p: Pyme) => p.origen !== 'publica' && p.estado_verificacion === 'aprobada' && agendaPermitida(p.rubro) && !!p.agenda_activa
const activa = (c: CitaRow) => ESTADOS_ACTIVOS.includes(c.estado)
const porInicio = (a: CitaRow, b: CitaRow) => a.inicio.localeCompare(b.inicio) || a.creado_en.localeCompare(b.creado_en)
const correoDe = (id: string) => db.usuarios.find(u => u.id === id)?.correo ?? ''
const nombreMascota = (id: string) => db.mascotas.find(m => m.id === id)?.nombre ?? 'tu mascota'

function turnosLibres(p: Pyme) {
  const ocupados = new Set(db.citas.filter(c => c.pyme_id === p.id && activa(c)).map(c => c.inicio))
  return turnosDisponibles(p.horario, new Date(now()), { dias: DIAS_AGENDA, duracion: DURACION_CITA, anticipacionMin: ANTICIPACION_MIN, ocupados })
}

export function registerAgendaRoutes({ on, auth, parse, fail, permisosEnPyme }: Ctx) {
  /** Quien atiende la agenda: el dueño, o un integrante con Mensajes (contactos) o Pacientes. */
  const puedeAtender = (u: Usuario, p: Pyme) => { const permisos = permisosEnPyme(u, p)?.permisos ?? []; return permisos.includes('contactos') || permisos.includes('pacientes') }

  on('GET', '/pymes/:id/agenda', req => {
    const p = db.pymes.find(x => x.id === req.params.id)
    if (!p || p.origen === 'publica') return fail(404, 'Pyme no encontrada')
    const ok = recibeReservas(p)
    return { activa: ok, duracion: DURACION_CITA, turnos: ok ? turnosLibres(p) : [] } satisfies AgendaPublica
  })

  on('GET', '/pymes/:id/citas', req => {
    const u = auth(req, 'pyme', 'jefe_local', 'clinico')
    const p = db.pymes.find(x => x.id === req.params.id)
    if (!p) return fail(404, 'Pyme no encontrada')
    if (!puedeAtender(u, p)) return fail(403, 'Sin permiso')
    return db.citas.filter(c => c.pyme_id === p.id).sort(porInicio).map((c): CitaNegocio => {
      const m = db.mascotas.find(x => x.id === c.mascota_id)
      return { id: c.id, inicio: c.inicio, duracion_min: c.duracion_min, motivo: c.motivo, estado: c.estado, nota: c.nota, cancelada_por: c.cancelada_por, mascota: m?.nombre ?? '', especie: m?.especie ?? '', tutor: db.usuarios.find(x => x.id === c.tutor_id)?.nombre_visible ?? '', creado_en: c.creado_en }
    })
  })

  on('POST', '/citas', req => {
    const u = auth(req, 'tutor')
    const d = parse(pedirCitaSchema, req.body)
    const p = db.pymes.find(x => x.id === d.pyme_id)
    if (!p || p.origen === 'publica') return fail(404, 'Pyme no encontrada')
    const m = db.mascotas.find(x => x.id === d.mascota_id)
    if (!m) return fail(404, 'Mascota no encontrada')
    if (m.tutor_id !== u.id) return fail(403, 'Sin permiso')
    if (!recibeReservas(p)) return fail(422, AGENDA_NO_DISPONIBLE)
    if (db.citas.filter(c => c.tutor_id === u.id && c.pyme_id === p.id && activa(c) && c.inicio > now()).length >= MAX_CITAS_ACTIVAS) return fail(422, DEMASIADAS_CITAS)
    const inicio = new Date(d.inicio).toISOString()
    if (!turnosLibres(p).includes(inicio)) return fail(409, TURNO_OCUPADO)
    const c: CitaRow = { id: uid(), pyme_id: p.id, mascota_id: m.id, tutor_id: u.id, inicio, duracion_min: DURACION_CITA, motivo: d.motivo, estado: 'solicitada', nota: null, cancelada_por: null, creado_en: now() }
    db.citas.push(c)
    const correo = correoCitaSolicitada(p.nombre_comercial, m.nombre, inicio, d.motivo)
    enviarCorreo(correoDe(p.propietario_id), correo.asunto, correo.cuerpo, 'cita')
    return { id: c.id, inicio, estado: 'solicitada' as const }
  })

  on('GET', '/citas', req => {
    const u = auth(req, 'tutor')
    return db.citas.filter(c => c.tutor_id === u.id).sort(porInicio).map((c): CitaTutor => {
      const p = db.pymes.find(x => x.id === c.pyme_id)
      return { id: c.id, inicio: c.inicio, duracion_min: c.duracion_min, motivo: c.motivo, estado: c.estado, nota: c.nota, cancelada_por: c.cancelada_por, mascota_id: c.mascota_id, mascota: nombreMascota(c.mascota_id), pyme_id: c.pyme_id, negocio: p?.nombre_comercial ?? '', direccion: p?.direccion ?? null }
    })
  })

  /** La cita y desde qué lado la cambia quien llama. 404 si no es suya ni de su negocio. */
  const citaDe = (req: Req) => {
    const u = auth(req, 'tutor', 'pyme', 'jefe_local', 'clinico')
    const c = db.citas.find(x => x.id === req.params.id)
    if (!c) return fail(404, CITA_NO_ENCONTRADA)
    const p = db.pymes.find(x => x.id === c.pyme_id)!
    const lado = u.rol === 'tutor' ? (c.tutor_id === u.id ? 'tutor' as const : null) : puedeAtender(u, p) ? 'negocio' as const : null
    if (!lado) return fail(404, CITA_NO_ENCONTRADA)
    return { c, p, lado }
  }
  const avisarTutor = (c: CitaRow, p: Pyme, estado: 'confirmada' | 'rechazada' | 'cancelada', nota?: string | null) => {
    const t = db.usuarios.find(x => x.id === c.tutor_id)!
    const correo = correoCitaRespondida(t.nombre_visible, p.nombre_comercial, nombreMascota(c.mascota_id), c.inicio, estado, nota)
    enviarCorreo(t.correo, correo.asunto, correo.cuerpo, 'cita')
  }

  on('POST', '/citas/:id/confirmar', req => {
    const { c, p, lado } = citaDe(req)
    if (lado !== 'negocio') return fail(403, 'Sin permiso')
    if (c.estado !== 'solicitada' || c.inicio <= now()) return fail(422, CITA_NO_CAMBIA)
    c.estado = 'confirmada'
    avisarTutor(c, p, 'confirmada')
    return { id: c.id, estado: 'confirmada' as const }
  })

  on('POST', '/citas/:id/rechazar', req => {
    const { c, p, lado } = citaDe(req)
    if (lado !== 'negocio') return fail(403, 'Sin permiso')
    const d = parse(rechazarCitaSchema, req.body)
    if (c.estado !== 'solicitada') return fail(422, CITA_NO_CAMBIA)
    Object.assign(c, { estado: 'rechazada', nota: d.motivo })
    avisarTutor(c, p, 'rechazada', d.motivo)
    return { id: c.id, estado: 'rechazada' as const }
  })

  // Cualquiera de los dos lados cancela una hora pendiente o confirmada que aún no llega; se avisa al otro.
  on('POST', '/citas/:id/cancelar', req => {
    const { c, p, lado } = citaDe(req)
    const d = parse(cancelarCitaSchema, req.body ?? {})
    if (!activa(c) || c.inicio <= now()) return fail(422, CITA_NO_CAMBIA)
    Object.assign(c, { estado: 'cancelada', cancelada_por: lado, nota: d.motivo || null })
    if (lado === 'negocio') avisarTutor(c, p, 'cancelada', d.motivo)
    else {
      const correo = correoCitaCanceladaPorTutor(p.nombre_comercial, nombreMascota(c.mascota_id), c.inicio, d.motivo)
      enviarCorreo(correoDe(p.propietario_id), correo.asunto, correo.cuerpo, 'cita')
    }
    return { id: c.id, estado: 'cancelada' as const }
  })
}
