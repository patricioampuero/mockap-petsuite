// Certificados con QR y adjuntos de la Ficha Única (src/shared/certificados.ts).
// La clínica emite y anula; el tutor los ve y comparte; cualquiera verifica un certificado en #certificado/<código>.
import { useCallback, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { BadgeCheck, Ban, Download, ExternalLink, FileText, Paperclip, Printer, ShieldAlert } from 'lucide-react'
import { ApiError, api, errorText, fechaLarga } from '../../shared/api'
import { descargarArchivo } from '../../shared/archivos'
import { TITULO_CERTIFICADO, urlCertificado, MAX_ADJUNTOS_POR_REGISTRO, type Adjunto, type Certificado, type CertificadoPublico, type TipoCertificado } from '../../shared/certificados'
import { EmptyState, ErrorState, LoadingState } from '../../shared/feedback'
import { LogoMark } from '../../shared/media'
import { ShareButton } from '../../shared/share'
import { prepararDocumento } from '../business/business-documents'

const base = () => `${window.location.origin}${import.meta.env.BASE_URL}`
const enlace = (codigo: string) => `${import.meta.env.BASE_URL}#certificado/${codigo}`
const kb = (bytes: number) => bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`
const sexo = (s: string | null) => s === 'macho' ? 'Macho' : s === 'hembra' ? 'Hembra' : null

// ---------- Verificación pública ----------
export function PaginaCertificado({ codigo }: { codigo: string }) {
  const [c, setC] = useState<CertificadoPublico | null>(null)
  const [error, setError] = useState<{ status: number; message: string } | null>(null)
  const [qr, setQr] = useState('')
  const load = useCallback(() => {
    setError(null)
    api<CertificadoPublico>(`/certificados/${encodeURIComponent(codigo)}`).then(setC).catch(e => setError({ status: e instanceof ApiError ? e.status : 0, message: errorText(e) }))
  }, [codigo])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    QRCode.toDataURL(urlCertificado(base(), codigo), { width: 600, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#171717', light: '#ffffff' } }).then(setQr).catch(() => setQr(''))
  }, [codigo])

  return <div className="emergency-page cert-page"><main className="emergency-card cert-card">
    <div className="public-emergency-brand"><span className="brand-mark"><LogoMark /></span> PetSuite <span>VERIFICACIÓN DE CERTIFICADO</span></div>
    {!c && !error && <LoadingState label="Verificando el certificado" rows={3} />}
    {error && (error.status === 404
      ? <EmptyState title="Certificado no encontrado" description="El código no corresponde a ningún certificado emitido en PetSuite. Revisa que el enlace o el QR estén completos." />
      : <ErrorState message={error.message} onRetry={load} />)}
    {c && <>
      <div className={c.anulado ? 'cert-status is-void' : 'cert-status'} role="status">
        {c.anulado ? <Ban size={22} aria-hidden="true" /> : <BadgeCheck size={22} aria-hidden="true" />}
        <div><strong>{c.anulado ? 'Certificado anulado: ya no es válido' : 'Certificado válido'}</strong>
          <span>{c.anulado ? `La clínica lo anuló el ${fechaLarga(c.anulado_en!)}.` : `Emitido en PetSuite por ${c.clinica}, una veterinaria validada.`}</span></div>
      </div>
      <header className="cert-head"><p className="eyebrow">{c.clinica.toUpperCase()}</p><h1>{c.titulo}</h1><p className="muted">Emitido el {fechaLarga(c.emitido_en)}</p></header>
      <dl className="cert-facts">
        <div><dt>Mascota</dt><dd>{c.mascota.nombre}</dd></div>
        <div><dt>Especie</dt><dd>{c.mascota.especie}{c.mascota.raza ? ` · ${c.mascota.raza}` : ''}</dd></div>
        {sexo(c.mascota.sexo) && <div><dt>Sexo</dt><dd>{sexo(c.mascota.sexo)}</dd></div>}
        {c.mascota.fecha_nacimiento && <div><dt>Nacimiento</dt><dd>{fechaLarga(c.mascota.fecha_nacimiento)}</dd></div>}
      </dl>
      {c.tipo === 'vacunas' && <section className="cert-section"><h2>Vacunas aplicadas</h2>
        <table className="cert-table"><thead><tr><th scope="col">Vacuna</th><th scope="col">Fecha</th><th scope="col">Próxima dosis</th></tr></thead>
          <tbody>{c.vacunas.map((v, i) => <tr key={`${v.nombre}-${i}`}><td>{v.nombre}</td><td>{fechaLarga(v.fecha)}</td><td>{v.proxima ? fechaLarga(v.proxima) : '—'}</td></tr>)}</tbody></table></section>}
      {c.tipo === 'salud' && <section className="cert-section"><h2>Declaración</h2><p>{c.clinica} examinó a {c.mascota.nombre} y la encontró clínicamente sana a la fecha de emisión.</p></section>}
      {c.observaciones && <section className="cert-section"><h2>Observaciones</h2><p>{c.observaciones}</p></section>}
      <footer className="cert-foot">
        <div className="cert-sign"><span>Firma</span><strong>{c.veterinario}</strong><small>{c.clinica}</small><small className="cert-code">Código {c.codigo}</small></div>
        {qr && <figure className="cert-qr"><img src={qr} alt="" /><figcaption>Escanea para verificar en PetSuite</figcaption></figure>}
      </footer>
      <p className="cert-note">PetSuite confirma que una veterinaria validada emitió este certificado. La clínica responde por su contenido.</p>
      <div className="cert-actions no-print">
        <button className="primary" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Imprimir</button>
        <ShareButton hash={`#certificado/${c.codigo}`} title={c.titulo} text={`${c.titulo} de ${c.mascota.nombre}`} label="Compartir enlace" />
      </div>
    </>}
  </main></div>
}

// ---------- Certificados en la ficha ----------
/** Lista de certificados de la mascota. Con clinica (la clínica con acceso de registro), además emite y anula los suyos. */
export function CertificadosFicha({ mascotaId, clinica, onError }: { mascotaId: string; clinica?: string; onError?: (m: string) => void }) {
  const [lista, setLista] = useState<Certificado[] | null>(null)
  const [error, setError] = useState('')
  const [tipo, setTipo] = useState<TipoCertificado>('vacunas')
  const [obs, setObs] = useState('')
  const [anulando, setAnulando] = useState<Certificado | null>(null)
  const [motivo, setMotivo] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => api<Certificado[]>(`/mascotas/${mascotaId}/certificados`).then(l => { setLista(l); setError('') }).catch(e => setError(errorText(e))), [mascotaId])
  useEffect(() => { void load() }, [load])
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try { await fn(); setObs(''); setAnulando(null); setMotivo(''); setError(''); await load() } catch (e) { setError(errorText(e)); onError?.(errorText(e)) } finally { setBusy(false) }
  }
  const emitir = (event: React.FormEvent) => {
    event.preventDefault()
    void run(() => api(`/mascotas/${mascotaId}/certificados`, { method: 'POST', body: { tipo, ...(obs.trim() && { observaciones: obs.trim() }) } }))
  }
  const anular = (event: React.FormEvent) => {
    event.preventDefault()
    if (motivo.trim().length < 5) { setError('Indica el motivo de la anulación (mínimo 5 caracteres)'); return }
    void run(() => api(`/mascotas/${mascotaId}/certificados/${anulando!.id}/anular`, { method: 'POST', body: { motivo: motivo.trim() } }))
  }

  return <section className="cert-panel" aria-labelledby={`cert-${mascotaId}`}>
    <div className="pet-section-head"><div><p className="eyebrow">DOCUMENTOS VERIFICABLES</p><h3 id={`cert-${mascotaId}`}>Certificados</h3></div></div>
    {!lista && !error && <LoadingState label="Cargando certificados" rows={1} />}
    {lista && !lista.length && <p className="muted">{clinica ? 'Aún no hay certificados. Emite uno de vacunación o de salud: lleva un QR para verificarlo.' : 'La veterinaria puede emitir un certificado de vacunación o de salud con un QR para verificarlo.'}</p>}
    {lista && lista.length > 0 && <ul className="cert-list">{lista.map(c => <li key={c.id} className={c.anulado ? 'is-void' : ''}>
      <FileText size={18} aria-hidden="true" />
      <div><strong>{c.titulo}</strong><small>{c.clinica} · {c.veterinario} · {fechaLarga(c.emitido_en)}</small>{c.anulado && <small>Anulado: {c.motivo_anulacion}</small>}</div>
      <span className={c.anulado ? 'chip chip-alert' : 'chip chip-ok'}>{c.anulado ? 'Anulado' : 'Válido'}</span>
      <div className="cert-list-actions">
        <a className="text-button" href={enlace(c.codigo)} target="_blank" rel="noopener">Ver e imprimir <ExternalLink size={13} aria-hidden="true" /><span className="sr-only"> (se abre en otra pestaña)</span></a>
        {clinica && !c.anulado && c.clinica === clinica && <button type="button" className="text-button danger-text" onClick={() => { setAnulando(c); setMotivo('') }}>Anular</button>}
      </div>
    </li>)}</ul>}
    {anulando && <form className="void-form" onSubmit={anular} noValidate><p><strong>Anular «{anulando.titulo}»</strong><br /><small>Quien escanee su QR verá que ya no es válido. No se borra.</small></p>
      <label>Motivo<input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej. datos de la mascota equivocados" /></label>
      <div className="modal-actions"><button type="button" className="secondary" onClick={() => setAnulando(null)}>Cancelar</button><button className="primary" disabled={busy}>Anular certificado</button></div></form>}
    {clinica && <form className="settings-form-grid cert-form" onSubmit={emitir} noValidate>
      <label>Tipo de certificado<select value={tipo} onChange={e => setTipo(e.target.value as TipoCertificado)}>{(Object.keys(TITULO_CERTIFICADO) as TipoCertificado[]).map(t => <option key={t} value={t}>{TITULO_CERTIFICADO[t]}</option>)}</select></label>
      <label>Observaciones (opcional)<input value={obs} maxLength={500} onChange={e => setObs(e.target.value)} placeholder={tipo === 'salud' ? 'Ej. Apta para viajar' : 'Ej. Esquema completo'} /></label>
      <p className="form-note">{tipo === 'vacunas' ? 'Incluye las vacunas vigentes registradas en la ficha.' : 'Declara que la mascota está clínicamente sana hoy.'} No incluye alergias, medicamentos ni datos del tutor.</p>
      <div className="form-actions-inline"><button className="primary" disabled={busy}>Emitir certificado</button></div>
    </form>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>
}

// ---------- Adjuntos ----------
export function useAdjuntos(mascotaId: string) {
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([])
  const load = useCallback(() => api<Adjunto[]>(`/mascotas/${mascotaId}/adjuntos`).then(setAdjuntos).catch(() => setAdjuntos([])), [mascotaId])
  useEffect(() => { void load() }, [load])
  return { adjuntos, reload: load }
}

/** Archivos de un registro. Con puedeSubir (la clínica que hizo el registro), además permite adjuntar uno nuevo. */
export function AdjuntosRegistro({ mascotaId, registroId, adjuntos, puedeSubir, onSubido }: { mascotaId: string; registroId?: string; adjuntos: Adjunto[]; puedeSubir?: boolean; onSubido?: () => void }) {
  const [error, setError] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  if (!registroId) return null
  const propios = adjuntos.filter(a => a.registro_id === registroId)
  const descargar = async (a: Adjunto) => { try { setError(''); await descargarArchivo(`/mascotas/${mascotaId}/adjuntos/${a.id}/archivo`, a.nombre) } catch (e) { setError(errorText(e)) } }
  const subir = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = event.target.files?.[0]
    event.target.value = ''
    if (!archivo) return
    setSubiendo(true); setError('')
    try { await api(`/mascotas/${mascotaId}/registros/${registroId}/adjuntos`, { method: 'POST', body: await prepararDocumento(archivo) }); onSubido?.() }
    catch (e) { setError(e instanceof Error && !(e instanceof ApiError) ? e.message : errorText(e)) } finally { setSubiendo(false) }
  }
  if (!propios.length && !puedeSubir) return null
  return <div className="record-files">
    {propios.map(a => <button type="button" key={a.id} className="record-file" onClick={() => void descargar(a)} aria-label={`Descargar ${a.nombre}`}>
      <Paperclip size={14} aria-hidden="true" /><span>{a.nombre}</span><small>{kb(a.bytes)}</small><Download size={14} aria-hidden="true" /></button>)}
    {puedeSubir && propios.length < MAX_ADJUNTOS_POR_REGISTRO && <label className="record-file is-upload">
      <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" disabled={subiendo} onChange={e => void subir(e)} />
      <Paperclip size={14} aria-hidden="true" /><span>{subiendo ? 'Subiendo…' : 'Adjuntar PDF o foto'}</span></label>}
    {error && <small className="form-error" role="alert"><ShieldAlert size={13} aria-hidden="true" /> {error}</small>}
  </div>
}
