# Calidad: pruebas, cobertura y dependencias

Este documento explica qué revisa el workflow **Calidad** (`.github/workflows/calidad.yml`), cómo leer un fallo y cómo se actualizan las dependencias.

## Qué corre en cada Pull Request

Calidad corre en cada PR hacia `main`, en cada cambio en `main` y a mano desde la pestaña **Actions**. Tiene dos trabajos:

| Trabajo | Qué hace | Falla si… |
| --- | --- | --- |
| Tipos y pruebas con cobertura | `npx tsc -b` y `npm run test:cobertura` | hay errores de tipos, una prueba falla, un `*.test.mjs` no está en `npm test`, o la cobertura baja del umbral |
| Vulnerabilidades de dependencias | `npm audit --omit=dev --audit-level=high` | una dependencia de producción tiene una vulnerabilidad alta o crítica |

El workflow **Pages** sigue compilando y publicando la demo. Si Calidad falla en `main`, Discord lo avisa.

Un PR con Calidad en rojo no se fusiona. Para que GitHub lo impida, alguien con permisos de administración del repositorio debe marcar los dos trabajos de Calidad como obligatorios en **Settings → Branches → main → Require status checks to pass**.

## Pruebas

`npm test` enumera los archivos de prueba a mano. `npm run test:cobertura` comprueba primero que esa lista coincida con los `*.test.mjs` del repositorio, así una prueba nueva que no se agregó a la lista hace fallar la CI en vez de quedar sin ejecutar.

| Tipo | Archivos | Qué asegura |
| --- | --- | --- |
| Paridad mock / API | `backend/api/paridad.test.mjs` | El mock y el API sobre PostgreSQL (PGlite) responden igual, en código HTTP y contenido, en casos válidos y rechazos. Una prueba de cobertura falla si alguna ruta no tiene guion. |
| API y servidor | `backend/api/*.test.mjs`, `backend/server.test.mjs` | Cuentas, límites, pagos, documentos, imágenes, Mercado Pago y el servidor HTTP con la base. |
| Función de Vercel | `backend/vercel/vercel.test.mjs` | La función empaquetada arranca y responde sin el cargador de TypeScript. |
| Scripts de la base | `backend/db/*.test.mjs` | Carga de fichas públicas y datos de presentación, incluido quitarlos. |
| Lógica compartida | `src/shared/*.test.mjs`, `src/modules/**/*.test.mjs` | Búsqueda de Explorar, horarios, KPI, certificados, recorte de fotos y reglas de negocio. |
| Interfaz | — | No hay pruebas automáticas: el equipo descartó Playwright (FE-08). Cada cambio de interfaz se revisa en el navegador a 390 y 1366 px, en claro y oscuro, y se anota en la bitácora. Es un riesgo aceptado. |

## Cobertura

`npm run test:cobertura` usa la cobertura incorporada en Node y deja el reporte en `coverage/lcov.info`, que Git ignora. En la CI queda como artefacto `cobertura` durante 14 días.

- **Qué mide:** solo los archivos que las pruebas cargan: el API (`backend/`), el mock (`src/mock/`) y la lógica en `.ts` de `src/shared/` y `src/modules/`. Las pantallas (`.tsx`) no aparecen en el reporte, así que el porcentaje no habla de la interfaz.
- **Umbrales:** 90 % de líneas, 85 % de ramas y 90 % de funciones. Están en `.github/scripts/pruebas-ci.mjs`.
- **Medición del 2026-12-15:** 97,4 % de líneas, 89,6 % de ramas y 95,8 % de funciones. Son altos porque solo cuentan los archivos que las pruebas cargan.
- **Subir un umbral:** cuando la cobertura se mantenga varios puntos por encima, se sube en el mismo PR que lo justifica. Bajarlo requiere explicar el motivo en la bitácora.

Para correrla en el computador: `npm run test:cobertura`. Tarda unos minutos más que `npm test`.

## Dependencias

### Cómo se actualizan

- **Dependabot** (`.github/dependabot.yml`) abre los lunes un PR con los parches y versiones menores de npm, y uno por cada versión mayor. Las GitHub Actions se revisan una vez al mes. Sus ramas se llaman `dependabot/…`, que ya cumple el formato de ramas de AGENTS.md.
- Las alertas de seguridad abren su PR sin esperar al lunes, si **Settings → Code security → Dependabot security updates** está activado.

### Quién revisa y en cuánto tiempo

| Caso | Plazo | Qué hacer |
| --- | --- | --- |
| Calidad falla por `npm audit` (alta o crítica en producción) | Antes de fusionar otro cambio | Aplicar el PR de Dependabot o `npm audit fix`, correr la verificación y fusionar. Si no hay arreglo, anotar en la bitácora por qué no afecta a PetSuite. |
| PR semanal de menores y parches | Dentro de la semana | Revisar que Calidad y Pages estén en verde y fusionar. |
| Versión mayor | Cuando haya tiempo para probarla | Leer las notas de la versión, probar en el navegador si toca la interfaz (React, Vite, Leaflet, Tailwind) y registrarlo en la bitácora. |

Cualquier integrante puede fusionar un PR de Dependabot en verde. Una versión mayor de `pg`, `zod` o `bcryptjs` cambia el API y la base: conviene que la revise quien conozca esa parte.

### Dependencias de producción

| Paquete | Para qué | Dónde |
| --- | --- | --- |
| `react`, `react-dom` | Interfaz | Navegador |
| `leaflet` | Mapa de Explorar y del perfil | Navegador |
| `qrcode` | QR de medallas, certificados y carteles | Navegador |
| `lucide-react` | Íconos | Navegador |
| `@fontsource-variable/inter`, `@fontsource-variable/plus-jakarta-sans` | Tipografías | Navegador |
| `@tailwindcss/vite` | Estilos al compilar | Compilación |
| `zod` | Validación de formularios y del API | Navegador y API |
| `pg` | Conexión a PostgreSQL | API |
| `bcryptjs` | Hash de contraseñas | API |

Las de desarrollo (`vite`, `typescript`, `esbuild`, `@electric-sql/pglite` y los tipos) solo se usan para compilar y probar.

Antes de agregar una dependencia nueva, conviene revisar que esté mantenida y que su licencia permita usarla. También hay que anotarla en esta tabla.
