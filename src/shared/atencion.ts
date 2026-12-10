// Cómo atiende un negocio Pet-Care: urgencias, domicilio, especies y equipo visible. Lo comparten el mock, el API y
// el frontend, para que Explorar filtre y muestre lo mismo en la demo y en la versión real.
import { z } from 'zod'
import { ESPECIES, type Especie } from '../modules/directory/explore-search'

export { ESPECIES, especieLabel, palabrasAtencion, type Especie } from '../modules/directory/explore-search'

const IDS_ESPECIES = ESPECIES.map(e => e.id) as [Especie, ...Especie[]]
/** Sin repetidas y en el orden de ESPECIES, para que el mock y el API guarden lo mismo. */
export const ordenarEspecies = (lista: string[]) => IDS_ESPECIES.filter(id => lista.includes(id))

/** Campos opcionales del perfil: si no vienen, el negocio conserva lo que tenía. */
export const atencionSchema = {
  urgencias_24h: z.boolean().optional(),
  a_domicilio: z.boolean().optional(),
  agenda_activa: z.boolean().optional(),
  especies: z.array(z.enum(IDS_ESPECIES, { message: 'Especie no válida' })).max(ESPECIES.length).optional(),
}

/** El dueño decide quién del equipo aparece en el perfil público y con qué cargo. */
export const perfilPublicoMiembroSchema = z.object({
  visible: z.boolean(),
  cargo: z.string().trim().max(60, 'El cargo admite hasta 60 caracteres').default(''),
  especialidad: z.string().trim().max(80, 'La especialidad admite hasta 80 caracteres').default(''),
}).refine(d => !d.visible || d.cargo.length >= 2, { message: 'Indica el cargo para mostrarlo en el perfil', path: ['cargo'] })

/** Lista blanca del equipo en el perfil público: nunca el correo, el id de la cuenta ni los permisos. */
export type EquipoPublico = { nombre: string; cargo: string; especialidad: string | null }

export const CARGO_POR_DEFECTO: Record<'clinico' | 'jefe_local', string> = { clinico: 'Médico veterinario', jefe_local: 'Jefe de local' }
