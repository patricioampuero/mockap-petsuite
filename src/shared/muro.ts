// Tipos y reglas comunes de las publicaciones en el mock y el API real.
export const TIPOS_LIBRES = ['pregunta', 'donacion', 'hogar_temporal', 'jornada_solidaria', 'momentos', 'general'] as const
export const TIPOS_MURO = ['extravio', 'encuentro', 'recomendacion', 'alerta', 'evento', 'adopcion', ...TIPOS_LIBRES] as const
export type TipoMuro = typeof TIPOS_MURO[number]

export function validarContenidoMuro(tipo: TipoMuro, texto: string, tieneFoto: boolean): string | null {
  if ((TIPOS_LIBRES as readonly string[]).includes(tipo)) {
    return texto || tieneFoto ? null : 'Agrega una foto o escribe una descripción'
  }
  return texto.length >= 15 ? null : 'Escribe al menos 15 caracteres'
}
