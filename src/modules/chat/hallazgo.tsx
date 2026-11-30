// Chat de quien encontró una mascota con su tutor, sin cuenta. Entra con el enlace privado que recibe al avisar desde
// la ficha pública (queda guardado en su navegador) o con el que le llega por correo cuando el tutor responde.
import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { ApiError, api, errorText } from '../../shared/api'
import { LogoMark, Photo } from '../../shared/media'
import { ErrorState, LoadingState } from '../../shared/feedback'
import type { ChatHallazgo } from '../../shared/chat'
import { ListaMensajes, Redactor } from './messenger'

const CLAVE = 'petsuite-chats-qr'
const leer = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') } catch { return {} } }
/** Enlace privado del chat abierto desde esta medalla en este navegador, si lo hay. */
export const chatGuardado = (token: string) => leer()[token] ?? null
export function guardarChat(token: string, secreto: string) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), [token]: secreto })) } catch { /* sin almacenamiento: el chat sigue abierto en esta página */ }
}
export const tutorDe = (mascota: string) => `Tutor de ${mascota}`

/** La conversación vista por quien encontró la mascota (su lado es «entidad»). Se actualiza cada 8 segundos. */
export function HiloHallazgo({ secreto }: { secreto: string }) {
  const [chat, setChat] = useState<ChatHallazgo | null>(null)
  const [error, setError] = useState('')
  const [vencido, setVencido] = useState(false)
  const cargar = useCallback(async () => {
    try { setChat(await api<ChatHallazgo>(`/qr-chat/${secreto}`)); setError('') } catch (e) {
      if (e instanceof ApiError && e.status === 404) setVencido(true)
      else setError(errorText(e))
    }
  }, [secreto])
  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) void cargar() }, 8000)
    return () => window.clearInterval(timer)
  }, [cargar])

  if (vencido) return <div className="msn-hilo"><p className="msn-cerrado">Este chat no existe o ya venció. Si sigues con la mascota, vuelve a escanear su medalla para avisar al tutor.</p></div>
  if (!chat) return <div className="msn-hilo">{error ? <ErrorState message={error} onRetry={() => void cargar()} /> : <LoadingState label="Cargando el chat" rows={2} />}</div>
  const tutor = tutorDe(chat.mascota.nombre)
  const enviar = async (texto: string) => {
    try {
      const m = await api<ChatHallazgo['mensajes'][number]>(`/qr-chat/${secreto}/mensajes`, { method: 'POST', body: { texto } })
      setChat(c => c && { ...c, mensajes: [...c.mensajes, m] })
      return true
    } catch (e) {
      // El tutor cerró el chat mientras escribías: se recarga para mostrarlo.
      if (e instanceof ApiError && e.status === 409) void cargar()
      throw e
    }
  }
  return <div className="msn-hilo">
    <ListaMensajes mensajes={chat.mensajes} propio="entidad" otro={tutor} fotoOtro={chat.mascota.foto_url} vistoEn={chat.visto_en}
      aviso={<><ShieldCheck size={15} aria-hidden="true" /> Chat privado con el tutor de {chat.mascota.nombre}. No ves sus datos, y él solo ve lo que tú escribas o dejaste al avisar.</>} />
    <Redactor onEnviar={enviar} placeholder={`Escribe al tutor de ${chat.mascota.nombre}...`} deshabilitado={chat.cerrado ? `El tutor cerró esta conversación. Gracias por ayudar a ${chat.mascota.nombre}.` : undefined} />
  </div>
}

/** #hallazgo/<enlace> — página del chat, a la que lleva el correo cuando el tutor responde. */
export function PaginaHallazgo({ secreto }: { secreto: string }) {
  const [mascota, setMascota] = useState<ChatHallazgo['mascota'] | null>(null)
  useEffect(() => { api<ChatHallazgo>(`/qr-chat/${secreto}`).then(c => setMascota(c.mascota)).catch(() => undefined) }, [secreto])
  return <div className="emergency-page"><main className="emergency-card public-emergency-card msn-pagina">
    <div className="public-emergency-brand"><span className="brand-mark"><LogoMark /></span> PetSuite <span>CHAT PRIVADO</span></div>
    <div className="msn-pagina-cabecera"><Photo src={mascota?.foto_url} nombre={mascota?.nombre || 'Mascota'} className="msn-avatar is-grande" /><div><p className="eyebrow">ENCONTRASTE A ESTA MASCOTA</p><h1>{mascota ? tutorDe(mascota.nombre) : 'Chat con el tutor'}</h1><p className="muted">Este enlace es personal: guárdalo para volver al chat y no lo compartas.</p></div></div>
    <div className="msn-panel"><HiloHallazgo secreto={secreto} /></div>
  </main></div>
}
