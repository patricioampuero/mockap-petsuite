// Inteligencia de demanda local: registro agregado de búsquedas de Explorar y cálculo de oferta disponible.
// Nunca guarda datos personales: solo la consulta normalizada, la comuna, el rubro, el día y cuántos resultados hubo.
import { z } from 'zod'

const RUBROS_DEMANDA = ['veterinaria', 'tienda', 'peluqueria', 'otro'] as const

export const normalizarDemanda = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80)

export const busquedaSchema = z.object({
  q: z.string().trim().max(200, 'Consulta demasiado larga').optional().default(''),
  rubro: z.enum(RUBROS_DEMANDA).optional().nullable(),
  comuna_id: z.number().int().positive().optional().nullable(),
  resultados: z.number().int().min(0).max(100000).optional().default(0),
}).refine(d => !!normalizarDemanda(d.q) || !!d.rubro, 'Indica qué se buscó')
  .refine(d => !/@|https?:|www\.|\d{7,}/i.test(d.q), 'Consulta no válida')

export type PymeDemanda = { nombre_comercial: string; rubro: string; descripcion: string | null; direccion: string | null; servicios: string[]; comuna: string; comuna_id: number }

/** Un negocio cuenta como oferta si está en la comuna/rubro pedidos y contiene todas las palabras de la consulta. */
export function coincideDemanda(p: PymeDemanda, consulta: string, rubro: string, comunaId: number): boolean {
  if (comunaId && p.comuna_id !== comunaId) return false
  if (rubro && p.rubro !== rubro) return false
  const palabras = consulta.split(' ').filter(Boolean)
  if (!palabras.length) return true
  const texto = normalizarDemanda([p.nombre_comercial, p.rubro, ...(p.servicios ?? []), p.descripcion ?? '', p.direccion ?? '', p.comuna].join(' '))
  return palabras.every(w => texto.includes(w))
}

export type DemandaGrupo = { consulta: string; rubro: string; comuna_id: number; comuna: string; busquedas: number; negocios: number; oportunidad: boolean }

export function ordenarDemanda(grupos: DemandaGrupo[]): DemandaGrupo[] {
  return grupos.sort((a, b) => b.busquedas - a.busquedas || a.consulta.localeCompare(b.consulta, 'es') || a.comuna.localeCompare(b.comuna, 'es'))
}
