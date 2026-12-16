import { useCallback, useEffect, useState } from 'react'
import { BriefcaseBusiness, Check, Eye, HeartHandshake, MousePointerClick, QrCode, Search, ShieldAlert, ShieldCheck, Store, Ticket, Trash2, TrendingUp, Undo2, Wallet } from 'lucide-react'
import { Metric } from '../../shared/metric'
import { ProfileCover } from '../../shared/profile-cover'
import { api, clp, errorText, fechaLarga, iniciales } from '../../shared/api'
import { SuspensionReview, type AccountSummary } from './admin-suspension'
import { PymeDocumentsReview } from './admin-documents'
import { Approvals, Collections, NewAccounts, PrivacyAdmin, Renewals, SentEmails, type Cobranza } from '../advisor/advisor'
import { Demand, Prospects, PublicFichas } from '../advisor/crm'
import { PlanBadge } from '../plans/plans-ui'
import { DIAS_GRACIA, PLANES, type PlanCodigo } from '../plans/plans'
import { rolLabel as rolLargo } from '../../shared/permissions'
import { ETIQUETA_DECISION, ETIQUETA_TIPO_REPORTE, TIPOS_REPORTE, type TipoReporte } from '../../shared/moderacion'
import { EmptyState, ErrorState, LoadingState, PermissionState } from '../../shared/feedback'

type OngPendiente = { id: string; nombre: string; tipo: string; descripcion: string | null; contacto: string | null; comuna: string; estado_verificacion: string; animales: number }
type Resumen = {
  ong_pendientes?: number; animales_disponibles?: number; usuarios: number; suspendidos: number; pymes_activas: number; pymes_pendientes: number; reportes_abiertos: number; escaneos: number; ingresos_30d: number
  por_plan: { codigo: PlanCodigo; nombre: string; pymes: number }[]; mrr: number; en_gracia: number; banners_pendientes: number; convenios_pendientes: number; perfiles_pendientes: number; privacidad_pendientes: number
  kpis?: { visitas_30d: number; contactos_30d: number; tasa_contacto: number | null; canjes_30d: number; negocios_top: { nombre: string; visitas: number }[]; ong_top: { ong: string; canjes: number }[] }
  ingresos_mensuales?: { mes: string; monto: number }[]
  pymes_por_comuna?: { comuna: string; pymes: number }[]
  actividad?: { tipo: string; titulo: string; detalle: string; fecha: string }[]
}
type Usuario = AccountSummary & { correo: string; rol: string; estado: 'activo' | 'suspendido' | 'eliminado' }
type Reporte = { id: string; objeto_tipo: TipoReporte; objeto_id: string; motivo: string; estado: string; creado_en: string; resuelto_en: string | null; resuelto_por: string | null; reportante: string; contenido: string | null; autor: string | null; autor_id: string | null; contexto: string | null; restaurable: boolean }
type PymePendiente = { id: string; nombre_comercial: string; rut_empresa: string; rubro: string; comuna: string; estado_verificacion: string; solicitud?: 'alta' | 'renovacion'; plan?: string | null; plan_vigente: string; canal: 'transferencia' | 'orcob' | 'mercadopago' | null; referencia: string | null; monto_clp: number; sucursales: number; equipo: number; documentos_subidos?: number; documentos_faltan?: string[] }

const rolLabel: Record<string, string> = { tutor: 'Tutor', pyme: 'Pyme', jefe_local: 'Jefe de local', clinico: 'Clínico', asesor: 'Asesor', admin: 'Administrador', ong: 'ONG' }


/** Días desde hoy (UTC) hasta una fecha AAAA-MM-DD; negativo si ya venció. */
const diasHasta = (fecha: string) => Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`)) / 86_400_000)
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const etiquetaMes = (mes: string) => { const [anio, m] = mes.split('-'); return `${MESES_CORTOS[Number(m) - 1]} ${anio.slice(2)}` }

type Destino = { vista: string; valor?: string }

// El asesor comparte este espacio con el administrador, pero el servidor solo le responde lo de su rol.
export function AdminArea({ active, rol, setActive }: { active: string; rol: 'admin' | 'asesor'; setActive?: (id: string) => void }) {
  const [destino, setDestino] = useState<Destino | null>(null)
  useEffect(() => { if (destino && destino.vista !== active) setDestino(null) }, [active, destino])
  const ir = (vista: string, valor?: string) => { setDestino({ vista, valor }); setActive?.(vista) }
  if (rol === 'asesor' && ['users', 'moderation', 'privacy-admin'].includes(active)) return <section className="page admin-page"><PermissionState description="Solo la administración de la plataforma puede acceder a esta sección." /></section>
  if (active === 'users' && rol === 'admin') return <Users />
  if (active === 'moderation' && rol === 'admin') return <Moderation />
  if (active === 'privacy-admin' && rol === 'admin') return <PrivacyAdmin />
  if (active === 'subscriptions') return <Pymes key={`pymes-${destino?.vista === 'subscriptions' ? destino.valor ?? '' : 'menu'}`} initial={destino?.vista === 'subscriptions' ? destino.valor as 'pendiente' | 'aprobada' | 'rechazada' | 'suspendida' | undefined : undefined} />
  if (active === 'renewals') return <Renewals onOpenPymes={() => ir('subscriptions', 'pendiente')} onOpenCollections={() => ir('collections')} />
  if (active === 'ongs') return <Ongs key={`ongs-${destino?.vista === 'ongs' ? destino.valor ?? '' : 'menu'}`} initial={destino?.vista === 'ongs' ? destino.valor as 'pendiente' | 'aprobada' | 'rechazada' | undefined : undefined} />
  if (active === 'approvals') return <Approvals />
  if (active === 'collections') return <Collections />
  if (active === 'prospects') return <Prospects />
  if (active === 'public-fichas') return <PublicFichas />
  if (active === 'demand') return <Demand />
  if (active === 'accounts') return <NewAccounts />
  if (active === 'emails') return <SentEmails />
  return <Overview rol={rol} onNavigate={ir} />
}

function Overview({ rol, onNavigate }: { rol: 'admin' | 'asesor'; onNavigate: (vista: string, valor?: string) => void }) {
  const [r, setR] = useState<Resumen | null>(null)
  const [cartera, setCartera] = useState<Cobranza[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    return Promise.all([api<Resumen>('/admin/resumen'), api<Cobranza[]>('/asesor/cobranza')])
      .then(([value, cobranza]) => { setR(value); setCartera(cobranza); setError('') }).catch(e => setError(errorText(e)))
  }, [])
  useEffect(() => { void load() }, [load])
  const total = r ? Math.max(1, r.por_plan.reduce((n, p) => n + p.pymes, 0)) : 1
  const maxIngreso = Math.max(1, ...(r?.ingresos_mensuales ?? []).map(m => m.monto))
  const maxComuna = Math.max(1, ...(r?.pymes_por_comuna ?? []).map(c => c.pymes))
  const pendientes = r ? r.banners_pendientes + r.perfiles_pendientes + r.convenios_pendientes + r.pymes_pendientes + (r.ong_pendientes ?? 0) + (rol === 'admin' ? r.reportes_abiertos + r.privacidad_pendientes : 0) : null
  const pagosRevision = cartera?.filter(c => c.pago_pendiente).length ?? 0
  const porVencer = cartera?.filter(c => !c.pago_pendiente && c.estado === 'al_dia' && diasHasta(c.fin) <= 14).length ?? 0
  const enGracia = cartera?.filter(c => c.estado === 'en_gracia').length ?? 0
  const deudaMora = cartera?.filter(c => c.dias_mora > 0).reduce((n, c) => n + c.monto_clp, 0) ?? 0
  const atencion = r ? [
    { label: 'Pymes esperando verificación', n: r.pymes_pendientes, detalle: 'Revisa documentos y alta del negocio', vista: 'subscriptions', valor: 'pendiente' },
    { label: 'Pagos por confirmar', n: pagosRevision, detalle: 'Transferencias informadas por Pymes', vista: 'subscriptions', valor: 'pendiente' },
    { label: 'Aprobaciones por revisar', n: r.banners_pendientes + r.perfiles_pendientes + r.convenios_pendientes, detalle: `${r.banners_pendientes} banners · ${r.perfiles_pendientes} perfiles ONG · ${r.convenios_pendientes} convenios`, vista: 'approvals' },
    { label: 'ONG por verificar', n: r.ong_pendientes ?? 0, detalle: `${r.animales_disponibles ?? 0} animales disponibles en el catálogo`, vista: 'ongs', valor: 'pendiente' },
    { label: 'Suscripciones por vencer', n: porVencer, detalle: 'Próximos 14 días', vista: 'renewals' },
    { label: 'Suscripciones en gracia', n: enGracia, detalle: `Después de ${DIAS_GRACIA} días bajan a Gratis`, vista: 'renewals' },
    { label: 'Deuda por cobrar', n: cartera?.filter(c => c.derivable).length ?? 0, detalle: `${clp(deudaMora)} en mora`, vista: 'collections' },
    ...(rol === 'admin' ? [
      { label: 'Reportes abiertos', n: r.reportes_abiertos, detalle: 'Meta de resolución: 24 horas', vista: 'moderation' },
      { label: 'Solicitudes de privacidad', n: r.privacidad_pendientes, detalle: 'Plazo legal: 30 días corridos (Ley 21.719)', vista: 'privacy-admin' },
    ] : []),
  ] : []
  return <section className="page admin-page">
    <ProfileCover eyebrow={rol === 'asesor' ? 'ASESORÍA COMERCIAL' : 'CENTRO DE CONTROL'} title={rol === 'asesor' ? 'Tu cartera de Pymes y ONG' : 'Resumen de PetSuite'} avatar={rol === 'asesor' ? <BriefcaseBusiness size={34} /> : <ShieldCheck size={34} />}
      image={rol === 'asesor' ? '/img/collares.jpg' : undefined}
      subtitle={rol === 'asesor' ? `${rolLargo.asesor}: gestionas cuentas, planes, aprobaciones, renovaciones y cobranza.` : 'Datos en vivo de la base de datos de la plataforma.'}
      badges={<span className="chip chip-info">{rolLargo[rol]}</span>}
      stats={r ? [{ label: 'Usuarios', value: r.usuarios }, { label: 'Pymes por verificar', value: r.pymes_pendientes }, { label: 'Animales en adopción', value: r.animales_disponibles ?? 0 }, { label: 'Pendientes de revisión', value: pendientes ?? 0 }] : undefined} />
    {!r && !error && <LoadingState label="Cargando resumen" />}
    {error && <ErrorState message={error} onRetry={() => void load()} />}
    {r && <><div className="admin-metrics"><Metric icon={TrendingUp} label="Ingreso mensual recurrente" value={clp(r.mrr)} trend="Suma de planes vigentes" /><Metric icon={Store} tone="info" label="Pymes verificadas" value={String(r.pymes_activas)} trend={`${r.pymes_pendientes} por verificar · ${r.en_gracia} en gracia`} /><Metric icon={Wallet} tone="success" label="Ingresos (30 días)" value={clp(r.ingresos_30d)} trend="Pagos confirmados" />{rol === 'admin' ? <Metric icon={QrCode} tone="warm" label="Escaneos de QR" value={String(r.escaneos)} trend={`${r.usuarios} usuarios · ${r.suspendidos} suspendidos`} /> : <Metric icon={HeartHandshake} tone="warm" label="ONG en verificación" value={String(r.ong_pendientes ?? 0)} trend={`${r.animales_disponibles ?? 0} animales en adopción`} />}</div>
      {r.kpis && <><div className="section-heading kpi-heading"><div><p className="eyebrow">KPI DE NEGOCIO · ÚLTIMOS 30 DÍAS</p><h2>Cómo se usa Explorar</h2></div></div>
        <div className="admin-metrics"><Metric icon={Eye} tone="info" label="Visitas a negocios" value={String(r.kpis.visitas_30d)} trend="Perfiles abiertos desde Explorar" /><Metric icon={MousePointerClick} tone="warm" label="Tasa de contacto" value={r.kpis.tasa_contacto === null ? 'Sin datos' : `${r.kpis.tasa_contacto} %`} trend={`${r.kpis.contactos_30d} llamadas o WhatsApp`} /><Metric icon={Ticket} tone="success" label="Cupones canjeados" value={String(r.kpis.canjes_30d)} trend="Ventas con ONG aliadas" /></div>
        <div className="admin-bottom-grid"><article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">TRÁFICO</p><h2>Negocios más visitados</h2></div></div><Ranking filas={r.kpis.negocios_top.map(n => [n.nombre, n.visitas])} unidad={['visita', 'visitas']} vacio="Aún no hay visitas en los últimos 30 días." /></article>
          <article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">ALIADOS ESTRATÉGICOS</p><h2>ONG con más canjes</h2></div></div><Ranking filas={r.kpis.ong_top.map(o => [o.ong, o.canjes])} unidad={['canje', 'canjes']} vacio="Aún no hay canjes de cupones en los últimos 30 días." /></article></div></>}
      <div className="admin-bottom-grid"><article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">INGRESOS</p><h2>Últimos 6 meses</h2></div></div>
        {r.ingresos_mensuales?.some(m => m.monto > 0) ? <div className="bar-chart" role="img" aria-label="Ingresos confirmados por mes">{r.ingresos_mensuales.map(m => <div className="bar-column" key={m.mes}><span style={{ height: `${(m.monto / maxIngreso) * 100}%` }} title={`${etiquetaMes(m.mes)}: ${clp(m.monto)}`} /><small>{etiquetaMes(m.mes)}</small></div>)}</div> : <p className="muted">Aún no hay pagos confirmados en los últimos 6 meses.</p>}
        <div className="chart-axis">{r.ingresos_mensuales?.map(m => <small key={m.mes}>{clp(m.monto)}</small>)}</div></article>
        <article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">COBERTURA</p><h2>Pymes por comuna</h2></div></div>
          {r.pymes_por_comuna?.length ? <div className="channel-list">{r.pymes_por_comuna.slice(0, 7).map(c => <div key={c.comuna}><div className="channel-head"><strong>{c.comuna}</strong><small>{c.pymes} {c.pymes === 1 ? 'Pyme' : 'Pymes'}</small></div><div className="channel-bar" aria-hidden="true"><span style={{ width: `${(c.pymes / maxComuna) * 100}%` }} /></div></div>)}</div> : <p className="muted">Aún no hay Pymes verificadas.</p>}</article></div>
      <div className="admin-bottom-grid"><article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">MODELO DE NEGOCIO</p><h2>Pymes por plan</h2></div></div><div className="channel-list">{r.por_plan.map(p => <div key={p.codigo}><div className="channel-head"><PlanBadge plan={p} /><small>{p.pymes} {p.pymes === 1 ? 'Pyme' : 'Pymes'} · {clp((PLANES.find(x => x.codigo === p.codigo)?.precio_mensual_clp ?? 0) * p.pymes)}/mes</small></div><div className="channel-bar" aria-hidden="true"><span style={{ width: `${(p.pymes / total) * 100}%` }} /></div></div>)}</div></article>
        <article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">PENDIENTES DE HOY</p><h2>Requiere tu atención</h2></div></div>
          {atencion.some(a => a.n > 0) ? atencion.filter(a => a.n > 0).map(a => <button type="button" className="health-stat warning pending-item" key={a.label} onClick={() => onNavigate(a.vista, a.valor)}><span className="status-dot" aria-hidden="true" /><div><strong>{a.n} {a.label}</strong><small>{a.detalle}</small></div></button>) : <p className="muted">Todo al día: no hay pendientes por revisar.</p>}</article></div>
      <div className="admin-bottom-grid"><article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">ACTIVIDAD RECIENTE</p><h2>Últimos movimientos</h2></div></div>
        {r.actividad?.length ? <div>{r.actividad.map((a, i) => <div className="purchase-row" key={`${a.tipo}-${a.fecha}-${i}`}><div className="purchase-icon">{a.tipo === 'pago' ? <Wallet size={15} /> : a.tipo === 'ong' ? <HeartHandshake size={15} /> : <Store size={15} />}</div><div><strong>{a.titulo}</strong><small>{a.detalle} · {fechaLarga(a.fecha)}</small></div></div>)}</div> : <p className="muted">Aún no hay movimientos recientes.</p>}</article>
        <article className="admin-table-card"><div className="chart-heading"><div><p className="eyebrow">COMUNIDAD</p><h2>Resumen de la plataforma</h2></div></div>
          <p className="muted">{r.usuarios} usuarios registrados, {r.suspendidos} suspendidos · {r.pymes_activas} Pymes verificadas · {r.escaneos} escaneos de QR · {r.animales_disponibles ?? 0} animales en adopción.</p></article></div></>}
  </section>
}

/** Ranking con barras proporcionales al primero. */
export function Ranking({ filas, unidad, vacio }: { filas: [string, number][]; unidad: [string, string]; vacio: string }) {
  const max = Math.max(1, ...filas.map(([, n]) => n))
  if (!filas.length) return <p className="muted">{vacio}</p>
  return <div className="channel-list">{filas.map(([nombre, n]) => <div key={nombre}><div className="channel-head"><strong>{nombre}</strong><small>{n} {n === 1 ? unidad[0] : unidad[1]}</small></div><div className="channel-bar" aria-hidden="true"><span style={{ width: `${(n / max) * 100}%` }} /></div></div>)}</div>
}

function Users() {
  const [users, setUsers] = useState<Usuario[] | null>(null)
  const [selected, setSelected] = useState<{ user: Usuario; view: 'reports' | 'suspend' } | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'Todos' | 'Activos' | 'Suspendidos'>('Todos')
  const [error, setError] = useState('')
  const load = useCallback(() => api<Usuario[]>(`/admin/usuarios${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`).then(u => { setUsers(u); setError('') }).catch(e => setError(errorText(e))), [query])
  useEffect(() => { const t = setTimeout(() => { void load() }, 250); return () => clearTimeout(t) }, [load])
  const reactivate = async (u: Usuario) => { try { await api(`/admin/usuarios/${u.id}`, { method: 'PATCH', body: { estado: 'activo' } }); await load() } catch (e) { setError(errorText(e)) } }
  const shown = (users || []).filter(u => filter === 'Todos' || (filter === 'Activos' ? u.estado === 'activo' : u.estado === 'suspendido'))
  return <section className="page admin-page"><div className="page-title"><div><p className="eyebrow">ADMINISTRACIÓN</p><h1>Gestión de usuarios</h1><p className="muted">Busca, filtra y administra las cuentas de PetSuite.</p></div><span className="admin-total">{users?.length ?? 0} cuentas</span></div>
    <div className="user-toolbar"><div className="search-field"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre o correo" /></div></div>
    <div className="user-filters">{(['Todos', 'Activos', 'Suspendidos'] as const).map(v => <button key={v} className={filter === v ? 'category-tab active' : 'category-tab'} onClick={() => setFilter(v)}>{v}</button>)}</div>
    {!users && !error && <LoadingState label="Cargando usuarios" />}
    {error && !users && <ErrorState message={error} onRetry={() => void load()} />}
    {error && users && <p className="form-error" role="alert">{error}</p>}
    <div className="admin-table-card user-table polished-user-table"><div className="user-table-head"><span>USUARIO</span><span>ROL</span><span>ESTADO</span><span>ACCIÓN</span></div>
      {shown.map(u => <div className="user-row" key={u.id}><div className="avatar">{iniciales(u.nombre_visible || u.correo)}</div><div className="user-identity"><strong>{u.nombre_visible}</strong><small>{u.correo}</small><button type="button" className="text-button user-reports-link" onClick={() => setSelected({ user: u, view: 'reports' })}>Ver denuncias</button>{u.suspension && <small>{u.suspension.tipo === 'temporal' ? `Hasta ${new Date(u.suspension.hasta!).toLocaleDateString('es-CL')}` : 'Suspensión permanente'} · {u.suspension.motivo.replaceAll('_', ' ')}</small>}</div><span className="user-role">{rolLabel[u.rol] || u.rol}</span><span className={`user-status ${u.estado}`}>{u.estado === 'activo' ? 'Activo' : 'Suspendido'}</span>{u.rol === 'admin' ? <span /> : <button className={u.estado === 'activo' ? 'secondary' : 'primary'} onClick={() => u.estado === 'activo' ? setSelected({ user: u, view: 'suspend' }) : void reactivate(u)}>{u.estado === 'activo' ? 'Suspender' : 'Reactivar'}</button>}</div>)}
      {users && shown.length === 0 && <EmptyState title="Sin usuarios para este filtro" description="Prueba otra búsqueda o cambia el estado." action="Ver todos" onAction={() => { setQuery(''); setFilter('Todos') }} />}</div>{selected && <SuspensionReview key={`${selected.user.id}-${selected.view}`} user={selected.user} initialView={selected.view} onClose={() => setSelected(null)} onConfirmed={load} />}</section>
}

// UC-20 · Cola de reportes (más antiguos primero) e historial. Quitar o mantener; lo quitado se puede restaurar.
// Reincidencia en el muro → suspender al autor (UC-21).
function Moderation() {
  const [tab, setTab] = useState<'abiertos' | 'resueltos'>('abiertos')
  const [reports, setReports] = useState<Reporte[] | null>(null)
  const [pendientes, setPendientes] = useState<number | null>(null)
  const [selected, setSelected] = useState<Reporte | null>(null)
  const [query, setQuery] = useState('')
  const [tipo, setTipo] = useState<'todos' | TipoReporte>('todos')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const load = useCallback(async () => {
    try {
      const [lista, abiertos] = await Promise.all([api<Reporte[]>(`/admin/reportes?estado=${tab}`), tab === 'abiertos' ? Promise.resolve(null) : api<Reporte[]>('/admin/reportes')])
      setReports(lista); setPendientes(abiertos ? abiertos.length : lista.length); setError('')
    } catch (e) { setError(errorText(e)) }
  }, [tab])
  useEffect(() => { setReports(null); void load() }, [load])
  const act = async (r: Reporte, accion: () => Promise<unknown>) => { setBusy(r.id); try { await accion(); await load() } catch (e) { setError(errorText(e)) } finally { setBusy(null) } }
  const decide = (r: Reporte, decision: 'ocultar' | 'mantener') => act(r, () => api(`/admin/reportes/${r.id}`, { method: 'PATCH', body: { decision } }))
  const restaurar = (r: Reporte) => act(r, () => api(`/admin/reportes/${r.id}/restaurar`, { method: 'POST' }))
  const shown = (reports || []).filter(r => (tipo === 'todos' || r.objeto_tipo === tipo) && `${r.autor} ${r.contenido} ${r.motivo} ${r.contexto}`.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')))
  const n = pendientes ?? 0
  const historial = tab === 'resueltos'
  const cuando = (r: Reporte) => new Date(r.resuelto_en ?? r.creado_en).toLocaleString('es-CL')
  return <section className="page admin-page moderation-page"><div className="page-title"><div><p className="eyebrow">MODERACIÓN</p><h1>Reportes de contenido</h1><p className="muted">Revisa cada reporte contra las normas de la comunidad. Lo que quitas se puede restaurar desde el historial.</p></div><span className="moderation-title-count">{n} {n === 1 ? 'pendiente' : 'pendientes'}</span></div>
    <section className="moderation-panel" aria-label={historial ? 'Historial de reportes' : 'Cola de reportes'}><div className="moderation-panel-header"><div><p className="eyebrow">{historial ? 'RESUELTOS' : 'CASOS ABIERTOS'}</p><h2>{historial ? 'Historial de decisiones' : 'Cola de revisión'}</h2><p className="muted">{historial ? 'Las últimas decisiones, de la más reciente a la más antigua.' : n ? 'Ordenados del más antiguo al más reciente.' : 'Todos los reportes han sido revisados.'}</p></div><label className="moderation-search"><Search size={18} aria-hidden="true" /><span className="sr-only">Buscar reporte</span><input type="search" placeholder="Buscar autor o contenido" value={query} onChange={e => setQuery(e.target.value)} /></label></div>
      <div className="user-filters" role="group" aria-label="Vista de reportes">{([['abiertos', 'Por revisar'], ['resueltos', 'Historial']] as const).map(([v, t]) => <button type="button" key={v} className={tab === v ? 'category-tab active' : 'category-tab'} aria-pressed={tab === v} onClick={() => setTab(v)}>{t}</button>)}</div>
      <div className="user-filters" role="group" aria-label="Tipo de contenido">{(['todos', ...TIPOS_REPORTE] as const).map(v => <button type="button" key={v} className={tipo === v ? 'category-tab active' : 'category-tab'} aria-pressed={tipo === v} onClick={() => setTipo(v)}>{v === 'todos' ? 'Todos' : ETIQUETA_TIPO_REPORTE[v]}</button>)}</div>
      {!reports && !error && <LoadingState label="Cargando reportes" />}
      {error && !reports && <ErrorState message={error} onRetry={() => void load()} />}
      {error && reports && <p className="form-error" role="alert">{error}</p>}
      {reports && (shown.length ? <div className="moderation-list">{shown.map(r => <article className="moderation-row" key={r.id}><div className="moderation-identity"><div className="avatar moderation-avatar">{iniciales(r.autor || '??')}</div><div><h3>{r.autor || 'Autor desconocido'}</h3><p><span className="chip">{ETIQUETA_TIPO_REPORTE[r.objeto_tipo]}</span>{r.contexto && <small> {r.contexto}</small>}</p><p>“{r.contenido || 'Contenido no disponible'}”</p><p><small>Motivo: {r.motivo} · Reportó {r.reportante} · {new Date(r.creado_en).toLocaleString('es-CL')}</small></p>{historial && <p><span className={`chip ${r.estado === 'resuelto_ocultado' ? 'chip-alert' : r.estado === 'resuelto_restaurado' ? 'chip-info' : 'chip-ok'}`}>{ETIQUETA_DECISION[r.estado]}</span> <small>{r.resuelto_por ? `por ${r.resuelto_por} · ` : ''}{cuando(r)}</small></p>}</div></div>
        <div className="moderation-actions">{historial
          ? r.restaurable ? <button type="button" className="secondary" disabled={busy === r.id} onClick={() => void restaurar(r)}><Undo2 size={16} /> Restaurar contenido</button> : r.estado === 'resuelto_ocultado' ? <small className="muted">No se puede restaurar: el contenido ya no existe</small> : null
          : <><button type="button" className="secondary" disabled={busy === r.id} onClick={() => void decide(r, 'mantener')}><Check size={16} /> Mantener</button><button type="button" className="secondary" disabled={busy === r.id} onClick={() => void decide(r, 'ocultar')}><Trash2 size={16} /> Quitar contenido</button>{(r.objeto_tipo === 'publicacion' || r.objeto_tipo === 'comentario') && <button type="button" className="primary" disabled={!r.autor_id} onClick={() => setSelected(r)}><ShieldAlert size={16} /> Quitar y suspender</button>}</>}</div></article>)}</div> : <EmptyState title={query || tipo !== 'todos' ? 'Sin resultados' : historial ? 'Sin decisiones todavía' : 'Todo al día'} description={query || tipo !== 'todos' ? 'Prueba con otra búsqueda o tipo de contenido.' : historial ? 'Aquí aparecerán los reportes que resuelvas.' : 'No hay reportes por revisar.'} action={query || tipo !== 'todos' ? 'Quitar filtros' : undefined} onAction={() => { setQuery(''); setTipo('todos') }} />)}
    </section>{selected?.autor_id && <SuspensionReview key={selected.id} user={{ id: selected.autor_id, nombre_visible: selected.autor || 'Autor desconocido' }} relatedReportId={selected.id} onClose={() => setSelected(null)} onConfirmed={load} />}</section>
}

// UC-19 · Verificación de Pymes y pago por transferencia (SP3.2).
function Pymes({ initial }: { initial?: 'pendiente' | 'aprobada' | 'rechazada' | 'suspendida' }) {
  const [state, setState] = useState<'pendiente' | 'aprobada' | 'rechazada' | 'suspendida'>(initial ?? 'pendiente')
  const [rows, setRows] = useState<PymePendiente[] | null>(null)
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [plan, setPlan] = useState('')
  const [comuna, setComuna] = useState('')
  const load = useCallback(() => api<PymePendiente[]>(`/admin/pymes?estado=${state}`).then(r => { setRows(r); setError('') }).catch(e => setError(errorText(e))), [state])
  useEffect(() => { void load() }, [load])
  const decide = async (p: PymePendiente, decision: 'aprobar' | 'rechazar' | 'suspender') => { setError(''); try { await api(`/admin/pymes/${p.id}/verificacion`, { method: 'PATCH', body: { decision } }); await load() } catch (e) { setError(errorText(e)) } }
  const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es')
  const planes = [...new Set((rows ?? []).flatMap(p => [p.plan, p.plan_vigente]).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es'))
  const comunas = [...new Set((rows ?? []).map(p => p.comuna).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'es'))
  const filtradas = (rows ?? []).filter(p => (!query.trim() || normalizar(`${p.nombre_comercial} ${p.rut_empresa}`).includes(normalizar(query.trim()))) && (!plan || p.plan === plan || p.plan_vigente === plan) && (!comuna || p.comuna === comuna))
  return <section className="page admin-page"><div className="page-title"><div><p className="eyebrow">ADMINISTRACIÓN</p><h1>Pymes y suscripciones</h1><p className="muted">Revisa los documentos del negocio (patente comercial, resolución sanitaria y, si es empresa, su constitución) antes de publicarlo, y confirma los pagos por transferencia. Los pagos con Mercado Pago se confirman solos cuando Mercado Pago informa el pago.</p></div></div>
    <div className="user-filters">{(['pendiente', 'aprobada', 'rechazada', 'suspendida'] as const).map(v => <button key={v} className={state === v ? 'category-tab active' : 'category-tab'} onClick={() => setState(v)}>{v[0].toUpperCase() + v.slice(1)}s</button>)}</div>
    <div className="user-toolbar"><div className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Buscar Pyme por nombre o RUT" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar por nombre o RUT" /></div><select aria-label="Filtrar por plan" value={plan} onChange={e => setPlan(e.target.value)}><option value="">Todos los planes</option>{planes.map(x => <option key={x} value={x}>{x}</option>)}</select><select aria-label="Filtrar por comuna" value={comuna} onChange={e => setComuna(e.target.value)}><option value="">Todas las comunas</option>{comunas.map(x => <option key={x} value={x}>{x}</option>)}</select></div>
    {!rows && !error && <LoadingState label="Cargando Pymes" />}
    {error && !rows && <ErrorState message={error} onRetry={() => void load()} />}
    {error && rows && <p className="form-error" role="alert">{error}</p>}
    <div className="admin-table-card user-table">{filtradas.map(p => <div className="user-row" key={p.id}><div className="avatar">{iniciales(p.nombre_comercial)}</div><div className="user-identity"><strong>{p.nombre_comercial}</strong><small>{p.rut_empresa} · {p.rubro} · {p.comuna}</small><small>{p.solicitud === 'renovacion' ? 'Renovación o cambio de plan' : 'Alta'}{p.plan ? ` · plan ${p.plan}` : ''}: {p.monto_clp ? clp(p.monto_clp) : 'sin costo'}{p.canal ? ` · ${p.canal === 'orcob' ? 'Orcob' : p.canal === 'mercadopago' ? 'Mercado Pago' : 'transferencia'}` : ''}{p.referencia ? ` · ref. ${p.referencia}` : ''}</small><small>Rige hoy: {p.plan_vigente} · {p.sucursales} {p.sucursales === 1 ? 'local' : 'locales'} · {p.equipo} en equipo</small><small>Documentos: {p.documentos_faltan?.length ? `falta ${p.documentos_faltan.join(', ')}` : 'obligatorios completos'} · <button type="button" className="text-button inline-link" aria-expanded={abierta === p.id} onClick={() => setAbierta(abierta === p.id ? null : p.id)}>{abierta === p.id ? 'Ocultar documentos' : `Revisar documentos (${p.documentos_subidos ?? 0})`}</button></small>{abierta === p.id && <PymeDocumentsReview pymeId={p.id} onChange={load} />}</div><span className={`user-status ${p.estado_verificacion === 'aprobada' ? 'activo' : 'suspendido'}`}>{p.solicitud === 'renovacion' && state === 'pendiente' ? 'pago en revisión' : p.estado_verificacion}</span>
      {p.solicitud === 'renovacion' && state === 'pendiente' && p.canal === 'mercadopago'
        ? <div><small className="muted">Se confirma solo cuando Mercado Pago informa el pago.</small><button className="secondary" onClick={() => decide(p, 'rechazar')}>Cancelar solicitud</button></div>
        : p.solicitud === 'renovacion' && state === 'pendiente'
        ? <div><button className="primary" onClick={() => decide(p, 'aprobar')}>Confirmar pago</button><button className="secondary" onClick={() => decide(p, 'rechazar')}>Rechazar pago</button></div>
        : <div>{p.estado_verificacion !== 'aprobada' && <button className="primary" onClick={() => decide(p, 'aprobar')}>Aprobar y activar</button>}{p.estado_verificacion === 'pendiente' && <button className="secondary" onClick={() => decide(p, 'rechazar')}>Rechazar</button>}{p.estado_verificacion === 'aprobada' && <button className="secondary" onClick={() => decide(p, 'suspender')}>Suspender</button>}</div>}</div>)}
      {rows && rows.length === 0 && <EmptyState title="Sin Pymes en este estado" description="Selecciona otro estado o vuelve más tarde." action="Actualizar" onAction={() => void load()} />}
      {rows && rows.length > 0 && filtradas.length === 0 && <EmptyState title="Sin resultados" description="Prueba con otra búsqueda o cambia los filtros." action="Quitar filtros" onAction={() => { setQuery(''); setPlan(''); setComuna('') }} />}</div></section>
}

// UC-28 · Verificar ONG. Hasta entonces sus animales quedan como borrador y no salen en el catálogo público.
function Ongs({ initial }: { initial?: 'pendiente' | 'aprobada' | 'rechazada' }) {
  const [state, setState] = useState<'pendiente' | 'aprobada' | 'rechazada'>(initial ?? 'pendiente')
  const [rows, setRows] = useState<OngPendiente[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => api<OngPendiente[]>(`/admin/ong?estado=${state}`).then(setRows).catch(e => setError(errorText(e))), [state])
  useEffect(() => { void load() }, [load])
  const decide = async (o: OngPendiente, decision: 'aprobar' | 'rechazar') => { try { await api(`/admin/ong/${o.id}/verificacion`, { method: 'PATCH', body: { decision } }); await load() } catch (e) { setError(errorText(e)) } }
  return <section className="page admin-page"><div className="page-title"><div><p className="eyebrow">ADMINISTRACIÓN</p><h1>Verificación de ONG</h1><p className="muted">Revisa las organizaciones de rescate y adopción antes de publicar sus animales en el catálogo.</p></div></div>
    <div className="user-filters">{(['pendiente', 'aprobada', 'rechazada'] as const).map(v => <button key={v} className={state === v ? 'category-tab active' : 'category-tab'} onClick={() => setState(v)}>{v[0].toUpperCase() + v.slice(1)}s</button>)}</div>
    {!rows && !error && <LoadingState label="Cargando organizaciones" />}
    {error && !rows && <ErrorState message={error} onRetry={() => void load()} />}
    {error && rows && <p className="form-error" role="alert">{error}</p>}
    <div className="admin-table-card user-table">{rows?.map(o => <div className="user-row" key={o.id}><div className="avatar">{iniciales(o.nombre)}</div><div className="user-identity"><strong>{o.nombre}</strong><small>{o.tipo.replace('_', ' ')} · {o.comuna}{o.contacto ? ` · ${o.contacto}` : ''}</small><small>{o.animales} {o.animales === 1 ? 'animal cargado' : 'animales cargados'}</small></div><span className={`user-status ${o.estado_verificacion === 'aprobada' ? 'activo' : 'suspendido'}`}>{o.estado_verificacion}</span>
      <div>{o.estado_verificacion !== 'aprobada' && <button className="primary" onClick={() => decide(o, 'aprobar')}>Aprobar</button>}{o.estado_verificacion === 'pendiente' && <button className="secondary" onClick={() => decide(o, 'rechazar')}>Rechazar</button>}</div></div>)}
      {rows && rows.length === 0 && <EmptyState title="Sin organizaciones en este estado" description="Selecciona otro estado o vuelve más tarde." action="Actualizar" onAction={() => void load()} />}</div></section>
}
