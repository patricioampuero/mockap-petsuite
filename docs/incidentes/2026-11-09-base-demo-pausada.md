# 2026-11-09 · Base de la demo pausada en Supabase

- **Severidad:** S3.
- **Estado:** abierto.
- **Empezó:** no registrado. Se notó el 2026-11-09.
- **Se detectó:** 2026-11-09, al intentar aplicarle las migraciones 006 y 007.
- **Se resolvió:** sin resolver al 2026-12-11.
- **Datos personales expuestos:** no.

## Resumen

El pooler de Supabase responde «tenant/user not found» al conectarse a la base de la demo. Es lo habitual cuando el plan gratuito pausa un proyecto tras 7 días sin uso. La demo de GitHub Pages no se ve afectada, porque usa el mock del navegador.

## Impacto

- El equipo no puede usar `npm run api:start` ni `npm run db:*` con `.env`, que apunta a esa base.
- La base de la demo no recibió las migraciones desde la 006, así que quedó atrasada respecto del código.

## Línea de tiempo

| Cuándo | Qué pasó |
| --- | --- |
| 2026-10-17 | Se crea la base de la demo en Supabase (plan gratuito). |
| 2026-11-09 | No se pueden aplicar la 006 ni la 007: «tenant/user not found». |
| 2026-11-09 | Se crea el workflow Salud, que mantiene activa solo la base real. |
| 2026-12-11 | Sigue pausada; tampoco recibe la 015 ni la 020. |

## Detección

Se notó al intentar usarla. Nada la consulta con regularidad.

## Causa raíz

1. ¿Por qué se pausó? Pasó más de 7 días sin conexiones.
2. ¿Por qué nadie se conectaba? Desde la versión real el equipo prueba contra PGlite y la base real, y la demo publicada usa el mock.
3. ¿Por qué no avisó nada? El control de Salud solo revisa la versión real.

Causa raíz: la base de la demo no tiene un uso ni un control que la mantenga activa, y tampoco se decidió si se sigue necesitando.

## Qué funcionó y qué no

- Funcionó: la demo publicada no depende de esa base.
- No funcionó: la base quedó atrasada sin que nadie lo decidiera.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| Decidir si la base de la demo se mantiene; si no, eliminarla y quitarla de `.env.example` | documentación | Dueño del proyecto en Supabase | pendiente | — |
| Si se mantiene: reactivarla desde el panel de Supabase y aplicar las migraciones pendientes | configuración | Dueño del proyecto en Supabase | pendiente | — |
| Si se mantiene: sumarla al workflow Salud para que no vuelva a pausarse | CI | Por asignar | pendiente | `.github/workflows/salud.yml` |

## Referencias

- Bitácora: «Migraciones 006 y 007 en la base real y primeras fichas públicas de Osorno y Puerto Montt» (2026-11-09) y la entrada del 2026-12-11 sobre las migraciones 015 y 020.
