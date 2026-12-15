# 2026-10-17 · Una semana de trabajo en `main` mientras la base estaba en otra rama

- **Severidad:** S3.
- **Estado:** cerrado.
- **Empezó:** 2026-10-17, cuando la base PostgreSQL, el API y la nueva estructura de carpetas quedaron en `benja-base-datos` sin fusionarse.
- **Se detectó:** 2026-10-26, al preparar la integración.
- **Se resolvió:** 2026-10-26.
- **Datos personales expuestos:** no.

## Resumen

La base de datos, el API con paridad y la reorganización de `src/` por módulos se hicieron en `benja-base-datos`. Mientras tanto, el equipo hizo FE-01 a FE-12 en `main`, sobre la estructura anterior. Hubo que unir ambas líneas a mano: 16 módulos con conflictos de importaciones y 32 archivos movidos.

## Impacto

Una semana de trabajo hecha sobre una estructura que ya no era la vigente. La unión tomó una sesión completa, con revisión archivo por archivo para no perder cambios.

## Línea de tiempo

| Cuándo | Qué pasó |
| --- | --- |
| 2026-10-17 | Base de datos (pasos 1 a 3) y carpetas por módulo en `benja-base-datos`. |
| 2026-10-19 a 2026-10-24 | FE-01 a FE-12 en `main` y ramas `fe-0x`, con la estructura anterior. |
| 2026-10-26 | Se unen las dos líneas en `main` y se escriben las reglas de ramas. |

## Detección

La detectó una persona al integrar, nueve días después. No había un aviso de ramas sin fusionar.

## Causa raíz

1. ¿Por qué hubo dos líneas? Una rama grande quedó abierta y el resto siguió trabajando en `main`.
2. ¿Por qué quedó abierta? No existía la regla de fusionar una tarea antes de empezar la siguiente.
3. ¿Por qué nadie la vio? Nada mostraba qué ramas tenían trabajo sin fusionar al empezar una tarea.

Causa raíz: no había un paso obligatorio para revisar las ramas sin fusionar al empezar, ni la regla de fusionar antes de continuar.

## Qué funcionó y qué no

- Funcionó: los conflictos eran solo de importaciones y se resolvieron sin perder trabajo.
- No funcionó: el trabajo en paralelo no se coordinó.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| Revisar `git branch -a --no-merged main` antes de cada tarea | regla | Equipo | hecha | `Agents.md`, «Ramas y sincronización» |
| Publicar, abrir PR y fusionar antes de empezar otra tarea | regla | Equipo | hecha | `Agents.md`, «Ramas y sincronización» |
| Ramas con el formato `<nombredeusuario>/<cambio>` | regla | Equipo | hecha | `Agents.md`, «Ramas y sincronización» |

## Referencias

- Bitácora: «Integración de la base de datos y de FE-01 a FE-12 en `main`» y «Reglas de trabajo para evitar errores repetidos» (2026-10-26).
