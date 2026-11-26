import { useState } from 'react'
import { Camera } from 'lucide-react'
import { errorText } from './api'
import { subirFoto } from './fotos'
import { ImageCropper } from './image-cropper'
import { Photo } from './media'
import type { ProporcionFoto } from './recorte'

/**
 * Foto con botón para subirla, cambiarla o quitarla (mascota, animal en adopción, producto del catálogo).
 * `asignar` recibe el id de la foto recién subida, o null para quitarla, y guarda el cambio.
 */
export function FotoEditable({ src, nombre, className = 'pet-photo large', asignar, proporcion = 'cuadrada' }: { src?: string | null; nombre: string; className?: string; proporcion?: ProporcionFoto; asignar: (imagenId: string | null) => Promise<unknown> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const cambiar = async (accion: () => Promise<unknown>) => { setBusy(true); setError(''); try { await accion() } catch (e) { setError(errorText(e)) } finally { setBusy(false) } }
  const elegir = (event: React.ChangeEvent<HTMLInputElement>) => {
    const elegido = event.target.files?.[0]
    event.target.value = ''
    if (elegido) { setError(''); setArchivo(elegido) }
  }
  return <div className="pet-photo-editor">
    <Photo src={src} nombre={nombre} className={className} />
    <label className={`pet-photo-change${busy ? ' is-busy' : ''}`}><Camera size={14} aria-hidden="true" /> {busy ? 'Subiendo…' : src ? 'Cambiar foto' : 'Agregar foto'}<input className="sr-only" type="file" accept="image/*" disabled={busy} onChange={elegir} aria-label={`${src ? 'Cambiar' : 'Agregar'} la foto de ${nombre}`} /></label>
    {src && !busy && <button type="button" className="text-button pet-photo-remove" onClick={() => void cambiar(() => asignar(null))}>Quitar foto</button>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {archivo && <ImageCropper archivo={archivo} nombre={`la foto de ${nombre}`} proporcion={proporcion} onCancelar={() => setArchivo(null)} onGuardar={async recorte => {
      setBusy(true)
      try { await asignar((await subirFoto(archivo, recorte)).id); setArchivo(null) } finally { setBusy(false) }
    }} />}
  </div>
}

/**
 * Foto elegida para un formulario que aún no se guarda (una publicación, un animal nuevo): se sube al elegirla y el
 * formulario envía su id. Muestra la vista previa y permite quitarla.
 */
export function FotoOpcional({ foto, onChange, texto = 'Agregar foto', nombre = 'la foto elegida', proporcion = 'publicacion' }: { foto: { id: string; url: string } | null; onChange: (foto: { id: string; url: string } | null) => void; texto?: string; nombre?: string; proporcion?: ProporcionFoto }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const elegir = (event: React.ChangeEvent<HTMLInputElement>) => {
    const elegido = event.target.files?.[0]
    event.target.value = ''
    if (elegido) { setError(''); setArchivo(elegido) }
  }
  return <div className="photo-picker">
    {foto && <Photo src={foto.url} nombre={nombre} className="pet-photo photo-picker-preview" />}
    <div className="photo-picker-actions">
      <label className={`pet-photo-change${busy ? ' is-busy' : ''}`}><Camera size={14} aria-hidden="true" /> {busy ? 'Subiendo…' : foto ? 'Cambiar foto' : texto}<input className="sr-only" type="file" accept="image/*" disabled={busy} onChange={elegir} /></label>
      {foto && !busy && <button type="button" className="text-button pet-photo-remove" onClick={() => onChange(null)}>Quitar foto</button>}
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {archivo && <ImageCropper archivo={archivo} nombre={nombre} proporcion={proporcion} onCancelar={() => setArchivo(null)} onGuardar={async recorte => {
      setBusy(true)
      try { onChange(await subirFoto(archivo, recorte)); setArchivo(null) } finally { setBusy(false) }
    }} />}
  </div>
}
