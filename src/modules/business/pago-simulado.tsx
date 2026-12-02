// #pago-simulado/<pago> — página de pago de prueba que reemplaza a Mercado Pago cuando el API no tiene MP_ACCESS_TOKEN.
// La ven solo las cuentas de demostración (y la demo de GitHub Pages): no se cobra dinero y, al pagar, el plan se activa
// por el mismo camino que un pago aprobado por Mercado Pago. Después vuelve a Suscripción como si viniera de Mercado Pago.
import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, CreditCard, FlaskConical, XCircle } from 'lucide-react'
import { api, clp, errorText } from '../../shared/api'
import { LogoMark } from '../../shared/media'
import { ErrorState, LoadingState } from '../../shared/feedback'

type PagoFila = { id: string; monto_clp: number; estado: string; canal: string }
type Periodo = { plan: string; pagos: PagoFila[] }
type Datos = { pymeId: string; negocio: string; plan: string; pago: PagoFila }

/** Vuelve a la app con ?pago=mercadopago, igual que el regreso desde Mercado Pago: Suscripción revisa el pago. */
const volverAPetSuite = () => window.location.assign(`${window.location.pathname}?pago=mercadopago`)

export function PagoSimulado({ pagoId }: { pagoId: string }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState('')
  const [estado, setEstado] = useState<'listo' | 'pagando' | 'aprobado' | 'rechazado'>('listo')

  const cargar = useCallback(async () => {
    setError('')
    try {
      const pymes = await api<{ id: string; nombre_comercial: string }[]>('/pymes/mias')
      for (const p of pymes) {
        const periodos = await api<Periodo[]>(`/pymes/${p.id}/suscripcion`)
        for (const s of periodos) {
          const pago = s.pagos.find(x => x.id === pagoId && x.canal === 'mercadopago')
          if (pago) { setDatos({ pymeId: p.id, negocio: p.nombre_comercial, plan: s.plan, pago }); return }
        }
      }
      setError('No encontramos este pago. Vuelve a Suscripción y ábrelo de nuevo.')
    } catch (e) { setError(errorText(e)) }
  }, [pagoId])
  useEffect(() => { void cargar() }, [cargar])

  const pagar = async () => {
    if (!datos) return
    setEstado('pagando'); setError('')
    try {
      await api(`/pymes/${datos.pymeId}/pagos/${datos.pago.id}/mercadopago/simular`, { method: 'POST' })
      setEstado('aprobado')
      window.setTimeout(volverAPetSuite, 1800)
    } catch (e) { setError(errorText(e)); setEstado('listo') }
  }

  const pendiente = datos?.pago.estado === 'pendiente'
  return <div className="pago-simulado-pagina">
    <main className="pago-simulado-tarjeta" aria-labelledby="pago-simulado-titulo">
      <header className="pago-simulado-cabecera">
        <span className="pago-simulado-marca"><CreditCard size={20} aria-hidden="true" /> Pago con Mercado Pago</span>
        <span className="pago-simulado-chip"><FlaskConical size={14} aria-hidden="true" /> Simulación</span>
      </header>
      <p className="pago-simulado-aviso">Página de prueba para las cuentas de demostración: no se cobra dinero real. Al pagar, PetSuite activa el plan igual que cuando Mercado Pago confirma un pago.</p>

      {!datos && !error && <LoadingState label="Cargando el pago" rows={2} />}
      {!datos && error && <ErrorState message={error} onRetry={() => void cargar()} />}

      {datos && estado === 'aprobado' && <div className="pago-simulado-resultado es-aprobado" role="status">
        <CheckCircle2 size={44} aria-hidden="true" /><h1 id="pago-simulado-titulo">Pago aprobado</h1>
        <p>Pagaste {clp(datos.pago.monto_clp)} por el plan {datos.plan}. Volviendo a PetSuite…</p>
        <button type="button" className="primary" onClick={volverAPetSuite}>Volver a PetSuite</button>
      </div>}

      {datos && estado === 'rechazado' && <div className="pago-simulado-resultado es-rechazado" role="status">
        <XCircle size={44} aria-hidden="true" /><h1 id="pago-simulado-titulo">Pago rechazado</h1>
        <p>La tarjeta de prueba fue rechazada. Tu solicitud sigue pendiente: puedes intentarlo de nuevo o volver y elegir otro medio.</p>
        <div className="pago-simulado-acciones"><button type="button" className="primary" onClick={() => setEstado('listo')}>Intentar de nuevo</button><button type="button" className="secondary" onClick={volverAPetSuite}>Volver a PetSuite</button></div>
      </div>}

      {datos && (estado === 'listo' || estado === 'pagando') && <>
        <h1 id="pago-simulado-titulo" className="pago-simulado-titulo">Revisa tu pago</h1>
        <dl className="pago-simulado-resumen">
          <div><dt>Comercio</dt><dd><span className="pago-simulado-logo"><LogoMark size={22} /></span> PetSuite</dd></div>
          <div><dt>Detalle</dt><dd>Plan {datos.plan} · 30 días · {datos.negocio}</dd></div>
          <div><dt>Medio de pago</dt><dd>Tarjeta de prueba terminada en 0000</dd></div>
          <div className="es-total"><dt>Total</dt><dd>{clp(datos.pago.monto_clp)}</dd></div>
        </dl>
        {error && <p className="form-error" role="alert">{error}</p>}
        {pendiente
          ? <div className="pago-simulado-acciones">
            <button type="button" className="primary" disabled={estado === 'pagando'} onClick={() => void pagar()}>{estado === 'pagando' ? 'Procesando el pago…' : `Pagar ${clp(datos.pago.monto_clp)}`}</button>
            <button type="button" className="secondary" disabled={estado === 'pagando'} onClick={() => setEstado('rechazado')}>Simular un pago rechazado</button>
            <button type="button" className="text-button" disabled={estado === 'pagando'} onClick={volverAPetSuite}>Volver sin pagar</button>
          </div>
          : <div className="pago-simulado-acciones"><p className="muted">Este pago ya no está pendiente ({datos.pago.estado}).</p><button type="button" className="primary" onClick={volverAPetSuite}>Volver a Suscripción</button></div>}
      </>}
    </main>
  </div>
}
