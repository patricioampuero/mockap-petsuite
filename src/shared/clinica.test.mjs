import test from 'node:test'
import assert from 'node:assert/strict'
import { correoRecordatorioVacuna, diasHasta, pesoKgSchema, pesosDe, proximaVacuna } from './clinica.ts'

test('próxima vacuna: cuenta solo la última dosis de cada vacuna y omite las anuladas', () => {
  const vacunas = [
    { nombre: 'Óctuple', fecha: '2025-12-01', proxima: '2026-12-01' },
    { nombre: 'octuple ', fecha: '2026-11-30', proxima: '2027-11-30' },
    { nombre: 'Antirrábica', fecha: '2026-03-14', proxima: '2027-03-14' },
    { nombre: 'Leptospira', fecha: '2026-06-01', proxima: '2026-12-20', anulado: { motivo: 'Error', en: '2026-06-02' } },
    { nombre: 'Tos de las perreras', fecha: '2026-01-01' },
  ]
  assert.deepEqual(proximaVacuna({ vacunas }), { nombre: 'Antirrábica', fecha: '2027-03-14' })
  assert.equal(proximaVacuna({ vacunas: [] }), null)
  // Si la dosis más reciente no tiene próxima fecha, esa vacuna no queda pendiente.
  assert.equal(proximaVacuna({ vacunas: [{ nombre: 'Óctuple', fecha: '2025-01-01', proxima: '2026-01-01' }, { nombre: 'Óctuple', fecha: '2026-01-01' }] }), null)
})

test('días hasta una fecha, en ambos sentidos', () => {
  assert.equal(diasHasta('2026-12-22', '2026-12-10'), 12)
  assert.equal(diasHasta('2026-12-01', '2026-12-10'), -9)
  assert.equal(diasHasta('2027-03-14', '2026-03-14'), 365)
})

test('pesos: solo atenciones vigentes con peso, ordenadas por fecha', () => {
  const atenciones = [
    { fecha: '2026-05-10', motivo: 'Control', peso_kg: 28.3, clinica: 'Sur' },
    { fecha: '2025-11-12', motivo: 'Control', peso_kg: 27.4 },
    { fecha: '2026-02-20', motivo: 'Baño' },
    { fecha: '2026-03-01', motivo: 'Mal registrado', peso_kg: 99, anulado: { motivo: 'Error', en: '2026-03-02' } },
  ]
  assert.deepEqual(pesosDe({ atenciones }), [{ fecha: '2025-11-12', peso_kg: 27.4 }, { fecha: '2026-05-10', peso_kg: 28.3, clinica: 'Sur' }])
  assert.equal(pesoKgSchema.safeParse(0.05).success, true)
  assert.equal(pesoKgSchema.safeParse(0).success, false)
  assert.equal(pesoKgSchema.safeParse(201).success, false)
})

test('el recordatorio dice solo la mascota, la vacuna y la fecha', () => {
  const c = correoRecordatorioVacuna('Ana', 'Luna', 'Clínica Sur', { nombre: 'Óctuple', fecha: '2026-12-22' }, 'https://petsuite.space/', '2026-12-10')
  assert.equal(c.asunto, 'Recordatorio: vacuna Óctuple de Luna')
  assert.match(c.cuerpo, /Clínica Sur te recuerda que la vacuna Óctuple de Luna vence el 22 de diciembre de 2026/)
  assert.match(correoRecordatorioVacuna('Ana', 'Luna', 'Clínica Sur', { nombre: 'Óctuple', fecha: '2026-12-01' }, '', '2026-12-10').cuerpo, /venció el 1 de diciembre de 2026/)
})
