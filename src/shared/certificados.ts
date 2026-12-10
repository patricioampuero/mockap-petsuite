// Certificados con QR y adjuntos de la Ficha Única: reglas compartidas por el mock, el API y la interfaz.
// La verificación pública (#certificado/<código>) es una LISTA BLANCA: nunca datos del tutor, el resto del historial ni ids.
import { z } from 'zod'
import type { FichaDatos } from './api'

export const TIPOS_CERTIFICADO = ['vacunas', 'salud'] as const
export type TipoCertificado = typeof TIPOS_CERTIFICADO[number]
export const TITULO_CERTIFICADO: Record<TipoCertificado, string> = { vacunas: 'Certificado de vacunación', salud: 'Certificado de salud' }

export const emitirCertificadoSchema = z.object({
  tipo: z.enum(TIPOS_CERTIFICADO, { error: 'Elige el tipo de certificado' }),
  observaciones: z.string().trim().max(500, 'Las observaciones admiten hasta 500 caracteres').optional(),
})
export const anularCertificadoSchema = z.object({ motivo: z.string().trim().min(5, 'Indica el motivo de la anulación (mínimo 5 caracteres)').max(200) })

// Un adjunto usa los mismos tipos y tamaño que los documentos de validación (archivoSchema en ./documentos).
export const MAX_ADJUNTOS_POR_REGISTRO = 5

export const CODIGO_CERTIFICADO = /^[A-Za-z0-9_-]{16,40}$/
export const nuevoCodigo = () => crypto.randomUUID().replace(/-/g, '')

export const SIN_VACUNAS_CERTIFICADO = 'La ficha no tiene vacunas vigentes para certificar'
export const CERTIFICADO_NO_ENCONTRADO = 'Certificado no encontrado'
export const CERTIFICADO_YA_ANULADO = 'El certificado ya está anulado'
export const SOLO_CLINICA_EMISORA = 'Solo la clínica que emitió el certificado puede anularlo'
export const ADJUNTO_NO_ENCONTRADO = 'Archivo no encontrado'
export const ADJUNTOS_COMPLETOS = `Cada registro admite hasta ${MAX_ADJUNTOS_POR_REGISTRO} archivos`

export type ContenidoCertificado = {
  mascota: { nombre: string; especie: string; raza: string | null; sexo: string | null; fecha_nacimiento: string | null }
  vacunas: { nombre: string; fecha: string; proxima?: string }[]
  observaciones: string | null
}

type MascotaBase = { nombre: string; especie: string; raza: string | null; sexo: string | null; fecha_nacimiento: string | null }

/**
 * Copia de los datos al emitir: la mascota y, en el de vacunación, las dosis vigentes (no anuladas), de la más reciente
 * a la más antigua. Las alergias, condiciones, medicamentos y el resto del historial no van en el certificado.
 */
export function contenidoCertificado(tipo: TipoCertificado, m: MascotaBase, f: Pick<FichaDatos, 'vacunas'>, observaciones?: string): ContenidoCertificado {
  const vacunas = tipo === 'vacunas'
    ? f.vacunas.filter(v => !v.anulado && v.nombre && v.fecha).sort((a, b) => b.fecha.localeCompare(a.fecha))
      .map(v => ({ nombre: v.nombre, fecha: v.fecha, ...(v.proxima ? { proxima: v.proxima } : {}) }))
    : []
  return {
    mascota: { nombre: m.nombre, especie: m.especie, raza: m.raza ?? null, sexo: m.sexo ?? null, fecha_nacimiento: m.fecha_nacimiento ?? null },
    vacunas, observaciones: observaciones || null,
  }
}

export type CertificadoFila = {
  id: string; codigo: string; tipo: TipoCertificado; clinica: string; veterinario: string; contenido: ContenidoCertificado
  emitido_en: string; anulado_en: string | null; motivo_anulacion: string | null; pyme_id: string | null
}
export type CertificadoPublico = {
  codigo: string; tipo: TipoCertificado; titulo: string; clinica: string; veterinario: string; emitido_en: string; anulado: boolean; anulado_en: string | null
} & ContenidoCertificado
/** Vista del tutor y de la clínica: la pública más el id y el motivo de la anulación. */
export type Certificado = CertificadoPublico & { id: string; motivo_anulacion: string | null }

export const certificadoPublico = (c: CertificadoFila): CertificadoPublico => ({
  codigo: c.codigo, tipo: c.tipo, titulo: TITULO_CERTIFICADO[c.tipo], clinica: c.clinica, veterinario: c.veterinario,
  emitido_en: c.emitido_en, anulado: !!c.anulado_en, anulado_en: c.anulado_en,
  mascota: c.contenido.mascota, vacunas: c.contenido.vacunas, observaciones: c.contenido.observaciones,
})
export const certificadoPrivado = (c: CertificadoFila): Certificado => ({ ...certificadoPublico(c), id: c.id, motivo_anulacion: c.motivo_anulacion })

export type Adjunto = { id: string; registro_id: string; nombre: string; mime: string; bytes: number; clinica: string; subido_en: string }

/** Dirección pública del certificado, la que lleva el QR. */
export const urlCertificado = (base: string, codigo: string) => `${base}#certificado/${codigo}`
