import { useCallback, useEffect, useState } from 'react'
import { BellRing, Check, Pencil, Search, Stethoscope, X } from 'lucide-react'
import { ProfileCover } from '../../shared/profile-cover'
import { Loading, Photo } from '../../shared/media'
import { api, emptyFicha, errorText, fechaCorta, type FichaDatos, type RegistroMeta } from '../../shared/api'
import { usePyme } from '../business/business'
import { BusinessContacts } from '../business/business-contacts'
import { AgendaNegocio } from '../agenda/agenda'
import { EmptyState, ErrorState, LoadingState, PermissionState } from '../../shared/feedback'
import { useModalFocus } from '../../shared/accessibility'
import { DIAS_RECORDATORIO, diasHasta, pesosDe } from '../../shared/clinica'
import { PesoChart } from '../../shared/peso-chart'
import { PLANTILLAS, sumarMeses } from './plantillas'
import { AdjuntosRegistro, CertificadosFicha, useAdjuntos } from './certificados'

type Paciente = { id: string; nombre: string; especie: string; raza: string | null; foto_url?: string | null; tutor: string; permiso: 'lectura' | 'escritura'; vigente_hasta: string; alertas: string[] | null; proxima_vacuna?: { nombre: string; fecha: string } | null }
type FichaResp = { id: string; datos_clinicos: FichaDatos; version: number }
type Tipo = 'atencion' | 'vacuna' | 'tratamiento'
type Evento = RegistroMeta & { id?: string; tipo: Tipo; fecha: string; titulo: string; notas?: string; proxima?: string; peso_kg?: number }

const tipoLabel: Record<Tipo, string> = { atencion: 'Atención', vacuna: 'Vacuna', tratamiento: 'Tratamiento' }
const filtros = ['Todos', 'Con alertas', 'Con registro', 'Por vencer'] as const
const porVencer = (p: Paciente) => new Date(p.vigente_hasta).getTime() - Date.now() < 3 * 86_400_000

const eventosDe = (d: FichaDatos): Evento[] => [
  ...d.vacunas.map(v => ({ ...v, tipo: 'vacuna' as const, titulo: v.nombre })),
  ...d.atenciones.map(a => ({ ...a, tipo: 'atencion' as const, titulo: a.motivo })),
  ...d.tratamientos.map(t => ({ ...t, tipo: 'tratamiento' as const, fecha: t.inicio || '', titulo: t.descripcion })),
].sort((a, b) => b.fecha.localeCompare(a.fecha))

// UC-17 / UC-18 · La clínica solo ve fichas cuyo acceso otorgó el tutor y sigue vigente (UC-23).
export function ClinicalArea({ active }: { active: string }) {
  const { pyme, loading, error, reload } = usePyme()
  const [patients, setPatients] = useState<Paciente[] | null>(null)
  const [patientsError, setPatientsError] = useState('')
  const [open, setOpen] = useState<Paciente | null>(null)
  const [query, setQuery] = useState('')
  const [filtro, setFiltro] = useState<typeof filtros[number]>('Todos')
  const loadPatients = useCallback(() => api<Paciente[]>('/mascotas/accesibles').then(rows => { setPatients(rows); setPatientsError('') }).catch(e => setPatientsError(errorText(e))), [])
  useEffect(() => { void loadPatients() }, [loadPatients])

  if (loading) return <section className="page">{error ? <ErrorState message={error} onRetry={() => void reload()} /> : <LoadingState label="Cargando clínica" />}</section>
  // El personal clínico pertenece a una veterinaria (Pyme): su dueño lo agrega desde Equipo.
  if (!pyme) return <section className="page role-page"><PermissionState description="Aún no perteneces a una veterinaria. Pide al dueño que te agregue desde Equipo." /><button className="secondary" onClick={() => void reload()}>Volver a revisar</button></section>
  if (active === 'contacts' && pyme.permisos.includes('contactos')) return <BusinessContacts pyme={pyme} />
  if (active === 'agenda' && pyme.permisos.includes('pacientes')) return <AgendaNegocio pyme={pyme} />
  const list = patients || []
  const alerts = list.filter(p => p.alertas && p.alertas.length).length
  const q = query.trim().toLocaleLowerCase('es')
  const shown = list.filter(p => `${p.nombre} ${p.tutor} ${p.raza || ''}`.toLocaleLowerCase('es').includes(q) && (
    filtro === 'Todos' || (filtro === 'Con alertas' && !!p.alertas?.length) || (filtro === 'Con registro' && p.permiso === 'escritura') || (filtro === 'Por vencer' && porVencer(p))))

  const resumen = patients ? [{ label: 'Fichas con acceso vigente', value: list.length }, { label: 'Con alertas críticas', value: alerts }, { label: 'Accesos que vencen en 3 días', value: list.filter(porVencer).length }] : undefined
  return <section className="page clinical-page">
    {active === 'patients'
      ? <div className="page-title"><div><p className="eyebrow">ATENCIÓN VETERINARIA · {pyme.nombre_comercial.toUpperCase()}</p><h1>Pacientes</h1><p className="muted">Fichas que los tutores compartieron contigo por un tiempo limitado.</p></div></div>
      : <ProfileCover eyebrow="ATENCIÓN VETERINARIA" title="Tu jornada clínica" subtitle={`${pyme.nombre_comercial} · Fichas que los tutores compartieron contigo por un tiempo limitado.`} image="/img/vet-2.jpg" avatar={<Stethoscope size={34} />}
          badges={<span className={pyme.estado_verificacion === 'aprobada' ? 'chip chip-ok' : 'chip chip-warn'}>{pyme.estado_verificacion === 'aprobada' ? 'Veterinaria verificada' : 'Veterinaria en verificación'}</span>} stats={resumen} />}
    {pyme.estado_verificacion !== 'aprobada' && <div className="alert-card"><div><strong>Tu clínica está: {pyme.estado_verificacion === 'pendiente' ? 'en verificación' : pyme.estado_verificacion}</strong><p>Los tutores solo pueden compartir fichas con veterinarias verificadas.</p></div></div>}
    {patients && active === 'patients' && <div className="clinical-summary"><div><strong>{list.length}</strong><span>Fichas con acceso vigente</span></div><div><strong>{alerts}</strong><span>Con alertas críticas</span></div><div><strong>{list.filter(porVencer).length}</strong><span>Accesos que vencen en 3 días</span></div></div>}
    <div className="clinical-panel"><div className="chart-heading"><div><p className="eyebrow">PACIENTES</p><h2>Accesos otorgados</h2></div></div>
      {list.length > 0 && <div className="list-toolbar"><label className="search-field"><Search size={17} aria-hidden="true" /><span className="sr-only">Buscar paciente</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Busca por mascota, tutor o raza" /></label><div className="category-tabs">{filtros.map(f => <button key={f} className={filtro === f ? 'category-tab active' : 'category-tab'} onClick={() => setFiltro(f)}>{f}</button>)}</div></div>}
      {shown.map(p => <div className="patient-row" key={p.id}><Photo src={p.foto_url} nombre={p.nombre} className="pet-photo small-photo" /><div><strong>{p.nombre}</strong><small>{p.tutor} · {p.permiso === 'escritura' ? 'lectura y registro' : 'solo lectura'} · acceso hasta {new Date(p.vigente_hasta).toLocaleDateString('es-CL')}{porVencer(p) ? ' (vence pronto)' : ''}</small></div><span className={p.alertas?.length ? 'clinical-alert' : 'clinical-ok'}>{p.alertas?.length ? p.alertas[0] : 'Sin alertas'}</span><button className="secondary" onClick={() => setOpen(p)}>Abrir ficha</button></div>)}
      {!patients && !patientsError && <LoadingState label="Cargando pacientes" rows={2} />}
      {patientsError && <ErrorState message={patientsError} onRetry={() => void loadPatients()} />}
      {patients && list.length === 0 && <EmptyState title="Sin pacientes compartidos" description="El tutor puede otorgarte acceso temporal desde la ficha de su mascota." />}
      {list.length > 0 && shown.length === 0 && <EmptyState title="Sin pacientes para este filtro" description="Prueba otra búsqueda o revisa todos los accesos." action="Ver todos" onAction={() => { setQuery(''); setFiltro('Todos') }} />}</div>
    {patients && <VaccineReminders pacientes={list} />}
    {open && <FichaModal paciente={open} clinicaId={pyme.id} clinicaNombre={pyme.nombre_comercial} onClose={() => { setOpen(null); void loadPatients() }} />}
  </section>
}

const plazo = (dias: number) => dias < 0 ? `venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}` : dias === 0 ? 'vence hoy' : `vence en ${dias} ${dias === 1 ? 'día' : 'días'}`

// Vacunas que vencen en los próximos 30 días (o ya vencidas) entre los pacientes con acceso vigente.
// «Avisar al tutor» le envía un correo con la mascota, la vacuna y la fecha; el API permite uno por mascota cada 7 días.
function VaccineReminders({ pacientes }: { pacientes: Paciente[] }) {
  const [estado, setEstado] = useState<Record<string, 'enviando' | 'enviado' | string>>({})
  const proximas = pacientes.filter(p => p.proxima_vacuna && diasHasta(p.proxima_vacuna.fecha) <= DIAS_RECORDATORIO)
    .sort((a, b) => a.proxima_vacuna!.fecha.localeCompare(b.proxima_vacuna!.fecha))
  const avisar = async (p: Paciente) => {
    setEstado(s => ({ ...s, [p.id]: 'enviando' }))
    try { await api(`/mascotas/${p.id}/recordatorio-vacuna`, { method: 'POST', body: {} }); setEstado(s => ({ ...s, [p.id]: 'enviado' })) } catch (e) { setEstado(s => ({ ...s, [p.id]: errorText(e) })) }
  }
  return <div className="clinical-panel vaccine-reminders"><div className="chart-heading"><div><p className="eyebrow">RECORDATORIOS</p><h2>Vacunas por vencer</h2><p className="muted">Dosis que vencen en los próximos {DIAS_RECORDATORIO} días. El aviso le llega al tutor por correo y solo dice la mascota, la vacuna y la fecha.</p></div></div>
    {proximas.length ? proximas.map(p => {
      const dias = diasHasta(p.proxima_vacuna!.fecha), e = estado[p.id]
      return <div className="patient-row reminder-row" key={p.id}><Photo src={p.foto_url} nombre={p.nombre} className="pet-photo small-photo" /><div><strong>{p.nombre} · {p.proxima_vacuna!.nombre}</strong><small>{p.tutor} · {fechaCorta(p.proxima_vacuna!.fecha)}</small>{e && e !== 'enviando' && e !== 'enviado' && <small className="form-error" role="alert">{e}</small>}</div>
        <span className={dias < 0 ? 'clinical-alert' : 'chip chip-warn'}>{plazo(dias)}</span>
        {e === 'enviado' ? <span className="chip chip-ok" role="status"><Check size={14} aria-hidden="true" /> Aviso enviado</span> : <button className="secondary" disabled={e === 'enviando'} onClick={() => void avisar(p)}><BellRing size={16} aria-hidden="true" /> {e === 'enviando' ? 'Enviando…' : 'Avisar al tutor'}</button>}</div>
    }) : <EmptyState title="Sin vacunas por vencer" description={`Ningún paciente con acceso vigente tiene una dosis que venza en los próximos ${DIAS_RECORDATORIO} días.`} />}
  </div>
}

const vacio = () => ({ tipo: 'atencion' as Tipo, fecha: new Date().toISOString().slice(0, 10), titulo: '', notas: '', proxima: '', peso: '' })

function FichaModal({ paciente, clinicaId, clinicaNombre, onClose }: { paciente: Paciente; clinicaId: string; clinicaNombre: string; onClose: () => void }) {
  useModalFocus(onClose)
  const { adjuntos, reload: recargarAdjuntos } = useAdjuntos(paciente.id)
  const [ficha, setFicha] = useState<FichaResp | null>(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(vacio)
  const [editando, setEditando] = useState<Evento | null>(null)
  const [anulando, setAnulando] = useState<Evento | null>(null)
  const [motivo, setMotivo] = useState('')
  const load = useCallback(() => api<FichaResp>(`/mascotas/${paciente.id}/ficha`).then(setFicha).catch(e => setError(errorText(e))), [paciente.id])
  useEffect(() => { void load() }, [load])
  const escribe = paciente.permiso === 'escritura'

  // Cada escritura lleva la versión leída: si otra persona guardó antes, el API responde 409 y se recarga.
  const run = async (fn: (version: number) => Promise<unknown>) => {
    if (!ficha) return
    try { await fn(ficha.version); setError(''); setForm(vacio()); setEditando(null); setAnulando(null); setMotivo(''); await load() } catch (e) { setError(errorText(e)); if ((e as { status?: number }).status === 409) await load() }
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (form.titulo.trim().length < 3) { setError('Describe el registro'); return }
    const peso = form.tipo === 'atencion' && form.peso.trim() ? Number(form.peso.trim().replace(',', '.')) : undefined
    if (peso !== undefined && !(peso >= 0.05 && peso <= 200)) { setError('El peso debe estar entre 0,05 y 200 kg'); return }
    const body = { fecha: form.fecha, titulo: form.titulo.trim(), ...(form.notas.trim() && { notas: form.notas.trim() }), ...(form.tipo === 'vacuna' && form.proxima && { proxima: form.proxima }), ...(peso !== undefined && { peso_kg: peso }) }
    void run(version => editando
      ? api(`/mascotas/${paciente.id}/registros/${editando.id}`, { method: 'PATCH', body: { version, ...body } })
      : api(`/mascotas/${paciente.id}/registros`, { method: 'POST', body: { version, tipo: form.tipo, ...body } }))
  }
  const anular = (event: React.FormEvent) => {
    event.preventDefault()
    if (motivo.trim().length < 5) { setError('Indica el motivo de la anulación (mínimo 5 caracteres)'); return }
    void run(version => api(`/mascotas/${paciente.id}/registros/${anulando!.id}/anular`, { method: 'POST', body: { version, motivo: motivo.trim() } }))
  }
  const editar = (e: Evento) => { setAnulando(null); setEditando(e); setForm({ tipo: e.tipo, fecha: e.fecha, titulo: e.titulo, notas: e.notas || '', proxima: e.proxima || '', peso: e.peso_kg !== undefined ? String(e.peso_kg).replace('.', ',') : '' }) }
  const usarPlantilla = (id: string) => {
    const p = PLANTILLAS.find(x => x.id === id)
    if (p) setForm(f => ({ ...f, tipo: p.tipo, titulo: p.titulo, notas: p.notas, proxima: p.mesesProxima ? sumarMeses(f.fecha, p.mesesProxima) : '' }))
  }

  const d = ficha ? { ...emptyFicha(), ...ficha.datos_clinicos } : null
  return <div className="modal-backdrop"><article className="modal store-modal"><button className="close" aria-label="Cerrar" onClick={onClose}><X size={20} /></button><p className="eyebrow">FICHA ÚNICA DE SALUD · {escribe ? 'LECTURA Y REGISTRO' : 'SOLO LECTURA'}</p><h2>{paciente.nombre}</h2><p className="muted">{paciente.especie}{paciente.raza ? ` · ${paciente.raza}` : ''} · Tutor: {paciente.tutor}</p>
    {!d && (error ? <p className="muted">{error}</p> : <Loading rows={1} />)}
    {d && <><div className="health-facts"><div><span>Alergias</span><strong>{d.alergias.length ? d.alergias.map(a => a.agente).join(', ') : 'No registradas'}</strong></div><div><span>Condiciones</span><strong>{d.condiciones.length ? d.condiciones.join(', ') : 'No registradas'}</strong></div><div><span>Medicamentos</span><strong>{d.medicamentos.length ? d.medicamentos.join(', ') : 'No registrados'}</strong></div></div>
      <PesoChart puntos={pesosDe(d)} />
      <div className="section-heading"><h3>Historial</h3></div>
      <div className="medical-timeline">{eventosDe(d).map((e, i) => {
        const propio = escribe && e.registrado_por === clinicaId && !e.anulado
        return <div className={e.anulado ? 'medical-event is-void' : 'medical-event'} key={e.id || `${e.tipo}${i}`}><div><span>{tipoLabel[e.tipo]}{e.fecha ? ` · ${e.fecha}` : ''}</span><strong>{e.titulo}</strong>{e.notas && <p>{e.notas}</p>}{e.proxima && <p>Próxima dosis: {fechaCorta(e.proxima)}</p>}{e.peso_kg !== undefined && <p>Peso: {e.peso_kg.toLocaleString('es-CL')} kg</p>}<small className="event-author">{e.clinica ? `Registrado por ${e.clinica}` : 'Registrado por el tutor'}{e.anulado ? ` · Anulado: ${e.anulado.motivo}` : ''}</small><AdjuntosRegistro mascotaId={paciente.id} registroId={e.id} adjuntos={adjuntos} puedeSubir={propio} onSubido={() => void recargarAdjuntos()} /></div>
          {propio && <div className="event-actions"><button className="text-button" onClick={() => editar(e)}><Pencil size={14} /> Editar</button><button className="text-button danger-text" onClick={() => { setEditando(null); setAnulando(e); setMotivo('') }}>Anular</button></div>}</div>
      })}</div>
      <CertificadosFicha mascotaId={paciente.id} clinica={escribe ? clinicaNombre : undefined} />
      {anulando && <form className="void-form" onSubmit={anular} noValidate><p><strong>Anular «{anulando.titulo}»</strong><br /><small>El registro queda tachado con el motivo, visible para el tutor. No se borra.</small></p><label>Motivo<input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej. registrado en la mascota equivocada" /></label><div className="modal-actions"><button type="button" className="secondary" onClick={() => setAnulando(null)}>Cancelar</button><button className="primary">Anular registro</button></div></form>}
      {escribe ? <form className="settings-form-grid" onSubmit={submit} noValidate>
        {editando ? <p className="form-note">Editando «{editando.titulo}»</p>
          : <label className="template-field">Plantilla (opcional)<select value="" onChange={e => usarPlantilla(e.target.value)}><option value="">Elige un registro común…</option>{(['atencion', 'vacuna', 'tratamiento'] as const).map(t => <optgroup key={t} label={tipoLabel[t]}>{PLANTILLAS.filter(p => p.tipo === t).map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}</optgroup>)}</select></label>}
        <label>Tipo<select value={form.tipo} disabled={!!editando} onChange={e => setForm({ ...form, tipo: e.target.value as Tipo })}><option value="atencion">Atención</option><option value="vacuna">Vacuna</option><option value="tratamiento">Tratamiento</option></select></label><label>Fecha<input type="date" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} /></label><label>Registro<input value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} /></label><label>Notas<input value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} /></label>
        {form.tipo === 'atencion' && <label>Peso en kg (opcional)<input inputMode="decimal" value={form.peso} onChange={e => setForm({ ...form, peso: e.target.value })} placeholder="Ej. 28,4" /></label>}
        {form.tipo === 'vacuna' && <label>Próxima dosis (opcional)<input type="date" min={form.fecha} value={form.proxima} onChange={e => setForm({ ...form, proxima: e.target.value })} /></label>}
        <div className="form-actions-inline">{editando && <button type="button" className="secondary" onClick={() => { setEditando(null); setForm(vacio()) }}>Cancelar edición</button>}<button className="primary">{editando ? 'Guardar cambios' : 'Registrar en la ficha'}</button></div></form> : <p className="muted">El tutor te dio acceso de solo lectura.</p>}
    </>}
    {error && d && <p className="form-error" role="alert">{error}</p>}</article></div>
}
