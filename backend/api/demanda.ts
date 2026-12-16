// Demanda local: registro agregado y anónimo de búsquedas de Explorar y oportunidades para el asesor.
import { busquedaSchema, coincideDemanda, normalizarDemanda, ordenarDemanda, type DemandaGrupo, type PymeDemanda } from '../../src/shared/demanda'
import { auth } from './auth'
import { comunasDe, dayOffset, fail, on, parse } from './core'
import { EN_VITRINA, PYME, type Pyme } from './negocio'

on('POST', '/explorar/busquedas', async req => {
  const d = parse(busquedaSchema, req.body)
  if (d.comuna_id && !(await comunasDe(req.sql)).has(d.comuna_id)) return fail(400, 'Comuna no válida')
  const consulta = normalizarDemanda(d.q), comunaId = d.comuna_id ?? 0, rubro = d.rubro ?? ''
  await req.sql(`insert into busquedas_explorar (dia, comuna_id, rubro, consulta, resultados, total) values ($1, $2, $3, $4, $5, 1)
    on conflict (dia, comuna_id, rubro, consulta) do update set total = busquedas_explorar.total + 1, resultados = excluded.resultados`,
    [dayOffset(0), comunaId, rubro, consulta, d.resultados])
  return { ok: true }
})

on('GET', '/asesor/demanda', async req => {
  await auth(req, 'asesor', 'admin')
  const dias = Number(req.query.get('dias') ?? 30)
  if (!Number.isInteger(dias) || dias < 1 || dias > 180) return fail(400, 'Periodo no válido')
  const filas = await req.sql<{ comuna_id: number; rubro: string; consulta: string; busquedas: number }>(`select comuna_id, rubro, consulta, sum(total)::int as busquedas
    from busquedas_explorar where dia >= $1 group by comuna_id, rubro, consulta`, [dayOffset(-(dias - 1))])
  const comunas = await comunasDe(req.sql)
  const pymes = await req.sql<Pyme>(`select ${PYME} from pymes p where ${EN_VITRINA}`)
  const oferta: PymeDemanda[] = pymes.map(p => ({
    nombre_comercial: p.nombre_comercial, rubro: p.rubro, descripcion: p.descripcion, direccion: p.direccion, servicios: p.servicios,
    comuna: comunas.get(p.comuna_id) ?? '', comuna_id: p.comuna_id,
  }))
  const grupos: DemandaGrupo[] = filas.map(f => {
    const negocios = oferta.filter(p => coincideDemanda(p, f.consulta, f.rubro, f.comuna_id)).length
    return {
      consulta: f.consulta, rubro: f.rubro, comuna_id: f.comuna_id, comuna: f.comuna_id ? comunas.get(f.comuna_id) ?? '' : 'Todas las comunas',
      busquedas: f.busquedas, negocios, oportunidad: negocios === 0,
    }
  })
  return ordenarDemanda(grupos)
})
