# 2026-11-01 · `DATABASE_URL` sin llegar a la función de Vercel

- **Severidad:** S2 (la versión real no tenía usuarios todavía; con usuarios habría sido S1).
- **Estado:** cerrado, con una acción pendiente.
- **Empezó:** 2026-11-01, en el primer despliegue de la versión real.
- **Se detectó:** 2026-11-01, al revisar a mano el despliegue.
- **Se resolvió:** 2026-11-01.
- **Datos personales expuestos:** no.

## Resumen

El API publicado respondía `ECONNREFUSED 127.0.0.1:5432`: intentaba conectarse a una base local porque `DATABASE_URL` le llegaba vacía. La variable aparecía en el panel de Vercel y ya se habían hecho dos Redeploy. Se resolvió volviendo a cargar el valor y haciendo otro Redeploy.

## Impacto

Ninguna ruta que usara la base funcionaba en la versión real: Explorar, el ingreso y la ficha pública del QR. Todavía no había usuarios.

## Línea de tiempo

| Cuándo | Qué pasó |
| --- | --- |
| 2026-11-01 | Primer despliegue; el API responde `ECONNREFUSED`. |
| 2026-11-01 | Dos Redeploy sin cambios. |
| 2026-11-01 | Se vuelve a cargar `DATABASE_URL`, nuevo Redeploy, el API responde 200. |

## Detección

La detectó la revisión manual del primer despliegue. En ese momento no existía `/healthz` con consulta a la base ni el control de Salud.

## Causa raíz

1. ¿Por qué falló la conexión? `DATABASE_URL` llegaba vacía y `pg` usó su valor por defecto, `127.0.0.1:5432`.
2. ¿Por qué llegaba vacía? La causa exacta no quedó registrada. Lo más probable es que el valor guardado estuviera vacío o en otro entorno; Vercel solo entrega una variable a los despliegues creados después de guardarla.
3. ¿Por qué costó encontrarlo? El API arrancaba igual sin la variable, y el error hablaba de una conexión rechazada, no de una variable faltante.

Causa raíz: el API no valida sus variables al arrancar y, sin `DATABASE_URL`, intenta una base local en vez de fallar con un mensaje claro.

## Qué funcionó y qué no

- Funcionó: la revisión manual del despliegue lo encontró antes que cualquier usuario.
- No funcionó: el mensaje de error no apuntaba a la variable.

## Acciones

| Acción | Tipo | Responsable | Estado | Enlace |
| --- | --- | --- | --- | --- |
| `/healthz` consulta la base y responde 503 si no contesta | prueba | Equipo | hecha | bitácora 2026-11-09, `backend/vercel/vercel.test.mjs` |
| Workflow Salud: revisa `/healthz` dos veces al día y avisa en Discord | CI | Equipo | hecha | `.github/workflows/salud.yml` |
| Validar las variables al arrancar y fallar con un mensaje claro si falta `DATABASE_URL` en Production | prueba | Por asignar | pendiente | — |

## Referencias

- Bitácora: «Versión real publicada en Vercel» (2026-11-01) y «Aviso al tutor desde el QR, límites de solicitudes y monitoreo de la versión real» (2026-11-09).
