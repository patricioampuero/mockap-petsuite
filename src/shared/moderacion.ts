// Reportes de contenido y moderación. Lo comparten el mock, el API y el frontend.
// Un reporte apunta a una publicación o un comentario del muro, un animal en adopción, un negocio o un mensaje de chat.
import { z } from 'zod'

export const TIPOS_REPORTE = ['publicacion', 'comentario', 'animal', 'negocio', 'mensaje'] as const
export type TipoReporte = typeof TIPOS_REPORTE[number]

export const ETIQUETA_TIPO_REPORTE: Record<TipoReporte, string> = {
  publicacion: 'Publicación del muro', comentario: 'Comentario del muro', animal: 'Animal en adopción', negocio: 'Negocio', mensaje: 'Mensaje de chat',
}

export const reporteSchema = z.object({
  objeto_tipo: z.enum(TIPOS_REPORTE),
  objeto_id: z.string().min(1),
  motivo: z.string().trim().min(10, 'Describe el motivo con al menos 10 caracteres').max(200),
})

export const ESTADOS_RESUELTOS = ['resuelto_ocultado', 'resuelto_mantenido', 'resuelto_restaurado'] as const
export const ETIQUETA_DECISION: Record<string, string> = { resuelto_ocultado: 'Contenido quitado', resuelto_mantenido: 'Contenido mantenido', resuelto_restaurado: 'Contenido restaurado' }

/** Lo que se ve en lugar de un mensaje de chat que moderación quitó. */
export const MENSAJE_QUITADO = 'Mensaje quitado por moderación'
export const CONTENIDO_YA_ELIMINADO = 'El contenido ya no existe o su autor lo eliminó, no hay nada que restaurar'
export const REPORTE_NO_RESTAURABLE = 'Solo se restaura el contenido que moderación quitó'
export const HISTORIAL_MAXIMO = 100
