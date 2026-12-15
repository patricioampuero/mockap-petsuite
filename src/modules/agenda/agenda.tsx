// Agenda de citas: el tutor pide una hora desde el perfil del negocio, la ve en «Mis citas» y el negocio la
// confirma, la rechaza o la cancela en «Agenda». Las reglas están en src/shared/agenda.ts.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarCheck, CalendarClock, CalendarX, Check, Clock3, MapPin, PawPrint, RefreshCw, X } from 'lucide-react'
import { api, errorText, getSession, type Mascota } from '../../shared/api'
import { agendaPermitida, cuandoCita, ETIQUETA_ESTADO_CITA, pedirCitaSchema, rechazarCitaSchema, type AgendaPublica, type CitaNegocio, type CitaTutor, type EstadoCita } from '../../shared/agenda'
import { enChile } from '../directory/directory-hours'
import { EmptyState, ErrorState, LoadingState } from '../../shared/feedback'
import { useModalFocus } from '../../shared/accessibility'

const CLASE_ESTADO: Record<EstadoCita, string> = { solicitada: 'chip chip-warn', confirmada: 'chip chip-ok', rechazada: 'chip chip-danger', cancelada: 'chip' }
const activa = (c: { estado: EstadoCita; inicio: string }) => (c.estado === 'solicitada' || c.estado === 'confirmada') && new Date(c.inicio).getTime() > Date.now()
const diaCorto = (fecha: string, diaSemana: string) => { const [, m, d] = fecha.split('-'); return { dia: diaSemana.slice(0, 3), num: `${Number(d)}/${Number(m)}` } }
/** «viernes 23-10-2026», para agrupar por día. */
const tituloDia = (iso: string) => { const c = enChile(iso); const [a, m, d] = c.fecha.split('-'); return `${c.diaSemana[0]!.toUpperCase()}${c.diaSemana.slice(1)} ${d}-${m}-${a}` }

function EstadoCitaChip({ c }: { c: { estado: EstadoCita; cancelada_por: 'tutor' | 'negocio' | null } }) {
  const texto = c.estado === 'cancelada' && c.cancelada_por ? `Cancelada por ${c.cancelada_por === 'tutor' ? 'el tutor' : 'el negocio'}` : ETIQUETA_ESTADO_CITA[c.estado]
  return <span className={CLASE_ESTADO[c.estado]}>{texto}</span>
}

/** Diálogo con un motivo: obligatorio al rechazar, opcional al cancelar. */
function MotivoModal({ titulo, texto, etiqueta, obligatorio, accion, onClose, onConfirm }: { titulo: string; texto: string; etiqueta: string; obligatorio: boolean; accion: string; onClose: () => void; onConfirm: (motivo: string) => Promise<void> }) {
  useModalFocus(onClose, 'textarea')
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (obligatorio) { const r = rechazarCitaSchema.safeParse({ motivo }); if (!r.success) { setError(r.error.issues[0]!.message); return } }
    setEnviando(true); setError('')
    try { await onConfirm(motivo.trim()) } catch (err) { setError(errorText(err)); setEnviando(false) }
  }
  return <div className="modal-backdrop"><form className="modal agenda-modal" onSubmit={enviar} noValidate>
    <button type="button" className="close" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
    <h2>{titulo}</h2><p className="muted">{texto}</p>
    <label>{etiqueta}<textarea rows={3} maxLength={200} value={motivo} onChange={e => setMotivo(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'agenda-motivo-error' : undefined} /></label>
    {error && <p className="form-error" id="agenda-motivo-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Volver</button><button type="submit" className="primary" disabled={enviando}>{enviando ? 'Enviando…' : accion}</button></div>
  </form></div>
}

type PerfilAgenda = { id: string; nombre_comercial: string; rubro: string; agenda_activa?: boolean; sin_reclamar?: boolean }

/** Tarjeta «Pide una hora» del perfil del negocio (Explorar y directorio). */
export function ReservarCita({ pyme, className = '' }: { pyme: PerfilAgenda; className?: string }) {
  const rol = getSession()?.rol
  const visible = !!pyme.agenda_activa && !pyme.sin_reclamar && agendaPermitida(pyme.rubro)
  const [agenda, setAgenda] = useState<AgendaPublica | null>(null)
  const [mascotas, setMascotas] = useState<Mascota[] | null>(null)
  const [mias, setMias] = useState<CitaTutor[]>([])
  const [error, setError] = useState('')
  const [dia, setDia] = useState('')
  const [turno, setTurno] = useState('')
  const [mascota, setMascota] = useState('')
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [errorForm, setErrorForm] = useState('')
  const [listo, setListo] = useState('')

  const cargar = useCallback(async () => {
    setError('')
    try {
      const [a, m, c] = await Promise.all([api<AgendaPublica>(`/pymes/${pyme.id}/agenda`), api<Mascota[]>('/mascotas'), api<CitaTutor[]>('/citas')])
      setAgenda(a); setMascotas(m); setMias(c.filter(x => x.pyme_id === pyme.id && activa(x)))
      setMascota(actual => actual || m[0]?.id || '')
    } catch (e) { setError(errorText(e)) }
  }, [pyme.id])
  useEffect(() => { if (visible && rol === 'tutor') void cargar() }, [visible, rol, cargar])

  const dias = useMemo(() => {
    const porDia = new Map<string, { fecha: string; diaSemana: string; turnos: { iso: string; hora: string }[] }>()
    for (const iso of agenda?.turnos ?? []) {
      const c = enChile(iso)
      const d = porDia.get(c.fecha) ?? { fecha: c.fecha, diaSemana: c.diaSemana, turnos: [] }
      d.turnos.push({ iso, hora: c.hora }); porDia.set(c.fecha, d)
    }
    return [...porDia.values()]
  }, [agenda])
  const diaElegido = dias.find(d => d.fecha === dia) ?? dias[0]

  if (!visible) return null
  const clase = `agenda-tarjeta ${className}`.trim()
  const cabeza = <div className="agenda-tarjeta-cabeza"><span className="agenda-icono" aria-hidden="true"><CalendarClock size={20} /></span><div><p className="eyebrow">AGENDA EN LÍNEA</p><h2>Pide una hora</h2></div></div>
  if (!rol) return <section className={clase}>{cabeza}<p className="muted">Crea una cuenta gratis o ingresa para pedir hora en {pyme.nombre_comercial}. El negocio la confirma y te avisa por correo.</p><a className="primary" href="#registro">Crear cuenta gratis</a><a className="text-button" href="#ingresar">Ya tengo cuenta</a></section>
  if (rol !== 'tutor') return <section className={clase}>{cabeza}<p className="muted">Las horas se piden desde una cuenta de tutor.</p></section>
  if (error) return <section className={clase}>{cabeza}<ErrorState message={error} onRetry={() => void cargar()} /></section>
  if (!agenda || !mascotas) return <section className={clase}>{cabeza}<LoadingState label="Cargando horas libres" rows={2} /></section>

  const pedir = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorForm(''); setListo('')
    const r = pedirCitaSchema.safeParse({ pyme_id: pyme.id, mascota_id: mascota, inicio: turno, motivo })
    if (!turno) { setErrorForm('Elige un horario'); return }
    if (!r.success) { setErrorForm(r.error.issues[0]!.message); return }
    setEnviando(true)
    try {
      await api('/citas', { method: 'POST', body: r.data })
      setListo(`Pediste hora para el ${cuandoCita(turno)}. ${pyme.nombre_comercial} la confirmará y te avisaremos por correo.`)
      setTurno(''); setMotivo('')
    } catch (err) { setErrorForm(errorText(err)) }
    setEnviando(false)
    void cargar()
  }

  return <section className={clase} aria-label={`Pedir hora en ${pyme.nombre_comercial}`}>
    {cabeza}
    {!!mias.length && <ul className="agenda-mias">{mias.map(c => <li key={c.id}><CalendarCheck size={15} aria-hidden="true" /><span><strong>{c.mascota}</strong> · {cuandoCita(c.inicio)}</span><EstadoCitaChip c={c} /></li>)}</ul>}
    {listo && <p className="agenda-listo" role="status"><Check size={16} aria-hidden="true" /><span>{listo} <a href="#citas">Ver mis citas</a></span></p>}
    {!mascotas.length
      ? <p className="muted">Primero agrega a tu mascota en «Mis mascotas»: la hora se pide para ella.</p>
      : !dias.length
        ? <p className="muted">No quedan horas libres en los próximos 14 días. Escríbele por chat para coordinar otra.</p>
        : <form className="agenda-form" onSubmit={pedir} noValidate>
          <fieldset><legend>Día</legend><div className="agenda-dias">{dias.map(d => { const { dia: nombre, num } = diaCorto(d.fecha, d.diaSemana); const on = d.fecha === diaElegido?.fecha; return <button type="button" key={d.fecha} className={on ? 'agenda-dia active' : 'agenda-dia'} aria-pressed={on} aria-label={`${d.diaSemana} ${num}, ${d.turnos.length} horas libres`} onClick={() => { setDia(d.fecha); setTurno('') }}><span>{nombre}</span><strong>{num}</strong></button> })}</div></fieldset>
          <fieldset><legend>Hora <small>({agenda.duracion} minutos)</small></legend><div className="agenda-turnos">{diaElegido?.turnos.map(t => <button type="button" key={t.iso} className={turno === t.iso ? 'agenda-turno active' : 'agenda-turno'} aria-pressed={turno === t.iso} onClick={() => setTurno(t.iso)}>{t.hora}</button>)}</div></fieldset>
          <label>Mascota<select value={mascota} onChange={e => setMascota(e.target.value)}>{mascotas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
          <label>Motivo<input maxLength={200} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder={pyme.rubro === 'peluqueria' ? 'Ej.: baño y corte' : 'Ej.: control anual, vacuna'} /></label>
          {errorForm && <p className="form-error" role="alert">{errorForm}</p>}
          <button type="submit" className="primary" disabled={enviando}>{enviando ? 'Enviando…' : turno ? `Pedir hora · ${cuandoCita(turno).replace(/^\S+ /, '')}` : 'Pedir hora'}</button>
        </form>}
  </section>
}

/** «Mis citas» del tutor. */
export function MisCitas({ onExplorar }: { onExplorar: () => void }) {
  const [citas, setCitas] = useState<CitaTutor[] | null>(null)
  const [error, setError] = useState('')
  const [cancelando, setCancelando] = useState<CitaTutor | null>(null)
  const cargar = useCallback(() => { setError(''); api<CitaTutor[]>('/citas').then(setCitas).catch(e => setError(errorText(e))) }, [])
  useEffect(() => { cargar() }, [cargar])

  const proximas = (citas ?? []).filter(activa)
  const anteriores = (citas ?? []).filter(c => !activa(c)).reverse()
  const tarjeta = (c: CitaTutor) => <li key={c.id} className="agenda-cita">
    <div className="agenda-cita-hora"><CalendarClock size={18} aria-hidden="true" /><strong>{cuandoCita(c.inicio)}</strong><EstadoCitaChip c={c} /></div>
    <p className="agenda-cita-lugar"><a href={`#local/${c.pyme_id}`}>{c.negocio}</a>{c.direccion && <span className="muted"><MapPin size={13} aria-hidden="true" /> {c.direccion}</span>}</p>
    <p className="muted"><PawPrint size={13} aria-hidden="true" /> {c.mascota} · {c.motivo}</p>
    {c.nota && <p className="agenda-nota">Motivo: {c.nota}</p>}
    {activa(c) && <button type="button" className="text-button danger-text" onClick={() => setCancelando(c)}><CalendarX size={15} aria-hidden="true" /> Cancelar hora</button>}
  </li>

  return <section className="page role-page agenda-page">
    <div className="page-title"><div><p className="eyebrow">TUS HORAS</p><h1>Mis citas</h1><p className="muted">Pide hora desde el perfil de una veterinaria o peluquería con agenda en línea. Te avisamos por correo cuando la confirman.</p></div></div>
    {error ? <ErrorState message={error} onRetry={cargar} /> : !citas ? <LoadingState label="Cargando citas" />
      : !citas.length ? <EmptyState title="Aún no tienes citas" description="Busca una veterinaria o peluquería con «Agenda en línea» en su perfil y pide una hora para tu mascota." action="Ir al directorio" onAction={onExplorar} />
        : <>
          <section className="settings-card"><h2>Próximas</h2>{proximas.length ? <ul className="agenda-lista">{proximas.map(tarjeta)}</ul> : <p className="muted">No tienes horas pendientes.</p>}</section>
          {!!anteriores.length && <section className="settings-card"><h2>Anteriores y canceladas</h2><ul className="agenda-lista">{anteriores.map(tarjeta)}</ul></section>}
        </>}
    {cancelando && <MotivoModal titulo="Cancelar hora" texto={`${cancelando.negocio} · ${cuandoCita(cancelando.inicio)}. Le avisaremos al negocio para que libere el turno.`} etiqueta="Motivo (opcional)" obligatorio={false} accion="Cancelar hora"
      onClose={() => setCancelando(null)} onConfirm={async motivo => { await api(`/citas/${cancelando.id}/cancelar`, { method: 'POST', body: motivo ? { motivo } : {} }); setCancelando(null); cargar() }} />}
  </section>
}

const PESTANAS = [['pendientes', 'Por confirmar'], ['proximas', 'Confirmadas'], ['historial', 'Historial']] as const
type Pestana = typeof PESTANAS[number][0]

/** «Agenda» del negocio: el dueño y el equipo con Mensajes o Pacientes. */
export function AgendaNegocio({ pyme, onPerfil }: { pyme: { id: string; nombre_comercial: string; rubro: string }; onPerfil?: () => void }) {
  const [citas, setCitas] = useState<CitaNegocio[] | null>(null)
  const [agendaActiva, setAgendaActiva] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const [pestana, setPestana] = useState<Pestana>('pendientes')
  const [accion, setAccion] = useState<{ tipo: 'rechazar' | 'cancelar'; cita: CitaNegocio } | null>(null)
  const [aviso, setAviso] = useState('')
  const cargar = useCallback(async () => {
    try {
      const [c, a] = await Promise.all([api<CitaNegocio[]>(`/pymes/${pyme.id}/citas`), api<AgendaPublica>(`/pymes/${pyme.id}/agenda`)])
      setCitas(c); setAgendaActiva(a.activa); setError('')
    } catch (e) { setError(errorText(e)) }
  }, [pyme.id])
  useEffect(() => { void cargar(); const t = window.setInterval(() => void cargar(), 30_000); return () => window.clearInterval(t) }, [cargar])

  const grupos = useMemo(() => {
    const lista = citas ?? []
    return {
      pendientes: lista.filter(c => c.estado === 'solicitada' && activa(c)),
      proximas: lista.filter(c => c.estado === 'confirmada' && activa(c)),
      historial: lista.filter(c => !activa(c)).reverse(),
    }
  }, [citas])
  const mostradas = grupos[pestana]
  const porDia = mostradas.reduce<{ dia: string; citas: CitaNegocio[] }[]>((acc, c) => { const dia = tituloDia(c.inicio); const ultimo = acc.at(-1); if (ultimo?.dia === dia) ultimo.citas.push(c); else acc.push({ dia, citas: [c] }); return acc }, [])

  const confirmar = async (c: CitaNegocio) => {
    setAviso('')
    try { await api(`/citas/${c.id}/confirmar`, { method: 'POST' }); setAviso(`Confirmaste la hora de ${c.mascota}. Le avisamos a ${c.tutor} por correo.`) } catch (e) { setAviso(errorText(e)) }
    void cargar()
  }

  const pausada = agendaActiva === false
  return <section className="page role-page agenda-page">
    <div className="page-title"><div><p className="eyebrow">ATENCIÓN CON HORA · {pyme.nombre_comercial.toUpperCase()}</p><h1>Agenda</h1><p className="muted">Horas que los tutores piden en los turnos libres de tu horario. Confírmalas o recházalas: el tutor recibe un correo con tu respuesta.</p></div>
      <button type="button" className="secondary" onClick={() => void cargar()}><RefreshCw size={16} aria-hidden="true" /> Actualizar</button></div>
    {pausada && <div className="alert-card agenda-aviso"><Clock3 size={18} aria-hidden="true" /><div>{agendaPermitida(pyme.rubro)
      ? <><strong>Tu agenda en línea está apagada.</strong> Los tutores no pueden pedir hora. {onPerfil ? <>Actívala en <button type="button" className="text-button" onClick={onPerfil}>Perfil del negocio</button>, en Atención.</> : 'El dueño la activa en el perfil del negocio.'}</>
      : <><strong>La agenda en línea es para veterinarias y peluquerías.</strong> Tu rubro no recibe horas por PetSuite.</>}</div></div>}
    {aviso && <p className="agenda-listo" role="status"><Check size={16} aria-hidden="true" /><span>{aviso}</span></p>}
    {error ? <ErrorState message={error} onRetry={() => void cargar()} /> : !citas ? <LoadingState label="Cargando agenda" />
      : <>
        <div className="user-filters" role="group" aria-label="Vista de la agenda">{PESTANAS.map(([id, label]) => <button type="button" key={id} aria-pressed={pestana === id} className={pestana === id ? 'category-tab active' : 'category-tab'} onClick={() => setPestana(id)}>{label}{id !== 'historial' && <span className="agenda-cuenta">{grupos[id].length}</span>}</button>)}</div>
        {!porDia.length
          ? <EmptyState title={pestana === 'pendientes' ? 'No hay horas por confirmar' : pestana === 'proximas' ? 'No hay horas confirmadas' : 'Sin historial todavía'} description={pausada ? 'Activa la agenda en línea para recibir solicitudes.' : 'Cuando un tutor pida hora desde tu perfil, aparecerá aquí.'} />
          : porDia.map(g => <section className="settings-card agenda-dia-grupo" key={g.dia}><h2>{g.dia}</h2><ul className="agenda-lista">{g.citas.map(c => <li key={c.id} className="agenda-cita">
            <div className="agenda-cita-hora"><Clock3 size={18} aria-hidden="true" /><strong>{enChile(c.inicio).hora}</strong><span className="muted">{c.duracion_min} min</span><EstadoCitaChip c={c} /></div>
            <p><strong>{c.mascota}</strong> <span className="muted">({c.especie}) · Tutor: {c.tutor}</span></p>
            <p className="muted">{c.motivo}</p>
            {c.nota && <p className="agenda-nota">Motivo: {c.nota}</p>}
            {activa(c) && <div className="agenda-cita-acciones">
              {c.estado === 'solicitada' && <button type="button" className="primary" onClick={() => void confirmar(c)}><Check size={16} aria-hidden="true" /> Confirmar</button>}
              {c.estado === 'solicitada' && <button type="button" className="secondary" onClick={() => setAccion({ tipo: 'rechazar', cita: c })}>Rechazar</button>}
              {c.estado === 'confirmada' && <button type="button" className="secondary" onClick={() => setAccion({ tipo: 'cancelar', cita: c })}><CalendarX size={16} aria-hidden="true" /> Cancelar</button>}
            </div>}
          </li>)}</ul></section>)}
      </>}
    {accion && <MotivoModal titulo={accion.tipo === 'rechazar' ? 'Rechazar hora' : 'Cancelar hora'} texto={`${accion.cita.mascota} · ${cuandoCita(accion.cita.inicio)}. ${accion.cita.tutor} recibirá el motivo por correo.`}
      etiqueta={accion.tipo === 'rechazar' ? 'Motivo para el tutor' : 'Motivo (opcional)'} obligatorio={accion.tipo === 'rechazar'} accion={accion.tipo === 'rechazar' ? 'Rechazar hora' : 'Cancelar hora'}
      onClose={() => setAccion(null)} onConfirm={async motivo => {
        await api(`/citas/${accion.cita.id}/${accion.tipo}`, { method: 'POST', body: motivo ? { motivo } : {} })
        setAviso(accion.tipo === 'rechazar' ? `Rechazaste la hora de ${accion.cita.mascota}.` : `Cancelaste la hora de ${accion.cita.mascota}.`)
        setAccion(null); void cargar()
      }} />}
  </section>
}
