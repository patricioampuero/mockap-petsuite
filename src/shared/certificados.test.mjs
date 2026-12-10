import test from 'node:test'
import assert from 'node:assert/strict'
import { certificadoPrivado, certificadoPublico, CODIGO_CERTIFICADO, contenidoCertificado, nuevoCodigo } from './certificados.ts'

const luna = { nombre: 'Luna', especie: 'perro', raza: 'Labrador', sexo: 'hembra', fecha_nacimiento: null }
const ficha = {
  vacunas: [
    { nombre: 'Antirrábica', fecha: '2026-03-14', proxima: '2027-03-14', registrado_por: 'pyme-1', clinica: 'Sur' },
    { nombre: 'Óctuple', fecha: '2026-10-01', notas: 'Sin reacción' },
    { nombre: 'Leptospira', fecha: '2026-06-01', anulado: { motivo: 'Error', en: '2026-06-02' } },
  ],
}

test('el certificado de vacunación copia solo las dosis vigentes, de la más reciente a la más antigua', () => {
  const c = contenidoCertificado('vacunas', luna, ficha, 'Esquema completo')
  assert.deepEqual(c.vacunas, [{ nombre: 'Óctuple', fecha: '2026-10-01' }, { nombre: 'Antirrábica', fecha: '2026-03-14', proxima: '2027-03-14' }])
  assert.equal(c.observaciones, 'Esquema completo')
  assert.deepEqual(contenidoCertificado('salud', luna, ficha).vacunas, [])
  assert.equal(contenidoCertificado('salud', luna, ficha).observaciones, null)
})

test('la verificación pública es lista blanca: sin id, sin clínica interna ni motivo de anulación', () => {
  const fila = { id: 'interno', codigo: nuevoCodigo(), tipo: 'vacunas', clinica: 'Clínica Sur', veterinario: 'Dr. Luis Pérez', contenido: contenidoCertificado('vacunas', luna, ficha),
    emitido_en: '2026-12-10T12:00:00.000Z', anulado_en: '2026-12-11T12:00:00.000Z', motivo_anulacion: 'Datos equivocados', pyme_id: 'pyme-1' }
  const publico = certificadoPublico(fila)
  assert.deepEqual(Object.keys(publico).sort(), ['anulado', 'anulado_en', 'clinica', 'codigo', 'emitido_en', 'mascota', 'observaciones', 'tipo', 'titulo', 'vacunas', 'veterinario'])
  assert.equal(publico.titulo, 'Certificado de vacunación')
  assert.equal(publico.anulado, true)
  assert.equal(certificadoPrivado(fila).motivo_anulacion, 'Datos equivocados')
  assert.equal(JSON.stringify(publico).includes('pyme-1'), false)
  assert.match(fila.codigo, CODIGO_CERTIFICADO)
})
