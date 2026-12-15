# 2026-11-09 · Migraciones aplicadas después de publicar la versión que las necesitaba

- **Severidad:** S2.
- **Estado:** abierto: se repitió y la causa sigue presente.
- **Empezó:** 2026-11-09 (migración 007), de nuevo el 2026-11-13 (migración 008) y el 2026-12-15 (migración 021).
- **Se detectó:** 2026-11-09 por la persona que aplicaba la migración; 2026-11-13 al no poder subir imágenes; 2026-12-15 por errores del servidor en el muro.
- **Se resolvió:** la 007, minutos después, el 2026-11-09. La fecha en que se aplicó la 008 en la base real no quedó registrada. La 021, el 2026-12-15.
- **Datos personales expuestos:** no.

## Resumen

Fusionar en `main` publica la versión nueva en Vercel al instante. Aplicar las migraciones en la base real es un paso manual y aparte. Dos veces la versión publicada necesitó una columna o una tabla que la base todavía no tenía:

- **Migración 007:** el PR #11 se fusionó antes de aplicarla. Durante unos minutos la versión publicada no tenía la columna `origen`, y `GET /pymes` (Explorar) pudo fallar.
- **Migración 008:** «Subida de imagenes» (`dc018c2`) llegó a `main` sin aplicar la 008. En la versión real no existía la tabla de fotos y no se podían subir imágenes.
- **Migración 021:** el PR #15 (categorías libres del muro) se fusionó sin aplicarla. Quien lo hizo intentó aplicarla con su `.env`, que apuntaba a la base de la demo, pausada. Publicar con una categoría nueva respondía error del servidor.

## Impacto

- 007: Explorar, el núcleo del producto, pudo fallar para todos durante unos minutos.
- 008: nadie podía subir fotos en la versión real hasta que se aplicó.
- 021: nadie podía publicar en el muro con las seis categorías nuevas. Las demás publicaciones siguieron funcionando.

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

## Detección

Ambas veces la detectó una persona. El control de Salud solo comprueba que la base responda, no que tenga todas las migraciones.

## Causa raíz

1. ¿Por qué falló? El código publicado usaba columnas y tablas que la base no tenía.
2. ¿Por qué no las tenía? La migración se aplica a mano, en un paso aparte de la fusión.
3. ¿Por qué se fusionó antes? Fusionar es un clic en GitHub y aplicar requiere `.env.production.local`, que no todos tienen. Nada impedía fusionar.
4. ¿Por qué nada lo impedía? Ni la CI ni el despliegue comparan las migraciones del repositorio con las aplicadas en la base.

Causa raíz: la fusión publica sin comprobar que la base real tenga las migraciones que el código necesita.

## Qué funcionó y qué no

- Funcionó: las migraciones solo agregan columnas y tablas opcionales, así que la versión anterior siguió funcionando una vez aplicadas. La 006 se escribió para que el API funcionara sin ella.
- No funcionó: la regla depende de que cada persona se acuerde y tenga acceso a la base real.

## Riesgo actual

Las ramas `efrax2/perfil-clinico-*` traen las migraciones 016 a 019. Sin la 016, `GET /pymes` falla. `main` ya tiene la 020, así que en la base real la 016 a la 019 se aplicarán después de la 020. `migrate.mjs` aplica por nombre las que faltan, así que funciona, pero el orden en la base no será el de los números.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| Aplicar la migración en la base real antes de fusionar | regla | Equipo | hecha | `Agents.md`, «API: mock y base de datos» |
| Mencionar en la descripción del PR qué migraciones necesita y si ya están aplicadas | regla | Equipo | hecha | `Agents.md`, «API: mock y base de datos» |
| Que `/healthz` compare las migraciones del código con `schema_migrations` y responda 503 si falta alguna, para que Salud avise | prueba | Por asignar | pendiente | — |
| Aplicar 016 a 019 antes de fusionar las ramas del perfil clínico | configuración | efrax2 | pendiente | `Agents.md`, entradas del 2026-12-10 |
| Quien no tiene la conexión de la base real no fusiona un PR con migraciones; la regla de `.env` dice cómo reconocer la base de la demo | regla | Equipo | hecha | `Agents.md`, «API: mock y base de datos» y «Cuentas reales» |

## Referencias

- Bitácora: «Migraciones 006 y 007 en la base real y primeras fichas públicas de Osorno y Puerto Montt» (2026-11-09), «Documentos de validación de los negocios» y «Demostración poblada en la base real y fotos para todos los roles» (2026-11-13).
- Commits `18e5a66` (PR #11) y `dc018c2`.
