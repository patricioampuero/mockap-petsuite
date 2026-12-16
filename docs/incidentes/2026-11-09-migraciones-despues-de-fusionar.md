# 2026-11-09 · Migraciones aplicadas después de publicar la versión que las necesitaba

- **Severidad:** S2.
- **Estado:** abierto: se repitió y la causa sigue presente.
- **Empezó:** 2026-11-09 (migración 007), de nuevo el 2026-11-13 (migración 008) y dos veces el 2026-12-15 (migración 021, y luego las 022 y 023).
- **Se detectó:** 2026-11-09 por la persona que aplicaba la migración; 2026-11-13 al no poder subir imágenes; 2026-12-15 por errores del servidor en el muro y, en la noche, en Cobranza del asesor.
- **Se resolvió:** la 007, minutos después, el 2026-11-09. La fecha en que se aplicó la 008 en la base real no quedó registrada. La 021, el 2026-12-15. La 022 y la 023, cerca de las 22:40 del 2026-12-15.
- **Datos personales expuestos:** no.

## Resumen

Fusionar en `main` publica la versión nueva en Vercel al instante. Aplicar las migraciones en la base real es un paso manual y aparte. Dos veces la versión publicada necesitó una columna o una tabla que la base todavía no tenía:

- **Migración 007:** el PR #11 se fusionó antes de aplicarla. Durante unos minutos la versión publicada no tenía la columna `origen`, y `GET /pymes` (Explorar) pudo fallar.
- **Migración 008:** «Subida de imagenes» (`dc018c2`) llegó a `main` sin aplicar la 008. En la versión real no existía la tabla de fotos y no se podían subir imágenes.
- **Migración 021:** el PR #15 (categorías libres del muro) se fusionó sin aplicarla. Quien lo hizo intentó aplicarla con su `.env`, que apuntaba a la base de la demo, pausada. Publicar con una categoría nueva respondía error del servidor.
- **Migraciones 022 y 023:** el PR #23 (gestión comercial del asesor) se fusionó con la entrada de la bitácora que decía «Pendiente antes de fusionar: aplicar las migraciones 022 y 023». El código nuevo lee `pymes.reclamada_por_pyme_id` en todas las consultas de negocios, así que fallaron Explorar (`GET /pymes`), Cobranza y las demás vistas de negocios.

## Impacto

- 007: Explorar, el núcleo del producto, pudo fallar para todos durante unos minutos.
- 008: nadie podía subir fotos en la versión real hasta que se aplicó.
- 021: nadie podía publicar en el muro con las seis categorías nuevas. Las demás publicaciones siguieron funcionando.
- 022 y 023: Explorar, el núcleo del producto, estuvo caído para todos unos 15 minutos, junto con Cobranza, el Inicio del asesor y las vistas que leen negocios.

## Línea de tiempo

| Cuándo | Qué pasó |
| --- | --- |
| 2026-11-09 | Se fusiona el PR #11 (`18e5a66`), que necesita las migraciones 006 y 007. |
| 2026-11-09 | Minutos después se aplican; `/healthz` y `GET /pymes` responden bien. |
| 2026-11-13 | «Subida de imagenes» (`dc018c2`) en `main`, sin la 008 aplicada. |
| 2026-11-13 | El intento de aplicarla desde otra sesión no tiene permiso; la bitácora la deja pendiente. |
| Sin fecha | Se aplica la 008 en la base real. |
| 2026-12-11 | La 015 y la 020 se aplican bien, antes de fusionar. |
| 2026-12-11 | La rama de las categorías del muro deja la 021 pendiente: su `.env` responde «tenant/user not found». |
| 2026-12-15 | Se fusiona el PR #15 sin la 021. El equipo ve errores del servidor y se aplica ese mismo día. |
| 2026-12-15 22:27 | Se fusiona el PR #23 sin la 022 ni la 023, aunque su entrada de la bitácora las deja pendientes. |
| 2026-12-15 22:35 | Un integrante ve «Error interno del servidor» en Cobranza. `GET /pymes` también responde 500. |
| 2026-12-15 22:40 | Se aplican la 022 y la 023; `GET /pymes` vuelve a responder 200. |

## Detección

Todas las veces la detectó una persona. El control de Salud solo comprueba que la base responda, no que tenga todas las migraciones.

## Causa raíz

1. ¿Por qué falló? El código publicado usaba columnas y tablas que la base no tenía.
2. ¿Por qué no las tenía? La migración se aplica a mano, en un paso aparte de la fusión.
3. ¿Por qué se fusionó antes? Fusionar es un clic en GitHub y aplicar requiere `.env.production.local`, que no todos tienen. Nada impedía fusionar.
4. ¿Por qué nada lo impedía? Ni la CI ni el despliegue comparan las migraciones del repositorio con las aplicadas en la base.

Causa raíz: la fusión publica sin comprobar que la base real tenga las migraciones que el código necesita.

## Qué funcionó y qué no

- Funcionó: las migraciones solo agregan columnas y tablas opcionales, así que la versión anterior siguió funcionando una vez aplicadas. La 006 se escribió para que el API funcionara sin ella.
- No funcionó: la regla depende de que cada persona se acuerde y tenga acceso a la base real. El 2026-12-15 se rompió dos veces el mismo día, la segunda con la regla ya escrita: una regla sola no basta.

## Riesgo actual

La rama `efrax2/fusion-perfil-clinico-branch` reúne las fases del perfil clínico y trae las migraciones 016 a 019. Sin la 016, `GET /pymes` falla. La base real ya tiene de la 020 a la 023, así que la 016 a la 019 se aplicarán después de ellas. `migrate.mjs` aplica por nombre las que faltan, así que funciona, pero el orden en la base no será el de los números.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| Aplicar la migración en la base real antes de fusionar | regla | Equipo | hecha | `Agents.md`, «API: mock y base de datos» |
| Mencionar en la descripción del PR qué migraciones necesita y si ya están aplicadas | regla | Equipo | hecha | `Agents.md`, «API: mock y base de datos» |
| Que `/healthz` compare las migraciones del código con `schema_migrations` y responda 503 si falta alguna, para que Salud avise | prueba | Por asignar | pendiente | — |
| Aplicar 016 a 019 antes de fusionar las ramas del perfil clínico | configuración | efrax2 | pendiente | `Agents.md`, entradas del 2026-12-10 |
| Quien no tiene la conexión de la base real no fusiona un PR con migraciones; la regla de `.env` dice cómo reconocer la base de la demo | regla | Equipo | hecha | `Agents.md`, «API: mock y base de datos» y «Cuentas reales» |
| Que un PR que toca `backend/db/migrations/` necesite la aprobación de quien tiene la base real (`CODEOWNERS` y protección de `main`) | configuración | patricioampuero | pendiente | — |

## Referencias

- Bitácora: «Migraciones 006 y 007 en la base real y primeras fichas públicas de Osorno y Puerto Montt» (2026-11-09), «Documentos de validación de los negocios» y «Demostración poblada en la base real y fotos para todos los roles» (2026-11-13).
- Commits `18e5a66` (PR #11) y `dc018c2`.
