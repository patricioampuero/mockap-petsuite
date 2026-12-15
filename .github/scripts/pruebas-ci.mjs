// =========================================================================================================
// Ejecuta las pruebas de `npm test` con medición de cobertura, como en el workflow Calidad.
// Uso: npm run test:cobertura
//
// 1. Comprueba que cada archivo *.test.mjs del repositorio esté en el script `test` de package.json, y que el script
//    no nombre archivos que ya no existen. Una prueba que no está en la lista no se ejecuta en ningún lado.
// 2. Corre esa misma lista con la cobertura de Node y falla si baja de los umbrales.
//    La cobertura mide solo los archivos que las pruebas cargan: el API, el mock y la lógica compartida de src/shared y
//    src/modules (*.ts). Las pantallas (*.tsx) no cuentan: se revisan en el navegador (ver docs/calidad/README.md).
// =========================================================================================================

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'

// Umbrales mínimos. Al medirlos el 2026-12-15 eran 97,4 % de líneas, 89,6 % de ramas y 95,8 % de funciones;
// se dejan unos puntos por debajo para que un cambio pequeño no bloquee, pero sí una caída real.
const UMBRAL = { lines: 90, branches: 85, functions: 90 }

const script = JSON.parse(readFileSync('package.json', 'utf8')).scripts.test ?? ''
if (!script.startsWith('node --test ')) {
  console.error('El script "test" de package.json debe ser «node --test» seguido de los archivos de prueba.')
  process.exit(1)
}
const listados = script.slice('node --test '.length).split(/\s+/).filter(Boolean)
const enGit = execFileSync('git', ['ls-files', '*.test.mjs'], { encoding: 'utf8' }).split('\n').filter(Boolean)

const faltan = enGit.filter(f => !listados.includes(f))
const sobran = listados.filter(f => !enGit.includes(f))
if (faltan.length || sobran.length) {
  if (faltan.length) console.error(`Pruebas que no están en «npm test» y por eso no se ejecutan:\n  ${faltan.join('\n  ')}`)
  if (sobran.length) console.error(`«npm test» nombra archivos que no están en el repositorio:\n  ${sobran.join('\n  ')}`)
  process.exit(1)
}
console.log(`Las ${listados.length} pruebas del repositorio están en «npm test».`)

mkdirSync('coverage', { recursive: true })
const { status } = spawnSync(process.execPath, [
  '--test',
  '--experimental-test-coverage',
  '--test-coverage-exclude=**/*.test.mjs',
  '--test-coverage-exclude=node_modules/**',
  `--test-coverage-lines=${UMBRAL.lines}`,
  `--test-coverage-branches=${UMBRAL.branches}`,
  `--test-coverage-functions=${UMBRAL.functions}`,
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=lcov', '--test-reporter-destination=coverage/lcov.info',
  ...listados,
], { stdio: 'inherit' })
process.exit(status ?? 1)
