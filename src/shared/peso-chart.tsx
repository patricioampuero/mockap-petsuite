import { useState } from 'react'
import { Scale } from 'lucide-react'
import type { PuntoPeso } from './clinica'

const kg = (n: number) => `${n.toLocaleString('es-CL', { maximumFractionDigits: 2 })} kg`
const fecha = (iso: string, conAnio = true) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', ...(conAnio ? { year: 'numeric' } : {}) })

// Medidas del dibujo (unidades del viewBox): el SVG se estira al ancho de la tarjeta.
const W = 560, H = 180, IZQ = 44, DER = 16, ARR = 14, ABA = 28

/**
 * Evolución del peso registrado en las atenciones. Una sola serie: sin leyenda, con el último valor
 * destacado, detalle al pasar el cursor o al enfocar cada punto con el teclado, y tabla para leer las cifras.
 */
export function PesoChart({ puntos }: { puntos: PuntoPeso[] }) {
  const [activo, setActivo] = useState<number | null>(null)
  if (!puntos.length) return null
  const ultimo = puntos[puntos.length - 1], previo = puntos[puntos.length - 2]
  const cambio = previo ? ultimo.peso_kg - previo.peso_kg : 0

  const pesos = puntos.map(p => p.peso_kg)
  const min = Math.min(...pesos), max = Math.max(...pesos)
  // Margen del 10 % (o 1 kg si todos los pesos son iguales) para que la línea no toque los bordes.
  const margen = Math.max((max - min) * 0.1, max === min ? Math.max(max * 0.05, 0.1) : 0)
  const y0 = Math.max(0, min - margen), y1 = max + margen
  const tiempos = puntos.map(p => Date.parse(`${p.fecha}T12:00:00Z`))
  const t0 = tiempos[0], t1 = tiempos[tiempos.length - 1]
  const x = (i: number) => t1 === t0 ? (IZQ + W - DER) / 2 : IZQ + (tiempos[i] - t0) / (t1 - t0) * (W - IZQ - DER)
  const y = (v: number) => ARR + (1 - (v - y0) / (y1 - y0)) * (H - ARR - ABA)
  const marcas = [y0, (y0 + y1) / 2, y1]
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.peso_kg).toFixed(1)}`).join(' ')
  const sel = activo !== null ? puntos[activo] : null

  return <section className="peso-chart" aria-labelledby="peso-chart-title">
    <div className="peso-chart-head">
      <div><p className="eyebrow">SEGUIMIENTO</p><h3 id="peso-chart-title">Peso (kg) por fecha de atención</h3></div>
      <div className="peso-chart-last"><Scale size={18} aria-hidden="true" /><strong>{kg(ultimo.peso_kg)}</strong><small>{fecha(ultimo.fecha)}{previo ? ` · ${cambio === 0 ? 'sin cambio' : `${cambio > 0 ? '+' : '−'}${kg(Math.abs(cambio))}`} desde la anterior` : ''}</small></div>
    </div>
    {puntos.length > 1 && <div className="peso-chart-plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Peso de ${kg(puntos[0].peso_kg)} el ${fecha(puntos[0].fecha)} a ${kg(ultimo.peso_kg)} el ${fecha(ultimo.fecha)}, en ${puntos.length} atenciones`} onMouseLeave={() => setActivo(null)}>
        {marcas.map(v => <g key={v} className="peso-chart-grid"><line x1={IZQ} x2={W - DER} y1={y(v)} y2={y(v)} /><text x={IZQ - 8} y={y(v)} dy="0.32em" textAnchor="end">{v.toLocaleString('es-CL', { maximumFractionDigits: 1 })}</text></g>)}
        <text className="peso-chart-axis" x={x(0)} y={H - 6} textAnchor="start">{fecha(puntos[0].fecha)}</text>
        <text className="peso-chart-axis" x={x(puntos.length - 1)} y={H - 6} textAnchor="end">{fecha(ultimo.fecha)}</text>
        {sel && <line className="peso-chart-cross" x1={x(activo!)} x2={x(activo!)} y1={ARR} y2={H - ABA} />}
        <path className="peso-chart-line" d={linea} />
        {puntos.map((p, i) => <g key={`${p.fecha}-${i}`} className={activo === i ? 'peso-chart-point is-active' : 'peso-chart-point'}
          tabIndex={0} role="img" aria-label={`${fecha(p.fecha)}: ${kg(p.peso_kg)}`}
          onMouseEnter={() => setActivo(i)} onFocus={() => setActivo(i)} onBlur={() => setActivo(null)}>
          <circle className="peso-chart-hit" cx={x(i)} cy={y(p.peso_kg)} r={14} />
          <circle className="peso-chart-dot" cx={x(i)} cy={y(p.peso_kg)} r={activo === i ? 6 : 4.5} />
        </g>)}
      </svg>
      {sel && <div className={y(sel.peso_kg) < H * 0.45 ? 'peso-chart-tip is-below' : 'peso-chart-tip'} role="status" style={{ left: `${Math.min(85, Math.max(15, x(activo!) / W * 100))}%`, top: `${y(sel.peso_kg) / H * 100}%` }}>
        <strong>{kg(sel.peso_kg)}</strong><span>{fecha(sel.fecha)}{sel.clinica ? ` · ${sel.clinica}` : ''}</span>
      </div>}
    </div>}
    {puntos.length > 1 && <details className="peso-chart-table"><summary>Ver los {puntos.length} registros</summary>
      <table><thead><tr><th scope="col">Fecha</th><th scope="col">Peso</th><th scope="col">Registró</th></tr></thead>
        <tbody>{[...puntos].reverse().map((p, i) => <tr key={`${p.fecha}-${i}`}><td>{fecha(p.fecha)}</td><td>{kg(p.peso_kg)}</td><td>{p.clinica || 'Tutor'}</td></tr>)}</tbody></table>
    </details>}
  </section>
}
