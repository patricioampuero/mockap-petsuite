import assert from 'node:assert/strict'
import test from 'node:test'
import { calcularRecorte, proporcionesFoto } from './recorte.ts'

test('el marco cuadrado conserva el centro y recorta sin deformar la foto', () => {
  assert.deepEqual(calcularRecorte(1200, 800, proporcionesFoto.cuadrada, 1, 0.5, 0.5), { x: 200, y: 0, ancho: 800, alto: 800 })
  assert.deepEqual(calcularRecorte(1200, 800, proporcionesFoto.cuadrada, 2, 0.5, 0.5), { x: 400, y: 200, ancho: 400, alto: 400 })
})

test('portada y publicación usan su propia proporción; mover el marco no sale de la imagen', () => {
  assert.deepEqual(calcularRecorte(1600, 900, proporcionesFoto.portada, 1, 0.5, 0.5), { x: 0, y: 0, ancho: 1600, alto: 900 })
  assert.deepEqual(calcularRecorte(1200, 900, proporcionesFoto.publicacion, 2, 1, 0), { x: 600, y: 0, ancho: 600, alto: 450 })
  const recorte = calcularRecorte(1200, 900, proporcionesFoto.publicacion, 2, 4, -1)
  assert.equal(recorte.x + recorte.ancho, 1200)
  assert.equal(recorte.y, 0)
})
