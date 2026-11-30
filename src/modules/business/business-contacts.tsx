import type { MiPyme } from './business'
import { BandejaChat } from '../chat/chat'

/** Bandeja de mensajes del negocio: chats con los tutores que le escriben desde su perfil. */
export function BusinessContacts({ pyme }: { pyme: MiPyme }) {
  return <BandejaChat fuente={`/pymes/${pyme.id}/conversaciones`} lado="entidad" eyebrow="TU NEGOCIO EN PETSUITE" titulo="Mensajes"
    descripcion="Tutores que te escriben desde tu perfil en Explorar o en el directorio. Lo que respondas lo leen en su bandeja de Mensajes."
    vacio={{ titulo: 'Aún no tienes mensajes', texto: pyme.estado_verificacion === 'aprobada' ? 'Cuando un tutor te escriba desde tu perfil, la conversación aparecerá aquí.' : 'Los tutores podrán escribirte cuando tu negocio esté validado y publicado.' }} />
}
