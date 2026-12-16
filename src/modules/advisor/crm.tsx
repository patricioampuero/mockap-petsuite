import { useCallback, useEffect, useState } from 'react'
import { Briefcase, CalendarClock, Check, Link2, Mail, MapPin, Phone, Plus, Search, Trash2, X } from 'lucide-react'
import { api, errorText, type Comuna } from '../../shared/api'
import { useModalFocus } from '../../shared/accessibility'
import { EmptyState, ErrorState, LoadingState } from '../../shared/feedback'
import { Metric } from '../../shared/metric'
import {
  ESTADOS_PROSPECTO, PLANES_INTERES, RUBROS_PROSPECTO, TIPOS_GESTION,
  estadoProspectoLabel, planInteresLabel, tipoGestionLabel,
  type GestionVista, type ProspectoDetalle, type ProspectoVista,
} from '../../shared/prospectos'

const RUBRO_LABEL: Record<string, string> = { veterinaria: 'Veterinaria', tienda: 'Tienda', peluqueria: 'Peluquería', otro: 'Otro' }
const fechaCorta = (v: string | null) => v ? new Date(`${v}T12:00:00Z`).toLocaleDateString('es-CL') : '—'
const hoy = () => new Date().toISOString().slice(0, 10)

type ComunaOption = Pick<Comuna, 'id' | 'nombre'>
type PymeOption = { id: string; nombre_comercial: string; rut_empresa: string; comuna: string; estado_verificacion: string }

// Estado del seguimiento: rojo si está vencido, verde si es hoy.
function Seguimiento({ fecha }: { fecha: string | null }) {
  if (!fecha) return <span className="muted">Sin fecha</span>
  const hoyIso = hoy()
  if (fecha < hoyIso) return <span className="chip chip-alert">Vencido · {fechaCorta(fecha)}</span>
  if (fecha === hoyIso) return <span className="chip chip-warn">Hoy</span>
  return <span>{fechaCorta(fecha)}</span>
}

function etiquetaEstado(estado: ProspectoVista['estado']) {
  const tono = estado === 'afiliado' ? 'chip-ok' : estado === 'no_interesado' ? '' : estado === 'sin_contactar' ? 'chip-warn' : 'chip-info'
  return <span className={`chip ${tono}`}>{estadoProspectoLabel[estado]}</span>
}

type InicialProspecto = Partial<{ nombre_negocio: string; comuna_id: number; rubro: string; telefono: string; correo: string; plan_interes: string; proximo_seguimiento: string; observaciones: string }>

function CrearProspecto({ comunas, initial, onClose, onSaved }: { comunas: ComunaOption[]; initial?: InicialProspecto; onClose: () => void; onSaved: () => Promise<void> }) {
  useModalFocus(onClose, 'input')
  const [form, setForm] = useState({ nombre_negocio: '', comuna_id: comunas[0]?.id ?? 1, rubro: 'veterinaria', telefono: '', correo: '', plan_interes: '', proximo_seguimiento: hoy(), observaciones: '', ...initial })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form, v: string | number) => setForm(prev => ({ ...prev, [k]: v }))
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      await api('/asesor/prospectos', { method: 'POST', body: { ...form, plan_interes: form.plan_interes || null, proximo_seguimiento: form.proximo_seguimiento || null } })
      await onSaved(); onClose()
    } catch (err) { setError(errorText(err)); setBusy(false) }
  }
  return <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}><form className="modal" onSubmit={submit} noValidate>
    <button type="button" className="close" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
    <p className="eyebrow">CRM COMERCIAL</p><h2>Nuevo prospecto</h2><p className="muted">Registra un negocio que aún no se inscribe para hacerle seguimiento.</p>
    <div className="form-grid">
      <label>Nombre del negocio<input required maxLength={120} value={form.nombre_negocio} onChange={e => set('nombre_negocio', e.target.value)} placeholder="Ej. Veterinaria Los Lagos" /></label>
      <label>Comuna<select value={form.comuna_id} onChange={e => set('comuna_id', Number(e.target.value))}>{comunas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
      <label>Rubro<select value={form.rubro} onChange={e => set('rubro', e.target.value)}>{RUBROS_PROSPECTO.map(r => <option key={r} value={r}>{RUBRO_LABEL[r]}</option>)}</select></label>
      <label>Plan de interés<select value={form.plan_interes} onChange={e => set('plan_interes', e.target.value)}><option value="">Sin definir</option>{PLANES_INTERES.map(p => <option key={p} value={p}>{planInteresLabel[p]}</option>)}</select></label>
      <label>Teléfono<input maxLength={30} value={form.telefono} onChange={e => set('telefono', e.target.value)} placeholder="+56 9 …" /></label>
      <label>Correo<input type="email" value={form.correo} onChange={e => set('correo', e.target.value)} placeholder="contacto@negocio.cl" /></label>
      <label>Próximo seguimiento<input type="date" value={form.proximo_seguimiento} onChange={e => set('proximo_seguimiento', e.target.value)} /></label>
    </div>
    <label className="business-profile-description">Observaciones<textarea rows={3} maxLength={1000} value={form.observaciones} onChange={e => set('observaciones', e.target.value)} placeholder="Qué pidió, con quién hablaste, qué falta para que se inscriba" /></label>
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary" disabled={busy}>{busy ? 'Guardando...' : 'Crear prospecto'}</button></div>
  </form></div>
}

function DetalleProspecto({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => Promise<void> }) {
  useModalFocus(onClose)
  const [data, setData] = useState<ProspectoDetalle | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ estado: 'sin_contactar', plan_interes: '', proximo_seguimiento: '', observaciones: '', telefono: '', correo: '' })
  const [gestion, setGestion] = useState({ tipo: 'llamada', nota: '' })
  const cargar = useCallback(() => api<ProspectoDetalle>(`/asesor/prospectos/${id}`).then(p => {
    setData(p)
    setForm({ estado: p.estado, plan_interes: p.plan_interes ?? '', proximo_seguimiento: p.proximo_seguimiento ?? '', observaciones: p.observaciones ?? '', telefono: p.telefono ?? '', correo: p.correo ?? '' })
    setError('')
  }).catch(e => setError(errorText(e))), [id])
  useEffect(() => { void cargar() }, [cargar])
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await api(`/asesor/prospectos/${id}`, { method: 'PATCH', body: { ...form, plan_interes: form.plan_interes || null, proximo_seguimiento: form.proximo_seguimiento || null } })
      await cargar(); await onChanged(); setNotice('Prospecto actualizado.')
    } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  const agregarGestion = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await api(`/asesor/prospectos/${id}/gestiones`, { method: 'POST', body: gestion })
      setGestion({ ...gestion, nota: '' }); await cargar(); await onChanged(); setNotice('Gestión registrada.')
    } catch (err) { setError(errorText(err)) } finally { setBusy(false) }
  }
  return <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}><article className="modal">
    <button type="button" className="close" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
    {!data && !error && <LoadingState label="Cargando prospecto" />}
    {error && !data && <ErrorState message={error} onRetry={() => void cargar()} />}
    {data && <>
      <p className="eyebrow">FICHA DE PROSPECTO</p><h2>{data.nombre_negocio}</h2>
      <p className="muted"><MapPin size={14} aria-hidden="true" /> {data.comuna} · {RUBRO_LABEL[data.rubro]} · Responsable: {data.responsable ?? 'Sin asignar'}{data.pyme_id ? ' · Vinculado a una ficha' : ''}</p>
      {data.telefono || data.correo ? <p className="muted">{data.telefono && <><Phone size={14} aria-hidden="true" /> {data.telefono} </>}{data.correo && <><Mail size={14} aria-hidden="true" /> {data.correo}</>}</p> : null}
      <div className="chip-row">{etiquetaEstado(data.estado)}<span className="chip">{data.plan_interes ? `Plan de interés: ${planInteresLabel[data.plan_interes]}` : 'Plan sin definir'}</span><span className="chip">Último contacto: {fechaCorta(data.ultimo_contacto)}</span></div>
      {error && <div className="form-error" role="alert">{error}</div>}{notice && <p className="save-message" role="status">{notice}</p>}
      <form className="settings-card" onSubmit={guardar} noValidate>
        <div className="form-grid">
          <label>Estado<select value={form.estado} onChange={e => setForm({ ...form, estado: e.target.value })}>{ESTADOS_PROSPECTO.map(x => <option key={x} value={x}>{estadoProspectoLabel[x]}</option>)}</select></label>
          <label>Plan de interés<select value={form.plan_interes} onChange={e => setForm({ ...form, plan_interes: e.target.value })}><option value="">Sin definir</option>{PLANES_INTERES.map(p => <option key={p} value={p}>{planInteresLabel[p]}</option>)}</select></label>
          <label>Próximo seguimiento<input type="date" value={form.proximo_seguimiento} onChange={e => setForm({ ...form, proximo_seguimiento: e.target.value })} /></label>
          <label>Teléfono<input maxLength={30} value={form.telefono} onChange={e => setForm({ ...form, telefono: e.target.value })} /></label>
          <label>Correo<input type="email" value={form.correo} onChange={e => setForm({ ...form, correo: e.target.value })} /></label>
        </div>
        <label className="business-profile-description">Observaciones<textarea rows={2} maxLength={1000} value={form.observaciones} onChange={e => setForm({ ...form, observaciones: e.target.value })} /></label>
        <div className="settings-actions"><span /><button className="primary" disabled={busy}>{busy ? 'Guardando...' : 'Guardar cambios'}</button></div>
      </form>
      <section className="settings-card">
        <div className="settings-card-heading"><div><p className="eyebrow">SEGUIMIENTO</p><h2>Registrar gestión</h2></div></div>
        <form onSubmit={agregarGestion} noValidate>
          <div className="form-grid">
            <label>Tipo<select value={gestion.tipo} onChange={e => setGestion({ ...gestion, tipo: e.target.value })}>{TIPOS_GESTION.map(t => <option key={t} value={t}>{tipoGestionLabel[t]}</option>)}</select></label>
            <label>Nota<input required maxLength={1000} value={gestion.nota} onChange={e => setGestion({ ...gestion, nota: e.target.value })} placeholder="Qué conversaste o qué acordaron" /></label>
          </div>
          <div className="settings-actions"><span /><button className="secondary" disabled={busy}><Plus size={15} /> Agregar gestión</button></div>
        </form>
        {data.gestiones.length ? <div className="moderation-list">{data.gestiones.map((g: GestionVista) => <article className="moderation-row" key={g.id}><div className="moderation-identity"><div><h3>{tipoGestionLabel[g.tipo]} · {new Date(g.ocurrido_en).toLocaleString('es-CL')}</h3><p>{g.nota}</p><p><small>{g.autor || 'Asesor'}</small></p></div></div></article>)}</div> : <p className="muted">Aún no hay gestiones registradas.</p>}
      </section>
    </>}
  </article></div>
}

// ---------- Prospectos (CRM) ----------
export function Prospects() {
  const [rows, setRows] = useState<ProspectoVista[] | null>(null)
  const [comunas, setComunas] = useState<ComunaOption[]>([])
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [estado, setEstado] = useState('')
  const [comuna, setComuna] = useState('')
  const [creando, setCreando] = useState(false)
  const [abierto, setAbierto] = useState<string | null>(null)
  const load = useCallback(() => api<ProspectoVista[]>('/asesor/prospectos').then(v => { setRows(v); setError('') }).catch(e => setError(errorText(e))), [])
  useEffect(() => { void load(); api<Comuna[]>('/comunas').then(setComunas).catch(() => undefined) }, [load])
  const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es')
  const comunasLista = [...new Set((rows ?? []).map(r => r.comuna).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
  const filtradas = (rows ?? []).filter(r => (!query.trim() || normalizar(`${r.nombre_negocio} ${r.comuna}`).includes(normalizar(query.trim()))) && (!estado || r.estado === estado) && (!comuna || r.comuna === comuna))
  const pendientes = rows?.filter(r => r.estado !== 'afiliado' && r.estado !== 'no_interesado') ?? []
  const sinContactar = rows?.filter(r => r.estado === 'sin_contactar').length ?? 0
  const enCurso = rows?.filter(r => r.estado === 'interesado' || r.estado === 'en_negociacion' || r.estado === 'pendiente_documentacion').length ?? 0
  const afiliados = rows?.filter(r => r.estado === 'afiliado').length ?? 0
  const seguimientosHoy = pendientes.filter(r => !!r.proximo_seguimiento && r.proximo_seguimiento <= hoy()).length
  return <section className="page admin-page"><div className="page-title"><div><p className="eyebrow">GESTIÓN COMERCIAL</p><h1>Prospectos</h1><p className="muted">Seguimiento de negocios interesados en PetSuite: contactos, próximos pasos y estado del embudo. Las fichas públicas sin reclamar también se trabajan desde aquí.</p></div><button className="primary" onClick={() => setCreando(true)}><Plus size={17} /> Nuevo prospecto</button></div>
    {error && !rows && <ErrorState message={error} onRetry={() => void load()} />}{error && rows && <p className="form-error" role="alert">{error}</p>}
    {!rows && !error && <LoadingState label="Cargando prospectos" />}
    {rows && <>
      <div className="admin-metrics"><Metric icon={Briefcase} label="Prospectos abiertos" value={String(pendientes.length)} trend={`${rows.length} en total`} /><Metric icon={CalendarClock} tone="warm" label="Por contactar" value={String(sinContactar)} trend="Estado sin contactar" /><Metric icon={Check} tone="info" label="En negociación" value={String(enCurso)} trend="Interesados o en conversación" /><Metric icon={Check} tone="success" label="Afiliados" value={String(afiliados)} trend={`${seguimientosHoy} ${seguimientosHoy === 1 ? 'seguimiento vencido o para hoy' : 'seguimientos vencidos o para hoy'}`} /></div>
      <div className="user-toolbar"><div className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Buscar prospecto" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por negocio o comuna" /><Search size={16} aria-hidden="true" /></div>
        <select aria-label="Filtrar por estado" value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos los estados</option>{ESTADOS_PROSPECTO.map(x => <option key={x} value={x}>{estadoProspectoLabel[x]}</option>)}</select>
        <select aria-label="Filtrar por comuna" value={comuna} onChange={e => setComuna(e.target.value)}><option value="">Todas las comunas</option>{comunasLista.map(x => <option key={x} value={x}>{x}</option>)}</select></div>
      <div className="admin-table-card user-table polished-user-table suite-table"><div className="user-table-head"><span>NEGOCIO</span><span>ESTADO</span><span>SEGUIMIENTO</span><span>ACCIÓN</span></div>
        {filtradas.map(r => <div className="user-row" key={r.id}><div className="avatar">{r.nombre_negocio.slice(0, 2).toUpperCase()}</div><div className="user-identity"><strong>{r.nombre_negocio}</strong><small>{RUBRO_LABEL[r.rubro] ?? r.rubro} · {r.comuna}{r.plan_interes ? ` · plan ${planInteresLabel[r.plan_interes]}` : ''}</small>{r.observaciones && <small>{r.observaciones}</small>}</div><span>{etiquetaEstado(r.estado)}</span><span><Seguimiento fecha={r.estado === 'afiliado' || r.estado === 'no_interesado' ? null : r.proximo_seguimiento} /><br /><small className="muted">{r.gestiones} {r.gestiones === 1 ? 'gestión' : 'gestiones'}</small></span>
          <div><button className="secondary" onClick={() => setAbierto(r.id)}>Ver ficha</button></div></div>)}
        {filtradas.length === 0 && <EmptyState title={rows.length ? 'Sin resultados' : 'Aún no hay prospectos'} description={rows.length ? 'Prueba con otra búsqueda o cambia los filtros.' : 'Crea el primer prospecto o conviértelo desde una ficha pública.'} action={rows.length ? 'Quitar filtros' : 'Nuevo prospecto'} onAction={rows.length ? () => { setQuery(''); setEstado(''); setComuna('') } : () => setCreando(true)} />}</div>
    </>}
    {creando && <CrearProspecto comunas={comunas} onClose={() => setCreando(false)} onSaved={load} />}
    {abierto && <DetalleProspecto id={abierto} onClose={() => setAbierto(null)} onChanged={load} />}
  </section>
}

// ---------- Fichas públicas por reclamar ----------
type FichaPublica = {
  id: string; nombre_comercial: string; rubro: string; comuna_id: number; comuna: string; direccion: string | null; telefono: string | null
  whatsapp: string | null; latitud: string | null; longitud: string | null; fuente: string | null; creado_en: string; prospecto_id: string | null
}

function VincularFicha({ ficha, pymes, onClose, onSaved }: { ficha: FichaPublica; pymes: PymeOption[]; onClose: () => void; onSaved: () => Promise<void> }) {
  useModalFocus(onClose, 'select')
  const [pymeId, setPymeId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('')
    try { await api(`/asesor/fichas-publicas/${ficha.id}/vincular`, { method: 'POST', body: { pyme_id: pymeId } }); await onSaved(); onClose() }
    catch (err) { setError(errorText(err)); setBusy(false) }
  }
  return <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose() }}><form className="modal" onSubmit={submit} noValidate>
    <button type="button" className="close" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
    <p className="eyebrow">FICHA PÚBLICA</p><h2>Vincular a una Pyme</h2>
    <p className="muted">Se copiarán a la cuenta de la Pyme los datos que le falten (dirección, teléfono, horario, servicios y ubicación) desde «{ficha.nombre_comercial}». La ficha pública dejará de aparecer en Explorar.</p>
    <label>Pyme que reclama la ficha<select required value={pymeId} onChange={e => setPymeId(e.target.value)}><option value="">Selecciona una Pyme</option>{pymes.map(p => <option key={p.id} value={p.id}>{p.nombre_comercial} · {p.rut_empresa} · {p.comuna}</option>)}</select></label>
    {!pymes.length && <p className="muted">No hay Pymes verificadas disponibles para vincular.</p>}
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary" disabled={busy || !pymeId}>{busy ? 'Vinculando...' : 'Vincular ficha'}</button></div>
  </form></div>
}

export function PublicFichas() {
  const [rows, setRows] = useState<FichaPublica[] | null>(null)
  const [pymes, setPymes] = useState<PymeOption[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [vinculando, setVinculando] = useState<FichaPublica | null>(null)
  const load = useCallback(() => {
    setError('')
    return Promise.all([api<FichaPublica[]>('/asesor/fichas-publicas'), api<PymeOption[]>('/admin/pymes?estado=aprobada')])
      .then(([fichas, lista]) => { setRows(fichas); setPymes(lista); setError('') }).catch(e => setError(errorText(e)))
  }, [])
  useEffect(() => { void load() }, [load])
  const crearProspecto = async (ficha: FichaPublica) => {
    setBusy(ficha.id); setError(''); setNotice('')
    try {
      await api('/asesor/prospectos', { method: 'POST', body: { pyme_id: ficha.id, nombre_negocio: ficha.nombre_comercial, comuna_id: ficha.comuna_id, rubro: ficha.rubro, telefono: ficha.telefono || '', observaciones: 'Ficha pública por reclamar.' } })
      setNotice(`Prospecto creado para «${ficha.nombre_comercial}». Síguelo en Prospectos.`); await load()
    } catch (e) { setError(errorText(e)) } finally { setBusy(null) }
  }
  const quitar = async (ficha: FichaPublica) => {
    if (!window.confirm(`¿Quitar la ficha pública «${ficha.nombre_comercial}»? Dejará de aparecer en Explorar.`)) return
    setBusy(ficha.id); setError(''); setNotice('')
    try { await api(`/asesor/fichas-publicas/${ficha.id}`, { method: 'DELETE' }); setNotice('Ficha pública eliminada.'); await load() }
    catch (e) { setError(errorText(e)) } finally { setBusy(null) }
  }
  return <section className="page admin-page"><div className="page-title"><div><p className="eyebrow">GESTIÓN COMERCIAL</p><h1>Fichas públicas</h1><p className="muted">Negocios reales con información pública que aún no se inscriben. Créales un prospecto para contactarlos o vincúlalos a la cuenta de la Pyme que los reclama: la ficha deja de mostrarse en Explorar y sus datos pasan a esa cuenta.</p></div></div>
    {error && !rows && <ErrorState message={error} onRetry={() => void load()} />}{error && rows && <p className="form-error" role="alert">{error}</p>}{notice && <p className="save-message" role="status">{notice}</p>}
    {!rows && !error && <LoadingState label="Cargando fichas públicas" />}
    {rows && <div className="admin-table-card user-table polished-user-table suite-table"><div className="user-table-head"><span>NEGOCIO</span><span>UBICACIÓN</span><span>SEGUIMIENTO</span><span>ACCIÓN</span></div>
      {rows.map(f => <div className="user-row" key={f.id}><div className="avatar">{f.nombre_comercial.slice(0, 2).toUpperCase()}</div><div className="user-identity"><strong>{f.nombre_comercial}</strong><small>{RUBRO_LABEL[f.rubro] ?? f.rubro} · {f.comuna}{f.telefono ? ` · ${f.telefono}` : ''}</small>{f.fuente && <small>Fuente: {f.fuente}</small>}</div><span className="user-role">{f.direccion || 'Dirección no informada'}{f.latitud && f.longitud ? ' · ubicada en el mapa' : ' · sin coordenadas'}</span><span>{f.prospecto_id ? <span className="chip chip-info">Con prospecto</span> : <span className="muted">Sin prospecto</span>}</span>
        <div className="moderation-actions">{!f.prospecto_id && <button className="secondary" disabled={busy === f.id} onClick={() => void crearProspecto(f)}><Briefcase size={15} /> Crear prospecto</button>}<button className="primary" disabled={busy === f.id} onClick={() => setVinculando(f)}><Link2 size={15} /> Vincular</button><button className="text-button danger-text" disabled={busy === f.id} onClick={() => void quitar(f)}><Trash2 size={15} /> Quitar</button></div></div>)}
      {rows.length === 0 && <EmptyState title="No hay fichas públicas sin reclamar" description="Cuando un negocio sea reclamado o se quiten las fichas pendientes, aparecerá aquí su estado." action="Actualizar" onAction={() => void load()} />}</div>}
    {vinculando && <VincularFicha ficha={vinculando} pymes={pymes} onClose={() => setVinculando(null)} onSaved={async () => { setNotice('Ficha vinculada a la Pyme. Los datos faltantes se copiaron a su cuenta.'); await load() }} />}
  </section>
}

// ---------- Oportunidades: demanda local agregada ----------
type Demanda = { consulta: string; rubro: string; comuna_id: number; comuna: string; busquedas: number; negocios: number; oportunidad: boolean }

export function Demand() {
  const [rows, setRows] = useState<Demanda[] | null>(null)
  const [comunas, setComunas] = useState<ComunaOption[]>([])
  const [dias, setDias] = useState(30)
  const [comuna, setComuna] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [creando, setCreando] = useState<InicialProspecto | null>(null)
  const load = useCallback(() => api<Demanda[]>(`/asesor/demanda?dias=${dias}`).then(v => { setRows(v); setError('') }).catch(e => setError(errorText(e))), [dias])
  useEffect(() => { void load() }, [load])
  useEffect(() => { api<Comuna[]>('/comunas').then(setComunas).catch(() => undefined) }, [])
  const grupos = [...new Set((rows ?? []).map(r => r.comuna).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
  const filtradas = (rows ?? []).filter(r => !comuna || r.comuna === comuna)
  const totalBusquedas = filtradas.reduce((n, r) => n + r.busquedas, 0)
  const sinOferta = filtradas.filter(r => r.oportunidad).length
  const servicios = new Set(filtradas.map(r => r.consulta || r.rubro)).size
  const labelRubro = (r: Demanda) => r.consulta || RUBRO_LABEL[r.rubro] || 'Búsqueda sin texto'
  return <section className="page admin-page"><div className="page-title"><div><p className="eyebrow">DEMANDA LOCAL</p><h1>Oportunidades</h1><p className="muted">Qué buscan las personas en Explorar y cuántos negocios hay para responderlo en cada comuna. Las búsquedas se registran de forma agregada y anónima, sin datos personales. Usa los huecos sin oferta para contactar nuevos negocios.</p></div><div className="moderation-actions"><select aria-label="Periodo" value={dias} onChange={e => setDias(Number(e.target.value))}><option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option></select><button className="secondary" onClick={() => void load()}>Actualizar</button></div></div>
    {error && !rows && <ErrorState message={error} onRetry={() => void load()} />}{error && rows && <p className="form-error" role="alert">{error}</p>}{notice && <p className="save-message" role="status">{notice}</p>}
    {!rows && !error && <LoadingState label="Cargando demanda local" />}
    {rows && <>
      <div className="admin-metrics"><Metric icon={Search} label="Búsquedas registradas" value={String(totalBusquedas)} trend={`Últimos ${dias} días`} /><Metric icon={Briefcase} tone="info" label="Servicios buscados" value={String(servicios)} trend="Consultas o rubros distintos" /><Metric icon={MapPin} tone="warm" label="Sin oferta local" value={String(sinOferta)} trend="Búsquedas sin negocios que coincidan" /><Metric icon={Check} tone="success" label="Comunas con demanda" value={String(new Set(filtradas.map(r => r.comuna_id).filter(Boolean)).size)} trend="Con al menos una búsqueda" /></div>
      <div className="user-toolbar"><select aria-label="Filtrar por comuna" value={comuna} onChange={e => setComuna(e.target.value)}><option value="">Todas las comunas</option>{grupos.map(x => <option key={x} value={x}>{x}</option>)}</select></div>
      <div className="admin-table-card user-table polished-user-table suite-table"><div className="user-table-head"><span>SERVICIO BUSCADO</span><span>COMUNA</span><span>BÚSQUEDAS</span><span>NEGOCIOS DISPONIBLES</span><span>ACCIÓN</span></div>
        {filtradas.map((r, i) => <div className="user-row" key={`${r.comuna_id}-${r.rubro}-${r.consulta}-${i}`}><div className="avatar">{labelRubro(r).slice(0, 2).toUpperCase()}</div><div className="user-identity"><strong>{labelRubro(r)}</strong><small>{RUBRO_LABEL[r.rubro] ?? 'Sin rubro definido'}</small></div><span className="user-role">{r.comuna}</span><span className="user-role">{r.busquedas}</span><span className={`user-status ${r.oportunidad ? 'suspendido' : 'activo'}`}>{r.negocios} {r.negocios === 1 ? 'negocio' : 'negocios'}{r.oportunidad ? ' · sin oferta' : ''}</span>
          <div>{r.oportunidad && r.comuna_id > 0 && RUBROS_PROSPECTO.includes(r.rubro as typeof RUBROS_PROSPECTO[number]) ? <button className="secondary" onClick={() => { setNotice(''); setCreando({ nombre_negocio: labelRubro(r), comuna_id: r.comuna_id, rubro: r.rubro, observaciones: `Oportunidad detectada en demanda local: ${r.busquedas} búsquedas en ${dias} días sin negocios que coincidan.` }) }}><Plus size={15} /> Crear prospecto</button> : <small className="muted">Sin acción</small>}</div></div>)}
        {filtradas.length === 0 && <EmptyState title={rows.length ? 'Sin resultados para esta comuna' : 'Aún no hay búsquedas registradas'} description={rows.length ? 'Prueba con otra comuna o cambia el periodo.' : 'Las búsquedas de Explorar se registran de forma agregada y sin datos personales. Los resultados aparecerán cuando haya actividad.'} action="Actualizar" onAction={() => void load()} />}</div>
    </>}
    {creando && <CrearProspecto comunas={comunas} initial={creando} onClose={() => setCreando(null)} onSaved={async () => { setNotice('Prospecto creado desde la oportunidad detectada. Síguelo en Prospectos.'); await load() }} />}
  </section>
}
