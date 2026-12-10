// Chat al estilo de Messenger (rutas /conversaciones y /qr-chat; reglas en src/shared/chat.ts).
// - El tutor escribe desde el perfil del negocio o de la ONG: se abre una ventana flotante abajo a la derecha.
// - Cada rol tiene su bandeja «Mensajes» a pantalla completa; el tutor ve ahí también a quien encontró su mascota.
// - Quien encontró una mascota chatea sin cuenta (hallazgo.tsx), en una ventana flotante o en su página privada.
// Abrir una conversación la marca como leída.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, Lock, MessageCircle, PawPrint } from 'lucide-react'
import { api, errorText, getSession, type ApiRole } from '../../shared/api'
import type { Conversacion, LadoChat, MensajeChat, ResumenChat } from '../../shared/chat'
import { EmptyState, ErrorState, LoadingState } from '../../shared/feedback'
import { AvatarChat, horaCorta, ListaMensajes, Redactor, VentanaFlotante } from './messenger'
import { HiloHallazgo } from './hallazgo'

/** Aviso para que el menú y las tarjetas vuelvan a contar los mensajes sin leer (al abrir o responder una conversación). */
const EVENTO = 'petsuite-chat'
const avisarCambio = () => window.dispatchEvent(new Event(EVENTO))

/** Repite una carga cada tanto mientras la pestaña está visible. */
function useCadaTanto(fn: () => void, ms: number) {
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) fn() }, ms)
    return () => window.clearInterval(timer)
  }, [fn, ms])
}

const contraparte = (c: Pick<ResumenChat, 'entidad' | 'tutor'>, lado: LadoChat) => lado === 'tutor' ? c.entidad : c.tutor
const tipoContraparte = (c: Pick<ResumenChat, 'tipo'>, lado: LadoChat) => lado === 'entidad' ? 'Tutor' : c.tipo === 'ong' ? 'Organización' : c.tipo === 'hallazgo' ? 'Encontró a tu mascota' : 'Negocio'

/** Una conversación con cuenta: burbujas, envío, «Visto» y actualización cada 8 segundos. */
export function ChatHilo({ id, onCambio, onVolver, enVentana, foto }: { id: string; onCambio?: () => void; onVolver?: () => void; enVentana?: boolean; foto?: string | null }) {
  const [conv, setConv] = useState<Conversacion | null>(null)
  const [error, setError] = useState('')
  const [cerrando, setCerrando] = useState(false)
  const cantidad = useRef(-1)

  const cargar = useCallback(async () => {
    try {
      const c = await api<Conversacion>(`/conversaciones/${id}`)
      setConv(c); setError('')
      // Abrirla la marcó como leída: con mensajes nuevos, la bandeja y el menú vuelven a contar.
      if (c.mensajes.length !== cantidad.current) { cantidad.current = c.mensajes.length; onCambio?.(); avisarCambio() }
    } catch (e) { setError(errorText(e)) }
  }, [id, onCambio])
  useEffect(() => { void cargar() }, [cargar])
  useCadaTanto(useCallback(() => { void cargar() }, [cargar]), 8000)

  if (!conv) return <div className="msn-hilo">{error ? <ErrorState message={error} onRetry={() => void cargar()} /> : <LoadingState label="Cargando la conversación" rows={2} />}</div>
  const nombre = contraparte(conv, conv.lado)
  const hallazgo = conv.tipo === 'hallazgo'
  const perfil = conv.lado === 'tutor' && !hallazgo ? (conv.tipo === 'ong' ? `#ong/${conv.entidad_id}` : `#local/${conv.entidad_id}`) : null
  const enviar = async (texto: string) => {
    const m = await api<MensajeChat>(`/conversaciones/${id}/mensajes`, { method: 'POST', body: { texto } })
    setConv(c => c && { ...c, mensajes: [...c.mensajes, m], ultimo: m, actualizado_en: m.creado_en })
    cantidad.current += 1
    onCambio?.(); avisarCambio()
    return true
  }
  const cerrar = async () => {
    if (!window.confirm(`¿Cerrar el chat con ${nombre}? Seguirá viendo la conversación, pero nadie podrá escribir más.`)) return
    setCerrando(true)
    try { await api(`/conversaciones/${id}/cerrar`, { method: 'POST' }); await cargar(); onCambio?.() } catch (e) { setError(errorText(e)) } finally { setCerrando(false) }
  }
  return <div className="msn-hilo">
    {!enVentana && <header className="msn-hilo-cabecera">
      {onVolver && <button type="button" className="msn-volver" onClick={onVolver} aria-label="Volver a las conversaciones"><ArrowLeft size={20} aria-hidden="true" /></button>}
      <AvatarChat nombre={nombre} foto={foto} />
      <div className="msn-hilo-datos"><strong>{nombre}</strong><small>{hallazgo ? `Encontró a ${conv.mascota}` : tipoContraparte(conv, conv.lado)}{perfil && <> · <a href={perfil}>Ver perfil</a></>}</small></div>
      {hallazgo && !conv.cerrado && <button type="button" className="secondary msn-cerrar" disabled={cerrando} onClick={() => void cerrar()}><Lock size={15} aria-hidden="true" /> Cerrar chat</button>}
    </header>}
    {error && <p className="form-error msn-error-general" role="alert">{error}</p>}
    <ListaMensajes mensajes={conv.mensajes} propio={conv.lado} otro={nombre} fotoOtro={foto} vistoEn={conv.visto_en} reportable={!hallazgo}
      aviso={hallazgo ? <><PawPrint size={15} aria-hidden="true" /> Avisó desde la medalla de {conv.mascota}. No ve tus datos{conv.contacto ? `; dejó este contacto: ${conv.contacto}` : ''}.</> : undefined} />
    <Redactor onEnviar={enviar} placeholder={`Escribe a ${nombre}...`} deshabilitado={conv.cerrado ? (conv.lado === 'tutor' ? 'Cerraste esta conversación.' : 'Esta conversación está cerrada.') : undefined} />
  </div>
}

/** Bandeja de un rol a pantalla completa: lista de conversaciones y la conversación abierta, como Messenger. */
export function BandejaChat({ fuente, lado, eyebrow, titulo, descripcion, vacio }: {
  fuente: string; lado: LadoChat; eyebrow: string; titulo: string; descripcion: string
  vacio: { titulo: string; texto: string; accion?: string; onAccion?: () => void }
}) {
  const [lista, setLista] = useState<ResumenChat[] | null>(null)
  const [error, setError] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<'todas' | 'sin-leer'>('todas')
  const cargar = useCallback(() => { api<ResumenChat[]>(fuente).then(l => { setLista(l); setError('') }).catch(e => setError(errorText(e))) }, [fuente])
  useEffect(() => { cargar() }, [cargar])
  useCadaTanto(cargar, 15000)

  // En el teléfono la conversación reemplaza a la lista: se sube al inicio para verla completa.
  const abrir = (id: string | null) => { setAbierta(id); if (window.matchMedia('(max-width: 800px)').matches) window.scrollTo(0, 0) }
  const sinLeer = lista?.reduce((s, c) => s + c.sin_leer, 0) ?? 0
  const visibles = (lista ?? []).filter(c => filtro === 'todas' || c.sin_leer > 0 || c.id === abierta)
  return <section className="page chat-page">
    <div className="page-title"><div><p className="eyebrow">{eyebrow}</p><h1>{titulo}</h1><p className="muted">{descripcion}</p></div>{lista && <span className="moderation-title-count">{sinLeer} sin leer</span>}</div>
    {error && !lista && <ErrorState message={error} onRetry={cargar} />}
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
            <AvatarChat nombre={nombre} />
            <span className="chat-item-texto"><strong>{nombre}</strong><small>{tipoContraparte(c, lado)}{c.cerrado ? ' · Cerrado' : ''}</small><span className="chat-item-ultimo">{c.ultimo ? `${c.ultimo.de === lado ? 'Tú: ' : ''}${c.ultimo.texto}` : ''}</span></span>
            <span className="chat-item-meta"><time dateTime={c.actualizado_en}>{horaCorta(c.actualizado_en)}</time>{c.sin_leer > 0 && <b className="chat-sin-leer"><span className="sr-only">Sin leer: </span>{c.sin_leer}</b>}</span>
          </button>
        })}
        {!visibles.length && <p className="muted chat-lista-vacia">No tienes mensajes sin leer.</p>}
      </div>
      <div className="chat-panel">{abierta
        ? <ChatHilo key={abierta} id={abierta} onCambio={cargar} onVolver={() => abrir(null)} />
        : <div className="chat-panel-vacio"><MessageCircle size={34} aria-hidden="true" /><strong>Elige una conversación</strong><p>Los mensajes nuevos se marcan con su número.</p></div>}</div>
    </div>}
  </section>
}

// ---------- Ventanas flotantes ----------
type Ventana = { clave: string; titulo: string; subtitulo: string; foto?: string | null; minimizada?: boolean }
  & ({ tipo: 'entidad'; entidad: 'pyme' | 'ong'; entidadId: string } | { tipo: 'hallazgo'; secreto: string })

let ventanas: Ventana[] = []
const oyentes = new Set<() => void>()
const cambiar = (siguiente: Ventana[]) => { ventanas = siguiente; oyentes.forEach(f => f()) }
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f) } }

/** Abre (o trae al frente) una ventana de chat. Caben dos a la vez; en el teléfono se ve la última. */
export function abrirChat(v: Ventana) { cambiar([...ventanas.filter(x => x.clave !== v.clave), { ...v, minimizada: v.minimizada ?? false }].slice(-2)) }
/** Al cerrar sesión no deben quedar chats de esa cuenta abiertos. */
export function cerrarChats() { cambiar([]) }
export const abrirChatEntidad = (entidad: 'pyme' | 'ong', entidadId: string, nombre: string, foto?: string | null) =>
  abrirChat({ clave: `${entidad}:${entidadId}`, tipo: 'entidad', entidad, entidadId, titulo: nombre, subtitulo: entidad === 'ong' ? 'Organización' : 'Negocio', foto })

/** Contenido de la ventana del tutor con un negocio o una ONG: la conversación que ya tienen o la caja para empezarla. */
function VentanaEntidad({ entidad, entidadId, nombre, foto }: { entidad: 'pyme' | 'ong'; entidadId: string; nombre: string; foto?: string | null }) {
  const [id, setId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')
  const buscar = useCallback(() => {
    setError('')
    api<ResumenChat[]>('/conversaciones').then(l => setId(l.find(c => c.tipo === entidad && c.entidad_id === entidadId)?.id ?? null)).catch(e => setError(errorText(e)))
  }, [entidad, entidadId])
  useEffect(() => { buscar() }, [buscar])
  const empezar = async (texto: string) => {
    const r = await api<{ id: string }>('/conversaciones', { method: 'POST', body: { [entidad === 'pyme' ? 'pyme_id' : 'ong_id']: entidadId, texto } })
    setId(r.id); avisarCambio()
    return true
  }
  if (error) return <div className="msn-hilo"><ErrorState message={error} onRetry={buscar} /></div>
  if (id === undefined) return <div className="msn-hilo"><LoadingState label="Cargando el chat" rows={1} /></div>
  return <>
    {id ? <ChatHilo id={id} enVentana foto={foto} /> : <div className="msn-hilo">
      <div className="msn-mensajes msn-bienvenida"><AvatarChat nombre={nombre} foto={foto} /><strong>{nombre}</strong><p>Escríbele: te responderá aquí y en tu bandeja de Mensajes.</p></div>
      <Redactor onEnviar={empezar} placeholder={`Escribe a ${nombre}...`} autoFocus />
    </div>}
    <a className="msn-ver-todos" href="#mensajes">Ver todos mis mensajes</a>
  </>
}

/** Ventanas flotantes abiertas. Va una sola vez, junto a la app (main.tsx). */
export function ChatDock() {
  const lista = useSyncExternalStore(suscribir, () => ventanas)
  if (!lista.length) return null
  const cambiarVentana = (clave: string, cambio: Partial<Ventana> | null) => cambiar(cambio ? ventanas.map(v => v.clave === clave ? { ...v, ...cambio } as Ventana : v) : ventanas.filter(v => v.clave !== clave))
  return <div className="msn-dock">{lista.map(v => <VentanaFlotante key={v.clave} titulo={v.titulo} subtitulo={v.subtitulo} foto={v.foto} minimizada={!!v.minimizada}
    onMinimizar={() => cambiarVentana(v.clave, { minimizada: !v.minimizada })} onCerrar={() => cambiarVentana(v.clave, null)}>
    {v.tipo === 'entidad' ? <VentanaEntidad entidad={v.entidad} entidadId={v.entidadId} nombre={v.titulo} foto={v.foto} /> : <HiloHallazgo secreto={v.secreto} />}
  </VentanaFlotante>)}</div>
}

/**
 * Tarjeta del perfil de un negocio o de una ONG. Sin sesión invita a ingresar; con una cuenta de tutor muestra el
 * último mensaje y abre la ventana del chat. antesDeAbrir cierra el modal que la contiene, si lo hay.
 */
export function TarjetaChat({ tipo, entidadId, nombre, foto, className = '', antesDeAbrir }: { tipo: 'pyme' | 'ong'; entidadId: string; nombre: string; foto?: string | null; className?: string; antesDeAbrir?: () => void }) {
  const rol = getSession()?.rol
  const [resumen, setResumen] = useState<ResumenChat | null | undefined>(undefined)
  const buscar = useCallback(() => { api<ResumenChat[]>('/conversaciones').then(l => setResumen(l.find(c => c.tipo === tipo && c.entidad_id === entidadId) ?? null)).catch(() => setResumen(null)) }, [tipo, entidadId])
  useEffect(() => {
    if (rol !== 'tutor') return
    buscar()
    window.addEventListener(EVENTO, buscar)
    return () => window.removeEventListener(EVENTO, buscar)
  }, [rol, buscar])

  const clase = `chat-tarjeta ${className}`.trim()
  if (!rol) return <div className={`${clase} chat-tarjeta-ingreso`}><h2>Escríbele por PetSuite</h2><p className="muted">Crea una cuenta gratis o ingresa para chatear con {nombre} y leer sus respuestas.</p><a className="primary" href="#registro">Crear cuenta gratis</a><a className="text-button" href="#ingresar">Ya tengo cuenta</a></div>
  if (rol !== 'tutor') return <div className={clase}><p className="muted">Los mensajes a {nombre} se envían desde una cuenta de tutor.</p></div>
  const abrir = () => { antesDeAbrir?.(); abrirChatEntidad(tipo, entidadId, nombre, foto) }
  return <section className={clase} aria-label={`Chat con ${nombre}`}>
    <div className="chat-tarjeta-cabeza"><AvatarChat nombre={nombre} foto={foto} /><div><p className="eyebrow">CHAT EN PETSUITE</p><h2>{resumen ? `Tu chat con ${nombre}` : `Escríbele a ${nombre}`}</h2></div></div>
    <p className={resumen?.ultimo ? 'chat-tarjeta-ultimo' : 'muted'}>{resumen?.ultimo ? `${resumen.ultimo.de === 'tutor' ? 'Tú: ' : ''}${resumen.ultimo.texto}` : 'Te responde por chat, aquí mismo y en tu bandeja de Mensajes.'}</p>
    <button type="button" className="primary chat-tarjeta-boton" onClick={abrir} disabled={resumen === undefined}><MessageCircle size={17} aria-hidden="true" /> {resumen ? 'Abrir chat' : 'Enviar mensaje'}{!!resumen?.sin_leer && <b className="chat-sin-leer"><span className="sr-only">Sin leer: </span>{resumen.sin_leer}</b>}</button>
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
  useCadaTanto(useCallback(() => { void contar() }, [contar]), 30000)
  useEffect(() => { const recontar = () => { void contar() }; window.addEventListener(EVENTO, recontar); return () => window.removeEventListener(EVENTO, recontar) }, [contar])
  return total
}
