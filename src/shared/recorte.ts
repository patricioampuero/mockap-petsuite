/** Coordenadas en píxeles de la imagen ya orientada, antes de reducirla y codificarla. */
export type Recorte = { x: number; y: number; ancho: number; alto: number }

export type ProporcionFoto = 'cuadrada' | 'publicacion' | 'portada'
export const proporcionesFoto: Record<ProporcionFoto, number> = {
  cuadrada: 1,
  publicacion: 4 / 3,
  portada: 16 / 9,
}

export const limitar = (valor: number, minimo: number, maximo: number) => Math.min(maximo, Math.max(minimo, valor))

/** El mismo rectángulo guía el arrastre en pantalla y el único recorte que se codifica al guardar. */
export function calcularRecorte(ancho: number, alto: number, proporcion: number, zoom: number, posicionX: number, posicionY: number): Recorte {
  const anchoVisible = Math.min(ancho, alto * proporcion) / zoom
  const altoVisible = anchoVisible / proporcion
  const x = (ancho - anchoVisible) * limitar(posicionX, 0, 1)
  const y = (alto - altoVisible) * limitar(posicionY, 0, 1)
  return { x, y, ancho: anchoVisible, alto: altoVisible }
}
