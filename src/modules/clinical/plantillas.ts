// Plantillas para los registros clínicos más comunes: llenan el formulario y la clínica ajusta lo que necesite.
// El nombre de las vacunas es el mismo que usa el recordatorio para agrupar las dosis de cada una.
export type TipoRegistro = 'atencion' | 'vacuna' | 'tratamiento'
export type Plantilla = { id: string; tipo: TipoRegistro; titulo: string; notas: string; mesesProxima?: number }

export const PLANTILLAS: Plantilla[] = [
  { id: 'control-sano', tipo: 'atencion', titulo: 'Control sano', notas: 'Examen físico general sin hallazgos.' },
  { id: 'digestiva', tipo: 'atencion', titulo: 'Consulta por vómitos o diarrea', notas: 'Dieta blanda por 48 horas. Volver si persiste.' },
  { id: 'piel', tipo: 'atencion', titulo: 'Consulta dermatológica', notas: 'Picazón y enrojecimiento. Control en 15 días.' },
  { id: 'octuple', tipo: 'vacuna', titulo: 'Óctuple', notas: 'Refuerzo anual.', mesesProxima: 12 },
  { id: 'antirrabica', tipo: 'vacuna', titulo: 'Antirrábica', notas: 'Refuerzo anual.', mesesProxima: 12 },
  { id: 'triple-felina', tipo: 'vacuna', titulo: 'Triple felina', notas: 'Refuerzo anual.', mesesProxima: 12 },
  { id: 'desparasitacion', tipo: 'tratamiento', titulo: 'Desparasitación interna', notas: 'Repetir en 3 meses.' },
  { id: 'antibiotico', tipo: 'tratamiento', titulo: 'Antibiótico por 7 días', notas: 'Cada 12 horas, con comida.' },
]

/** La fecha más los meses indicados (aaaa-mm-dd), para proponer la próxima dosis. */
export function sumarMeses(fecha: string, meses: number) {
  const [a, m, d] = fecha.split('-').map(Number)
  const r = new Date(Date.UTC(a, m - 1 + meses, 1))
  const ultimo = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate()
  r.setUTCDate(Math.min(d, ultimo))
  return r.toISOString().slice(0, 10)
}
