// Agenda de citas: reglas, mensajes y correos compartidos por el mock, el API y la interfaz.
// El tutor pide una hora en un turno libre; el negocio la confirma o la rechaza; ambos pueden cancelarla.
import { z } from 'zod'
import { enChile } from '../modules/directory/directory-hours'

/** Rubros que atienden con hora: los demás no muestran la agenda. */
export const AGENDA_RUBROS = ['veterinaria', 'peluqueria'] as const
export const agendaPermitida = (rubro: string) => (AGENDA_RUBROS as readonly string[]).includes(rubro)
export const DURACION_CITA = 30
export const DIAS_AGENDA = 14
/** Una hora pedida con al menos 60 minutos de anticipación, para que el negocio alcance a verla. */
export const ANTICIPACION_MIN = 60
export const MAX_CITAS_ACTIVAS = 3

export const ESTADOS_CITA = ['solicitada', 'confirmada', 'rechazada', 'cancelada'] as const
export type EstadoCita = typeof ESTADOS_CITA[number]
export const ETIQUETA_ESTADO_CITA: Record<EstadoCita, string> = { solicitada: 'Por confirmar', confirmada: 'Confirmada', rechazada: 'Rechazada', cancelada: 'Cancelada' }
/** Estados que ocupan el turno. */
export const ESTADOS_ACTIVOS: readonly EstadoCita[] = ['solicitada', 'confirmada']

export const AGENDA_NO_DISPONIBLE = 'Este negocio no recibe reservas por PetSuite'
export const TURNO_OCUPADO = 'Ese horario ya no está disponible. Elige otro.'
export const CITA_NO_ENCONTRADA = 'Cita no encontrada'
export const CITA_NO_CAMBIA = 'Esta cita ya no se puede cambiar'
export const DEMASIADAS_CITAS = `Ya tienes ${MAX_CITAS_ACTIVAS} horas pendientes con este negocio`

export const pedirCitaSchema = z.object({
  pyme_id: z.string().min(1).max(60),
  mascota_id: z.string().min(1).max(60),
  inicio: z.string().max(40).refine(v => !Number.isNaN(Date.parse(v)), 'Elige un horario'),
  motivo: z.string().trim().min(3, 'Cuéntale al negocio el motivo (mínimo 3 caracteres)').max(200),
})
export const rechazarCitaSchema = z.object({ motivo: z.string().trim().min(5, 'Explica el motivo al tutor (mínimo 5 caracteres)').max(200) })
export const cancelarCitaSchema = z.object({ motivo: z.string().trim().max(200).optional() })

export type AgendaPublica = { activa: boolean; duracion: number; turnos: string[] }
/** Cita vista por el tutor. */
export type CitaTutor = {
  id: string; inicio: string; duracion_min: number; motivo: string; estado: EstadoCita; nota: string | null; cancelada_por: 'tutor' | 'negocio' | null
  mascota_id: string; mascota: string; pyme_id: string; negocio: string; direccion: string | null
}
/** Cita vista por el negocio: el nombre del tutor y de la mascota, sin su correo ni su teléfono. */
export type CitaNegocio = {
  id: string; inicio: string; duracion_min: number; motivo: string; estado: EstadoCita; nota: string | null; cancelada_por: 'tutor' | 'negocio' | null
  mascota: string; especie: string; tutor: string; creado_en: string
}

/** «viernes 23-10-2026 a las 10:30», en hora de Chile. */
export const cuandoCita = (iso: string) => { const c = enChile(iso); const [a, m, d] = c.fecha.split('-'); return `${c.diaSemana} ${d}-${m}-${a} a las ${c.hora}` }

export function correoCitaSolicitada(negocio: string, mascota: string, inicio: string, motivo: string) {
  return { asunto: `Nueva solicitud de hora: ${mascota}`, cuerpo: `Hola:\n\n${negocio} recibió una solicitud de hora para ${mascota} el ${cuandoCita(inicio)}.\nMotivo: ${motivo}\n\nConfírmala o recházala en PetSuite, en Agenda.\n\nEquipo PetSuite` }
}
export function correoCitaRespondida(tutor: string, negocio: string, mascota: string, inicio: string, estado: 'confirmada' | 'rechazada' | 'cancelada', nota?: string | null) {
  const que = estado === 'confirmada' ? 'confirmó' : estado === 'rechazada' ? 'no pudo confirmar' : 'canceló'
  return {
    asunto: `${negocio} ${que} la hora de ${mascota}`,
    cuerpo: `Hola, ${tutor}:\n\n${negocio} ${que} la hora de ${mascota} del ${cuandoCita(inicio)}.${nota ? `\nMotivo: ${nota}` : ''}\n\n`
      + `${estado === 'confirmada' ? 'Si no puedes asistir, cancélala en PetSuite, en Mis citas.' : 'Puedes pedir otra hora desde el perfil del negocio en PetSuite.'}\n\nEquipo PetSuite`,
  }
}
export function correoCitaCanceladaPorTutor(negocio: string, mascota: string, inicio: string, nota?: string | null) {
  return { asunto: `Hora cancelada: ${mascota}`, cuerpo: `Hola:\n\nEl tutor de ${mascota} canceló su hora en ${negocio} del ${cuandoCita(inicio)}.${nota ? `\nMotivo: ${nota}` : ''}\n\nEl turno quedó libre en la agenda.\n\nEquipo PetSuite` }
}
