import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X, ZoomIn, ZoomOut } from 'lucide-react'
import { useModalFocus } from './accessibility'
import { errorText } from './api'
import { calcularRecorte, limitar, proporcionesFoto, type ProporcionFoto, type Recorte } from './recorte'

/** El archivo original no se sube: la vista previa se descarta al cancelar y el recorte se codifica una sola vez al guardar. */
export function ImageCropper({ archivo, proporcion, nombre, onCancelar, onGuardar }: { archivo: File; proporcion: ProporcionFoto; nombre: string; onCancelar: () => void; onGuardar: (recorte: Recorte) => Promise<void> }) {
  const [url, setUrl] = useState('')
  const [dimensiones, setDimensiones] = useState<{ ancho: number; alto: number } | null>(null)
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 })
  const [posicion, setPosicion] = useState({ x: 0.5, y: 0.5 })
  const [zoom, setZoom] = useState(1)
  const [formato, setFormato] = useState<'original' | 'horizontal' | 'cuadrado'>('original')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const id = useId()
  const stageRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; posicion: typeof posicion } | null>(null)
  const cancelar = () => { if (!guardando) onCancelar() }
  const modalRef = useModalFocus<HTMLDivElement>(cancelar, ':scope')

  useEffect(() => {
    const objectUrl = URL.createObjectURL(archivo)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [archivo])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const medir = () => setTamano({ ancho: stage.clientWidth, alto: stage.clientHeight })
    const observer = new ResizeObserver(medir)
    observer.observe(stage)
    medir()
    return () => observer.disconnect()
  }, [])

  const proporcionActual = proporcion === 'publicacion' && formato === 'original' && dimensiones ? dimensiones.ancho / dimensiones.alto
    : proporcion === 'publicacion' && formato === 'cuadrado' ? 1 : proporcionesFoto[proporcion]
  const recorte = dimensiones && calcularRecorte(dimensiones.ancho, dimensiones.alto, proporcionActual, zoom, posicion.x, posicion.y)
  const escala = recorte && tamano.ancho / recorte.ancho
  const desplazar = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!recorte || !escala || guardando) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, posicion }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const mover = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== event.pointerId || !dimensiones || !escala) return
    const inicial = calcularRecorte(dimensiones.ancho, dimensiones.alto, proporcionActual, zoom, drag.current.posicion.x, drag.current.posicion.y)
    setPosicion({
      x: dimensiones.ancho > inicial.ancho ? limitar((inicial.x - (event.clientX - drag.current.x) / escala) / (dimensiones.ancho - inicial.ancho), 0, 1) : 0.5,
      y: dimensiones.alto > inicial.alto ? limitar((inicial.y - (event.clientY - drag.current.y) / escala) / (dimensiones.alto - inicial.alto), 0, 1) : 0.5,
    })
  }
  const soltar = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const moverConTeclado = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!recorte || !dimensiones || guardando) return
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown'
    if (!horizontal && !vertical) return
    if (horizontal && dimensiones.ancho - recorte.ancho < 0.01 || vertical && dimensiones.alto - recorte.alto < 0.01) return
    event.preventDefault()
    const paso = event.shiftKey ? 0.1 : 0.025
    setPosicion(actual => ({
      x: horizontal ? limitar(actual.x + (event.key === 'ArrowRight' ? paso : -paso), 0, 1) : actual.x,
      y: vertical ? limitar(actual.y + (event.key === 'ArrowDown' ? paso : -paso), 0, 1) : actual.y,
    }))
  }
  const guardar = async () => {
    if (!recorte || !tamano.ancho || guardando) return
    setGuardando(true); setError('')
    try { await onGuardar(recorte) } catch (e) { setError(errorText(e)); setGuardando(false) }
  }

  return createPortal(<div className="modal-backdrop image-cropper-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) cancelar() }}>
    <div className="modal image-cropper-modal" ref={modalRef}>
      <button type="button" className="close" aria-label="Cerrar recortador" disabled={guardando} onClick={cancelar}><X size={20} /></button>
      <p className="eyebrow">AJUSTA TU FOTO</p><h2>Encuadra {nombre}</h2>
      <p className="muted" id={`${id}-instrucciones`}>Arrastra la foto dentro del marco. Con el teclado, enfoca el marco y usa las flechas para moverla. Nada se sube hasta que confirmes.</p>
      <div className="image-cropper-canvas">
        <div className={`image-cropper-stage${guardando ? ' is-busy' : ''}`} ref={stageRef} role="group" aria-label="Encuadre de la foto" aria-describedby={`${id}-instrucciones`} tabIndex={recorte && tamano.ancho ? 0 : -1} style={{ aspectRatio: String(proporcionActual), maxWidth: proporcionActual <= 1.1 ? 380 : proporcionActual <= 1.4 ? 440 : 520 }} onPointerDown={desplazar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={moverConTeclado}>
          {url && <img src={url} alt="Vista previa del recorte" draggable={false} onLoad={e => { setDimensiones({ ancho: e.currentTarget.naturalWidth, alto: e.currentTarget.naturalHeight }); setError('') }} onError={() => { setDimensiones(null); setError('No pudimos abrir esa foto. Prueba con otra en JPG o PNG.') }} style={recorte && escala ? { width: dimensiones!.ancho * escala, height: dimensiones!.alto * escala, left: -recorte.x * escala, top: -recorte.y * escala } : undefined} />}
        </div>
      </div>
      <div className="image-cropper-controls">
        {proporcion === 'publicacion' && <label htmlFor={`${id}-formato`}>Formato<select id={`${id}-formato`} value={formato} onChange={e => setFormato(e.target.value as typeof formato)} disabled={guardando}><option value="original">Foto completa</option><option value="horizontal">Horizontal (4:3)</option><option value="cuadrado">Cuadrado (1:1)</option></select></label>}
        <label htmlFor={`${id}-zoom`} className="image-cropper-zoom">Zoom<span className="image-cropper-zoom-track"><ZoomOut size={18} aria-hidden="true" /><input id={`${id}-zoom`} type="range" min="1" max="3" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} disabled={!dimensiones || guardando} /><ZoomIn size={18} aria-hidden="true" /></span></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="image-cropper-actions"><button type="button" className="secondary" disabled={guardando} onClick={cancelar}>Cancelar</button><button type="button" className="primary" disabled={!recorte || !tamano.ancho || guardando} onClick={() => void guardar()}>{guardando ? 'Subiendo…' : 'Usar foto'}</button></div>
    </div>
  </div>, document.body)
}
