// Herramientas de la clínica sobre la Ficha Única: peso, próxima vacuna y recordatorio al tutor.
// Lo comparten el mock, el API y el frontend, así ambos backends calculan y escriben lo mismo.
import { z } from 'zod'
import type { FichaDatos } from './api'

/** Peso en kilos de una atención: de 50 g (un hámster) a 200 kg (un caballo pequeño o un perro gigante con margen). */
export const pesoKgSchema = z.number({ error: 'El peso debe ser un número' }).min(0.05, 'El peso mínimo es 0,05 kg').max(200, 'El peso máximo es 200 kg')
export const PESO_SOLO_ATENCION = 'El peso se registra en una atención'

/** Días que avisa la clínica antes de que venza una vacuna. */
export const DIAS_RECORDATORIO = 30

export type PuntoPeso = { fecha: string; peso_kg: number; clinica?: string }

/** Pesos registrados en atenciones vigentes (no anuladas), del más antiguo al más reciente. */
export const pesosDe = (f: Pick<FichaDatos, 'atenciones'>): PuntoPeso[] => f.atenciones
  .filter(a => typeof a.peso_kg === 'number' && !a.anulado && a.fecha)
  .map(a => ({ fecha: a.fecha, peso_kg: a.peso_kg!, ...(a.clinica ? { clinica: a.clinica } : {}) }))
  .sort((a, b) => a.fecha.localeCompare(b.fecha))

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

/**
 * La próxima dosis pendiente: de cada vacuna (por nombre) cuenta solo la dosis más reciente no anulada,
 * porque una dosis nueva reemplaza la fecha de la anterior. Devuelve la que vence primero, o null.
 */
export function proximaVacuna(f: Pick<FichaDatos, 'vacunas'>): { nombre: string; fecha: string } | null {
  const ultima = new Map<string, FichaDatos['vacunas'][number]>()
  for (const v of f.vacunas) {
    if (v.anulado || !v.nombre) continue
    const clave = normal(v.nombre), previa = ultima.get(clave)
    if (!previa || v.fecha >= previa.fecha) ultima.set(clave, v)
  }
  const pendientes = [...ultima.values()].filter(v => v.proxima).sort((a, b) => a.proxima!.localeCompare(b.proxima!))
  return pendientes[0] ? { nombre: pendientes[0].nombre, fecha: pendientes[0].proxima! } : null
}

export const hoyIso = () => new Date().toISOString().slice(0, 10)

/** Días desde hoy hasta la fecha (negativo si ya pasó). */
export const diasHasta = (fecha: string, hoy = hoyIso()) => Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86_400_000)

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const fechaLarga = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}` }

export const SIN_VACUNA_POR_VENCER = `No hay vacunas que venzan en los próximos ${DIAS_RECORDATORIO} días`

/** Correo de la clínica al tutor: solo la mascota, la vacuna y la fecha. Nunca el resto del historial. */
export function correoRecordatorioVacuna(tutor: string, mascota: string, clinica: string, vacuna: { nombre: string; fecha: string }, base: string, hoy = hoyIso()) {
  const vencida = diasHasta(vacuna.fecha, hoy) < 0
  return {
    asunto: `Recordatorio: vacuna ${vacuna.nombre} de ${mascota}`,
    cuerpo: `Hola, ${tutor}:\n\n${clinica} te recuerda que la vacuna ${vacuna.nombre} de ${mascota} ${vencida ? 'venció el' : 'vence el'} ${fechaLarga(vacuna.fecha)}.\n\n`
      + `Puedes escribirle a la clínica desde PetSuite, en Mensajes, para agendar la dosis: ${base}\n\nEquipo PetSuite`,
  }
}
