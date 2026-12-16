// Demanda local en la demo: mismas reglas y respuestas que backend/api/demanda.ts.
import { z } from 'zod'
import type { Session } from '../shared/api'
import { busquedaSchema, coincideDemanda, normalizarDemanda, ordenarDemanda, type DemandaGrupo, type PymeDemanda } from '../shared/demanda'
import type { Rol } from '../shared/permissions'
import { db, dayOffset, type Usuario } from './db'

type Req = { params: Record<string, string>; query: URLSearchParams; body: unknown; session: Session | null }
type Ctx = {
  on: (method: string, path: string, h: (req: Req) => unknown) => void
  auth: (req: Req, ...roles: Rol[]) => Usuario
  parse: <T extends z.ZodType>(schema: T, body: unknown) => z.infer<T>
  fail: (status: number, message: string) => never
  comunaNombre: (id: number) => string
}

export function registerDemandaRoutes({ on, auth, parse, fail, comunaNombre }: Ctx) {
  on('POST', '/explorar/busquedas', req => {
    const d = parse(busquedaSchema, req.body)
    if (d.comuna_id && !db.comunas.some(c => c.id === d.comuna_id)) return fail(400, 'Comuna no válida')
    const consulta = normalizarDemanda(d.q), comunaId = d.comuna_id ?? 0, rubro = d.rubro ?? '', dia = dayOffset(0)
    const fila = db.busquedas_explorar.find(b => b.dia === dia && b.comuna_id === comunaId && b.rubro === rubro && b.consulta === consulta)
    if (fila) { fila.total++; fila.resultados = d.resultados }
    else db.busquedas_explorar.push({ dia, comuna_id: comunaId, rubro, consulta, resultados: d.resultados, total: 1 })
    return { ok: true }
  })

  on('GET', '/asesor/demanda', req => {
    auth(req, 'asesor', 'admin')
    const dias = Number(req.query.get('dias') ?? 30)
    if (!Number.isInteger(dias) || dias < 1 || dias > 180) return fail(400, 'Periodo no válido')
    const desde = dayOffset(-(dias - 1))
    const mapa = new Map<string, { comuna_id: number; rubro: string; consulta: string; busquedas: number }>()
    for (const b of db.busquedas_explorar) {
      if (b.dia < desde) continue
      const clave = `${b.comuna_id}|${b.rubro}|${b.consulta}`
      const previo = mapa.get(clave)
      if (previo) previo.busquedas += b.total
      else mapa.set(clave, { comuna_id: b.comuna_id, rubro: b.rubro, consulta: b.consulta, busquedas: b.total })
    }
    const oferta: PymeDemanda[] = db.pymes
      .filter(p => p.estado_verificacion === 'aprobada' || (p.origen === 'publica' && !p.reclamada_por_pyme_id))
      .map(p => ({ nombre_comercial: p.nombre_comercial, rubro: p.rubro, descripcion: p.descripcion, direccion: p.direccion, servicios: p.servicios, comuna: comunaNombre(p.comuna_id), comuna_id: p.comuna_id }))
    const grupos: DemandaGrupo[] = [...mapa.values()].map(f => {
      const negocios = oferta.filter(p => coincideDemanda(p, f.consulta, f.rubro, f.comuna_id)).length
      return {
        consulta: f.consulta, rubro: f.rubro, comuna_id: f.comuna_id, comuna: f.comuna_id ? comunaNombre(f.comuna_id) : 'Todas las comunas',
        busquedas: f.busquedas, negocios, oportunidad: negocios === 0,
      }
    })
    return ordenarDemanda(grupos)
  })
}
