# Incidentes: análisis de causa raíz

Un incidente es algo que dejó de funcionar o que se hizo mal y costó trabajo deshacer: la versión real sin responder, una función rota en producción, `main` sin compilar o trabajo perdido. Cada informe busca la causa y deja una acción que impida repetirla. No busca culpables: el informe habla de pasos y controles, no de personas.

## Severidad

| Nivel | Cuándo |
| --- | --- |
| **S1** | La versión real no responde, la ficha pública del QR no funciona o se expusieron datos personales. |
| **S2** | Una función de la versión real falla para todos, o `main` no compila o no pasa las pruebas. |
| **S3** | Afecta solo al equipo (la demo, ramas o el proceso), sin efecto en usuarios. |

## Cuándo y cómo escribir un informe

1. **S1 y S2 siempre llevan informe.** Un S3 lo lleva si se repite o si deja una regla nueva.
2. Primero se resuelve el incidente. El informe se escribe dentro de los 5 días hábiles siguientes.
3. Se copia [`plantilla.md`](plantilla.md) como `AAAA-MM-DD-titulo-corto.md`, con la fecha en que empezó, y se agrega a la tabla de abajo.
4. Cada acción debe terminar en algo que se pueda comprobar: una prueba, un paso de la CI, una regla en `Agents.md` o un cambio de configuración. «Tener más cuidado» no es una acción.
5. El informe va en su propia rama y su propio PR, como cualquier cambio, y la bitácora lo menciona.
6. Si hubo datos personales expuestos, el informe lo dice explícitamente. Con una asesoría legal se evalúa si corresponde notificar a la Agencia de Protección de Datos Personales y a las personas afectadas, según la Ley 21.719, y en qué plazo.

## Cómo encontrar la causa raíz

Con los **5 porqués**: se pregunta por qué ocurrió, y a la respuesta se le vuelve a preguntar por qué, hasta llegar a algo que el equipo pueda cambiar (un control que falta o un paso manual sin verificación). Si la respuesta es «una persona se equivocó», hay que seguir preguntando por qué nada lo detectó.

Las reglas de `Agents.md` resumen errores que ya ocurrieron. Cuando un informe agrega o cambia una regla, la regla enlaza al informe.

## Informes

| Fecha | Incidente | Severidad | Estado |
| --- | --- | --- | --- |
| 2026-10-03 | [Merge de `main` en `benja-1` que dejó el proyecto sin compilar](2026-10-03-merge-sin-compilar.md) | S3 | Cerrado |
| 2026-10-17 | [Una semana de trabajo en `main` mientras la base estaba en otra rama](2026-10-17-trabajo-en-main-sin-la-base.md) | S3 | Cerrado |
| 2026-10-26 | [Instrucciones de acceso a la base olvidadas en un stash](2026-10-26-stash-olvidado.md) | S3 | Cerrado |
| 2026-11-01 | [`DATABASE_URL` sin llegar a la función de Vercel](2026-11-01-database-url-vacia.md) | S2 | Cerrado, con una acción pendiente |
| 2026-11-09 | [Migraciones aplicadas después de publicar la versión que las necesitaba](2026-11-09-migraciones-despues-de-fusionar.md) | S2 | Abierto: se repite |
| 2026-11-09 | [Base de la demo pausada en Supabase](2026-11-09-base-demo-pausada.md) | S3 | Abierto |

Los seis primeros informes se reconstruyeron el 2026-12-15 a partir de la bitácora y del historial de Git. Por eso no tienen horas exactas: solo se anotó lo que quedó registrado.
