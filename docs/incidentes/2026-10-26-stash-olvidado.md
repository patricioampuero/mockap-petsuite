# 2026-10-26 · Instrucciones de acceso a la base olvidadas en un stash

- **Severidad:** S3.
- **Estado:** cerrado.
- **Empezó:** no quedó registrado. Fue entre el 2026-10-17 y el 2026-10-26.
- **Se detectó:** 2026-10-26, durante la integración de la base en `main`.
- **Se resolvió:** 2026-10-26.
- **Datos personales expuestos:** no. Las instrucciones no contenían contraseñas.

## Resumen

Las instrucciones para que el equipo accediera a la base compartida (`backend/db/README.md`) quedaron sin commit. Al cambiar de rama, GitHub Desktop las guardó en un stash que nadie volvió a abrir. Se recuperaron al integrar la base.

## Impacto

Mientras tanto, el equipo no tenía en el repositorio cómo pedir las líneas de conexión ni las precauciones de una base compartida.

## Línea de tiempo

| Cuándo | Qué pasó |
| --- | --- |
| Sin fecha | Cambio de rama con cambios sin commit; GitHub Desktop los guarda en un stash. |
| 2026-10-26 | Se encuentran y se incorporan en `main`. |

## Detección

Se encontró por casualidad al revisar las ramas. Un stash no aparece en ninguna lista de ramas ni de PR.

## Causa raíz

1. ¿Por qué se perdió? Quedó en un stash.
2. ¿Por qué en un stash? Se cambió de rama sin hacer commit, y GitHub Desktop lo ofrece por defecto.
3. ¿Por qué nadie lo recordó? Un stash es local e invisible para el resto del equipo.

Causa raíz: se podía cambiar de rama con trabajo sin commit, y ese trabajo quedaba en un lugar que nadie revisa.

## Qué funcionó y qué no

- Funcionó: el stash seguía en el computador y se pudo recuperar.
- No funcionó: nada recordaba que había trabajo guardado.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| No cambiar de rama con cambios sin commit; terminar y fusionar antes | regla | Equipo | hecha | `Agents.md`, «Ramas y sincronización» |
| Confirmar que el árbol esté limpio antes de cada tarea | regla | Equipo | hecha | `Agents.md`, «Ramas y sincronización» |

## Referencias

- Bitácora: «Integración de la base de datos y de FE-01 a FE-12 en `main`» (2026-10-26).
