// Seguimiento comercial de prospectos (Pymes que aún no se inscriben) y vínculo de fichas públicas.
// Los estados, tipos de gestión y validaciones son los mismos en el mock, el API y la interfaz.
import { z } from 'zod'

export const ESTADOS_PROSPECTO = ['sin_contactar', 'contactado', 'interesado', 'en_negociacion', 'pendiente_documentacion', 'afiliado', 'no_interesado'] as const
export type EstadoProspecto = typeof ESTADOS_PROSPECTO[number]

export const estadoProspectoLabel: Record<EstadoProspecto, string> = {
  sin_contactar: 'Sin contactar',
  contactado: 'Contactado',
  interesado: 'Interesado',
  en_negociacion: 'En negociación',
  pendiente_documentacion: 'Pendiente de documentación',
  afiliado: 'Afiliado',
  no_interesado: 'No interesado',
}

export const TIPOS_GESTION = ['llamada', 'correo', 'reunion', 'visita', 'nota'] as const
export type TipoGestion = typeof TIPOS_GESTION[number]

export const tipoGestionLabel: Record<TipoGestion, string> = {
  llamada: 'Llamada', correo: 'Correo', reunion: 'Reunión', visita: 'Visita', nota: 'Nota',
}

export const RUBROS_PROSPECTO = ['veterinaria', 'tienda', 'peluqueria', 'otro'] as const
export const PLANES_INTERES = ['gratis', 'bronce', 'plata', 'oro'] as const
export type PlanInteres = typeof PLANES_INTERES[number]

export const planInteresLabel: Record<PlanInteres, string> = { gratis: 'Gratis', bronce: 'Bronce', plata: 'Plata', oro: 'Oro' }

export const fechaProspectoSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')
  .refine(v => { const d = new Date(`${v}T12:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v }, 'Fecha inválida')

export const prospectoCrearSchema = z.object({
  nombre_negocio: z.string().trim().min(2, 'Ingresa el nombre del negocio').max(120, 'Máximo 120 caracteres'),
  comuna_id: z.number().int().positive('Comuna no válida'),
  rubro: z.enum(RUBROS_PROSPECTO),
  telefono: z.string().trim().max(30, 'Teléfono demasiado largo').optional().nullable(),
  correo: z.union([z.string().trim().email('Correo inválido'), z.literal('')]).optional().nullable(),
  estado: z.enum(ESTADOS_PROSPECTO).optional(),
  plan_interes: z.enum(PLANES_INTERES).optional().nullable(),
  proximo_seguimiento: fechaProspectoSchema.optional().nullable(),
  observaciones: z.string().trim().max(1000, 'Máximo 1000 caracteres').optional().nullable(),
  pyme_id: z.string().uuid('Pyme no válida').optional().nullable(),
})

export const prospectoPatchSchema = prospectoCrearSchema.omit({ pyme_id: true }).partial()
  .refine(d => Object.keys(d).length > 0, 'Indica al menos un cambio')

export const gestionProspectoSchema = z.object({
  tipo: z.enum(TIPOS_GESTION).default('nota'),
  nota: z.string().trim().min(2, 'Describe la gestión').max(1000, 'Máximo 1000 caracteres'),
})

export const vincularFichaSchema = z.object({ pyme_id: z.string().uuid('Pyme no válida') })

export type ProspectoVista = {
  id: string; pyme_id: string | null; nombre_negocio: string; comuna_id: number; comuna: string; rubro: string
  telefono: string | null; correo: string | null; estado: EstadoProspecto; plan_interes: PlanInteres | null
  responsable_id: string | null; responsable: string | null; ultimo_contacto: string | null; proximo_seguimiento: string | null
  observaciones: string | null; creado_en: string; actualizado_en: string; gestiones: number
}

export type GestionVista = { id: string; tipo: TipoGestion; nota: string; autor: string | null; ocurrido_en: string }
export type ProspectoDetalle = Omit<ProspectoVista, 'gestiones'> & { gestiones: GestionVista[] }
