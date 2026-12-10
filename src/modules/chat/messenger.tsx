// Piezas visuales del chat, al estilo de Messenger: avatar, burbujas agrupadas con la hora entre grupos y «Visto»,
// la caja para escribir y la ventana flotante. Las usan el chat con negocios y ONG y el de quien encontró una mascota.
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Minus, Send, X } from 'lucide-react'
import { errorText } from '../../shared/api'
import { Photo } from '../../shared/media'
import { ReportButton } from '../../shared/report-dialog'
import { mensajeChatSchema, MAX_TEXTO_CHAT, type LadoChat } from '../../shared/chat'

const MINUTO = 60_000
/** Mensajes seguidos del mismo lado con menos de 5 minutos entre sí forman un grupo; con más de 30, va la hora en medio. */
const PAUSA_GRUPO = 5 * MINUTO
const PAUSA_HORA = 30 * MINUTO

const hora = (d: Date) => d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
export const horaCorta = (iso: string) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? hora(d) : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
}
const separador = (iso: string) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? `Hoy, ${hora(d)}` : `${d.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })}, ${hora(d)}`
}
const pausa = (a: string, b: string) => new Date(b).getTime() - new Date(a).getTime()

export function AvatarChat({ nombre, foto, chico }: { nombre: string; foto?: string | null; chico?: boolean }) {
  return <Photo src={foto} nombre={nombre} className={chico ? 'msn-avatar is-chico' : 'msn-avatar'} />
}

type MensajeVista = { id?: string; de: LadoChat; texto: string; creado_en: string; oculto?: boolean }

/** Burbujas de una conversación. propio = el lado de quien mira; vistoEn = hasta cuándo leyó el otro lado. */
export function ListaMensajes({ mensajes, propio, otro, fotoOtro, vistoEn, aviso, reportable }: { mensajes: MensajeVista[]; propio: LadoChat; otro: string; fotoOtro?: string | null; vistoEn: string | null; aviso?: ReactNode; reportable?: boolean }) {
  const lista = useRef<HTMLOListElement>(null)
  // Al llegar mensajes nuevos, la lista baja hasta el último sin mover la página.
  useEffect(() => { const el = lista.current; if (el) el.scrollTop = el.scrollHeight }, [mensajes.length])
  const ultimo = mensajes.at(-1)
  const estado = ultimo?.de === propio ? (vistoEn && vistoEn >= ultimo.creado_en ? 'Visto' : 'Enviado') : null
  return <ol ref={lista} className="msn-mensajes" aria-label={`Mensajes con ${otro}`} aria-live="polite">
    {aviso && <li className="msn-aviso">{aviso}</li>}
    {mensajes.map((m, i) => {
      const antes = mensajes[i - 1], despues = mensajes[i + 1]
      const conHora = !antes || pausa(antes.creado_en, m.creado_en) > PAUSA_HORA
      const inicio = conHora || antes.de !== m.de || pausa(antes.creado_en, m.creado_en) > PAUSA_GRUPO
      const fin = !despues || despues.de !== m.de || pausa(m.creado_en, despues.creado_en) > PAUSA_GRUPO
      const mio = m.de === propio
      return <Fragment key={m.id ?? `${m.creado_en}-${i}`}>
        {conHora && <li className="msn-separador"><time dateTime={m.creado_en}>{separador(m.creado_en)}</time></li>}
        <li className={`msn-fila${mio ? ' es-mia' : ''}${inicio ? ' es-inicio' : ''}${fin ? ' es-fin' : ''}`}>
          {!mio && <span className="msn-fila-avatar" aria-hidden="true">{fin && <AvatarChat nombre={otro} foto={fotoOtro} chico />}</span>}
          <p className={`msn-burbuja${m.oculto ? ' es-quitado' : ''}`} title={new Date(m.creado_en).toLocaleString('es-CL')}><span className="sr-only">{mio ? 'Tú' : otro}, {hora(new Date(m.creado_en))}: </span>{m.texto}</p>
          {reportable && !mio && !m.oculto && m.id && <ReportButton target={{ tipo: 'mensaje', id: m.id, autor: otro }} label="Reportar" className="msn-reportar" />}
        </li>
      </Fragment>
    })}
    {estado && <li className="msn-estado">{estado}</li>}
  </ol>
}

/** Caja para escribir: Enter envía y Mayús+Enter agrega una línea. onEnviar devuelve si hay que vaciarla. */
export function Redactor({ onEnviar, placeholder, deshabilitado, autoFocus }: { onEnviar: (texto: string) => Promise<boolean>; placeholder: string; deshabilitado?: string; autoFocus?: boolean }) {
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const campo = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  if (deshabilitado) return <p className="msn-cerrado">{deshabilitado}</p>
  const enviar = async (event?: React.FormEvent) => {
    event?.preventDefault()
    const parsed = mensajeChatSchema.safeParse({ texto })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Revisa tu mensaje'); campo.current?.focus(); return }
    setBusy(true); setError('')
    try { if (await onEnviar(parsed.data.texto)) setTexto('') } catch (e) { setError(errorText(e)) } finally { setBusy(false); campo.current?.focus() }
  }
  return <form className="msn-redactor" onSubmit={enviar} noValidate>
    <label className="sr-only" htmlFor={id}>Mensaje</label>
    <textarea ref={campo} id={id} rows={1} maxLength={MAX_TEXTO_CHAT} value={texto} placeholder={placeholder} autoFocus={autoFocus}
      aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
      onChange={e => { setTexto(e.target.value); setError('') }}
      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar() } }} />
    <button type="submit" className="msn-enviar" disabled={busy} aria-label="Enviar mensaje" title="Enviar mensaje"><Send size={20} aria-hidden="true" /></button>
    {error && <p className="form-error msn-error" id={`${id}-error`} role="alert">{error}</p>}
  </form>
}

/** Ventana flotante abajo a la derecha. Minimizada queda solo su barra; en el teléfono ocupa la pantalla. */
export function VentanaFlotante({ titulo, subtitulo, foto, minimizada, onMinimizar, onCerrar, children }: { titulo: string; subtitulo: string; foto?: string | null; minimizada: boolean; onMinimizar: () => void; onCerrar: () => void; children: ReactNode }) {
  return <section className={minimizada ? 'msn-ventana is-minimizada' : 'msn-ventana'} aria-label={`Chat con ${titulo}`}>
    <header className="msn-ventana-cabecera">
      <button type="button" className="msn-ventana-titulo" aria-expanded={!minimizada} onClick={onMinimizar} title={minimizada ? 'Abrir el chat' : 'Minimizar'}>
        <AvatarChat nombre={titulo} foto={foto} chico />
        <span><strong>{titulo}</strong><small>{subtitulo}</small></span>
      </button>
      <div className="msn-ventana-acciones">
        {!minimizada && <button type="button" onClick={onMinimizar} aria-label="Minimizar el chat" title="Minimizar"><Minus size={18} aria-hidden="true" /></button>}
        <button type="button" onClick={onCerrar} aria-label="Cerrar el chat" title="Cerrar"><X size={18} aria-hidden="true" /></button>
      </div>
    </header>
    {!minimizada && <div className="msn-ventana-cuerpo">{children}</div>}
  </section>
}
