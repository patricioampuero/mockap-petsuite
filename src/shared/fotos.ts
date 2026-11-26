// Fotos en el navegador: antes de subirlas, la app las reduce y las vuelve a codificar como JPEG. Así pesan poco y
// pierden los metadatos de la cámara, incluida la ubicación GPS (una foto de la mascota no revela dónde vive el tutor).
import { api, modoDemo } from './api'
import { MAX_BYTES_IMAGEN } from './imagenes'
import type { Recorte } from './recorte'

export type FotoSubida = { id: string; url: string }

const aBlob = (canvas: HTMLCanvasElement, calidad: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No pudimos preparar la foto'))), 'image/jpeg', calidad))

const aBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const lector = new FileReader()
  lector.onload = () => resolve(String(lector.result).split(',')[1] ?? '')
  lector.onerror = () => reject(new Error('No pudimos leer la foto'))
  lector.readAsDataURL(blob)
})

const NO_SE_ABRE = 'No pudimos abrir esa foto. Prueba con otra en JPG o PNG.'

/** Abre la foto respetando su orientación. Si el navegador no puede con createImageBitmap (Safari antiguo), usa <img>. */
async function abrirImagen(archivo: File): Promise<{ fuente: CanvasImageSource; ancho: number; alto: number; cerrar: () => void }> {
  try {
    const b = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
    return { fuente: b, ancho: b.width, alto: b.height, cerrar: () => b.close() }
  } catch {
    const url = URL.createObjectURL(archivo)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      if (!img.naturalWidth) throw new Error(NO_SE_ABRE)
      return { fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, cerrar: () => URL.revokeObjectURL(url) }
    } catch {
      URL.revokeObjectURL(url)
      throw new Error(NO_SE_ABRE)
    }
  }
}

/**
 * Reduce la foto (lado mayor de 1280 px; 720 px en la demo, que guarda todo en el navegador) y la deja en JPEG.
 * Un documento fotografiado usa un lado mayor más grande para que se pueda leer.
 */
export async function prepararFoto(archivo: File, { ladoMax: lado, maxBytes = MAX_BYTES_IMAGEN, recorte }: { ladoMax?: number; maxBytes?: number; recorte?: Recorte } = {}): Promise<{ datos: string; tipo: 'image/jpeg' }> {
  // Algunas galerías de Android entregan la foto sin tipo: en ese caso se intenta abrir igual.
  if (archivo.type && !archivo.type.startsWith('image/')) throw new Error('Elige una foto (JPG, PNG o WebP)')
  if (archivo.size > 30_000_000) throw new Error('La foto es demasiado grande')
  const imagen = await abrirImagen(archivo)
  let canvas: HTMLCanvasElement
  try {
    const area = recorte ?? { x: 0, y: 0, ancho: imagen.ancho, alto: imagen.alto }
    if (![area.x, area.y, area.ancho, area.alto].every(Number.isFinite) || area.x < 0 || area.y < 0 || area.ancho <= 0 || area.alto <= 0 || area.x + area.ancho > imagen.ancho + 0.01 || area.y + area.alto > imagen.alto + 0.01) throw new Error('El recorte no cabe en la foto')
    const ladoMax = lado ?? (modoDemo ? 720 : 1280)
    const escala = Math.min(1, ladoMax / Math.max(area.ancho, area.alto))
    canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(area.ancho * escala))
    canvas.height = Math.max(1, Math.round(area.alto * escala))
    canvas.getContext('2d')!.drawImage(imagen.fuente, area.x, area.y, area.ancho, area.alto, 0, 0, canvas.width, canvas.height)
  } finally { imagen.cerrar() }
  let calidad = modoDemo ? 0.72 : 0.82
  let blob = await aBlob(canvas, calidad)
  while (blob.size > maxBytes * 0.9 && calidad > 0.4) { calidad -= 0.12; blob = await aBlob(canvas, calidad) }
  return { datos: await aBase64(blob), tipo: 'image/jpeg' }
}

/** Un archivo cualquiera (por ejemplo, un PDF) en base64, sin el prefijo data:. */
export const archivoBase64 = (archivo: Blob) => aBase64(archivo)

/** Prepara y sube la foto; devuelve su id (para asociarla) y su dirección. */
export async function subirFoto(archivo: File, recorte?: Recorte): Promise<FotoSubida> {
  return api<FotoSubida>('/imagenes', { method: 'POST', body: await prepararFoto(archivo, { recorte }) })
}
