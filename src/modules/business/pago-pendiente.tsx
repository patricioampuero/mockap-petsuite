import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { api, clp, fechaLarga } from '../../shared/api'
import { PlanBadge } from '../plans/plans-ui'
import type { Plan } from '../plans/plans'
import type { MiPyme } from './business'

type PagoSolicitado = { id: string; monto_clp: number; estado: string; canal: 'transferencia' | 'orcob' | 'mercadopago' }
type PeriodoSolicitado = { estado: string; inicio: string; plan: string; plan_codigo: Plan['codigo']; pagos: PagoSolicitado[] }
type Solicitud = { periodo: PeriodoSolicitado; pago: PagoSolicitado }

const canalTexto: Record<PagoSolicitado['canal'], string> = { transferencia: 'transferencia', orcob: 'Orcob', mercadopago: 'Mercado Pago' }

/** Solo cuenta como «cambio de plan pendiente» en un negocio ya validado: en el alta, StatusBanner ya avisa que se revisa el pago. */
export const cambioPlanPendiente = (pyme: MiPyme) => pyme.estado_verificacion === 'aprobada' && !!pyme.solicitud_pendiente

/** Chip para la portada del negocio mientras un cambio o renovación de plan espera su pago. */
export function ChipPagoPendiente({ pyme }: { pyme: MiPyme }) {
  if (!cambioPlanPendiente(pyme)) return null
  return <span className="chip chip-warn"><Clock size={13} aria-hidden="true" /> Pago pendiente</span>
}

/**
 * Aviso del pago pendiente de un cambio o renovación de plan que el asesor aún no confirma.
 * Quien tiene el módulo de suscripción ve el plan pedido y el monto; el resto del equipo, solo el aviso.
 */
export function AvisoPagoPendiente({ pyme, onSubscription }: { pyme: MiPyme; onSubscription?: () => void }) {
  const [solicitud, setSolicitud] = useState<Solicitud | null>(null)
  const pendiente = cambioPlanPendiente(pyme)
  const veSuscripcion = pyme.permisos.includes('suscripcion')
  useEffect(() => {
    setSolicitud(null)
    if (!pendiente || !veSuscripcion) return
    let vigente = true
    api<PeriodoSolicitado[]>(`/pymes/${pyme.id}/suscripcion`).then(rows => {
      for (const periodo of rows) {
        const pago = periodo.estado === 'pendiente' ? periodo.pagos.find(p => p.estado === 'pendiente') : undefined
        if (pago) { if (vigente) setSolicitud({ periodo, pago }); return }
      }
    }).catch(() => undefined)
    return () => { vigente = false }
  }, [pyme.id, pendiente, veSuscripcion])
  if (!pendiente) return null
  const mp = solicitud?.pago.canal === 'mercadopago'
  const titulo = solicitud
    ? <>Pago pendiente: <PlanBadge plan={{ codigo: solicitud.periodo.plan_codigo, nombre: solicitud.periodo.plan }} /> {clp(solicitud.pago.monto_clp)} por {canalTexto[solicitud.pago.canal]}</>
    : 'Tienes un pago pendiente por un cambio de plan'
  const detalle = mp
    ? 'Mercado Pago aún no confirma el pago. Complétalo o revisa su estado en Suscripción.'
    : `Un asesor de PetSuite debe confirmar el pago. Mientras tanto sigues con el plan ${pyme.plan.nombre}${solicitud ? `; el plan ${solicitud.periodo.plan} rige desde el ${fechaLarga(solicitud.periodo.inicio)} una vez confirmado` : ''}.`
  return <div className="alert-card warn pago-pendiente-aviso" role="status"><div className="alert-icon"><Clock size={22} aria-hidden="true" /></div><div><strong>{titulo}</strong><p>{detalle}</p>{veSuscripcion && onSubscription && <button type="button" className="secondary" onClick={onSubscription}>Ver Suscripción</button>}</div></div>
}
