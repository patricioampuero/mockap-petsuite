// Chat entre un tutor y un negocio o una ONG (rutas /conversaciones; reglas en src/shared/chat.ts).
// El tutor escribe desde el perfil del negocio o de la ONG y lee las respuestas en «Mensajes»;
// el negocio y la ONG responden desde su propia bandeja. Abrir una conversación la marca como leída.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, MessageCircle, Send } from 'lucide-react'
import { api, errorText, getSession, iniciales, type ApiRole } from '../../shared/api'
import { mensajeChatSchema, MAX_TEXTO_CHAT, type Conversacion, type LadoChat, type MensajeChat, type ResumenChat } from '../../shared/chat'
import { EmptyState, ErrorState, LoadingState } from '../../shared/feedback'

/** Aviso para que el menú vuelva a contar los mensajes sin leer (al abrir o responder una conversación). */
const EVENTO = 'petsuite-chat'
const avisarCambio = () => window.dispatchEvent(new Event(EVENTO))

/** Repite una carga cada tanto mientras la pestaña está visible. */
function useCadaTanto(fn: () => void, ms: number) {
  const ref = useRef(fn)
  useEffect(() => { ref.current = fn }, [fn])
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) ref.current() }, ms)
    return () => window.clearInterval(timer)
  }, [ms])
}

const hora = (iso: string) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })
}
const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const contraparte = (c: ResumenChat, lado: LadoChat) => lado === 'tutor' ? c.entidad : c.tutor
const tipoContraparte = (c: ResumenChat, lado: LadoChat) => lado === 'entidad' ? 'Tutor' : c.tipo === 'ong' ? 'Organización' : 'Negocio'

/** Caja para escribir: Enter envía y Mayús+Enter agrega una línea. */
function Redactor({ onEnviar, placeholder, autoFocus }: { onEnviar: (texto: string) => Promise<boolean>; placeholder: string; autoFocus?: boolean }) {
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const campo = useRef<HTMLTextAreaElement>(null)
  const enviar = async (event?: React.FormEvent) => {
    event?.preventDefault()
    const parsed = mensajeChatSchema.safeParse({ texto })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Revisa tu mensaje'); campo.current?.focus(); return }
    setBusy(true); setError('')
    try { if (await onEnviar(parsed.data.texto)) setTexto('') } catch (e) { setError(errorText(e)) } finally { setBusy(false); campo.current?.focus() }
  }
  const id = useId()
  return <form className="chat-form" onSubmit={enviar} noValidate>
    <label className="sr-only" htmlFor={id}>Mensaje</label>
    <textarea ref={campo} id={id} rows={1} maxLength={MAX_TEXTO_CHAT} value={texto} placeholder={placeholder} autoFocus={autoFocus}
      aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
      onChange={e => { setTexto(e.target.value); setError('') }}
      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar() } }} />
    <button type="submit" className="primary" disabled={busy} aria-label="Enviar mensaje" title="Enviar mensaje"><Send size={18} aria-hidden="true" /></button>
    {error && <p className="form-error chat-form-error" id={`${id}-error`} role="alert">{error}</p>}
  </form>
}

/** Una conversación: burbujas, envío y actualización cada 8 segundos. */
export function ChatHilo({ id, onCambio, onVolver, compacto }: { id: string; onCambio?: () => void; onVolver?: () => void; compacto?: boolean }) {
  const [conv, setConv] = useState<Conversacion | null>(null)
  const [error, setError] = useState('')
  const lista = useRef<HTMLOListElement>(null)
  const cambio = useRef(onCambio)
  useEffect(() => { cambio.current = onCambio }, [onCambio])
  const cantidad = useRef(-1)

  const cargar = useCallback(async () => {
    try {
      const c = await api<Conversacion>(`/conversaciones/${id}`)
      setConv(c); setError('')
      // Abrirla la marcó como leída: la bandeja y el menú vuelven a contar.
      if (c.mensajes.length !== cantidad.current) { cantidad.current = c.mensajes.length; cambio.current?.(); avisarCambio() }
    } catch (e) { setError(errorText(e)) }
  }, [id])
  useEffect(() => { void cargar() }, [cargar])
  useCadaTanto(() => { void cargar() }, 8000)

  // Al llegar mensajes nuevos, la lista baja hasta el último (sin mover la página).
  const total = conv?.mensajes.length ?? 0
  useEffect(() => { const el = lista.current; if (el) el.scrollTop = el.scrollHeight }, [total])

  const enviar = async (texto: string) => {
    const m = await api<MensajeChat>(`/conversaciones/${id}/mensajes`, { method: 'POST', body: { texto } })
    setConv(c => c && { ...c, mensajes: [...c.mensajes, m], ultimo: m, actualizado_en: m.creado_en })
    cantidad.current += 1
    cambio.current?.(); avisarCambio()
    return true
  }

  if (!conv) return <div className="chat-hilo">{error ? <ErrorState message={error} onRetry={() => void cargar()} /> : <LoadingState label="Cargando la conversación" rows={2} />}</div>
  const nombre = contraparte(conv, conv.lado)
  const perfil = conv.lado === 'tutor' ? (conv.tipo === 'ong' ? `#ong/${conv.entidad_id}` : `#local/${conv.entidad_id}`) : null
  return <div className={compacto ? 'chat-hilo is-compacto' : 'chat-hilo'}>
    {!compacto && <header className="chat-hilo-head">
      {onVolver && <button type="button" className="chat-volver" onClick={onVolver} aria-label="Volver a las conversaciones"><ArrowLeft size={18} aria-hidden="true" /></button>}
      <span className="avatar">{iniciales(nombre)}</span>
      <div><strong>{nombre}</strong><small>{tipoContraparte(conv, conv.lado)}{perfil && <> · <a href={perfil}>Ver perfil</a></>}</small></div>
    </header>}
    <ol ref={lista} className="chat-mensajes" aria-label={`Mensajes con ${nombre}`} aria-live="polite">
      {conv.mensajes.map(m => <li key={m.id} className={m.de === conv.lado ? 'chat-burbuja propia' : 'chat-burbuja'}>
        <span className="sr-only">{m.de === conv.lado ? 'Tú' : nombre}: </span><p>{m.texto}</p><time dateTime={m.creado_en}>{fechaHora(m.creado_en)}</time>
      </li>)}
    </ol>
    {error && <p className="form-error chat-aviso" role="alert">{error}</p>}
    <Redactor onEnviar={enviar} placeholder={conv.lado === 'tutor' ? `Escribe a ${nombre}...` : `Responde a ${nombre}...`} />
  </div>
}

/** Bandeja con la lista de conversaciones y la conversación abierta. */
export function BandejaChat({ fuente, lado, eyebrow, titulo, descripcion, vacio }: {
  fuente: string; lado: LadoChat; eyebrow: string; titulo: string; descripcion: string
  vacio: { titulo: string; texto: string; accion?: string; onAccion?: () => void }
}) {
  const [lista, setLista] = useState<ResumenChat[] | null>(null)
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<'todas' | 'sin-leer'>('todas')
  const cargar = useCallback(() => api<ResumenChat[]>(fuente).then(l => { setLista(l); setError('') }).catch(e => setError(errorText(e))), [fuente])
  useEffect(() => { void cargar() }, [cargar])
  useCadaTanto(() => { void cargar() }, 15000)

  // En el teléfono la conversación reemplaza a la lista: se sube al inicio para verla completa.
  const abrir = (id: string | null) => { setAbierta(id); if (window.matchMedia('(max-width: 800px)').matches) window.scrollTo(0, 0) }
  const sinLeer = lista?.reduce((s, c) => s + c.sin_leer, 0) ?? 0
  const visibles = (lista ?? []).filter(c => filtro === 'todas' || c.sin_leer > 0 || c.id === abierta)
  return <section className="page chat-page">
    <div className="page-title"><div><p className="eyebrow">{eyebrow}</p><h1>{titulo}</h1><p className="muted">{descripcion}</p></div>{lista && <span className="moderation-title-count">{sinLeer} sin leer</span>}</div>
    {error && !lista && <ErrorState message={error} onRetry={() => void cargar()} />}
    {!lista && !error && <LoadingState label="Cargando conversaciones" rows={3} />}
    {lista && !lista.length && <EmptyState title={vacio.titulo} description={vacio.texto} action={vacio.accion} onAction={vacio.onAccion} />}
    {lista && !!lista.length && <div className={abierta ? 'chat-bandeja con-hilo' : 'chat-bandeja'}>
      <div className="chat-lista">
        <div className="chat-filtros" role="group" aria-label="Filtrar conversaciones">
          <button type="button" className={filtro === 'todas' ? 'category-tab active' : 'category-tab'} aria-pressed={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas</button>
          <button type="button" className={filtro === 'sin-leer' ? 'category-tab active' : 'category-tab'} aria-pressed={filtro === 'sin-leer'} onClick={() => setFiltro('sin-leer')}>Sin leer{sinLeer ? ` · ${sinLeer}` : ''}</button>
        </div>
        {visibles.map(c => {
          const nombre = contraparte(c, lado)
          return <button type="button" key={c.id} className={`chat-item${abierta === c.id ? ' activo' : ''}${c.sin_leer ? ' sin-leer' : ''}`} aria-current={abierta === c.id ? 'true' : undefined} onClick={() => abrir(c.id)}>
            <span className="avatar">{iniciales(nombre)}</span>
            <span className="chat-item-texto"><strong>{nombre}</strong><small>{tipoContraparte(c, lado)}</small><span className="chat-item-ultimo">{c.ultimo ? `${c.ultimo.de === lado ? 'Tú: ' : ''}${c.ultimo.texto}` : ''}</span></span>
            <span className="chat-item-meta"><time dateTime={c.actualizado_en}>{hora(c.actualizado_en)}</time>{c.sin_leer > 0 && <b className="chat-sin-leer"><span className="sr-only">Sin leer: </span>{c.sin_leer}</b>}</span>
          </button>
        })}
        {!visibles.length && <p className="muted chat-lista-vacia">No tienes mensajes sin leer.</p>}
      </div>
      <div className="chat-panel">{abierta
        ? <ChatHilo key={abierta} id={abierta} onCambio={() => void cargar()} onVolver={() => abrir(null)} />
        : <div className="chat-panel-vacio"><MessageCircle size={34} aria-hidden="true" /><strong>Elige una conversación</strong><p>Los mensajes nuevos se marcan con su número.</p></div>}</div>
    </div>}
  </section>
}

/**
 * Chat con un negocio o una ONG desde su perfil. Sin sesión invita a ingresar; con una cuenta de tutor muestra la
 * conversación que ya existe o la caja para empezarla.
 */
export function ChatConEntidad({ tipo, entidadId, nombre, className = '' }: { tipo: 'pyme' | 'ong'; entidadId: string; nombre: string; className?: string }) {
  const rol = getSession()?.rol
  const [id, setId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')
  const buscar = useCallback(() => {
    setError('')
    api<ResumenChat[]>('/conversaciones').then(l => setId(l.find(c => c.tipo === tipo && c.entidad_id === entidadId)?.id ?? null)).catch(e => setError(errorText(e)))
  }, [tipo, entidadId])
  useEffect(() => { if (rol === 'tutor') buscar() }, [rol, buscar])

  const clase = `chat-perfil ${className}`.trim()
  if (!rol) return <div className={`${clase} chat-perfil-login`}><h2>Escríbele por PetSuite</h2><p className="muted">Crea una cuenta gratis o ingresa para chatear con {nombre} y leer sus respuestas.</p><a className="primary" href="#registro">Crear cuenta gratis</a><a className="text-button" href="#ingresar">Ya tengo cuenta</a></div>
  if (rol !== 'tutor') return <div className={clase}><p className="muted">Los mensajes a {nombre} se envían desde una cuenta de tutor.</p></div>

  const empezar = async (texto: string) => {
    const r = await api<{ id: string }>('/conversaciones', { method: 'POST', body: { [tipo === 'pyme' ? 'pyme_id' : 'ong_id']: entidadId, texto } })
    setId(r.id); avisarCambio()
    return true
  }
  return <section className={clase} aria-label={`Chat con ${nombre}`}>
    <div><p className="eyebrow">CHAT EN PETSUITE</p><h2>{id ? `Tu conversación con ${nombre}` : `Escríbele a ${nombre}`}</h2>
      <p className="muted">{id ? 'Su respuesta aparece aquí y en Mensajes.' : 'Llega a su bandeja y la respuesta aparece aquí y en Mensajes.'}</p></div>
    {error ? <ErrorState message={error} onRetry={buscar} />
      : id === undefined ? <LoadingState label="Cargando el chat" rows={1} />
      : id ? <ChatHilo id={id} compacto />
      : <Redactor onEnviar={empezar} placeholder="Cuéntale qué necesitas..." />}
    {id && <a className="text-button chat-ver-todos" href="#mensajes">Ver todos mis mensajes</a>}
  </section>
}

/** Vista de mensajes de cada rol (la abre #mensajes). */
export const vistaMensajes: Partial<Record<ApiRole, string>> = { tutor: 'messages', ong: 'ong-messages', pyme: 'contacts', jefe_local: 'contacts', clinico: 'contacts' }

/** Total de mensajes sin leer del usuario, para el menú. Se actualiza cada 30 segundos y al leer o responder. */
export function useSinLeer(rol: ApiRole | undefined, permisos: readonly string[] | undefined) {
  const [total, setTotal] = useState(0)
  const puedeNegocio = !!permisos?.includes('contactos')
  const contar = useCallback(async () => {
    try {
      let lista: ResumenChat[] = []
      if (rol === 'tutor') lista = await api<ResumenChat[]>('/conversaciones')
      else if (rol === 'ong') lista = await api<ResumenChat[]>('/ong/conversaciones')
      else if ((rol === 'pyme' || rol === 'jefe_local' || rol === 'clinico') && puedeNegocio) {
        // Igual que el panel del negocio: la primera Pyme del usuario.
        const [pyme] = await api<{ id: string; permisos: string[] }[]>('/pymes/mias')
        if (pyme?.permisos.includes('contactos')) lista = await api<ResumenChat[]>(`/pymes/${pyme.id}/conversaciones`)
      }
      setTotal(lista.reduce((s, c) => s + c.sin_leer, 0))
    } catch { setTotal(0) }
  }, [rol, puedeNegocio])
  useEffect(() => { void contar() }, [contar])
  useCadaTanto(() => { void contar() }, 30000)
  useEffect(() => { const recontar = () => { void contar() }; window.addEventListener(EVENTO, recontar); return () => window.removeEventListener(EVENTO, recontar) }, [contar])
  return total
}
