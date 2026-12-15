# 2026-10-03 · Merge de `main` en `benja-1` que dejó el proyecto sin compilar

- **Severidad:** S3 (todavía era una demostración sin usuarios).
- **Estado:** cerrado.
- **Empezó:** 2026-10-03, con el commit `d91b94b` («Merge branch 'main' into benja-1»).
- **Se detectó:** no quedó registrado. La reparación es del 2026-10-12.
- **Se resolvió:** 2026-10-12.
- **Datos personales expuestos:** no.

## Resumen

Al unir `main` con `benja-1` se resolvieron los conflictos sin compilar: el resultado tenía 55 errores de TypeScript. Además, `backend/server.mjs` solo aceptaba la clave `petsuite-mock-db-v1`, así que con la v2 el API HTTP dejó de guardar los datos. Se rehízo la unión desde `fc428b8` y `8ff8940`.

## Impacto

Durante unos 9 días la rama no compilaba y el API HTTP compartido no guardaba nada. Hubo que rehacer la unión a mano, conservando el trabajo de las dos líneas.

## Línea de tiempo

| Cuándo | Qué pasó |
| --- | --- |
| 2026-10-03 | Commit `d91b94b`: `main` entra en `benja-1` con conflictos resueltos a mano. |
| 2026-10-12 | Se rehace la unión, se corrige `server.mjs` y las pruebas pasan a importar `STORAGE_KEY`. |

## Detección

No quedó registrado cómo se detectó. Ningún control automático revisaba `benja-1`: el workflow Pages compilaba solo los PR hacia `main` y los cambios en `main`.

## Causa raíz

1. ¿Por qué no compilaba? Los conflictos se resolvieron sin ejecutar `tsc`.
2. ¿Por qué nadie lo notó al momento? La unión no pasó por un PR hacia `main`, y ninguna verificación corría en otras ramas.
3. ¿Por qué el API dejó de guardar? `server.mjs` y las pruebas tenían la clave del mock escrita a mano, y al subir la versión nadie la cambió en esos archivos.

Causa raíz: se podía unir trabajo sin una verificación automática, y la versión del mock estaba repetida en varios archivos.

## Qué funcionó y qué no

- Funcionó: el historial de Git permitió rehacer la unión desde dos commits sanos.
- No funcionó: no había verificación fuera de `main`, ni un único lugar para la clave del mock.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| Las pruebas importan `STORAGE_KEY` y `server.mjs` acepta cualquier `petsuite-mock-db-vN` | prueba | Equipo | hecha | bitácora 2026-10-12 |
| Cada tarea en su rama desde `origin/main`, con PR hacia `main` | regla | Equipo | hecha | `Agents.md`, «Ramas y sincronización» |
| El workflow Calidad ejecuta `tsc -b` y las pruebas en cada PR hacia `main` | CI | Equipo | hecha | `.github/workflows/calidad.yml` |

## Referencias

- Bitácora: «Reparación del merge de benja-1 con main» (2026-10-12).
- Commits `d91b94b`, `fc428b8` y `8ff8940`.
