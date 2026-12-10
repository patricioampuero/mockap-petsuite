// Ventana para reportar contenido a moderación: publicaciones y comentarios del muro, animales en adopción, negocios y
// mensajes de chat. Todos los reportes van a POST /reportes y los revisa el administrador.
import { useState } from 'react'
import { Flag, X } from 'lucide-react'
import { api, errorText, getSession } from './api'
import { useModalFocus } from './accessibility'
import { ETIQUETA_TIPO_REPORTE, type TipoReporte } from './moderacion'
import { moderationMessageSchema } from './validators'

export type ReportTarget = { tipo: TipoReporte; id: string; autor: string }

const QUE: Record<TipoReporte, string> = { publicacion: 'la publicación', comentario: 'el comentario', animal: 'la ficha del animal', negocio: 'el negocio', mensaje: 'el mensaje' }

export function ReportDialog({ target, onClose, onSaved }: { target: ReportTarget; onClose: () => void; onSaved: () => void }) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState(false)
  const [done, setDone] = useState(false)
  useModalFocus(onClose, done ? undefined : '#report-post-reason', done ? 'sent' : 'editing')
  const que = QUE[target.tipo]
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const result = moderationMessageSchema.safeParse(message)
    if (!result.success) { setError(result.error.issues[0]?.message || 'Explica el reporte'); setFieldError(true); requestAnimationFrame(() => document.getElementById('report-post-reason')?.focus()); return }
    try { await api('/reportes', { method: 'POST', body: { objeto_tipo: target.tipo, objeto_id: target.id, motivo: result.data.slice(0, 200) } }); setDone(true) } catch (e) { setError(errorText(e)); setFieldError(false) }
  }
  if (done) return <div className="modal-backdrop"><div className="modal report-post-modal"><p className="eyebrow">REPORTE ENVIADO</p><h2>Gracias por avisar</h2><p className="muted" role="status">El equipo de moderación revisará {que} en un plazo objetivo de 24 horas.</p><div className="modal-actions"><button className="primary" onClick={onSaved}>Listo</button></div></div></div>
  return <div className="modal-backdrop"><form className="modal report-post-modal" onSubmit={submit} noValidate><button type="button" className="close" aria-label="Cerrar reporte" onClick={onClose}><X size={20} /></button><p className="eyebrow">REPORTAR · {ETIQUETA_TIPO_REPORTE[target.tipo].toUpperCase()}</p><h2>Cuéntanos qué pasó</h2><p className="muted">Tu mensaje ayudará al equipo de moderación a revisar {que} de {target.autor}.</p><label htmlFor="report-post-reason">Motivo del reporte<textarea id="report-post-reason" rows={5} maxLength={200} value={message} aria-invalid={fieldError} aria-describedby={fieldError ? 'report-post-error' : undefined} onChange={e => { setMessage(e.target.value); setError(''); setFieldError(false) }} placeholder="Describe lo sucedido..." /></label>{error && <p className="form-error" id={fieldError ? 'report-post-error' : undefined} role={fieldError ? undefined : 'alert'}>{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary" type="submit">Enviar reporte</button></div></form></div>
}

/** Botón discreto «Reportar» con su ventana. Sin sesión no se muestra: reportar pide una cuenta. */
export function ReportButton({ target, label, className = '' }: { target: ReportTarget; label: string; className?: string }) {
  const [open, setOpen] = useState(false)
  if (!getSession()) return null
  return <>
    <button type="button" className={`text-button report-link ${className}`.trim()} onClick={() => setOpen(true)}><Flag size={14} aria-hidden="true" /> {label}</button>
    {open && <ReportDialog target={target} onClose={() => setOpen(false)} onSaved={() => setOpen(false)} />}
  </>
}
