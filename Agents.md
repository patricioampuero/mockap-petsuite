# PetSuite — Bitácora de Cambios

Este archivo registra cada cambio o agregado realizado en el proyecto a partir del 16 de septiembre de 2026.

## Principio rector del producto

PetSuite es un marketplace de servicios Pet-Care. Cualquier persona, sin crear una cuenta, busca veterinarias, tiendas, peluquerías y otros servicios de su comuna, los compara en un mapa y llega a ellos.

Su núcleo es **Explorar**: la landing con su buscador y la página de resultados con lista y mapa. Ahí llegan todas las visitas, y la mayoría no creará una cuenta. Por eso:

- Explorar funciona completo sin sesión.
- Es transparente: el orden de los resultados es igual para todos y lo pagado se marca como «Patrocinado».
- El sello «Validado por PetSuite» dice exactamente qué se revisó.

Crear una cuenta es opcional y suma funciones:

- Ficha Única de Salud con QR de emergencia: quien encuentra una mascota ve sus alergias y condiciones y avisa al tutor sin ver sus datos privados.
- Historial médico y registros firmados por las veterinarias.
- Consultas a los negocios.
- Muro comunal para extravíos, encuentros, alertas y eventos.
- Adopción y apoyo a las ONG.

Los negocios tienen perfil público, catálogo, sucursales, equipo, publicidad y métricas según su plan. PetSuite valida, administra y modera la plataforma.

En resumen: PetSuite conecta tutores, mascotas, negocios Pet-Care y comunidad en un solo lugar. La puerta de entrada es Explorar; la Ficha con QR es la razón para quedarse.

Hasta el 2026-10-29 el núcleo era la Ficha Única con QR. Ese día, tras la reunión con el profesor, el usuario decidió que el núcleo pasa a ser Explorar.

Este principio debe considerarse antes de cualquier decisión de arquitectura, frontend, diseño visual, datos, validaciones o nuevas funcionalidades.

## Regla de trabajo

Estas reglas resumen errores que ya ocurrieron. Léelas antes de cada tarea.

### Ramas y sincronización

- Cada tarea o cambio se trabaja siempre en una rama nueva creada desde `origin/main`; nunca se modifica `main` directamente.
- Todas las ramas usan el formato `<nombredeusuario>/<cambio-branch>`, por ejemplo `arman/fe-12-abierto-ahora-branch`. `cambio-branch` es el texto descriptivo completo del nombre de la rama; no se añade `-branch` automáticamente al final de otro nombre. El nombredeusuario identifica a quien trabaja y la regla aplica a todas las personas del equipo.
- Antes de cada tarea, confirma que el árbol de trabajo esté limpio, actualiza `main` desde `origin/main` (Pull), revisa ramas sin fusionar (`git branch -a --no-merged main`) y crea una rama nueva con ese formato. Si aparece trabajo en una rama anterior que no está integrado, avisa al usuario antes de seguir.
- Publica la rama, abre un Pull Request y fusiónalo en `main` antes de empezar otra tarea.
  - Motivo: en octubre de 2026 el equipo trabajó una semana en `main` mientras la base de datos estaba en `benja-base-datos`, y hubo que unir ambas líneas a mano.
- No cambies de rama con cambios sin commit. GitHub Desktop los guarda en un stash que después se olvida; así quedaron fuera las instrucciones de acceso a la base. Termina y fusiona la tarea actual antes de crear la rama de la siguiente.

### Estructura del código

- `src/shared/`: núcleo común (`api`, `validators`, `permissions`, `media`, `feedback`, `accessibility`, `share`, `errors`, `legal`, `cuentas`, `limites`, `avisos`, `fichas`, `pagos`, `profile-cover`, `metric`).
- `src/styles/`: hojas de estilo.
- `src/modules/<área>/`: una carpeta por área (landing, tutor, community, directory, business, clinical, ong, plans, promotions, advisor, admin, privacy, auth).
- `src/mock/`: API simulada en el navegador.
- `backend/api/` y `backend/db/`: API sobre PostgreSQL y migraciones.
- Todo archivo nuevo va en la carpeta de su módulo, nunca suelto en `src/`.
- No subas scripts personales ni archivos con rutas de tu computador (por ejemplo `C:/Users/...`). Déjalos fuera del repositorio.

### API: mock y base de datos

- Toda ruta o regla nueva o modificada se implementa a la vez en `src/mock/` y en `backend/api/`, con un paso en el guion de `backend/api/paridad.test.mjs`. La prueba de cobertura falla si una ruta queda sin guion.
- Una tarea «solo frontend» no toca `src/mock/` ni `backend/`. Si necesita un dato nuevo, se anota como dependencia.
- Las respuestas públicas (QR, adopciones, ONG) son lista blanca: nunca datos del tutor, medicamentos, historial ni ids internos. Un id interno solo se devuelve al dueño del recurso.
- La estructura de la base cambia solo con migraciones nuevas en `backend/db/migrations/`, nunca desde el panel de Supabase. Aplica la migración en la base real antes de fusionar en `main`, porque la fusión publica la versión nueva al instante. La descripción del PR dice qué migraciones necesita y si ya están aplicadas en la base real ([incidente del 2026-11-09](docs/incidentes/2026-11-09-migraciones-despues-de-fusionar.md)).
- Una ruta pública que acepta contraseñas, envía correos o deja mensajes a otra persona debe tener su límite en `src/shared/limites.ts`, que comparten el mock y el API.
- La base es compartida: `npm run db:seed -- --reset` borra los datos de todo el equipo. No lo uses sin avisar.
- `.env` nunca se sube al repositorio ni se pega en el chat.

### Frontend

- Los enlaces usan `import.meta.env.BASE_URL` o rutas relativas (`./`), nunca `/`: en GitHub Pages la app vive en `/mockap-petsuite/`.
- La sesión está en `sessionStorage`; borrarlo cierra la sesión. Los datos del mock están en `localStorage` (`petsuite-mock-db-vN`); si cambia el modelo, sube la versión de la clave.
- Si cambias `public/sw.js`, sube la versión del caché.
- Para carga, vacío, error y permiso insuficiente usa los componentes de `src/shared/feedback.tsx`.
- El Inicio de cada rol abre con `ProfileCover` (`src/shared/profile-cover.tsx`) y los indicadores usan `Metric` (`src/shared/metric.tsx`). Las cifras de la portada salen siempre de datos reales; no se inventan seguidores, valoraciones ni notificaciones.
- Los estilos visuales nuevos van en `src/styles/design-pro.css` (se carga al final) y usan solo los tokens de `design.css`, para que funcionen con los seis temas y el modo oscuro.
- El menú de cada rol se define en `roleMenus` (`src/App.tsx`), con secciones desplegables. Una vista nueva va dentro de la sección que le corresponde; una sección con una sola opción visible se muestra suelta. En escritorio el menú se contrae a íconos. Hasta 800 px es un panel que se abre con ☰ desde la barra superior, así que ya no hay barra inferior.
- Sin sesión, la raíz es la landing. El ingreso está en `#ingresar` y el registro en `#registro`; no enlaces a `./` para ir al ingreso.
- Las páginas públicas (landing, `#explorar`, `#local/<id>`) usan `PublicHeader` y `PublicFooter` (`src/modules/landing/public-layout.tsx`). La búsqueda de Explorar está en `src/modules/directory/explore-search.ts`: el plan solo decide el bloque «Patrocinado», nunca el orden normal.

### Cuentas reales

PetSuite dejó de ser solo una demostración. La demo, con el mock y la clave `petsuite123`, sigue en GitHub Pages; la versión real usa otra base.

- La base real no tiene cuentas demo: nunca ejecutes `npm run db:seed` en ella. La única excepción son las cuentas temporales `@demo.petsuite.space` de `backend/db/demo-presentacion.mjs`, para presentar el proyecto; se quitan con `--quitar --aplicar` apenas termina la presentación. El administrador y los asesores se crean con `backend/db/crear-admin.mjs` (`npm run db:crear-admin` y `npm run db:crear-asesor`).
- `.env` apunta a la base de la demo y `npm run db:*` lo lee. La base real está en `.env.production.local`, que Git ignora, y sus comandos se ejecutan con `node --env-file=.env.production.local backend/db/<script>.mjs`.
- La versión real se publica en Vercel: frontend y API en un mismo proyecto, con `npm run build:vercel`. Las variables de la base van solo en el entorno Production, para que las vistas previas de los PR no la toquen. La atención HTTP está en `backend/http.mjs`, compartida por el servidor local y la función.
- Ninguna clave viaja por correo. Las cuentas que crea una Pyme o un asesor reciben una invitación para crear la suya.
- Los enlaces de confirmación, recuperación e invitación sirven una sola vez, vencen y se guardan como SHA-256. Al enviarlos con `enviarCorreo`, pasa el enlace como `privado`: con Resend configurado, la bandeja guarda el correo sin él.
- Reenviar la confirmación y recuperar la contraseña responden lo mismo exista o no la cuenta.
- Los textos, plazos y mensajes de las cuentas están en `src/shared/cuentas.ts`, compartido por el mock, el API y el frontend.
- Los botones de cuentas de prueba y «Datos de demostración» solo aparecen en la demo (`modoDemo`, sin `VITE_API_URL`).
- Orcob está simulado: solo funciona en la demo y en el API con `ORCOB_SIMULADO=1` (pruebas). En la versión real los planes se pagan con Mercado Pago (con `MP_ACCESS_TOKEN` en Vercel; se confirma solo, al volver a consultar el pago a Mercado Pago) o por transferencia, que confirma un asesor; los datos de la cuenta van en `DATOS_TRANSFERENCIA` (`src/shared/pagos.ts`). Sin `MP_ACCESS_TOKEN`, la demo y las cuentas `@demo.petsuite.space` pagan en la página simulada `#pago-simulado/<pago>`; el API decide en el servidor quién puede simular y una cuenta real nunca puede.

### Verificación antes de terminar

- Ejecuta `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` y `git diff --check`.
- `npm test` enumera los archivos de prueba en `package.json`: cada prueba nueva se agrega ahí o no se ejecuta. El workflow Calidad falla si alguna falta.
- Si cambias la interfaz, revísala en el navegador a 390 px y a 1366 px, en modo claro y oscuro. Si no la revisaste, dilo en la entrada.
- Cada PR pasa por el workflow Calidad (`.github/workflows/calidad.yml`): tipos, pruebas con cobertura mínima y `npm audit` de las dependencias de producción. No se fusiona un PR con Calidad en rojo. `npm run test:cobertura` hace lo mismo en el computador. Qué revisa y cómo actualizar dependencias: `docs/calidad/README.md`.
- Una dependencia de producción nueva se anota en la tabla de `docs/calidad/README.md`.

### Incidentes

- Si algo deja de funcionar en la versión real, `main` no compila o se pierde trabajo, se escribe un informe en `docs/incidentes/` con su plantilla: S1 y S2 siempre, S3 si se repite o deja una regla nueva. Detalles en `docs/incidentes/README.md`.
- Cada acción del informe termina en una prueba, un paso de la CI, una regla de este archivo o un cambio de configuración. La regla nueva enlaza a su informe.
- Si hubo datos personales expuestos, el informe lo dice, y se evalúa con asesoría legal la notificación que pide la Ley 21.719.

### Bitácora

Antes de finalizar cualquier cambio, agrega una entrada con:

- Fecha.
- Archivos modificados o agregados.
- Cambio realizado.
- Motivo.
- Verificación ejecutada.

Cada entrada va al final del archivo, bajo el encabezado `## AAAA-MM-DD` de su día; no repitas ese encabezado ni dupliques entradas. Las rutas citadas son las vigentes al momento del cambio.

## 2026-09-16

### Estado inicial de seguimiento

- Archivos principales existentes: `src/App.tsx`, `src/styles.css`, `src/types.ts`, `src/validators.ts`.
- Funcionalidades existentes: autenticación demo, tutor, mascotas, QR, directorio, muro comunal, configuración, roles demo, paneles Pyme/clínico/admin y PWA básica.
- Verificación de referencia: `npm run build` ejecutado correctamente.

### Solicitud incorporada

- Se establece `Agents.md` como bitácora obligatoria para cambios y agregados futuros.

## 2026-09-16

### Separación de roles clínico y Pyme

- Archivos modificados: `src/App.tsx`.
- Cambio realizado: se diferenciaron las etiquetas de rol del perfil para tutor, administrador de Pyme, personal clínico veterinario y administrador de plataforma. Se mantuvieron separados los flujos y dashboards clínicos y comerciales.
- Motivo: evitar confundir al personal veterinario con las funciones administrativas de una Pyme.
- Verificación ejecutada: `npm run build` ejecutado correctamente.

## 2026-09-16

### Pymes como tiendas de productos y pedidos

- Archivos modificados: `src/App.tsx`, `src/types.ts`, `src/styles.css`.
- Cambio realizado: se orientó el Directorio a tiendas de productos para mascotas, se agregaron productos mock de alimentos, accesorios, higiene y salud, carrito de compra, solicitud de pedido con retiro o despacho y bandeja Pyme para actualizar estados del pedido.
- Motivo: representar correctamente el modelo comercial de PetSuite como distribución y venta de productos para mascotas.
- Verificación ejecutada: `npm run build` ejecutado correctamente.

## 2026-09-16

### Principio rector del producto agregado

- Archivos modificados: `Agents.md`.
- Cambio realizado: se agregó como principio principal la definición de PetSuite, su núcleo basado en la Ficha Única de Salud con QR de emergencia y sus módulos complementarios.
- Motivo: asegurar que toda decisión futura mantenga el propósito central del producto.
- Verificación ejecutada: revisión del contenido actualizado de `Agents.md`.

## 2026-09-16

### Administración de usuarios mejorada

- Archivos modificados: `src/App.tsx`, `src/styles.css`.
- Cambio realizado: se agregó buscador de usuarios, pestañas por estado, lista administrativa visual, suspensión personalizada o permanente mediante tarjeta de confirmación y reactivación de cuentas.
- Motivo: mejorar el control administrativo de usuarios y hacer más clara la moderación de cuentas reportadas o activas.
- Verificación ejecutada: `npm run build` ejecutado correctamente.

## 2026-09-23

### Identidad de suite y jerarquía visual

- Archivos modificados: `src/App.tsx`, `src/styles.css`, `package.json`, `package-lock.json`, `Agents.md`.
- Cambio realizado: se sustituyó la identidad clínica de la cuenta Pyme por una tienda con catálogo de productos; se ajustó el acceso y la portada para destacar el QR de emergencia, las mascotas y la comunidad. Se incorporaron iconos Lucide a la navegación y vistas principales, separadores estructurales y enlaces funcionales desde Inicio.
- Motivo: representar PetSuite como plataforma de herramientas para mascotas, sin confundir el rol comercial con el clínico, y mejorar la legibilidad de las vistas sin usar caracteres decorativos como iconos.
- Verificación ejecutada: `npm run build` y `git diff --check` correctamente.

### Revisión de composición y legibilidad de las cinco vistas de tutor

- Archivos modificados: `src/App.tsx`, `src/styles.css`, `Agents.md`.
- Cambio realizado: se sustituyó el fondo rosado general por una paleta neutra con paneles contrastados, navegación oscura fija, encabezados y textos más legibles. Inicio y mascotas ahora agrupan sus fichas en paneles; directorio separa resultados y mapa; comunidad aprovecha el ancho en columnas y configuración tiene navegación y formulario en superficies independientes. Se ajustó la presentación móvil y el modo oscuro, y se cambiaron los tonos coral y ámbar de bajo contraste.
- Motivo: corregir la falta de jerarquía, separación, contraste y densidad que impedía leer y distinguir las herramientas de PetSuite.
- Verificación ejecutada: `npm run build`, `git diff --check` y cálculo de contraste de los pares de texto principales (mínimo medido: 5,29:1).

### Paleta coherente en modo oscuro

- Archivos modificados: `src/styles.css`, `Agents.md`.
- Cambio realizado: se unificaron encabezado, tarjetas, campos y opciones de apariencia con las superficies azul verdosas del modo oscuro; el color elegido se conserva en botones y selecciones, con una versión aclarada para textos y contornos.
- Motivo: eliminar los fondos marrones heredados y evitar que el texto del acento desaparezca sobre superficies oscuras.
- Verificación ejecutada: `npm run build`, `git diff --check` y cálculo de contraste de los diez acentos aclarados sobre el panel oscuro (mínimo: 5,02:1).

### Acceso a cerrar sesión desde Perfil

- Archivos modificados: `src/App.tsx`, `src/styles.css`, `Agents.md`.
- Cambio realizado: se presenta la acción de cerrar sesión al visualizar Perfil y se oculta de Privacidad, manteniendo su posición bajo el formulario en pantallas grandes y pequeñas.
- Motivo: agrupar la salida de la cuenta junto a los datos de perfil y reservar Privacidad para opciones de visibilidad.
- Verificación ejecutada: `npm run build` y `git diff --check` correctamente.

### Paletas visibles y persistentes en Apariencia

- Archivos modificados: `src/App.tsx`, `src/styles.css`, `AGENTS.md`.
- Cambio realizado: se agregó la paleta Original azul verdosa como opción predeterminada, se corrigió la prioridad de los colores elegidos y se aplicó cada paleta a fondos, navegación y paneles destacados en claro y oscuro. La previsualización se restaura al salir sin guardar y conserva la selección al confirmar.
- Motivo: hacer que el cambio de paleta sea perceptible y que la configuración guardada se mantenga al navegar.
- Verificación ejecutada: `npm run build` y `git diff --check` correctamente.

### Corrección del color Original

- Archivos modificados: `src/App.tsx`, `src/styles.css`, `Agents.md`.
- Cambio realizado: la opción Original y su muestra pasan a rojo brillante; fondos, textos, navegación y paneles destacados acompañan el rojo en claro y oscuro en lugar de mantener la identidad verde anterior.
- Motivo: respetar el color original indicado por el usuario y diferenciarlo de Carmesí.
- Verificación ejecutada: `npm run build` y `git diff --check` correctamente.

### Bandeja de usuarios reportados

- Archivos modificados: `src/App.tsx`, `src/styles.css`, `Agents.md`.
- Cambio realizado: la vista de moderación de usuarios incluye resumen de pendientes, buscador, filas con identidad, rol y estado separados, acciones alineadas y un estado vacío diferenciado. Se conectó la confirmación de suspensión de esta bandeja a la actualización persistente de la cuenta.
- Motivo: hacer que la revisión de reportes tenga la jerarquía y claridad de las demás vistas administrativas y que sus acciones sean operativas.
- Verificación ejecutada: `npm run build` y `git diff --check` correctamente.

### Revisión contextual de reportes y medidas

- Archivos modificados o agregados: `src/App.tsx`, `src/moderation.ts`, `src/validators.ts`, `src/styles.css`, `Agents.md`.
- Cambio realizado: Resolver y Suspender abren modales con el motivo, el perfil o publicación afectada y mensajes de denunciantes. Se agregaron cierre, advertencia o solicitud de información; chat privado mock persistente; suspensión por días o baneo permanente; mensaje obligatorio validado con Zod, registro local de decisiones y conexión de reportes del muro con la bandeja.
- Motivo: dar contexto a cada decisión de moderación y permitir comunicar y registrar las medidas sin perder los reportes pendientes.
- Verificación ejecutada: `npm run build` y `git diff --check` correctamente.

## 2026-09-24

### Ficha única de salud y QR público portable

- Archivos modificados o agregados: `src/App.tsx`, `src/types.ts`, `src/validators.ts`, `src/publicQr.ts`, `src/publicQr.test.mjs`, `src/styles.css`, `public/sw.js`, `Agents.md`.
- Cambio realizado: las mascotas permiten editar datos básicos, alergias, condiciones, medicamentos y notas de emergencia; se agregó un historial privado de vacunas, atenciones y tratamientos. El tutor controla si puede generar el QR, previsualizar y compartir la ficha, descargar PNG e imprimirlo. El enlace QR lleva exclusivamente una instantánea validada de campos públicos, por lo que la ficha abre sin cuenta ni `localStorage` del tutor en otro dispositivo; enlaces inválidos no exponen la ficha privada. El formulario de contacto queda identificado como demo local, con sus mensajes visibles solo en el navegador donde se guardaron. Se renovó el caché PWA para no servir la aplicación antigua al abrir un QR.
- Motivo: completar el núcleo de salud y seguridad del producto sin confundir una simulación local con un sistema de contacto o revocación remota.
- Verificación ejecutada: `node --test src/publicQr.test.mjs` (3 pruebas), `npm run build` y `git diff --check` correctamente.

### Publicación del mockup en GitHub Pages

- Fecha: 2026-09-24.
- Archivos modificados o agregados: `.github/workflows/pages.yml`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/publicQr.ts`, `src/publicQr.test.mjs`, `public/manifest.webmanifest`, `public/sw.js`, `tsconfig.app.json`, `Agents.md`.
- Cambio realizado: se configuró la verificación de PR y el despliegue automático de `main` a GitHub Pages; se adaptaron recursos, PWA y enlaces QR a la subruta `/mockap-petsuite/`.
- Motivo: publicar el mockup sin romper la ficha pública de emergencia ni las rutas de la aplicación.
- Verificación ejecutada: `node --test src/publicQr.test.mjs` (4 pruebas), `npm run build -- --base=/mockap-petsuite/`, inspección de `dist/index.html` y `git diff --check` correctamente.

### Avisos de cambios y fallos de Pages en Discord

- Fecha: 2026-09-24.
- Archivos modificados o agregados: `.github/workflows/discord-notifications.yml`, `.github/scripts/notify-discord.mjs`, `Agents.md`.
- Cambio realizado: se agregaron avisos en Markdown sin embeds al grupo configurado mediante `DISCORD_TOKEN` (secret) y `DISCORD_CHANNEL` (variable) cuando hay pushes a `main` o falla una publicación de Pages en `main`; las menciones quedan desactivadas.
- Motivo: informar cambios y errores de despliegue en la conversación indicada sin incluir credenciales en el repositorio.
- Verificación ejecutada: `node --check .github/scripts/notify-discord.mjs` y `git diff --check` correctamente.

## 2026-09-27

### Frontend igual al prototipo, con capa de datos simulada sin base de datos

- Fecha: 2026-09-27.
- Archivos modificados o agregados: `src/api.ts`, `src/mock/db.ts`, `src/mock/server.ts` (nuevos); `src/App.tsx`, `src/Login.tsx`, `src/tutor.tsx`, `src/community.tsx`, `src/directory.tsx`, `src/business.tsx`, `src/clinical.tsx`, `src/admin.tsx`, `src/adoption.tsx`, `src/media.tsx`, `src/validators.ts`, `src/styles.css`, `src/design.css`, `src/design-pages.css`, `src/design-polish.css`, `src/main.tsx` (copiados del prototipo de `Escritorio/mockap-petsuite` y adaptados); `public/img/*` con `CREDITOS.md`, `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/manifest.webmanifest`, `public/sw.js`, `index.html`, `package.json`, `package-lock.json`, `.github/workflows/pages.yml`, `Agents.md`. Eliminados: `src/types.ts`, `src/moderation.ts`, `src/publicQr.ts`, `src/publicQr.test.mjs`.
- Cambio realizado: se reemplazó el frontend por el del prototipo (roles tutor, Pyme, clínico, ONG y admin; Ficha Única con QR de token opaco; directorio con Leaflet y catálogo referencial; muro por comuna; adopción pública; moderación y verificación). `api()` conserva la firma del cliente HTTP, pero delega en `mock/server.ts`, que implementa las rutas y reglas del API (RBAC, control de versión de la ficha con 409, lista blanca del QR, límites de plan, adopción con traspaso de la ficha), con latencia de 150 a 350 ms y persistencia en `localStorage` (`petsuite-mock-db-v1`). El estado se relee en cada llamada para que las pestañas no se pisen. Se agregó «Restablecer datos de demostración» en Configuración > Privacidad. Se eliminaron el carrito, los pedidos, la ficha incrustada en la URL del QR y la paleta roja anterior, según lo acordado con el usuario. Fotos, íconos y enlaces QR respetan la base de GitHub Pages (`import.meta.env.BASE_URL`). Además, la lista de mascotas del tutor se recarga al cambiar de vista y la barra lateral angosta (≤800 px) ya no desborda el texto.
- Motivo: dejar el frontend igual al prototipo de referencia mientras no hay servidor, de modo que conectar el API real solo requiera cambiar `src/api.ts`.
- Limitaciones declaradas: sin servidor, un QR solo se abre en el navegador donde se creó (en otro teléfono muestra «Medalla no válida»); no se incrustan datos en la URL para conservar la desactivación de medallas. No hay correo, notificaciones push ni carga de fotos, y el catálogo de adopción no es indexable. Las contraseñas demo se guardan sin cifrar en `localStorage`.
- Verificación ejecutada: `npx tsc -b` y `npm run build` con la base de Pages, correctos. Recorrido con Playwright (Chromium) contra `vite`: 8 de 8 flujos correctos y sin errores de consola (QR y aviso al tutor, reemplazo de medalla, acceso de escritura y registro clínico visto por el tutor, directorio sin carrito y métricas de la Pyme, publicación, reporte y ocultamiento, adopción de Canela traspasada a Diego con Óctuple, aprobación de Rescate Nuevo, tema y modo oscuro persistentes). Revisión visual a 390 px sin desplazamiento horizontal. `git diff --check` no se ejecutó porque `git` no está en el PATH de esta terminal.

## 2026-09-29

### Más funciones para clínicas, Pymes y muro comunal

- Fecha: 2026-09-29.
- Archivos modificados: `src/api.ts`, `src/mock/db.ts`, `src/mock/server.ts`, `src/App.tsx`, `src/business.tsx`, `src/clinical.tsx`, `src/tutor.tsx`, `src/community.tsx`, `src/directory.tsx`, `src/adoption.tsx`, `src/admin.tsx`, `src/design-polish.css`, `AGENTS.md`.
- Cambio realizado:
  - Clínicas: buscador y filtros de pacientes (con alertas, con registro, acceso por vencer). Los registros se crean con `POST /mascotas/:id/registros` y quedan firmados por la clínica. La clínica puede editar o anular solo los suyos: anular no borra, deja el registro tachado con el motivo. Las vacunas admiten próxima dosis. Nueva vista «Perfil de la clínica». El tutor ve quién hizo cada registro, no puede editar los clínicos y el servidor rechaza con 403 cualquier intento de alterarlos o firmar como clínica.
  - Pymes: edición completa de ítems con categoría, marca «sin stock» y oferta con precio y fechas (debe ser menor al precio referencial), además de filtro por categoría. Nueva vista «Perfil del negocio» (descripción, servicios destacados, contacto, horario de lunes a domingo y coordenadas; nombre, RUT y rubro siguen bajo verificación). Métricas comparadas con los 30 días anteriores y contacto por canal. Renovación o cambio de plan con referencia de transferencia: el nuevo periodo empieza al terminar el vigente y el administrador lo confirma o rechaza desde «Pymes y suscripciones». El directorio muestra servicios, ofertas vigentes con precio tachado, el filtro «Con ofertas» y la marca de sin stock.
  - Muro comunal: nuevos tipos «Alerta de salud», «Evento o campaña» (con fecha obligatoria) y «Adopción» (solo ONG verificadas, desde «Mis animales» > «Difundir en el muro», con acceso a Adopciones). Los extravíos llevan la foto de la mascota elegida y un sector sin dirección exacta, y se marcan como encontrados. Lo urgente (extravíos activos y alertas de la última semana) aparece primero. El autor edita y elimina sus publicaciones y comentarios. Se pueden reportar comentarios, que se moderan igual que las publicaciones. Hay buscador, orden por recientes o más apoyadas y publicaciones guardadas.
  - Accesibilidad y diseño: los botones del menú tienen nombre accesible aun cuando solo se ve el ícono (≤800 px). El buscador del directorio usa un ícono Lucide en lugar de un carácter. Los modales altos se desplazan en vez de quedar cortados, y el encabezado del muro se adapta a 390 px.
  - Datos de demostración: la clave de `localStorage` pasa a `petsuite-mock-db-v2` porque el modelo cambió; los datos v1 se descartan. El seed agrega categorías, una oferta vigente, servicios por negocio y publicaciones de cada tipo nuevo.
- Motivo: completar las herramientas de trabajo de clínicas y Pymes, y hacer del muro un canal útil para extravíos y alertas, respetando la privacidad del tutor, la trazabilidad de la Ficha Única y la ausencia de pagos dentro de la app.
- Verificación ejecutada: `npx tsc -b` y `npm run build` con la base de Pages, correctos. Recorrido con Playwright (Chromium): 14 de 14 flujos correctos, sin errores de consola (los 9 anteriores más: registro clínico editado, anulado y bloqueado para el tutor; oferta, sin stock y perfil reflejados en el directorio; cambio de plan confirmado por el administrador; extravío con foto, sector, edición, comentarios, encontrada, guardadas y búsqueda; comentario reportado y ocultado; animal difundido por la ONG). Revisión visual en escritorio y a 390 px sin desplazamiento horizontal. `git diff --check` no se ejecutó porque `git` no está en el PATH de esta terminal.
## 2026-09-28

### Perfil Pyme y consultas desde el directorio

- Fecha: 2026-09-28.
- Archivos modificados o agregados: `src/App.tsx`, `src/Login.tsx`, `src/api.ts`, `src/business.tsx`, `src/business-profile.tsx`, `src/business-contacts.tsx`, `src/business.test.mjs`, `src/clinical.tsx`, `src/community.tsx`, `src/directory.tsx`, `src/design-polish.css`, `src/mock/db.ts`, `src/mock/server.ts`, `src/tutor.tsx`, `src/validators.ts`, `.env.example`, `Agents.md`.
- Cambio realizado: la Pyme puede editar nombre, comuna, dirección, teléfono, WhatsApp, horarios, descripción y coordenadas mediante un mapa, además de elegir una portada de las imágenes demo. La ficha pública del directorio usa los datos editados. El tutor puede enviar consultas desde el directorio y revisar respuestas en «Mis consultas»; la Pyme dispone de una bandeja para leerlas y responder. Los contactos se persisten por usuario y negocio en el mock y se migran los datos demo antiguos. El catálogo permite editar ítems y confirma su eliminación. Se integraron esquemas Zod para los nuevos formularios y otros formularios principales. `src/api.ts` acepta opcionalmente `VITE_API_URL` para usar un API HTTP compartido sin alterar las pantallas; sin configurarlo sigue usando el mock.
- Motivo: completar las pantallas Pyme P3, P5 y P8 y preparar la siguiente integración del QR entre dispositivos manteniendo la identidad visual vigente.
- Verificación ejecutada: `node --test src/business.test.mjs` (3 pruebas de permisos, perfil, consultas y migración), `npm run build`, `npm run build -- --base=/mockap-petsuite/` y `git diff --check` correctamente. No se verificó el flujo visual en navegador en esta sesión.

### API HTTP compartida para probar QR entre dispositivos

- Fecha: 2026-09-28.
- Archivos modificados o agregados: `backend/server.mjs`, `backend/server.test.mjs`, `backend/README.md`, `package.json`, `.gitignore`, `.env.example`, `Agents.md`.
- Cambio realizado: se añadió un servidor Node 24 para las rutas `/api/v1` del mock, con datos persistidos en un archivo compartido fuera de Git, escritura atómica, límite de tamaño del cuerpo, control de origen CORS y acceso de red a las cuentas demo solo cuando se habilita expresamente. El frontend puede usarlo con `VITE_API_URL`; QR, avisos y desactivación de medallas funcionan desde clientes HTTP distintos cuando ambos alcanzan el mismo servidor.
- Motivo: permitir pruebas del flujo crítico QR y contacto entre dispositivos sin modificar el diseño ni incrustar información médica en la URL, manteniendo explícito que esta API comparte credenciales demo y no constituye autenticación de producción.
- Verificación ejecutada: `node --test backend/server.test.mjs` (lectura anónima del QR, contacto, revocación, CORS y persistencia al reiniciar), `node --check backend/server.mjs`, `npm run build -- --base=/mockap-petsuite/` y `git diff --check` correctamente.

### Suspensión administrativa con revisión de denuncias

- Fecha: 2026-09-28.
- Archivos modificados o agregados: `src/admin.tsx`, `src/admin-suspension.tsx`, `src/admin-suspension.test.mjs`, `src/design-polish.css`, `src/mock/db.ts`, `src/mock/server.ts`, `src/validators.ts`, `Agents.md`.
- Cambio realizado: Suspender desde Usuarios u Ocultar y suspender desde Moderación abre una tarjeta compartida con los antecedentes de las denuncias de las publicaciones del usuario, incluidos contenido, motivo, denunciante, fecha y estado. El administrador puede elegir motivos rápidos, suspensión temporal de 1 a 3650 días o permanente, redactar un mensaje obligatorio y confirmar expresamente la medida. El mock guarda el tipo, razón, mensaje y vencimiento; revoca sesiones, reactiva las suspensiones temporales al vencer y permite reactivar manualmente las permanentes. Desde Moderación oculta y resuelve la publicación denunciada en la misma operación. «Ver denuncias» ofrece acceso independiente al historial desde Usuarios.
- Motivo: facilitar decisiones informadas y registradas, sin suspender directamente desde la lista ni perder el contexto de los reportes.
- Verificación ejecutada: `node --test src/admin-suspension.test.mjs src/business.test.mjs backend/server.test.mjs` (6 pruebas), `npm run build -- --base=/mockap-petsuite/` y `git diff --check` correctamente. Sin revisión visual en navegador en esta sesión.

## 2026-10-12

### Reparación del merge de benja-1 con main

- Fecha: 2026-10-12.
- Archivos modificados: `src/App.tsx`, `src/admin.tsx`, `src/api.ts`, `src/business.tsx`, `src/business-profile.tsx`, `src/clinical.tsx`, `src/community.tsx`, `src/design-polish.css`, `src/directory.tsx`, `src/mock/db.ts`, `src/mock/server.ts`, `src/tutor.tsx`, `src/validators.ts`, `src/business.test.mjs`, `src/admin-suspension.test.mjs`, `backend/server.mjs`.
- Cambio realizado: el merge `d91b94b` dejó el proyecto sin compilar (55 errores TS). Se rehízo desde `fc428b8` + `8ff8940`, conservando lo del 29 de septiembre (ofertas, categorías, autoría clínica, muro completo) y lo del 28 (contactos, portada y mapa del perfil, suspensión, API HTTP). Hay un solo perfil de negocio (`business-profile.tsx`), que ahora incluye servicios destacados. Las pruebas importan `STORAGE_KEY` en vez de fijar la clave, y `backend/server.mjs` acepta cualquier versión `petsuite-mock-db-vN` (antes ignoraba la v2 y no persistía).
- Motivo: el código heredado no compilaba ni persistía en el API HTTP.
- Verificación ejecutada: `npx tsc -b` sin errores y las 6 pruebas existentes correctas.

### Modelo de negocio: suscripciones, multitenant, asesor, CMS de ONG, publicidad, convenios, Orcob y Ley 21.719

- Fecha: 2026-10-12.
- Archivos agregados: `src/plans.ts`, `src/permissions.ts`, `src/plans-ui.tsx`, `src/team.tsx`, `src/promotions.tsx`, `src/ong-profile.tsx`, `src/advisor.tsx`, `src/privacy.tsx`, `src/design-suite.css`, `src/mock/suite.ts`, `src/mock/orcob.ts`, `src/business-rules.test.mjs`, `docs/modelo-de-negocio.md`.
- Archivos modificados: `src/App.tsx`, `src/Login.tsx`, `src/api.ts`, `src/business.tsx`, `src/business-profile.tsx`, `src/clinical.tsx`, `src/admin.tsx`, `src/adoption.tsx`, `src/directory.tsx`, `src/tutor.tsx`, `src/community.tsx`, `src/validators.ts`, `src/main.tsx`, `src/mock/db.ts`, `src/mock/server.ts`, `public/sw.js` (caché v5), `AGENTS.md`.
- Cambio realizado:
  - Planes Gratis ($0), Bronce ($10.000), Plata ($15.000) y Oro ($25.000) con límites de ítems, locales, equipo, ofertas, banners y convenios, más portada, perfil por sucursal, prioridad en el buscador, nivel de métricas y soporte. El mock aplica los límites con 422 e indica qué plan los permite. Hay comparativa en el alta, en Suscripción y en la página pública `#planes`, y medidores de uso en el Inicio de la Pyme. Tras el vencimiento hay 5 días de gracia y luego se baja a Gratis sin borrar datos.
  - Multitenant: sucursales por Pyme (pines en el mapa, búsqueda y perfil propio desde Plata) y equipo con roles internos (jefe de local y personal clínico) y permisos por módulo. Las credenciales temporales llegan por correo. Las veterinarias pasan a ser Pymes; el clínico es personal de la veterinaria y accede a las fichas por membresía.
  - Rol asesor: verifica Pymes y ONG, confirma pagos, crea cuentas con correo de bienvenida y aprueba banners, perfiles de ONG y convenios. Gestiona la cobranza.
  - Publicidad sin imágenes, con aprobación del asesor, en el inicio, el directorio y el muro, con impresiones y clics.
  - Convenios Pyme–ONG con código de cupón (la ONG acepta y el asesor aprueba), registro de canjes en caja, meta mensual (100 por defecto) con premio de alimentos y métricas de impacto para la ONG.
  - CMS de ONG: misión, necesidades, donaciones, voluntariado, emblema y color. Se publica solo tras la aprobación del asesor. Perfil público en `#ong/<id>` y listado en Adopciones.
  - Orcob (Organización de Cobranzas Orcob Ltda.): adaptador mock con código de recaudación, aviso de pago simulado y derivación de deudas con más de 30 días de mora, enviando solo datos mínimos de la empresa.
  - Ley 21.719: consentimientos separados y versionados en el registro, retiro inmediato de los opcionales, descarga JSON (acceso y portabilidad), solicitudes ARSOPOL con plazo de 30 días, panel de privacidad del administrador y anonimización al aceptar una supresión. Bandeja de correos simulada en Configuración.
  - Datos demo v3 (`petsuite-mock-db-v3`) con cuentas nuevas: veterinaria, peluquería morosa, jefe de local y asesor.
- Motivo: aplicar los cambios de la reunión de octubre: remarcar el modelo de suscripción, definir roles y reglas de negocio, empresas con varias sucursales, gestión por asesores y cumplimiento de la nueva ley de datos, manteniendo como núcleo la Ficha Única y el QR.
- Limitaciones declaradas: los límites por plan son una propuesta (el equipo solo fijó los precios). Orcob y el correo son simulados. Las claves temporales viajan en texto en el correo demo; en producción se usaría un enlace de activación de un solo uso. El cumplimiento de la Ley 21.719 debe validarlo una asesoría legal.
- Verificación ejecutada: `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto. `node --test src/admin-suspension.test.mjs src/business.test.mjs src/business-rules.test.mjs backend/server.test.mjs`: 13 de 13 pruebas (7 nuevas de reglas de negocio). Recorrido con Playwright (Chromium) por las 9 cuentas demo y todas sus vistas a 1366 px y 390 px, más `#planes`, `#adopciones` y `#ong/<id>`: sin errores de consola ni desplazamiento horizontal. `git diff --check` correcto.

## 2026-10-17

### Archivos ordenados en carpetas por módulo

- Fecha: 2026-10-17.
- Archivos movidos (con `git mv`, sin cambios de contenido salvo las rutas de importación):
  - `src/shared/`: `api.ts`, `validators.ts`, `permissions.ts`, `media.tsx`.
  - `src/styles/`: `styles.css`, `design.css`, `design-pages.css`, `design-polish.css`, `design-suite.css`.
  - `src/modules/auth/`: `Login.tsx`.
  - `src/modules/tutor/`: `tutor.tsx`.
  - `src/modules/community/`: `community.tsx`.
  - `src/modules/directory/`: `directory.tsx`.
  - `src/modules/business/`: `business.tsx`, `business-profile.tsx`, `business-contacts.tsx`, `team.tsx`, `business.test.mjs`, `business-rules.test.mjs`.
  - `src/modules/plans/`: `plans.ts`, `plans-ui.tsx`.
  - `src/modules/promotions/`: `promotions.tsx`.
  - `src/modules/clinical/`: `clinical.tsx`.
  - `src/modules/ong/`: `adoption.tsx`, `ong-profile.tsx`.
  - `src/modules/advisor/`: `advisor.tsx`.
  - `src/modules/admin/`: `admin.tsx`, `admin-suspension.tsx`, `admin-suspension.test.mjs`.
  - `src/modules/privacy/`: `privacy.tsx`.
  - Sin mover: `src/main.tsx`, `src/App.tsx` y `src/mock/*`.
- Archivos modificados: importaciones de todos los anteriores, `src/main.tsx`, `src/App.tsx`, `src/mock/db.ts`, `src/mock/server.ts`, `src/mock/suite.ts`, `backend/server.mjs`; rutas citadas en `docs/modelo-de-negocio.md`; `AGENTS.md`.
- Cambio realizado: el código de `src/` deja de estar en una sola carpeta y se agrupa en núcleo compartido, estilos, mock y un módulo por área funcional. No cambia el comportamiento.
- Motivo: facilitar la navegación del proyecto y ubicar cada funcionalidad por módulo.
- Verificación ejecutada: `tsc -b` sin errores, `node --test src/modules/admin/admin-suspension.test.mjs src/modules/business/business.test.mjs src/modules/business/business-rules.test.mjs backend/server.test.mjs` (13 de 13) y `vite build --base=/mockap-petsuite/` correcto. Sin revisión visual en navegador en esta sesión.

### Base de datos PostgreSQL: paso 1, esquema y migraciones

- Fecha: 2026-10-17.
- Archivos agregados: `backend/db/migrations/001_esquema_inicial.sql`, `backend/db/migrations/002_datos_referencia.sql`, `backend/db/migrate.mjs`, `backend/db/pool.mjs`, `backend/db/README.md`.
- Archivos modificados: `package.json` y `package-lock.json` (dependencia `pg` y script `db:migrate`), `.env.example` (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`), `AGENTS.md`.
- Cambio realizado:
  - Esquema PostgreSQL de 35 tablas que traduce el modelo de `src/mock/db.ts`, con claves foráneas, restricciones CHECK e índices para el directorio, el muro y la moderación. La Ficha Única va en JSONB.
  - Datos de referencia (comunas y planes).
  - Ejecutor de migraciones con transacción por archivo, checksum y bloqueo contra ejecuciones simultáneas.
  - El API y el frontend todavía usan el mock: la conexión de las rutas a la base es un paso posterior.
- Motivo: comenzar la base de datos real que reemplazará al mock, como paso previo al despliegue en Vercel, conservando la Ficha Única y el QR como núcleo.
- Verificación ejecutada: migraciones aplicadas en PGlite (Postgres en WebAssembly, instalado fuera del proyecto). La segunda ejecución no aplica nada. Se rechazan 11 casos inválidos: correo repetido, rol desconocido, dos medallas activas, oferta mayor o incompleta, permiso desconocido, plan inexistente, evento sin fecha, reporte sin objeto, mes inválido y suspensión sin días. El borrado de una mascota elimina sus medallas y desvincula sus publicaciones.

### Base de datos en Supabase: RLS y datos de demostración (paso 2)

- Fecha: 2026-10-17.
- Archivos agregados: `backend/db/migrations/003_rls_supabase.sql`, `backend/db/seed.mjs`.
- Archivos modificados: `backend/db/migrate.mjs` (aviso de tablas sin RLS), `backend/db/pool.mjs`, `backend/db/README.md`, `.env.example`, `package.json` y `package-lock.json` (dependencia `bcryptjs` y script `db:seed`), `AGENTS.md`.
- Cambio realizado:
  - La base se aloja en Supabase (proyecto `pet-suite-dat`, plan gratuito), creado desde el Marketplace de Vercel en vez de Neon. Se aplicaron las migraciones 001 a 003 desde `.env` local, que no se sube a Git.
  - La migración 003 activa RLS sin políticas en todas las tablas: cierra la API REST pública de Supabase, mientras el backend sigue accediendo como dueño de las tablas. `db:migrate` avisa si alguna tabla queda sin RLS.
  - `npm run db:seed` carga en la base el mismo seed del mock (`src/mock/db.ts`), con claves bcrypt. Consentimientos, ofertas, premios, banners y reportes se traducen a sus columnas y tablas. Se niega a cargar sobre una base con usuarios salvo con `--reset`, que vacía todo menos comunas, planes y migraciones.
  - Las conexiones usan `sslmode=no-verify` porque Supabase firma su certificado con una CA propia. Queda pendiente verificar ese certificado en el paso del API.
- Motivo: tener en la base real las mismas cuentas y datos de la demostración, sin exponer la base por la API pública de Supabase.
- Verificación ejecutada:
  - En PGlite: las 3 migraciones, sin tablas sin RLS; el seed, el rechazo de la recarga sin `--reset` y la recarga con `--reset` con los mismos conteos; además, la clave bcrypt, la ficha de Luna con su medalla activa, la oferta, el banner de la ONG, el premio y los consentimientos.
  - En Supabase (PostgreSQL 17.11): migración 003 aplicada y 0 tablas sin RLS. Seed con 11 usuarios, 44 consentimientos, 3 Pymes, 6 animales, 5 publicaciones, 162 canjes y demás colecciones. Las 11 cuentas validan `petsuite123` contra su hash. La API REST con la clave pública devuelve 0 filas en `comunas`, `planes` y `usuarios`.

### API sobre PostgreSQL con el mismo contrato que el mock (paso 3)

- Fecha: 2026-10-17.
- Archivos agregados:
  - Rutas: `backend/api/index.ts`, `core.ts`, `db.ts`, `auth.ts`, `negocio.ts`, `cuentas.ts`, `ficha.ts`, `pymes.ts`, `muro.ts`, `adopcion.ts`, `admin.ts`, `equipo.ts`, `promocion.ts`, `asesoria.ts`, `privacidad.ts`.
  - Pruebas: `backend/api/pglite.ts`, `backend/api/paridad.test.mjs`, `backend/api/servidor.test.mjs`.
  - Otros: `tsconfig.backend.json`, `src/shared/errors.ts`, `src/shared/legal.ts`.
- Archivos modificados:
  - Backend: `backend/server.mjs`, `backend/server.test.mjs`, `backend/db/seed.mjs`.
  - Mock: `src/mock/db.ts`, `src/mock/server.ts`, `src/mock/suite.ts`.
  - Otros: `src/shared/api.ts`, `tsconfig.json`, `package.json` y `package-lock.json` (`@types/pg` y `@electric-sql/pglite` como dependencias de desarrollo; scripts `test` y `api:start`), `backend/README.md`, `AGENTS.md`.
- Cambio realizado:
  - Las ~115 rutas del mock se reescribieron sobre PostgreSQL en `backend/api/`, por módulos: cuentas, Ficha Única y QR, Pymes, muro, adopción y ONG, administración, sucursales y equipo, publicidad y convenios, asesoría y cobranza, y privacidad.
  - Cada solicitud corre en una transacción. Las sesiones se guardan como SHA-256 del token con 30 días de vigencia, y las claves se verifican con bcrypt (también cuando el correo no existe, para no revelar qué cuentas hay).
  - Las validaciones Zod, los planes y los permisos se reutilizan desde `src/`. Las respuestas tienen la misma forma que en el mock, así el frontend solo cambia `VITE_API_URL`.
  - `backend/server.mjs` usa PostgreSQL cuando hay `DATABASE_URL` y el mock con archivo cuando no. `npm run api:start` lee `.env`.
  - `tsc -b` revisa también el backend (`tsconfig.backend.json`).
  - Ajustes en el mock para que mock y base coincidan:
    - `now()` es estrictamente creciente y el seed usa horas consecutivas, para que el orden de los empates sea el mismo en ambos.
    - El alta de Pymes y los banners validan que la comuna exista (antes el mock aceptaba una inexistente).
    - `ApiError` y `VERSION_PRIVACIDAD` pasan a módulos compartidos.
- Motivo: que los datos se lean y escriban en la base real manteniendo el contrato del API, como paso previo al despliegue en Vercel.
- Verificación ejecutada:
  - `tsc -b` sin errores y `vite build --base=/mockap-petsuite/` correcto.
  - `npm test`: 21 de 21 pruebas. Son las 13 anteriores más:
    - 6 guiones de paridad, en los que mock y PGlite responden igual en código HTTP y contenido (casos válidos y rechazos 400, 401, 403, 404, 409 y 422);
    - una prueba de cobertura que confirma que cada ruta tiene guion;
    - el servidor HTTP con PostgreSQL: QR entre clientes, CORS, sesión persistente tras reiniciar y token nunca guardado en claro.
  - Contra Supabase:
    - inicio de sesión de las 11 cuentas demo y 25 vistas de todos los roles;
    - flujo del QR completo (aviso, reemplazo de medalla e invalidación del token anterior);
    - el QR público tarda unos 320 ms desde Chile.
  - Luego `npm run db:seed -- --reset` dejó la demo limpia.
  - `git diff --check` correcto.
- Limitaciones declaradas:
  - Los integrantes del equipo no tienen acceso a la cuenta de Vercel de la base. `backend/db/README.md` indica que deben pedir las líneas de conexión por privado y explica que la base es compartida. Quienes tengan acceso al panel de Supabase como Developer pueden ver y consultar las tablas, pero igual necesitan esas líneas, porque el panel no muestra la contraseña. No deben cambiar la estructura desde el panel ni la contraseña de la base.
  - El frontend publicado en GitHub Pages sigue usando el mock hasta desplegar el API y configurar `VITE_API_URL`.
  - La conexión usa `sslmode=no-verify` hasta incorporar el certificado de Supabase.
  - El plan gratuito de Supabase se pausa tras una semana sin uso.

## 2026-10-19

### FE-01 · Ficha pública de emergencia

- Fecha: 2026-10-19.
- Archivos modificados o agregados: `src/tutor.tsx`, `src/design-pages.css`, `docs/capturas/fe-01/README.md` y sus capturas, `AGENTS.md`.
- Cambio realizado: la ficha pública prioriza foto, nombre, alertas, alergias y condiciones antes del formulario; conserva visible un botón de contacto que lleva al campo del mensaje sin romper la ruta QR. Se separaron carga, medalla inválida, medalla desactivada (cuando el API responda 410), error de red con reintento y aviso enviado; se ajustaron áreas táctiles, asociación de errores, reflujo al ampliar y privacidad de la presentación.
- Motivo: permitir a quien encuentra una mascota consultar inmediatamente la información crítica y avisar al tutor desde cualquier tamaño de pantalla, sin exponer datos privados.
- Dependencia para la próxima semana: el contrato actual devuelve 404 tanto para tokens inexistentes como desactivados. Para mostrar el estado distinguible de medalla desactivada hace falta 410 en el mock y el API real; hoy 404 muestra «no existe o ya no está activo». No se modificaron `src/mock/` ni `backend/`.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` (13/13) y `git diff --check`, correctos. Revisión con Chromium y respuestas simuladas en navegador para los seis estados en 390 y 1366 px, claro y oscuro; sin errores de consola ni desbordamiento horizontal, contraste de textos críticos ≥4,5:1 y reflujo a 195 px (espacio disponible al 200 % de zoom en 390 px). Capturas en `docs/capturas/fe-01/`.

### FE-02 · Descarga e impresión del QR

- Fecha: 2026-10-19.
- Archivos modificados o agregados: `src/tutor.tsx`, `src/styles.css`, `docs/capturas/fe-02/README.md` y capturas/PDF, `AGENTS.md`.
- Cambio realizado: el PNG se genera a 1200 × 1200 píxeles y se descarga con un nombre seguro derivado del nombre de la mascota. La impresión se separa en una vista exclusiva de una medalla de 60 × 70 mm sobre A4; muestra solo nombre, QR de 46 mm y texto «Escanéame si me encuentras», en blanco y negro.
- Motivo: ofrecer un archivo legible y una impresión a tamaño medalla sin incluir la interfaz del tutor ni datos médicos o privados en el papel.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` y `git diff --check`. Chromium: descarga PNG, hoja A4 y revisión visual a 390 y 1366 px en claro y oscuro; capturas y PDF en `docs/capturas/fe-02/`. El escaneo físico con dos teléfonos requiere validación manual; un QR del mock local no se comparte entre navegadores sin API compartida.

### FE-03 · Primer uso del tutor

- Fecha: 2026-10-19.
- Archivos modificados o agregados: `src/tutor.tsx`, `src/design-pages.css`, `docs/capturas/fe-03/README.md` y capturas, `AGENTS.md`.
- Cambio realizado: Inicio de una cuenta sin mascotas guía en tres pasos (registro, datos críticos y QR); cada mascota muestra un porcentaje calculado con identidad, alergias, condiciones y medalla activa, y sus tarjetas incluyen un botón que abre directamente el siguiente campo pendiente. Tras crear una mascota se abre su ficha y se puede llegar al QR sin ayuda externa.
- Motivo: dar una ruta clara hacia la ficha pública de emergencia sin agregar datos ni rutas al API.
- Dependencia futura: los arreglos vacíos de alergias y condiciones no distinguen «sin revisar» de «ninguna conocida». Una marca de revisión explícita necesitaría actualizar el mock y el API real en conjunto.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` y `git diff --check`. Recorrido con Chromium de cuenta nueva a medalla QR y tarjeta demo que abre el campo pendiente, a 390 y 1366 px en modo claro y oscuro; capturas en `docs/capturas/fe-03/`.

### FE-04 · Estados compartidos en vistas por rol

- Fecha: 2026-10-19.
- Archivos modificados o agregados: `src/feedback.tsx`, `src/feedback.css`, `src/main.tsx`, `src/media.tsx`, `src/tutor.tsx`, `src/directory.tsx`, `src/community.tsx`, `src/adoption.tsx`, `src/business.tsx`, `src/business-profile.tsx`, `src/business-contacts.tsx`, `src/clinical.tsx`, `src/team.tsx`, `src/promotions.tsx`, `src/ong-profile.tsx`, `src/admin.tsx`, `src/advisor.tsx`, `src/privacy.tsx`, `docs/capturas/fe-04/README.md` y capturas, `AGENTS.md`.
- Cambio realizado: componentes compartidos para esqueleto, estado vacío con acción contextual, error con reintento y permiso insuficiente. Se aplicaron a tutor, directorio y muro; Pyme, clínica y sus módulos; ONG, adopciones públicas, asesor y administración. Se evitó mostrar listas vacías o métricas en cero mientras cargan; se desactivaron animaciones del mapa que emitían errores al salir del directorio durante una transición.
- Motivo: distinguir falta de datos de fallas de conexión y dar una acción clara para recuperarse en cada rol.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs`, `git diff --check`. Chromium a 390 y 1366 px, claro y oscuro: estados vacíos, carga, recuperación de error HTTP simulado y permiso clínico insuficiente; sin errores de consola ni desbordamiento horizontal. Capturas en `docs/capturas/fe-04/`. La ficha pública QR corresponde a FE-01 y está en la misma rama consolidada.

### FE-05 · Revisión responsive y de paletas de las vistas de octubre

- Fecha: 2026-10-19.
- Archivos modificados o agregados: `src/design-suite.css`, `docs/capturas/fe-05/README.md` y 102 capturas, `AGENTS.md`.
- Cambio realizado: se revisaron las 17 vistas de planes, sucursales, equipo, promociones, convenios, perfil de ONG, asesor, privacidad y correos. Se corrigió el contraste de etiquetas de estado en oscuro, el reflujo de las tablas administrativas, los banners de aprobaciones en móvil y el encabezado público de planes.
- Motivo: evitar texto ilegible y composición comprimida en las vistas nuevas, conservando los temas y el modo oscuro.
- Verificación ejecutada: revisión con Chromium a 390 y 1366 px en claro y oscuro (Original), y a 768 y 1024 px en oscuro (Original, Océano y Lavanda); sin desbordamiento horizontal ni errores de JavaScript. Etiquetas de estado renderizadas verificadas con contraste ≥4,5:1. Capturas y lista de vistas en `docs/capturas/fe-05/README.md`. `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` y `git diff --check` ejecutados correctamente.

### Consolidación FE-01 a FE-05 en una rama

- Fecha: 2026-10-19.
- Archivos modificados: `src/tutor.tsx`, `Agents.md`, `docs/capturas/fe-04/README.md`.
- Cambio realizado: se integraron en `fe-01-a-fe-05-frontend` los cinco cambios de frontend sobre `main`. Se conservaron conjuntamente la guía y las acciones de primer uso, la ficha pública, la impresión QR y los estados de recuperación; la bitácora reúne sus cinco entradas.
- Motivo: preparar una sola rama para revisión e integración sin perder funcionalidades ni capturas de las tareas.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` (13/13), `git diff --check main...HEAD` y recorrido integrado con Chromium a 390 px claro y 1366 px oscuro (tutor, salud, PNG, impresión, QR público, contacto, estados vacíos y salida del mapa), además de registro de cuenta nueva hasta medalla QR y panel de privacidad a 768 px oscuro/Océano. Sin errores de JavaScript ni desplazamiento horizontal.

## 2026-10-20

### Desplazamiento dentro de la ficha del directorio

- Fecha: 2026-10-20.
- Archivos modificados: `src/directory.tsx`, `src/design-polish.css`, `Agents.md`.
- Cambio realizado: se quitó la X de la ficha de negocio del directorio; la tarjeta ahora contiene su propio desplazamiento y el fondo queda fijo. Se conserva «Seguir explorando», Escape y el clic fuera de la tarjeta para cerrarla.
- Motivo: evitar la barra de desplazamiento externa y el control superpuesto a la portada al abrir un negocio desde la lista o el mapa.
- Verificación ejecutada: Chromium a 628 × 470 en claro, 390 × 844 en oscuro y 1366 × 768 en claro: desplazamiento interno de la tarjeta, fondo fijo, cierre con Escape y botón, sin errores de JavaScript. `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` (13/13) y `git diff --check` correctos.

## 2026-10-21

### Un solo botón de aviso en la ficha pública

- Fecha: 2026-10-21.
- Archivos modificados: `src/tutor.tsx`, `src/design-pages.css`, `Agents.md`.
- Cambio realizado: se eliminó el botón fijo «Contactar al tutor» y el espacio reservado para su barra; «Avisar al tutor» permanece como única acción para enviar el formulario.
- Motivo: evitar dos botones de contacto simultáneos al llegar al final de la ficha pública.
- Verificación ejecutada: `npm run build -- --base=/mockap-petsuite/` y `git diff --check` correctos. Chromium a 390 y 1366 px, en claro y oscuro: un solo botón de aviso, envío correcto, sin errores de JavaScript ni desbordamiento horizontal.

## 2026-10-23

### Scroll integrado en la ficha del directorio

- Fecha: 2026-10-23.
- Archivos modificados: `src/directory.tsx`, `src/design-polish.css`, `AGENTS.md`.
- Cambio realizado: se separó el marco visual de la ficha de negocio de su contenido desplazable mediante un contenedor interno; el fondo y el marco mantienen el overflow oculto, y el desplazamiento queda únicamente dentro de la tarjeta, incluyendo el comportamiento en viewport móvil.
- Motivo: evitar que la barra de desplazamiento de la ficha parezca externa o se superponga al fondo al seleccionar una ubicación.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` (13/13) y `git diff --check` correctamente.

### Corrección de color en la navegación lateral

- Fecha: 2026-10-23.
- Archivos modificados: `src/styles.css`, `AGENTS.md`.
- Cambio realizado: se reemplazó el texto rosado heredado de la barra lateral por texto blanco; el elemento activo conserva texto oscuro sobre su fondo seleccionado y su icono usa el color cálido amarillo/naranja de la marca. También se aclaró el texto secundario del perfil.
- Motivo: recuperar la jerarquía visual original de la navegación y evitar que los temas tiñan las etiquetas de rojo o rosado sin intención.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/` y `git diff --check` correctamente.

### FE-10 · Próximas vacunas en el Inicio del tutor

- Fecha: 2026-10-23.
- Archivos modificados: `src/tutor.tsx`, `src/design-polish.css`, `AGENTS.md`.
- Cambio realizado: se agregó al Inicio del tutor el bloque «Próximas vacunas», derivado de las dosis registradas en las Fichas Únicas. Muestra mascota, vacuna, fecha y días restantes; ordena primero las vencidas, limita las próximas a 30 días, ofrece estado vacío y abre la ficha de la mascota al seleccionar una fila.
- Motivo: hacer visibles las próximas dosis sin obligar al tutor a revisar individualmente el historial médico.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` (13/13) y `git diff --check` correctamente.

## 2026-10-24

### FE-11 · Cartel de mascota perdida

- Fecha: 2026-10-24.
- Archivos modificados: `src/community.tsx`, `src/design-polish.css`, `src/styles.css`, `AGENTS.md`.
- Cambio realizado: las publicaciones propias de extravío incluyen «Generar cartel». El cartel A4 vertical presenta «SE BUSCA», foto, nombre, sector, fecha y señas; incorpora el QR opaco de la medalla activa para abrir la ficha pública. Si la medalla está desactivada, se muestra «Activa la medalla para incluir el QR». La impresión no contiene teléfono, correo ni dirección del tutor. La relación entre publicación y mascota elegida se conserva en el frontend, sin cambiar el API.
- Motivo: permitir difundir una búsqueda en papel con la información necesaria y una vía segura para contactar al tutor mediante la Ficha Única.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/*.test.mjs backend/*.test.mjs` (13/13) y `git diff --check` correctamente. No se ejecutó revisión visual en navegador en esa sesión.

### FE-12 · «Abierto ahora» y «Cómo llegar» en el directorio

- Fecha: 2026-10-24.
- Archivos modificados o agregados: `src/directory.tsx`, `src/directory-hours.ts`, `src/directory-hours.test.mjs`, `src/design-polish.css`, `AGENTS.md`.
- Cambio realizado: se calcula el estado de apertura con la hora local de Chile usando el horario semanal del negocio y sus sucursales. Se agregó el filtro «Abierto ahora» sobre resultados cargados, el estado en resultados y fichas, y enlaces a Google Maps para la casa matriz y sucursales con coordenadas válidas.
- Motivo: permitir identificar negocios abiertos en la hora local de Chile y abrir rutas hasta la casa matriz o una sucursal georreferenciada.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `node --test src/directory-hours.test.mjs` (6/6), `node --test src/*.test.mjs backend/*.test.mjs` (19/19) y `git diff --check` correctamente.

## 2026-10-26

### Integración de la base de datos y de FE-01 a FE-12 en `main`

- Fecha: 2026-10-26.
- Archivos modificados o agregados:
  - Desde `benja-base-datos`: `backend/api/`, `backend/db/`, `src/shared/`, `src/styles/`, `src/modules/`, `src/mock/*`, `backend/server.mjs`, `backend/server.test.mjs`, `backend/README.md`, `tsconfig.json`, `tsconfig.backend.json`, `package.json`, `package-lock.json`, `.env.example` y `docs/modelo-de-negocio.md`.
  - Importaciones resueltas: `src/main.tsx` y los 16 módulos con conflicto.
  - Movidos con `git mv`: `src/feedback.tsx` y `src/accessibility.ts` a `src/shared/`; `src/feedback.css` y `src/accessibility.css` a `src/styles/`; `src/directory-hours.ts` y `src/directory-hours.test.mjs` a `src/modules/directory/`.
  - También: `package.json` (script `test`), `backend/db/README.md` y `Agents.md`.
- Cambio realizado:
  - La rama `benja-base-datos` (base PostgreSQL, API con paridad y carpetas por módulo, del 17 de octubre) no estaba en `main`, y FE-01 a FE-12 se hicieron sobre la estructura anterior. Se unieron ambas líneas en `main`.
  - Los conflictos eran solo de importaciones: se conservaron los componentes de `main` con las rutas nuevas. Los archivos nuevos de esta semana se ubicaron en la estructura por módulos y `npm test` incluye la prueba de horarios.
  - Se incorporaron las instrucciones de acceso a la base para el equipo, que habían quedado sin commit en un stash de GitHub Desktop.
  - La bitácora quedó en orden cronológico y sin la entrada duplicada de FE-11.
  - El commit `56193cb` («avances del F-06») agregó `useModalFocus` y `accessibility.css` sin entrada propia; ahora están en `src/shared/accessibility.ts` y `src/styles/accessibility.css`.
- Motivo: dejar en `main` la última versión de todo el proyecto sin perder trabajo de ninguna rama.
- Verificación ejecutada:
  - Los 32 archivos movidos son idénticos a su versión en `main`, salvo las importaciones. Las ramas `fe-01` a `fe-05` no tienen líneas que falten en `main`, salvo las que se reescribieron después al consolidar.
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 27 de 27 (las 21 de la base de datos y la paridad, más las 6 de horarios).
  - Recorrido con Chromium sobre la build de Pages: las 9 cuentas demo y sus 72 vistas a 1366 px, las 6 del tutor a 390 px y la ficha pública del QR. Sin errores de JavaScript ni desbordamiento horizontal.
  - `git diff --check` correcto.
  - Las rutas citadas en entradas anteriores (`src/tutor.tsx`, `src/*.test.mjs`) corresponden a la estructura previa.

### Medalla desactivada, botón «Compartir» y cartel sin `sessionStorage`

- Fecha: 2026-10-26.
- Rama: `mejoras-qr-y-compartir`, creada a pedido del usuario.
- Archivos agregados: `src/shared/share.tsx`.
- Archivos modificados:
  - Mock y API: `src/mock/server.ts`, `backend/api/ficha.ts` y `backend/api/muro.ts`.
  - Pruebas: `backend/server.test.mjs`, `backend/api/servidor.test.mjs` y `backend/api/paridad.test.mjs`.
  - Interfaz: `src/modules/tutor/tutor.tsx`, `src/modules/community/community.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/ong/ong-profile.tsx`, `src/modules/plans/plans-ui.tsx` y `src/styles/design-suite.css`.
  - Bitácora: `Agents.md`.
- Cambio realizado:
  - QR: una medalla reemplazada o desactivada responde 410 «Medalla desactivada», tanto en el mock como en el API con PostgreSQL. Un token inexistente sigue respondiendo 404.
  - La ficha pública explica que el tutor reemplazó o desactivó la medalla y orienta a quien encontró la mascota: llevarla a una veterinaria para revisar si tiene microchip o avisar en el muro. Así se cierra la dependencia que dejó FE-01.
  - FE-13: nuevo botón reutilizable `ShareButton`. En el teléfono abre el menú del sistema para compartir; en escritorio copia el enlace y muestra «Enlace copiado».
    - Está en `#adopciones` (también dentro de la app), `#ong/<id>` y `#planes`.
    - En el cartel de extravío comparte el enlace de la ficha pública de la medalla.
    - Los enlaces se arman con `import.meta.env.BASE_URL`.
  - Cartel (FE-11): el muro devuelve `mascota_id` solo al autor y solo mientras la mascota siga siendo suya. El cartel ya no guarda la relación en `sessionStorage` ni deduce la mascota por nombre y foto, lo que podía elegir otra si la mascota había sido traspasada.
  - Corrección: en la página pública de adopciones, «Ingresar a PetSuite» apuntaba a `/`, que en GitHub Pages lleva fuera de `/mockap-petsuite/`.
- Motivo: completar los pendientes de FE-01, FE-11 y FE-13 alrededor del QR de emergencia, sin exponer ids internos a otros vecinos.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 27 de 27. La paridad compara el aviso enviado a una medalla reemplazada y comprueba que el autor recibe `mascota_id` y otro vecino, `null`.
  - Recorrido con Chromium sobre la build de Pages:
    - Extravío publicado con Luna; el cartel elige su mascota y su QR sin selector, y copia el enlace con la base de Pages.
    - Medalla desactivada y token inexistente muestran mensajes distintos.
    - «Compartir» en las tres páginas públicas, a 1366 px (copia el enlace) y a 390 px (menú del teléfono).
    - Recorrido general por las 9 cuentas demo.
    - Sin errores de JavaScript ni desplazamiento horizontal.
  - `git diff --check` correcto.

### Reglas de trabajo para evitar errores repetidos

- Fecha: 2026-10-26.
- Archivos modificados: `Agents.md`.
- Cambio realizado: la sección «Regla de trabajo» se reorganizó en ramas y sincronización, estructura del código, API (mock y base de datos), frontend, verificación y bitácora. Cada regla viene de un error ya ocurrido:
  - una rama sin fusionar durante una semana;
  - un stash olvidado;
  - scripts personales subidos al repositorio;
  - un enlace a `/` que fallaba en GitHub Pages;
  - una prueba que no estaba en `npm test`;
  - una entrada duplicada en la bitácora.
  - La regla «nunca crear otra rama» pasa a «solo si el usuario lo pide, y se fusiona antes de la siguiente tarea», porque el usuario pidió la rama `mejoras-qr-y-compartir`.
- Motivo: que cualquier persona o agente del equipo evite repetir estos errores.
- Verificación ejecutada: revisión del texto y `git diff --check` correcto. No cambia código.

### Cuentas reales: confirmación de correo, recuperación de contraseña e invitaciones

- Fecha: 2026-10-26.
- Rama: `usuarios-reales`, creada sobre `mejoras-qr-y-compartir` a pedido del usuario.
- Archivos agregados: `src/shared/cuentas.ts`, `src/modules/auth/AccountLinks.tsx`, `backend/db/migrations/004_cuentas_reales.sql`, `backend/db/crear-admin.mjs` y `backend/api/cuentas.test.mjs`.
- Archivos modificados:
  - Mock: `src/mock/db.ts`, `src/mock/server.ts` y `src/mock/suite.ts`.
  - API: `backend/api/auth.ts`, `backend/api/cuentas.ts`, `backend/api/equipo.ts`, `backend/api/asesoria.ts`, `backend/api/privacidad.ts` y `backend/db/seed.mjs`.
  - Pruebas: `backend/api/paridad.test.mjs` y `src/modules/business/business-rules.test.mjs`.
  - Frontend: `src/App.tsx`, `src/modules/auth/Login.tsx`, `src/shared/api.ts`, `src/shared/validators.ts`, `src/modules/advisor/advisor.tsx`, `src/modules/business/team.tsx` y `src/styles/design-suite.css`.
  - Otros: `package.json`, `.env.example`, `backend/README.md` y `Agents.md`.
- Cambio realizado:
  - El registro deja la cuenta pendiente y envía un enlace de confirmación que vence en 24 horas. Sin confirmar no se puede ingresar: con la clave correcta, el ingreso responde 403 y la pantalla ofrece reenviar el enlace. El enlace confirma el correo e inicia la sesión.
  - «¿Olvidaste tu contraseña?» envía un enlace que vence en 1 hora. La contraseña nueva cierra todas las sesiones y también confirma el correo.
  - Las cuentas creadas por una Pyme (equipo) o por el asesor reciben una invitación para crear su contraseña, que vence en 7 días, en lugar de una clave temporal en texto.
  - Reenviar y recuperar responden lo mismo exista o no la cuenta, y envían como máximo un correo por minuto a cada cuenta. Cada enlace sirve una vez y emitir uno nuevo anula el anterior.
  - Correo real con Resend (`RESEND_API_KEY`, `MAIL_FROM`, `APP_URL`): la bandeja guarda una copia sin el enlace, y si el envío falla, la solicitud responde 502 y se deshace.
  - Migración 004: columna `correo_verificado_en`, en la que las cuentas existentes quedan confirmadas; tabla `tokens_cuenta` con RLS y nuevos tipos de correo.
  - Mock: los datos de demostración pasan a `petsuite-mock-db-v4`, así que se descarta lo guardado en la v3. Las cuentas demo nacen confirmadas.
  - `npm run db:crear-admin -- correo nombre` crea el primer administrador en una base sin datos demo e imprime su invitación.
  - La descarga de datos personales incluye la fecha de confirmación del correo.
  - Sin `VITE_API_URL` (demo) siguen las cuentas de prueba, y un aviso permite abrir el enlace del correo simulado. Con `VITE_API_URL` (versión real) desaparecen las cuentas de prueba y «Datos de demostración».
- Motivo: el usuario indicó que PetSuite deja de ser una prueba y que cada cuenta debe validarse confirmando su correo, sin cuentas de prueba en la versión real.
- Pendiente para la versión real:
  - Desplegar el API y crear la base nueva en Supabase.
  - Configurar Resend con un dominio propio.
  - Verificar el certificado TLS de Supabase y evitar la pausa del plan gratuito.
  - Limitar los intentos de inicio de sesión.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 29 de 29.
    - La paridad recorre registro, ingreso sin confirmar, reenvío, enlace inválido, reutilizado y válido, recuperación, contraseña nueva con cierre de sesiones e invitación de equipo.
    - La prueba de cobertura incluye las 4 rutas nuevas.
    - Se agregaron 2 pruebas: Resend simulado (copia sin enlace y 502 que deshace el registro) y primer administrador.
  - Recorrido con Chromium:
    - Demo a 1366 px y 390 px: registro, pendiente, reenvío y confirmación; recuperación con contraseñas que no coinciden, contraseña nueva, clave anterior rechazada e ingreso; enlace inválido.
    - Build con `VITE_API_URL` contra `backend/server.mjs`: sin cuentas de prueba, sin atajo al correo simulado, enlace a `APP_URL` y Configuración sin «Datos de demostración».
    - Recorrido general por las 9 cuentas demo, sin errores de JavaScript ni desplazamiento horizontal.
  - `git diff --check` correcto.

### Ramas fusionadas en `main` y scripts personales eliminados

- Fecha: 2026-10-26.
- Archivos eliminados: `fe06-audit-local.mjs` y `fe06-keyboard-local.mjs`.
- Archivos modificados: `Agents.md`.
- Cambio realizado:
  - `mejoras-qr-y-compartir` y `usuarios-reales` se fusionaron en `main`, en ese orden y sin conflictos, porque `main` ya era ancestro de ambas. Con eso se cumple la regla de fusionar una rama antes de la tarea siguiente.
  - Se quitaron de la raíz los dos scripts de auditoría del commit `56193cb` («avances del F-06»). Usaban rutas del computador de un integrante (`C:/Users/arman/...`) y no corrían en otro equipo. Siguen disponibles en el historial de Git.
- Motivo: dejar `main` con la última versión del proyecto y sin archivos personales, como piden las reglas de trabajo.
- Pendiente: borrar en GitHub (pestaña **Branches**) las ramas ya incluidas en `main`: `aaaaa`, `benja-1`, `benja-2`, `benja-base-datos`, `fe-01-a-fe-05-frontend`, las cinco `fe-0x` individuales, `mejoras-qr-y-compartir` y `usuarios-reales`. Desde esta terminal no hay credenciales para hacerlo.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` y `git diff --check`.

### Formato obligatorio de ramas por usuario

- Fecha: 2026-10-26.
- Archivos modificados: `AGENTS.md`.
- Cambio realizado: cada tarea debe usar una rama creada desde `origin/main`, nombrada `<nombredeusuario>/<cambio-branch>`, donde `cambio-branch` es el texto descriptivo completo. Esta convención aplica a todos los usuarios del equipo. Por solicitud expresa del usuario, esta actualización de las instrucciones se hizo directamente en `main`.
- Motivo: identificar claramente quién trabaja en cada rama y qué cambio contiene, manteniendo una rama separada por tarea.
- Verificación ejecutada: revisión del texto y `git diff --check`.

## 2026-10-27

### Rediseño profesional de todos los módulos

- Fecha: 2026-10-27.
- Rama: `patricioampuero/rediseno-profesional-frontend`.
- Archivos agregados: `src/shared/profile-cover.tsx`, `src/shared/metric.tsx`, `src/styles/design-pro.css` y `docs/capturas/rediseno/` (13 capturas de antes y después, modo oscuro y móvil, con su `README.md`).
- Archivos modificados: `src/App.tsx`, `src/main.tsx`, `src/shared/media.tsx`, `src/modules/tutor/tutor.tsx`, `src/modules/community/community.tsx`, `src/modules/business/business.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/clinical/clinical.tsx`, `src/modules/admin/admin.tsx`, `src/modules/auth/Login.tsx` y `Agents.md`.
- Cambio realizado:
  - Portada de perfil (`ProfileCover`) en el Inicio de los siete roles: fondo de portada, avatar, insignias, acciones y cifras reales de la cuenta.
    - Tutor: mascotas, medallas QR activas y vacunas próximas.
    - Pyme y veterinaria: foto de su rubro, plan, verificación, ítems, locales, equipo y ofertas.
    - ONG: foto de portada, verificación, comuna y acceso a su perfil público.
    - Clínica: fichas vigentes, con alertas y por vencer.
    - Asesor y administración: usuarios, Pymes verificadas, animales en adopción y pendientes de revisión.
  - Métricas con ícono y tono por tipo (`Metric`), en lugar de las tres copias locales que había.
  - Muro comunal como feed social:
    - Recuadro «¿Qué está pasando con tu mascota?» con accesos directos por tipo.
    - Publicaciones con encabezado de autor, pastilla de tipo y botones «Apoyar», «Comentar» y «Guardar».
    - Columna lateral con alertas activas, próximos eventos y tu actividad, calculada con las publicaciones ya cargadas.
  - Marco: barra superior con la sección actual y la cuenta, tarjeta de perfil en el menú y «Cerrar sesión» al pie del menú. En teléfonos (≤600 px) el menú pasa a ser una barra inferior deslizable, y los filtros se deslizan en una sola fila.
  - Hoja `design-pro.css`:
    - Encabezados de página en tarjeta con acento.
    - Superficies con sombras suaves, pestañas en píldora y buscador redondeado.
    - Tarjetas del directorio, de mascotas y de ONG con efecto al pasar el cursor.
    - Modales con fondo difuminado.
    - Todo usa los tokens de tema y funciona en claro y en oscuro.
  - Ingreso: tres tarjetas reales del producto sobre la imagen (QR de emergencia, directorio y comunidad). Los botones de cuentas demo ya no quedan circulares.
  - Corrección: el logo usaba un id fijo para su degradado. Si el primer logo quedaba oculto, como el del menú en el teléfono, los demás perdían el fondo; ahora cada logo tiene su propio id.
- Motivo: el usuario pidió que cada módulo y rol se vea profesional y llamativo, como una red social profesional.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto y `npm test` 29 de 29.
  - Capturas con Chromium de las 59 vistas de 7 roles (más ingreso, adopciones, planes y ficha pública del QR) a 1366 px en claro y oscuro, y a 390 px en claro y oscuro.
  - Recorrido general por las 9 cuentas demo, flujos de QR, cartel y «Compartir», y flujos de cuentas reales con API HTTP: sin errores de JavaScript ni desplazamiento horizontal.
  - `git diff --check` correcto.

## 2026-10-29

### Landing, Explorar y perfil público del local (solo frontend)

- Fecha: 2026-10-29.
- Rama: `patricioampuero/landing-explorar-frontend`.
- Archivos agregados:
  - `src/modules/landing/landing.tsx` y `src/modules/landing/public-layout.tsx`.
  - `src/modules/directory/explore.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/directory/explore-search.ts` y `src/modules/directory/explore-search.test.mjs`.
- Archivos modificados: `src/App.tsx`, `src/modules/auth/Login.tsx`, `src/modules/directory/directory.tsx`, `src/modules/ong/ong-profile.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/plans/plans-ui.tsx`, `src/shared/permissions.ts`, `src/styles/design-pro.css`, `package.json` y `AGENTS.md`.
- Cambio realizado:
  - Principio rector: el núcleo pasa a ser Explorar, y la Ficha con QR queda como la razón para crear una cuenta.
  - Landing pública en la raíz para quien no tiene sesión. Tomó como referencia a Airbnb y Booking:
    - Carrusel de tres diapositivas con la foto a la derecha. Avanza solo, se pausa al pasar el cursor y tiene botón de pausa. Con movimiento reducido no avanza.
    - Buscador en píldora («¿Qué necesita tu mascota?», comuna y botón) encima del banner; en el teléfono queda debajo.
    - Cinco categorías como accesos directos.
    - Publicidad de inicio y negocios patrocinados (planes Plata y Oro, marcados).
    - «Cómo funciona», organizaciones para apoyar, cinta de negocios y ONG con pausa, «Quiénes somos» y llamados para tutores y negocios.
    - Todas las cifras salen de `GET /pymes`, `GET /ongs` y `GET /banners`.
  - Explorar (`#explorar?q=&comuna=&rubro=&ofertas=1`), sin cuenta:
    - Lista de tarjetas con foto arriba y mapa fijo al costado.
    - Pines en píldora con el número del resultado y borde dorado (Oro), plateado (Plata) o neutro.
    - Resumen al pasar el cursor por el pin, y el pin se resalta al pasar por la tarjeta.
    - Filtro «Abierto ahora».
    - En el teléfono, botón flotante Lista/Mapa. Las páginas públicas no tienen la barra inferior del menú, así que no tapa nada.
    - La dirección guarda la búsqueda para compartirla.
  - Búsqueda transparente (`explore-search.ts`):
    - Sin tildes ni mayúsculas, con sinónimos (baño/lavado, vacuna/vacunación, peluquería/estética…) y palabras incompletas.
    - El orden normal es por coincidencia y nombre; el plan no lo cambia.
    - Hasta 2 negocios de Plata u Oro que coinciden se muestran aparte como «Patrocinado».
    - El directorio dentro de la app usa la misma búsqueda.
  - Perfil público del local (`#local/<id>`):
    - Título, sello «Validado por PetSuite» con su explicación, estado de apertura, foto grande, servicios, cupones, catálogo, sucursales y mapa con el nombre de cada local.
    - Tarjeta fija con el horario y los botones «Cómo llegar», llamar y WhatsApp.
    - Escribir al negocio pide ingresar; con sesión aparece el formulario de consulta.
    - Cada visita y clic cuenta en las métricas del negocio, con los eventos que ya existían.
    - «Volver a Explorar» conserva la búsqueda.
  - Catálogo, sucursales y formulario de consulta pasaron a componentes compartidos entre el directorio y el perfil público.
  - Ingreso:
    - `#ingresar` y `#registro` abren el formulario; al cerrar sesión se vuelve a la landing.
    - Los enlaces de confirmación y contraseña llevan a `#ingresar`.
    - Planes y Adopciones enlazan a `#ingresar`.
  - Perfil público de la ONG:
    - Primero los animales que buscan hogar.
    - Después «Cómo ayudar», que suma el contacto y pliega los datos bancarios.
    - Al final el impacto y los cupones.
    - Los textos largos cargan recortados con «Leer más».
  - Sello: «Validado por PetSuite» con texto que dice qué se revisó (nombre, RUT y rubro) y que no evalúa la calidad.
  - El rol `pyme` se muestra como «Administrador del local».
- Motivo: en la reunión del 29 de octubre, el profesor indicó que el módulo principal es Explorar (un marketplace de servicios Pet-Care) y que la mayoría de las visitas no creará una cuenta. El usuario eligió hacer primero todo el frontend.
- Dependencias para las tareas con API (no se tocaron `src/mock/` ni `backend/`):
  - Buscar dentro de los catálogos (marcas y medicamentos), con una búsqueda pública en el API.
  - Mostrar en gris los negocios Gratis sin validar: `GET /pymes` hoy solo entrega los aprobados.
  - Próximos eventos en la landing: falta una ruta pública con lista blanca, porque `GET /muro` pide sesión.
  - Galería de fotos y video por plan, logos y fotos de las ONG: falta la carga de archivos.
  - Editor del carrusel y de «Quiénes somos» en Admin: hoy el contenido es fijo.
  - Equipo visible en el perfil del local y rol «Trabajador».
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 34 de 34, con 5 pruebas nuevas de búsqueda: tildes, sinónimos, orden que no depende del plan, comuna por sucursal y dirección compartible.
  - Revisión con Chromium sobre la build de Pages:
    - Landing, Explorar y perfil del local a 1366 px y 390 px, en claro y oscuro.
    - ONG, ingreso y registro.
    - Explorar con búsqueda, con el mapa en el teléfono y con el pin resaltado.
    - En total, 19 capturas sin desplazamiento horizontal ni errores de JavaScript.
  - Flujos revisados:
    - Buscar desde la landing y entrar por una categoría.
    - Perfil sin sesión (pide cuenta) y con sesión (formulario).
    - «Volver a Explorar» con los filtros.
    - Ingreso del tutor desde `#ingresar` y cierre de sesión que vuelve a la landing.
    - El carrusel avanza a los 7 segundos y se detiene con el botón de pausa.
  - `git diff --check` correcto.

## 2026-10-30

### Menú de cada rol con secciones desplegables

- Fecha: 2026-10-30.
- Rama: `patricioampuero/menu-desplegable`, creada sobre `patricioampuero/landing-explorar-frontend` porque ambas tocan `src/App.tsx` y esa rama aún no está en `main`. Se fusiona después de ella.
- Archivos modificados: `src/App.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado:
  - Las opciones de cada rol se agrupan en secciones desplegables. Inicio y Configuración quedan sueltos.
    - Pyme y jefe de local: Mi negocio, Clientes, Promoción y Cuenta.
    - Tutor: Explorar y adoptar.
    - ONG: Mi organización, y Alianzas y difusión.
    - Clínico: Atención.
    - Asesor: Cuentas y Gestión.
    - Administrador: Comunidad, Cuentas comerciales y Cumplimiento.
  - Una sección sin opciones permitidas desaparece, y una con una sola opción se muestra suelta. Por eso el clínico, que solo tiene Pacientes, ve su menú sin secciones.
  - La sección de la vista actual se abre sola. Cerrada, se marca para que se sepa dónde se está.
  - Escritorio: un botón contrae el menú a una columna de íconos con todas las opciones, separadas por sección. El navegador lo recuerda.
  - Hasta 800 px se elimina la barra inferior y el riel de íconos de la tableta. El botón ☰ de la barra superior abre un panel lateral con las secciones, el perfil y «Cerrar sesión». Se cierra al elegir una opción, con la X, con Escape o tocando fuera, y el foco vuelve a ☰. Mientras está abierto, el resto de la pantalla queda inerte.
- Motivo: el usuario pidió que el menú de cada vista fuera desplegable y que sus opciones también lo fueran. Eligió el menú lateral de cada rol y, en el teléfono, el botón ☰ con el menú completo.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto. `npm test`: 34 de 34.
  - Recorrido con Chromium sobre la build de Pages con las 9 cuentas demo:
    - Cada opción a 1366 px en claro, con las secciones abiertas, y cada opción a 390 px en oscuro, desde el panel ☰. Son 72 opciones por tamaño.
    - Sin errores de JavaScript ni desplazamiento horizontal, y el panel se cierra después de cada elección.
  - Capturas:
    - Menú abierto y contraído a 1366 px en claro, y menú del administrador a 1366 px en oscuro.
    - Panel cerrado y abierto a 390 px en claro y oscuro, y a 768 px en oscuro.
  - El menú contraído mide 84 px y se mantiene al recargar.
  - Escape cierra el panel y devuelve el foco a ☰.
  - `git diff --check` correcto.

## 2026-11-01

### RE-01 · Base real nueva

- Fecha: 2026-11-01.
- Archivos modificados: ninguno. Es configuración: las conexiones están en `.env.production.local`, que Git ignora.
- Cambio realizado:
  - Se creó en Supabase un proyecto propio para la versión real, separado de la demo, en São Paulo (`sa-east-1`), la misma región de la demo.
  - Se aplicaron las migraciones 001 a 004 con `node --env-file=.env.production.local backend/db/migrate.mjs`. No se ejecutó `db:seed`.
- Motivo: la versión real necesita una base sin cuentas demo.
- Verificación ejecutada: antes de migrar, conexión a PostgreSQL 17.11 con la base vacía y proyecto distinto al de la demo. Después, 37 tablas, ninguna sin RLS, 4 migraciones, 3 comunas, 4 planes y 0 usuarios, Pymes, mascotas, sesiones y correos. La segunda ejecución respondió «La base ya está al día».
- Pendiente: la base trae solo 3 comunas (Osorno, Puerto Montt y Castro, de la migración 002); agregar más requiere una migración nueva. La conexión sigue con `sslmode=no-verify` hasta RE-03.

### RE-02 · Cuentas de asesor en la base real

- Fecha: 2026-11-01.
- Rama: `patricioampuero/re-02-cuentas-asesor`.
- Archivos modificados: `backend/db/crear-admin.mjs`, `backend/api/cuentas.test.mjs`, `backend/README.md`, `package.json` y `AGENTS.md`.
- Cambio realizado:
  - `backend/db/crear-admin.mjs` acepta `--asesor`, y el nuevo `npm run db:crear-asesor` lo usa. La cuenta nace igual que la del administrador: sin clave conocida y con una invitación de un solo uso que vence en 7 días.
  - El README y las reglas de trabajo explican que `npm run db:*` lee `.env`, que apunta a la demo, y cómo ejecutar los comandos contra la base real.
- Motivo: en la base real no había forma de crear asesores. El registro público admite tutor, Pyme y ONG; el asesor solo crea Pymes y ONG; y el comando existente solo creaba administradores. Sin asesores nadie puede validar negocios.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 36 de 36, con 2 pruebas nuevas sobre PGlite:
    - El asesor no entra con la clave demo, entra con su invitación, recibe solo los permisos de asesor, puede crear una cuenta de Pyme y `/admin/usuarios` le responde 403.
    - Los argumentos distinguen administrador y asesor.
  - Sin datos, cada comando muestra su propio mensaje de uso y termina sin conectarse a la base.
  - No se creó ninguna cuenta en la base real: falta definir `APP_URL` para que el enlace apunte a la versión publicada.
  - `git diff --check` correcto. No cambia la interfaz.

### RE-05 y RE-06 · Publicar el API y el frontend real en Vercel

- Fecha: 2026-11-01.
- Rama: `patricioampuero/re-05-publicar-api-vercel`.
- Archivos agregados: `backend/http.mjs`, `backend/vercel/construir.mjs`, `backend/vercel/funcion.mjs`, `backend/vercel/rutas.mjs`, `backend/vercel/vercel.test.mjs` y `vercel.json`.
- Archivos modificados: `backend/server.mjs`, `backend/README.md`, `package.json`, `package-lock.json`, `.gitignore` y `AGENTS.md`.
- Cambio realizado:
  - `npm run build:vercel` genera `.vercel/output` con el frontend y una función que contiene todo el API. El API se empaqueta con esbuild porque `backend/api` importa sin extensión.
  - Frontend y API quedan en un mismo proyecto y una misma dirección, por eso RE-05 y RE-06 son una sola publicación y no hace falta configurar CORS. La app se compila con `VITE_API_URL=/api/v1`, así que sale en modo real, sin cuentas demo.
  - La función corre en São Paulo (`gru1`), la región de la base.
  - La dirección de los enlaces de los correos se toma de Vercel si no se define `APP_URL`, y cambia sola con un dominio propio.
  - La atención HTTP pasó de `backend/server.mjs` a `backend/http.mjs`, para que el servidor y la función no la dupliquen.
- Motivo: publicar la versión real con su base propia, decisión confirmada por el usuario.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 40 de 40, con 4 pruebas nuevas: rutas, dirección de la app, orígenes permitidos y la función ya empaquetada, sin base y sin el cargador de TypeScript.
  - Recorrido local de `.vercel/output` contra la base real, solo con lecturas y las reglas de `config.json` simuladas: `/healthz`, comunas, planes, Pymes y ONG (200), QR inexistente (404), ingreso inválido (401).
  - En Chromium a 1366 px con esa misma salida: landing, Explorar con estado vacío e ingreso sin botones demo; ingreso inválido con su mensaje y sin errores de JavaScript. No hubo otra revisión visual porque la interfaz no cambió.
  - La revisión encontró un error: dentro del repositorio la función se cargaba como módulo ES. Ahora lleva su propio `package.json`, y la prueba empaqueta dentro del repositorio para detectarlo.
  - `git diff --check` correcto.
- Pendiente: la publicación en Vercel no se probó, porque requiere la cuenta del usuario. Esa revisión queda para el primer despliegue.

### Versión real publicada en Vercel

- Fecha: 2026-11-01.
- Archivos modificados: ninguno del código, solo esta bitácora. Es configuración del proyecto en Vercel.
- Cambio realizado: la versión real quedó en https://mockap-petsuite.vercel.app, con `DATABASE_URL`, `RESEND_API_KEY` y `MAIL_FROM` en el entorno Production. La función corre en São Paulo (`gru1`).
- Motivo: cerrar la revisión pendiente de RE-05 y RE-06.
- Problema encontrado: el API respondía `ECONNREFUSED 127.0.0.1:5432` aunque la variable existía y había dos Redeploy. Ese error significa que `DATABASE_URL` llega vacía o no llega. Se resolvió volviendo a cargar el valor y haciendo otro Redeploy. Vercel solo entrega las variables a los despliegues creados después de guardarlas.
- Verificación ejecutada:
  - `/api/v1/comunas`, planes, Pymes y ONG responden 200 en unos 150 ms, y un QR inexistente, 404.
  - En Chromium sobre el sitio publicado, a 1366 px en claro y 390 px en oscuro: landing, Explorar con estado vacío, Adopciones y Planes sin errores del servidor; ingreso sin botones demo, e ingreso inválido rechazado con su mensaje.
  - La base real siguió con 0 usuarios y 0 correos.
  - No se probó enviar correos: `MAIL_FROM` usa `resend.dev`, y sin un dominio verificado Resend solo envía al dueño de la cuenta.

### Comunas de la Región de Los Lagos

- Fecha: 2026-11-01.
- Rama: `patricioampuero/re-comunas-los-lagos`.
- Archivos agregados: `backend/db/migrations/005_comunas_los_lagos.sql`.
- Archivos modificados: `src/mock/db.ts`, `backend/api/cuentas.test.mjs` y `AGENTS.md`.
- Cambio realizado:
  - La migración 005 agrega 27 comunas a las 3 existentes, que conservan su id: quedan las 30 de la Región de Los Lagos.
  - El mock usa la misma lista y los mismos ids. Su clave sube a `petsuite-mock-db-v5` para que quien ya visitó la demo también las reciba, y se borra la v4.
- Motivo: con solo 3 comunas, una persona de otra comuna de la zona no podía elegir la suya al registrarse. El usuario dejó la decisión a criterio de la implementación: se eligió la región donde parte PetSuite, y otra región se agrega con otra migración.
- Verificación ejecutada:
  - Nombres contrastados con [Región de Los Lagos en Wikipedia](https://es.wikipedia.org/wiki/Regi%C3%B3n_de_Los_Lagos): 30 comunas en 4 provincias.
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 41 de 41, con 1 prueba nueva: 30 comunas ordenadas, los ids existentes se conservan, se puede registrar en una comuna nueva y una inexistente responde 400. La paridad confirma que el mock y la base devuelven la misma lista.
  - En Chromium sobre la build de Pages, a 1366 y 390 px en claro y oscuro: 30 comunas en la landing, Explorar y registro, filtro por «Río Negro» correcto, clave v4 borrada, sin errores de JavaScript ni desplazamiento horizontal.
  - `git diff --check` correcto.
- Pendiente: aplicar la migración en la base real después de fusionar esta rama, con `node --env-file=.env.production.local backend/db/migrate.mjs`.

## 2026-11-02

### Inicio del tutor con atajos, recorrido y vida de la comuna (solo frontend)

- Fecha: 2026-11-02.
- Rama: `patricioampuero/inicio-tutor-recorridos`.
- Archivos agregados: `src/modules/tutor/tutor-home.tsx`.
- Archivos modificados: `src/modules/tutor/tutor.tsx`, `src/modules/directory/directory.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/community/community.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado:
  - «¿Qué necesitas hoy?»: ocho atajos de color bajo la portada. Son veterinarias, peluquería, alimento, ofertas, adoptar, reportar extravío, medalla QR y muro.
    - Cada atajo muestra una cifra real de la comuna del tutor, por ejemplo «1 en Osorno» o «5 buscan hogar».
    - Cada uno abre su vista con lo elegido: el directorio filtrado por rubro y comuna, o el muro con el editor de extravío abierto. La medalla abre el QR de la mascota.
    - Si la comuna no tiene negocios de ese rubro, el directorio se abre sin filtrar por comuna.
  - «Tu recorrido»: anillo de avance y cinco pasos (mascota, datos de salud, medalla QR, vacunas y participación en el muro).
    - Cada paso se marca con lo que el tutor ya registró, no con clics, y lleva su acción.
    - Se oculta al completar los cinco pasos y reemplaza al panel «Primeros pasos» de FE-03.
  - «Esta semana en tu comuna»: extravíos y alertas activos, y próximos eventos con su fecha, en lugar de la última publicación del muro.
  - Carriles con desplazamiento horizontal:
    - «Servicios en tu comuna», con foto, rubro, estado de apertura, ofertas y cuántos están abiertos ahora. Usan el orden normal de Explorar, que no depende del plan.
    - «Buscan un hogar», con los animales de su comuna primero. Cada uno abre su ficha de adopción.
  - El aviso de medalla QR solo aparece si hay mascotas sin medalla. El botón «Ir al muro» de la portada pasa a «Explorar servicios».
  - `DirectoryView`, `AdoptionCatalog` y `CommunityView` aceptan un filtro, un animal o un tipo de publicación inicial. Al salir de esa vista se olvida, y el menú la abre sin filtros.
  - Estilos en `design-pro.css`: un bloque propio con tonos por atajo y el token nuevo `--tone-danger`, con su variante para modo oscuro. Respetan el movimiento reducido.
- Motivo: el usuario pidió más opciones de recorrido en la vista del tutor y que llamara la atención del público.
- Dependencias: ninguna. Solo se leen rutas existentes (`/pymes`, `/adopciones`, `/muro`, `/comunas`); no se tocaron `src/mock/` ni `backend/`.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 41 de 41 y `git diff --check` correcto.
  - Recorrido con Chromium sobre la build de Pages:
    - Tutor demo y una cuenta nueva sin mascotas (recorrido en 0 de 5), a 1366 y 390 px, en claro y oscuro.
    - Sin errores de JavaScript ni desplazamiento horizontal.
    - Atajos probados: «Veterinarias» abre el directorio con Veterinarias y Osorno; «Reportar extravío» abre el editor con ese tipo; un animal del carril abre su ficha de adopción.

## 2026-11-09

### Aviso al tutor desde el QR, límites de solicitudes y monitoreo de la versión real

- Fecha: 2026-11-09.
- Rama: `patricioampuero/aviso-tutor-y-limites`, creada sobre `patricioampuero/inicio-tutor-recorridos` para no chocar en esta bitácora mientras esa rama no esté en `main`. Se fusiona después de ella.
- Archivos agregados: `src/shared/limites.ts`, `src/shared/avisos.ts`, `backend/api/limites.ts`, `backend/api/limites.test.mjs`, `backend/db/migrations/006_avisos_y_limites.sql` y `.github/workflows/salud.yml`.
- Archivos modificados:
  - API: `backend/api/index.ts`, `backend/api/ficha.ts`, `backend/api/auth.ts`, `backend/http.mjs` y `backend/vercel/rutas.mjs`.
  - Mock: `src/mock/server.ts`, `src/mock/db.ts` y `src/mock/suite.ts`.
  - Pruebas: `backend/api/paridad.test.mjs`, `backend/vercel/vercel.test.mjs` y `package.json`.
  - Otros: `.github/workflows/discord-notifications.yml`, `.github/scripts/notify-discord.mjs`, `backend/README.md` y `Agents.md`, con dos reglas nuevas en «API: mock y base de datos».
- Cambio realizado:
  - **Aviso al tutor.** Cada mensaje enviado desde la ficha pública de una medalla le llega al tutor por correo, con el mensaje, el nombre y el contacto que dejó quien escribió, y un enlace a OpenStreetMap si compartió su ubicación.
    - La copia de la bandeja omite esos datos, porque son de un tercero: el cuerpo dice «[mensaje enviado solo al tutor]».
    - Si el correo falla, el mensaje igual queda guardado y el tutor lo ve en la ficha de la mascota. El aviso corre en un punto de guardado de la transacción, así que un error al registrarlo no deshace el mensaje.
    - En la demo, el aviso llega a la bandeja simulada. `enviarCorreo` acepta ahora `obligatorio` y el texto que reemplaza la parte privada.
  - **Límites de solicitudes** (`src/shared/limites.ts`), iguales en el mock y el API. Al superarlos, la ruta responde 429 «Demasiados intentos. Espera… y vuelve a intentarlo.», que el ingreso y la ficha pública ya muestran tal cual:
    - 5 contraseñas incorrectas por cuenta y cliente cada 15 minutos, y 30 por cliente. Un ingreso correcto olvida los intentos de esa cuenta. Como cuenta el cliente, nadie puede bloquear a otra persona desde otro lugar.
    - 10 correos de registro, reenvío o recuperación por cliente cada hora.
    - 5 mensajes por medalla y cliente cada hora, y 30 por medalla al día.
    - El cliente es la huella SHA-256 de la IP (`clienteDe` en `backend/http.mjs`, con `x-real-ip` o `x-forwarded-for` en Vercel). En el mock siempre es `local`.
    - La tabla `limites_solicitudes` guarda solo la huella de cada clave y la hora: nunca el correo, el token ni la IP. Los eventos se registran en transacciones propias, para que un intento fallido no se pierda cuando la ruta se deshace, y se borran a los 2 días.
  - **Migración 006**: la tabla `limites_solicitudes`, con RLS, y el tipo de correo `aviso_qr`. Si la versión se publica antes de aplicarla, el API sigue permitiendo el ingreso y guardando los mensajes, sin límites ni avisos, y lo anota en el registro.
  - **Monitoreo.** `/healthz` consulta la base y responde 503 si no contesta. El workflow `Salud` lo revisa dos veces al día, con tres intentos, y si falla avisa en Discord. Eso además evita que Supabase pause la base del plan gratuito. Usa la variable del repositorio `SALUD_URL` y, si falta, `https://mockap-petsuite.vercel.app`.
  - **Orígenes del API.** Se suma el dominio de producción de Vercel, así funcionan `petsuite.space` y `www.petsuite.space` aunque `APP_URL` fije solo uno.
  - **Mock.** La clave pasa a `petsuite-mock-db-v6` porque el modelo suma `limites`, y se borra la v5.
- Motivo: el usuario pidió terminar lo que falta antes del piloto. El QR guardaba los mensajes sin avisar a nadie, no había límite de intentos y la base gratuita se pausaba tras 7 días sin uso. El usuario compró `petsuite.space` en Vercel para que Resend pueda enviar a cualquier persona.
- Pendiente:
  - Aplicar la migración 006 en la base de la demo y en la real antes de fusionar.
  - Definir `SALUD_URL`, `APP_URL` y `MAIL_FROM` con el dominio nuevo, y verificar el dominio en Resend.
  - Mostrar en el Inicio del tutor cuántos avisos nuevos tiene: toca archivos de la rama del tutor.
  - Verificar el certificado TLS de Supabase.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto y `git diff --check` correcto.
  - `npm test`: 45 de 45, con 4 pruebas nuevas en `limites.test.mjs`:
    - intentos por cuenta y por cliente, y solo huellas en la tabla;
    - aviso por Resend simulado, sin el mensaje ni el contacto en la bandeja, y mensaje guardado aunque el envío falle;
    - base sin la migración 006, en la que el ingreso y los mensajes siguen funcionando;
    - `/healthz` con y sin base, y la huella de la IP.
  - La paridad suma pasos con 429 en el ingreso, los correos y los mensajes del QR, además del aviso en la bandeja. Ambos backends responden lo mismo.
  - La prueba de Vercel comprueba que la función empaquetada, sin base, responde 503 en `/healthz`.
  - Sin cambios de interfaz: no se revisó en el navegador.

### Fichas con información pública en Explorar

- Fecha: 2026-11-09.
- Rama: `patricioampuero/fichas-sin-reclamar`, creada sobre `patricioampuero/aviso-tutor-y-limites`, que aún no está en `main`. Se fusiona después de ella.
- Archivos agregados: `backend/db/migrations/007_fichas_publicas.sql`, `backend/db/cargar-fichas.mjs`, `backend/db/fichas.test.mjs` y `src/shared/fichas.ts`.
- Archivos modificados:
  - API: `backend/api/negocio.ts`, `backend/api/pymes.ts`, `backend/api/admin.ts` y `backend/db/seed.mjs`.
  - Mock: `src/mock/server.ts` y `src/mock/db.ts`.
  - Interfaz: `src/modules/directory/explore.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/directory/directory.tsx`, `src/modules/directory/explore-search.ts`, `src/modules/tutor/tutor-home.tsx`, `src/modules/landing/landing.tsx`, `src/shared/media.tsx`, `src/shared/api.ts` y `src/styles/design-pro.css`.
  - Otros: `backend/api/paridad.test.mjs`, `package.json` y `Agents.md`.
- Cambio realizado:
  - Una **ficha con información pública** es un negocio real que aún no se inscribe. Muestra solo su nombre, dirección, teléfono, rubro y ubicación, sacados de fuentes públicas. Es lo que se decidió el 29 de octubre: los locales sin validar se ven en gris.
  - **Migración 007**: columnas `origen` (`registro` o `publica`) y `fuente`. El dueño y el RUT pasan a ser opcionales solo para las fichas públicas. Tres restricciones las cuidan: una ficha pública no tiene dueño, siempre tiene fuente y nunca queda validada.
  - **Explorar, el perfil y el directorio**:
    - Las fichas públicas aparecen en gris, con la etiqueta punteada «Información pública» en vez del sello «Validado por PetSuite», y con un pin punteado en el mapa.
    - No llevan foto de muestra, porque se podría creer que es ese local: muestran sus iniciales.
    - No muestran catálogo.
    - En vez del formulario de consulta, el perfil explica que el negocio aún no recibe consultas por PetSuite y ofrece «Crear cuenta de Pyme» para reclamar la ficha.
    - A igual coincidencia, los negocios validados van primero. El plan sigue sin cambiar el orden.
  - **API y mock**:
    - `GET /pymes` y `GET /pymes/:id` incluyen las fichas públicas con `sin_reclamar: true`, sin RUT ni dueño. Cuentan visitas y clics.
    - Una consulta enviada a una ficha pública responde 422.
    - El asesor no las ve entre las Pymes por revisar, y si intenta validar una, el API responde 422.
  - **`npm run db:cargar-fichas -- <json> [--aplicar]`** (`backend/db/cargar-fichas.mjs`):
    - Sin `--aplicar` es una simulación que no escribe nada.
    - Valida cada ficha: comuna existente, teléfono en formato +56 y fuente obligatoria.
    - Omite los negocios que ya existen con el mismo nombre en la misma comuna.
    - `quitarFicha` borra una ficha pública, si el negocio lo pide, y nunca toca un negocio inscrito.
  - La demo no trae fichas públicas, a pedido del usuario: solo existen en la versión real. La prueba de paridad agrega una a los datos de partida de ambos backends.
- Motivo: el usuario pidió que la versión real no se vea vacía, con negocios reales de la región. Se cargan como fichas con información pública, porque cargarlos como si se hubieran inscrito habría engañado a los usuarios y a esos negocios.
- Pendiente:
  - Aplicar las migraciones 006 y 007 en la base real antes de fusionar.
  - Cargar las fichas investigadas en la base real con el script.
  - Herramienta del asesor para unir una ficha pública a la cuenta de la Pyme que la reclama: por ahora se hace a mano.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 47 de 47, con 2 pruebas nuevas en `backend/db/fichas.test.mjs`:
    - carga desde JSON en simulación y con `--aplicar`, sin duplicados aunque cambien las tildes o las mayúsculas, rechazo de una comuna desconocida o un teléfono mal escrito, cómo la muestra el API y cómo se quita;
    - las tres restricciones de la base.
  - La paridad suma la ficha pública: aparece en la lista y en su perfil, cuenta un clic, y la consulta y la validación responden 422.
  - Revisión en Chromium sobre la build de Pages, con una ficha pública agregada al almacenamiento del navegador: Explorar y el perfil a 1366 y 390 px, en claro y oscuro. Sin errores de JavaScript ni desplazamiento horizontal.

### Alta de negocios y solicitudes de plan en la versión real

- Fecha: 2026-11-09.
- Rama: `patricioampuero/solicitudes-pyme-real`, creada sobre `patricioampuero/fichas-sin-reclamar`. Se fusiona después de ella.
- Archivos agregados: `src/shared/pagos.ts` y `backend/api/pagos.test.mjs`.
- Archivos modificados:
  - API: `backend/api/pymes.ts` y `backend/api/auth.ts`.
  - Mock: `src/mock/server.ts` y `src/mock/suite.ts`.
  - Interfaz: `src/modules/business/business.tsx` y `src/styles/design-pro.css`.
  - Otros: `backend/api/paridad.test.mjs`, `package.json` y `Agents.md` (estructura y regla de Orcob).
- Cambio realizado:
  - **Agujero cerrado.** La ruta que simula el aviso de pago de Orcob (`POST /pymes/:id/pagos/:pagoId/orcob-confirmado`) la podía llamar la propia Pyme. En la versión real, cualquier negocio podía activarse un plan pagado sin pagar. Ahora el API solo acepta Orcob con `ORCOB_SIMULADO=1`, que usan las pruebas. Sin esa variable, elegir Orcob responde 422 y esa ruta responde 403. La demo (mock) sigue simulándolo.
  - **Pago por transferencia.**
    - En la versión real, el alta y la suscripción ofrecen solo transferencia y muestran «Cómo pagar» con el monto.
    - Mientras `DATOS_TRANSFERENCIA` (`src/shared/pagos.ts`) no tenga la cuenta de PetSuite, el texto dice que un asesor enviará los datos.
    - La referencia de la transferencia pasa a ser opcional: la Pyme puede pedir el plan y pagar después, y el asesor confirma el pago.
    - El selector de Orcob y «Simular aviso de pago» quedan solo en la demo.
  - **Avisos.**
    - El alta de un negocio y cada solicitud de plan avisan al equipo con el negocio, el RUT, el plan, el monto y la referencia. Antes no avisaban a nadie, ni en el mock ni en el API.
    - La Pyme recibe por correo las instrucciones de pago.
    - `avisarAsesores` escribe a los administradores cuando no hay asesores activos, como pasa hoy en la base real. Esto vale también para banners, convenios y perfiles de ONG.
- Motivo: el usuario pidió revisar cómo una Pyme envía la solicitud de su perfil y la de su suscripción. En la versión real el pago dependía de un Orcob simulado que la Pyme podía confirmar sola, no había a qué cuenta transferir y nadie se enteraba de las solicitudes.
- Pendiente:
  - Completar `DATOS_TRANSFERENCIA` con la cuenta real.
  - Crear asesores en la base real (`backend/db/crear-admin.mjs --asesor`). Mientras no haya, los avisos van al administrador.
  - La derivación de deudas a Orcob del asesor sigue siendo simulada.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 48 de 48. La prueba nueva `pagos.test.mjs` corre sin Orcob simulado y comprueba:
    - el alta con Orcob responde 422;
    - el alta por transferencia funciona sin referencia;
    - sin asesores, el aviso le llega al administrador;
    - la Pyme recibe el monto y cómo pagar;
    - una Pyme validada no puede usar Orcob, y confirmar un pago Orcob responde 403.
  - La paridad sigue igual en ambos backends, con Orcob simulado en el API y la referencia ahora opcional.
  - Revisión en Chromium con una build con `VITE_API_URL` contra `backend/server.mjs`: el alta de una cuenta de Pyme nueva con el plan Oro y el cambio de plan de Huellitas Osorno, a 1366 y 390 px, en claro y oscuro. Sin menciones de Orcob, con «Cómo pagar», sin errores de JavaScript ni desplazamiento horizontal.

### Migraciones 006 y 007 en la base real y primeras fichas públicas de Osorno y Puerto Montt

- Fecha: 2026-11-09.
- Rama: `patricioampuero/fichas-osorno-puerto-montt`, creada desde `origin/main` después de la fusión del PR #11.
- Archivos agregados: `backend/db/fichas/los-lagos.json`.
- Archivos modificados: `backend/db/cargar-fichas.mjs`, `backend/db/fichas.test.mjs`, `src/modules/directory/directory-hours.ts`, `src/modules/directory/directory-hours.test.mjs`, `src/modules/directory/public-business.tsx`, `src/modules/directory/directory.tsx` y `Agents.md`.
- Cambio realizado:
  - **Migraciones.** Se aplicaron la 006 y la 007 en la base real con `node --env-file=.env.production.local backend/db/migrate.mjs`. El PR #11 se fusionó antes, así que la versión publicada corrió unos minutos sin la columna `origen`, y en ese rato `GET /pymes` pudo fallar. Después de aplicarlas, `/healthz` responde `"base":"ok"` y `GET /pymes` responde 200.
  - **Base de la demo.** La migración no se pudo aplicar: el pooler de Supabase responde «tenant/user not found», lo habitual cuando el plan gratuito pausó el proyecto. La demo de GitHub Pages no se ve afectada, porque usa el mock. Para reactivarla hay que entrar al panel de Supabase.
  - **12 fichas con información pública**, cargadas en la base real con `cargar-fichas.mjs`: 4 veterinarias en Osorno y 8 en Puerto Montt.
    - Cada una está confirmada en al menos dos fuentes públicas, citadas en su campo `fuente`: Mercantil, Genealog, AgendaPro, OpenStreetMap, Radio Antillanca y el sitio del negocio.
    - Se descartaron los negocios que aparecían en una sola fuente o con direcciones distintas según la fuente: Superzoo Osorno, La Casa de las Mascotas, GeoPet, Mundo Animal, Antihual, Zoonavet, Amanecer, Pets Life y otros.
    - No se incluyeron teléfonos celulares ni datos de personas naturales.
    - No hay tiendas de mascotas: ninguna se pudo confirmar en dos fuentes.
  - **Ubicación.**
    - Solo las 3 fichas que tienen un punto exacto en OpenStreetMap llevan coordenadas.
    - Nominatim solo ubicaba la calle (en avenidas largas como Zenteno el pin habría quedado a kilómetros), así que las demás se cargaron sin coordenadas. Aparecen en la lista, pero no en el mapa.
    - `directionsUrl` acepta ahora la dirección escrita: sin coordenadas válidas, «Cómo llegar» abre Google Maps con «dirección, comuna, Chile». El perfil público y el directorio la usan. Esa parte de la interfaz llega cuando se fusione esta rama.
    - `cargar-fichas.mjs` acepta fichas sin coordenadas, y exige que la latitud y la longitud vayan juntas.
- Motivo: el usuario pidió que la versión real no se viera vacía, con negocios reales de la región.
- Pendiente:
  - Sumar más comunas y tiendas de mascotas cuando haya fuentes que se puedan cruzar.
  - Reactivar la base de la demo en Supabase y aplicarle las migraciones 006 y 007.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 48 de 48.
    - `fichas.test.mjs` suma una ficha sin coordenadas y el rechazo de una con solo latitud.
    - `directory-hours.test.mjs` suma la ruta por dirección, y comprueba que las coordenadas válidas siguen teniendo prioridad.
  - Simulación de la carga contra la base real (12 nuevas, 0 repetidas) y luego la carga.
  - `GET https://www.petsuite.space/api/v1/pymes` devuelve las 12 con `sin_reclamar: true`.
  - En Chromium sobre `www.petsuite.space`: Explorar en Puerto Montt a 1366 px muestra 8 tarjetas en gris y 3 pines punteados, y en Osorno a 390 px muestra 4. Sin errores de JavaScript ni desplazamiento horizontal.

## 2026-11-13

### Documentos de validación de los negocios

- Fecha: 2026-11-13.
- Rama: `patricioampuero/documentos-validacion-locales`, creada desde `origin/main` (después de «Subida de imagenes»).
- Archivos agregados: `src/shared/documentos.ts`, `src/shared/archivos.ts`, `src/mock/documentos.ts`, `backend/api/documentos.ts`, `backend/api/documentos.test.mjs`, `backend/db/migrations/009_documentos_pyme.sql`, `src/modules/business/business-documents.tsx` y `src/modules/admin/admin-documents.tsx`.
- Archivos modificados:
  - API: `backend/api/index.ts`, `backend/api/admin.ts`, `backend/api/pymes.ts`, `backend/http.mjs` y `backend/db/seed.mjs`.
  - Mock: `src/mock/server.ts` y `src/mock/db.ts` (clave `petsuite-mock-db-v8`).
  - Interfaz: `src/App.tsx`, `src/modules/business/business.tsx`, `src/modules/admin/admin.tsx`, `src/modules/directory/explore-search.ts` (texto del sello), `src/shared/fotos.ts` y `src/styles/design-pro.css`.
  - Otros: `backend/api/paridad.test.mjs`, `package.json` y `Agents.md`.
- Cambio realizado:
  - **Qué se pide.** Patente comercial y resolución sanitaria a todos los negocios, y la constitución de la sociedad solo si el RUT es de empresa (desde 50.000.000). Un documento por tipo, en PDF, JPG o PNG de hasta 2 MB. Es lo que pidió el profesor en la revisión de la presentación.
  - **Mi negocio → Documentos.** El negocio sube cada archivo, ve su estado (sin subir, en revisión, aprobado o por corregir) y el motivo si el asesor pidió corregirlo. Una foto del documento se reduce en el teléfono (lado mayor de 2000 px) y pierde los datos de la cámara. El Inicio y el alta avisan qué falta.
  - **Asesor.** En Pymes y suscripciones, cada alta muestra qué documentos faltan y «Revisar documentos»: descarga cada archivo, lo aprueba o pide corrección con un motivo que le llega al negocio por correo. Cuando un alta completa sus documentos obligatorios, el equipo recibe un aviso.
  - **Regla.** Un alta (`pendiente`) no se puede aprobar con documentos obligatorios faltantes o rechazados: responde 422 con la lista. Al aprobarla, los documentos en revisión quedan aprobados por quien aprobó. Reactivar un negocio suspendido no los exige.
  - **Privacidad.** Los archivos se guardan en la base (`documentos_pyme`, con RLS), nunca se publican y solo los descargan el negocio y el equipo. El servidor revisa la firma real del archivo, no solo el tipo declarado. La descarga sale como adjunto con `Cache-Control: private, no-store`.
  - **Cuerpo HTTP.** El límite general sigue en 1 MB; solo `PUT /pymes/:id/documentos/:tipo` acepta hasta 3 MB (2 MB en base64).
  - **Sello.** «Validado por PetSuite» dice ahora que se revisaron la patente, la resolución sanitaria y, si corresponde, la constitución.
  - En la demo, un archivo de más de 300 KB queda registrado sin su contenido, porque todo se guarda en el navegador.
- Motivo: en la revisión de la presentación el profesor preguntó cómo se valida que un local es real y pidió exigir resolución sanitaria, patente comercial y acta de constitución.
- Pendiente:
  - Aplicar las migraciones 008 (fotos, ya fusionada en `main`) y 009 en la base real: `node --env-file=.env.production.local backend/db/migrate.mjs`. Desde esta sesión el permiso fue denegado.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 51 de 51. `documentos.test.mjs` (nuevo) comprueba las reglas compartidas y, sobre el servidor HTTP con PGlite, un PDF de 1,5 MB que entra, uno de más de 2 MB que responde 413, el límite de 1 MB en las demás rutas, la descarga como adjunto privado y el 401/403 para quien no corresponde.
  - La paridad suma 30 pasos de documentos (subida, firma falsa, tipo inexistente, cuenta ajena, descarga, rechazo con motivo, aprobación bloqueada y luego permitida) con las mismas respuestas en ambos backends.
  - Revisión en Chromium con la build real (`VITE_API_URL`) contra el API real sobre PGlite migrado: Documentos del negocio y la revisión del asesor a 1366 y 390 px, en claro y oscuro. Sin errores de JavaScript ni desplazamiento horizontal.
### Pago de los planes con Mercado Pago

- Fecha: 2026-11-13.
- Rama: `patricioampuero/pago-mercado-pago`, creada sobre `patricioampuero/documentos-validacion-locales`. Se fusiona después de ella.
- Archivos agregados: `backend/api/mercadopago.ts`, `backend/api/mercadopago.test.mjs` y `backend/db/migrations/010_pago_mercadopago.sql`.
- Archivos modificados:
  - API: `backend/api/pymes.ts`, `backend/api/admin.ts` y `backend/api/index.ts`.
  - Compartidos: `src/shared/pagos.ts` y `src/shared/limites.ts`.
  - Mock: `src/mock/server.ts` y `src/mock/db.ts`.
  - Interfaz: `src/App.tsx`, `src/modules/business/business.tsx` y `src/modules/admin/admin.tsx`.
  - Otros: `backend/api/paridad.test.mjs`, `backend/README.md` (sección «Pagos con Mercado Pago»), `package.json` y `Agents.md` (regla de pagos).
- Cambio realizado:
  - **Checkout Pro.** Con `MP_ACCESS_TOKEN` en el API, el alta y el cambio de plan ofrecen Mercado Pago como medio sugerido, además de la transferencia. El API crea una preferencia con el monto del plan en CLP, `external_reference` = id del pago en PetSuite, vencimiento a 3 días, regreso a `APP_URL?pago=mercadopago` y aviso a `/api/v1/pagos/mercadopago/webhook` (solo con `APP_URL` https). Con un token `TEST-` abre el checkout de prueba.
  - **Confirmación.** El webhook (`POST /pagos/mercadopago/webhook`, público, con límite de 300 por cliente y hora) y la verificación al volver (`POST /pymes/:id/pagos/:pagoId/mercadopago/verificar`) consultan el pago a Mercado Pago con el token. Solo activan el plan si está aprobado, por el monto exacto y en CLP: un aviso falso no activa nada. Un aviso repetido no hace nada. La Pyme recibe un correo.
  - **Reintento y reemplazo.** `POST /pymes/:id/pagos/:pagoId/mercadopago` abre una preferencia nueva si la Pyme cerró la ventana. Pedir otro plan o pagar por transferencia reemplaza un pago sin completar, salvo que ya estuviera pagado: entonces se confirma y la respuesta lo avisa (no es un error, porque un error desharía la confirmación).
  - **Asesor.** No confirma a mano un pago de Mercado Pago (409): solo puede cancelar la solicitud. Aprobar un alta no activa un periodo que espera el pago de Mercado Pago. Un cambio de plan con Mercado Pago no avisa al equipo, porque no tiene nada que revisar.
  - **Regreso a la app.** `App.tsx` detecta `?pago=mercadopago`, lo quita de la barra y lleva a la Pyme a Suscripción, que revisa el último pago con Mercado Pago.
  - **`GET /pagos/medios`** dice si Mercado Pago está disponible. Sin `MP_ACCESS_TOKEN` (y en la demo), la app sigue igual que antes: solo transferencia.
  - **Migración 010**: `pagos.canal` acepta `mercadopago`.
- Motivo: en la revisión el profesor dijo que pagar con una solicitud y una transferencia «no es muy profesional» y pidió integrar Mercado Pago con su API de prueba.
- Pendiente:
  - Crear la aplicación en Mercado Pago Developers y poner su Access Token de prueba en `MP_ACCESS_TOKEN` (Vercel, solo Production). Los pasos están en `backend/README.md`.
  - Aplicar la migración 010 en la base real antes de fusionar.
  - No se valida la firma `x-signature` del webhook, porque el enrutador no recibe las cabeceras. No hace falta para la seguridad: el pago siempre se vuelve a consultar a Mercado Pago.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 52 de 52. `mercadopago.test.mjs` (nuevo) usa un Mercado Pago simulado en `MP_API_URL` y comprueba la preferencia (monto, CLP, referencia, regreso, aviso y vencimiento), que el webhook ignora pagos pendientes, de otro monto o en otra moneda, la activación y su correo, el aviso repetido, el 409 del asesor, el reemplazo, la verificación al volver, el reintento, la confirmación de un pago anterior ya pagado y que sin token no se ofrece.
  - La paridad suma los pasos de Mercado Pago sin token, con las mismas respuestas en ambos backends.
  - En Chromium, con la build real contra el API real sobre PGlite y un Mercado Pago simulado que aprueba: elegir Plata y luego Oro, «Ir a pagar», volver a la app y ver la confirmación en Suscripción, a 1366 px en claro y a 390 px en oscuro. Sin errores de JavaScript ni desplazamiento horizontal.
### KPI de negocio en Métricas y en el Inicio del administrador

- Fecha: 2026-11-13.
- Rama: `patricioampuero/kpi-negocio`, creada sobre `patricioampuero/pago-mercado-pago`. Se fusiona después de ella.
- Archivos agregados: `src/shared/kpis.ts` y `src/shared/kpis.test.mjs`.
- Archivos modificados: `backend/api/pymes.ts`, `backend/api/admin.ts`, `src/mock/server.ts`, `src/modules/business/business.tsx`, `src/modules/admin/admin.tsx`, `src/styles/design-pro.css`, `backend/api/paridad.test.mjs`, `package.json` y `Agents.md`.
- Cambio realizado:
  - **Métricas del negocio** (`GET /pymes/:id/metricas`) suma KPI orientados a decisiones:
    - tasa de contacto: porcentaje de visitas que terminan en un clic para llamar o escribir por WhatsApp;
    - visitas por franja horaria (madrugada, mañana, tarde y noche) y la hora con más visitas, en hora de Chile (desde el plan Plata);
    - cupones más usados: canjes de cada código en los últimos 30 días;
    - impacto de cada campaña con una ONG: visitas en los días siguientes al inicio del convenio comparadas con los mismos días anteriores (hasta 14), con su variación y sus canjes. Se miden las campañas activas o terminadas que empezaron hace menos de 90 días.
  - **Inicio del administrador** (`GET /admin/resumen`, campo `kpis`): visitas a negocios, tasa de contacto y cupones canjeados de toda la plataforma en 30 días, más los negocios más visitados y las ONG con más canjes.
  - Los cálculos están en `src/shared/kpis.ts`, que usan el mock y el API, así que ambos entregan las mismas cifras.
- Motivo: en la revisión, el profesor dijo que los indicadores de la presentación (carga del QR, privacidad, disponibilidad) son SLA y no KPI, y pidió KPI de negocio en tarjetas: visitas por local, productos más vistos, franja horaria, códigos más usados y el impacto de las campañas con ONG, que son los aliados estratégicos.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 57 de 57. `kpis.test.mjs` (nuevo) prueba con horas fijas la hora de Chile en verano e invierno, las franjas, la hora con más visitas, la tasa de contacto, el impacto de una campaña, el orden de los cupones y el ranking con empates.
  - La paridad compara las métricas y el resumen en ambos backends. La franja horaria y la hora con más visitas se comparan solo por forma, porque dependen de la hora a la que corre cada backend.
  - En Chromium, con la build real contra el API real sobre PGlite: Métricas de la veterinaria (Oro) y el Inicio del administrador, a 1366 px en claro y a 390 px en oscuro. Sin errores de JavaScript ni desplazamiento horizontal.
### Ajustes de la revisión: animal prioritario, teléfono visible, motivo de la búsqueda e indexación

- Fecha: 2026-11-13.
- Rama: `patricioampuero/ajustes-revision-profesor`, creada sobre `patricioampuero/kpi-negocio`. Se fusiona después de ella.
- Archivos agregados: `backend/db/migrations/011_animal_prioritario.sql`, `src/shared/prioridad.ts`, `public/robots.txt` y `public/sitemap.xml`.
- Archivos modificados: `backend/api/adopcion.ts`, `src/mock/server.ts`, `src/mock/db.ts`, `src/modules/ong/adoption.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/directory/explore.tsx`, `src/modules/directory/explore-search.ts`, `src/modules/directory/explore-search.test.mjs`, `src/styles/design-pro.css`, `index.html`, `backend/api/paridad.test.mjs` y `Agents.md`.
- Cambio realizado:
  - **Animal prioritario.** Cada ONG puede destacar un solo animal disponible (`PUT /ong/animales/:id/prioridad`). Marcar a otro le quita la prioridad al anterior, y adoptarlo también se la quita. Aparece primero en Adopciones con la etiqueta «Prioritario». La migración 011 agrega la columna y un índice único que impide dos por ONG.
  - **Teléfono visible.** El perfil público muestra el número junto a la dirección y en el botón «Llamar al …». Antes solo había un botón «Llamar», que en un computador no muestra nada.
  - **Por qué aparece un negocio.** Cuando la búsqueda coincide con un servicio y no con el nombre o el rubro, la tarjeta de Explorar dice «Coincide con «Peluquería clínica (Sucursal Rahue)»» (`coincidencia` en `explore-search.ts`).
  - **Indexación en Google.** `index.html` tiene título y descripción con lo que se busca (veterinarias, tiendas y peluquerías de Los Lagos) y etiquetas Open Graph. `robots.txt` deja fuera `/api/` y apunta a `sitemap.xml`.
- Motivo: en la revisión el profesor preguntó cuántos animales puede priorizar una ONG («si todos los marcan como prioridad…»), buscó el teléfono del local y no lo encontró, preguntó por qué una clínica aparecía al buscar «cortes» y pidió indexar el sitio en Google.
- Pendiente:
  - Aplicar la migración 011 en la base real antes de fusionar.
  - Registrar `https://www.petsuite.space/` en Google Search Console y enviar el sitemap (requiere la cuenta de Google del dueño del dominio). Los perfiles de cada negocio usan `#local/<id>` y Google no los indexa por separado: haría falta pasar a rutas con `/`.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 58 de 58. `explore-search.test.mjs` suma el motivo de la coincidencia. La paridad suma la prioridad: marcar, cambiar, animal en proceso (422), animal de otra ONG (404), dato inválido (400), tutor (403) y quitar.
  - En Chromium, con la build real contra el API real sobre PGlite: «cortes» en Explorar, el perfil de la clínica con su teléfono y la prioridad en «Mis animales» y en Adopciones, a 1366 px en claro y a 390 px en oscuro. Sin errores de JavaScript ni desplazamiento horizontal.
### Datos de demostración en la versión real

- Fecha: 2026-11-13.
- Rama: `patricioampuero/demo-presentacion-real`, creada sobre `patricioampuero/ajustes-revision-profesor`. Se fusiona después de ella.
- Archivos agregados: `backend/db/demo-presentacion.mjs`, `backend/db/demo-presentacion.test.mjs` y `src/shared/demo.ts`.
- Archivos modificados: `backend/db/seed.mjs` (exporta `datosDemo`, `filas` e `insertar`), `backend/api/auth.ts`, `backend/README.md`, `package.json` y `Agents.md` (excepción a la regla de la base real).
- Cambio realizado:
  - **Carga.** `node --env-file=.env.production.local backend/db/demo-presentacion.mjs --clave "…" [--aplicar]` agrega a la base real los datos del seed del mock, junto a los reales. Sin `--aplicar` solo simula.
    - Las cuentas terminan en `@demo.petsuite.space` y usan la clave indicada (10 caracteres o más), que no queda en el repositorio.
    - No crea administrador ni asesor, porque tendrían acceso a los datos reales.
    - Los negocios y las ONG llevan «(demo)» en el nombre. Los pagos Orcob de la demo pasan a transferencias, y no se cargan la bandeja ni la cobranza del mock.
    - Agrega `nuevo@`, un negocio en verificación sin documentos para mostrar la subida y la revisión, y 60 días de actividad (visitas, vistas y clics) para que los KPI tengan datos.
    - Se niega a cargar si ya hay cuentas de demostración.
  - **Quitar.** `--quitar [--aplicar]` borra las cuentas del dominio de demostración y todo lo que depende de ellas, recorriendo las claves foráneas de la base. Incluye lo que esas cuentas crearon durante la presentación. Nunca toca otras cuentas.
  - **Correo.** `enviarCorreo` no envía por Resend a una dirección `@demo.petsuite.space`: el mensaje queda solo en la bandeja.
- Motivo: el usuario pidió una forma de poner datos de prueba para hacer la demostración en la aplicación real, que no tiene cuentas demo.
- Verificación ejecutada:
  - `npx tsc -b` sin errores.
  - `demo-presentacion.test.mjs` (nuevo), sobre PGlite con un administrador y una ficha «reales»:
    - la simulación no escribe;
    - las cuentas entran con la clave y la demo aparece en Explorar;
    - no hay administrador ni asesor;
    - no se envía correo por Resend a una cuenta de demostración;
    - una carga repetida se rechaza;
    - quitar borra todo lo cargado y lo creado durante la demo, deja intactos el administrador y la ficha reales, y es idempotente.
  - Simulación contra la base real (sin escribir): 10 cuentas, 4 negocios, 2 ONG, 6 animales, 162 canjes y 1.749 eventos.
### Repaso de todos los módulos en la versión real

- Fecha: 2026-11-13.
- Rama: `patricioampuero/repaso-modulos`, creada sobre `patricioampuero/demo-presentacion-real`. Se fusiona después de ella.
- Archivos agregados: `src/modules/auth/account-settings.tsx`.
- Archivos modificados:
  - API: `backend/api/cuentas.ts` y `backend/api/documentos.ts`.
  - Mock: `src/mock/server.ts` y `src/mock/documentos.ts`.
  - Compartidos: `src/shared/cuentas.ts`, `src/shared/limites.ts`, `src/shared/documentos.ts` y `src/shared/validators.ts`.
  - Interfaz: `src/App.tsx`, `src/modules/business/business.tsx`, `src/modules/business/business-profile.tsx`, `src/modules/business/business-contacts.tsx`, `src/modules/business/team.tsx`, `src/modules/promotions/promotions.tsx`, `src/modules/plans/plans.ts`, `src/modules/plans/plans-ui.tsx`, `src/modules/directory/directory.tsx`, `src/modules/advisor/advisor.tsx`, `src/modules/privacy/privacy.tsx` y `src/styles/design-pro.css`.
  - Otros: `backend/api/paridad.test.mjs` y `Agents.md`.
- Cómo se hizo: un recorrido automático por la build real (`VITE_API_URL`) contra el API real sobre PGlite con la demo. Cada rol (tutor, veterinaria, clínico, tienda, jefe de local, peluquería, dos ONG, asesor y administrador) abrió cada opción de su menú, más las páginas públicas: 100 vistas a 1366 px y a 390 px. Se registraron los errores de JavaScript, las llamadas al API con error, los mensajes de error en pantalla y los desbordes, y se revisó cada captura.
- Cambio realizado:
  - **Configuración → Perfil guardaba solo en el navegador.** Mostraba «Cambios guardados» sin guardar nada.
    - Ahora el nombre visible y la comuna se guardan con `PATCH /auth/yo` y se reflejan al instante en la barra.
    - El correo es de solo lectura: se corrige con una solicitud de rectificación.
    - Se quitó el teléfono, que no existía en la cuenta.
    - Nuevo «Cambiar contraseña» con la actual (`POST /auth/cambiar-clave`): cierra todas las sesiones y tiene un límite de 5 intentos fallidos cada 15 minutos. Una contraseña actual incorrecta responde 403, porque el cliente cierra la sesión ante un 401.
  - **Interruptores que no hacían nada.** Se quitaron «Avisos de la comunidad» y «Perfil público», que solo se guardaban en el navegador. Los avisos se eligen con el consentimiento de comunicaciones, en Privacidad y datos.
  - **Avisos ilegibles.** Una regla antigua de `styles.css` dejaba en blanco el texto de `.alert-card`, de cuando el aviso tenía fondo oscuro. Con el fondo claro actual no se leía, por ejemplo en «El plan Gratis no incluye cuentas de equipo» o en la ONG en verificación. Ahora el texto es oscuro y el aviso tiene margen interno aunque no lleve ícono.
  - **Frases de cupos.** Decían «Tu plan Gratis incluye No incluye cuentas de equipo». Ahora `cupoTexto` arma «no incluye…», «incluye 3…» o «…sin límite» en Equipo, Sucursales, Publicidad y Convenios.
  - **Orden transparente.**
    - El Directorio del tutor seguía el orden del API (Oro primero) y marcaba «Destacado». Ahora usa el mismo orden de Explorar y marca «Patrocinado».
    - La grilla de planes decía «Prioridad en resultados» y «Primero y con insignia Destacado». Ahora dice «Orden igual para todos», «Bloque Patrocinado» y «Primero en Patrocinado».
  - **Textos de la demo en la versión real.** Se condicionaron a `modoDemo`:
    - «Correos (demo)» pasa a «Correos enviados», con la explicación de que los enlaces no se guardan.
    - Consultas decía que el intercambio se guarda en el navegador.
    - Correos enviados del asesor decía «En esta demo no salen a internet».
    - Planes mencionaba Orcob; ahora dice Mercado Pago o transferencia.
  - **Documentos solo para el dueño.** El jefe de local veía Documentos, que son de la empresa. Ahora no aparecen en su menú, la pantalla le muestra «Permiso insuficiente» y el API responde 403 a quien no es el dueño.
  - **Sucursales.** «Nueva sucursal» quedaba activo cuando el plan ya no permite otra. Ahora se desactiva y explica por qué.
  - **Portada propia.** Desde Bronce, el negocio sube la foto de su local (con la misma reducción y sin metadatos que las fotos de mascotas), además de elegir una de muestra.
  - **Detalles visuales.** Los selectores de los formularios tienen la misma altura que los campos de texto; a 390 px se oculta el ícono de la tarjeta de perfil, que se apretaba junto al título; y el menú usa las iniciales del nombre en vez de sus dos primeras letras.
- Motivo: el usuario pidió repasar todos los módulos y corregir lo que no funcione con fluidez o no tenga lógica: botones, registros, paneles y banners.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 59 de 59. La paridad suma el perfil (nombre y comuna, comuna inválida, nombre corto, sin sesión), el cambio de contraseña (actual incorrecta 403, igual a la actual, demasiado corta, correcta, sesión cerrada y nuevo ingreso) y los documentos del jefe de local (403).
  - Recorrido repetido después de los cambios, a 1366 y 390 px: sin errores de JavaScript, sin llamadas con error y sin desbordes. Se revisaron las capturas de las pantallas corregidas.

### Flujos completos de cada rol en la versión real y reintento de consultas

- Fecha: 2026-11-13.
- Rama: `patricioampuero/flujos-modulos`, creada sobre `patricioampuero/repaso-modulos`. Se fusiona después de ella.
- Archivos modificados: `src/shared/api.ts` y `Agents.md`.
- Cambio realizado:
  - **Reintento de consultas.** Si una consulta (GET) al API falla por la red, el cliente la repite una vez a los 400 ms. En el teléfono la señal se corta, y una conexión reutilizada puede cerrarse justo al enviarla: antes eso mostraba «No pudimos cargar la información». Lo que cambia datos (POST, PUT, PATCH, DELETE) no se repite, para no duplicarlo.
  - **Recorrido de flujos.** Con Playwright, sobre la build real contra el API real con PGlite, se llenaron los formularios y se apretaron los botones de 28 flujos. Todos funcionan:
    - Tutor: agregar mascota, editar la salud, ver el QR, publicar en el muro, consultar a un negocio, pedir una rectificación, comentar y apoyar, reportar.
    - Visitante sin cuenta: avisar al tutor desde el QR y pedir una adopción.
    - Pyme: agregar al catálogo, responder la consulta, editar el perfil, crear un banner, proponer un convenio, registrar un canje.
    - Registro de una Pyme nueva: confirmación de correo, alta del negocio, subida de los tres documentos y aprobación del administrador. El negocio aparece en Explorar.
    - ONG: publicar un animal, aceptar el convenio, revisar la solicitud de adopción, difundir en el muro.
    - Asesor: aprobar el banner y el convenio, crear la cuenta de una Pyme.
    - Administrador: responder la solicitud de privacidad y moderar el reporte.
  - Los guiones quedan fuera del repositorio, porque el equipo descartó las pruebas e2e con Playwright (FE-08).
- Motivo: el usuario pidió seguir repasando que todo funcione con fluidez: botones, registros, paneles y banners.
- Verificación ejecutada: `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto y `npm test` 59 de 59. Los 28 flujos funcionan en la build real.
### Demostración poblada en la base real y fotos para todos los roles

- Fecha: 2026-11-13.
- Rama: `patricioampuero/demo-poblada`, creada sobre `patricioampuero/flujos-modulos`. Se fusiona después de ella.
- Archivos agregados: `backend/db/demo-poblar.mjs`, `backend/db/demo-fotos/` (42 fotos de Pexels y `CREDITOS.md`), `backend/db/migrations/012_foto_catalogo.sql` y `src/shared/foto-editable.tsx`.
- Archivos modificados: `backend/db/demo-presentacion.mjs`, `backend/api/{imagenes,ficha,adopcion,muro,pymes,negocio,promocion}.ts`, `backend/api/paridad.test.mjs`, `src/mock/{server,db,suite}.ts`, `src/shared/{api,fotos,validators}.ts`, `src/modules/{community/community,business/business,directory/directory,ong/adoption,ong/ong-profile,tutor/tutor}.tsx`, `src/styles/design-pro.css`, `backend/README.md` y `Agents.md`.
- Cambio realizado:
  - **Demostración poblada.** `demo-presentacion.mjs` suma, con `demo-poblar.mjs`, una comunidad en 10 comunas de Los Lagos: 22 tutores con 27 mascotas (foto y medalla), 6 negocios de los cuatro planes con portada, catálogo con fotos, ofertas y consultas, 3 ONG con portada y 9 animales en adopción (uno prioritario por ONG) con solicitudes, unas 23 publicaciones con comentarios y apoyos, convenios con canjes y banners. Son filas reales de la base; las fotos se guardan en `imagenes`, como si cada persona las hubiera subido. `--quitar` las borra con todo lo demás.
  - **Fotos para todos los roles.** Antes solo el tutor (su mascota) y el negocio (su portada) subían fotos. Ahora también:
    - El tutor agrega una foto opcional a su publicación del muro. En un extravío reemplaza a la foto de la mascota.
    - El negocio agrega una foto a cada producto o servicio del catálogo (migración 012). La foto se ve en su vitrina pública.
    - La ONG sube la foto de cada animal, al publicarlo o después, y una portada para su perfil público, que pasa por la revisión del asesor como el resto del perfil.
  - **Reglas comunes de fotos** (`backend/api/imagenes.ts` y el mock): solo se usa una foto subida por la misma persona (404 si es de otra). La foto anterior se borra cuando ya nada la muestra. Las fotos elegidas en un formulario que nunca se guardó dejan de contar para el límite de 40 al día siguiente.
  - **Foto más tolerante en el teléfono.** Se acepta una foto que la galería entrega sin tipo (pasa en algunos Android). Si el navegador no abre la foto con `createImageBitmap` (Safari antiguo), se abre como imagen.
  - Componente común `FotoEditable` (subir, cambiar y quitar), que ahora usan la mascota, el animal y el producto, y `FotoOpcional` para los formularios que aún no se guardan.
- Motivo: el usuario pidió muchas más cuentas de demostración con imágenes libres, adopciones e interacciones en el muro, guardadas como datos reales en la base. También pidió que tutores, negocios y ONG puedan agregar fotos.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto y `npm test` 59 de 59. La paridad compara las rutas nuevas, y también la foto en el muro, el catálogo y el perfil de la ONG.
  - Con Playwright, sobre la build real contra el API real con PGlite y la demo poblada, funcionan estos flujos:
    - El tutor publica en el muro con foto y cambia la foto de su mascota.
    - El negocio pone y quita la foto de un producto, que se ve en su vitrina pública.
    - La ONG cambia la foto de un animal, publica uno nuevo con foto y guarda la portada.
    - A 390 px de ancho no hay desborde horizontal.
- Pendiente en la base real: aplicar las migraciones 008 a 012 antes de cargar la demostración. Sin la 008 no existe la tabla de fotos, y eso explica que no se pudieran subir imágenes.

## 2026-11-26

### Registro y acceso: consentimientos, enlaces y zoom reducido

- Fecha: 2026-11-26.
- Rama: `arman/registro-consentimientos-zoom-branch`, creada desde `origin/main` tras actualizar `main`.
- Archivos modificados: `src/modules/auth/Login.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: en `#registro` los consentimientos presentan casillas de tamaño normal junto a su texto, con un bloque legible en claro y oscuro; los selectores tienen la misma altura que los campos. Los enlaces de Explorar, Adopciones, Inicio y Planes están agrupados y se muestran como botones en registro e ingreso. Se quitaron los accesos rápidos a cuentas demo de `#ingresar`. Al alejar el zoom, la columna de la foto deja de crecer sola; la columna derecha crece gradualmente, mientras el formulario mantiene un ancho de lectura y su texto, controles y espacios aumentan de tamaño juntos. El ingreso conserva su composición habitual a 1920 px y el ajuste compartido alcanza también confirmación y recuperación de la cuenta.
- Motivo: corregir el aspecto de las zonas marcadas en el registro y evitar tanto una foto dominante como controles enormes con texto diminuto al reducir el zoom, respetando el ingreso sin cuentas demo indicado por el usuario.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` (59/59) y `git diff --check`. Revisión con Edge Chromium a 390 y 1366 px en claro y oscuro; distribución de registro, ingreso y recuperación a 1920, 1921, 2000, 2200, 3840 y 7680 px de ancho efectivo; captura reducida a 1920 px del registro a 7680 px para revisar legibilidad y proporciones. Sin desbordamiento horizontal ni errores de JavaScript. La casilla se activa al pulsar su etiqueta y no aparecen cuentas demo en Ingresar.

### Botones alineados en registro e ingreso

- Fecha: 2026-11-26.
- Archivos modificados: `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: los cuatro enlaces inferiores de registro e ingreso tienen el mismo ancho y borde alineado. Se quitó el recuadro adicional que rodeaba solo a los dos primeros; «Explora sin crear una cuenta» conserva su función de encabezado y la separación entre grupos.
- Motivo: evitar que los botones de Explorar y Adopciones quedaran encajonados respecto a Inicio y Planes.
- Verificación ejecutada: revisión con Edge Chromium a 390 y 1366 px, en claro y oscuro, y a anchos efectivos de 1920 a 7680 px; sin desbordamiento horizontal ni errores de JavaScript. `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` y `git diff --check`.

### Image Cropper antes de subir fotos públicas

- Fecha: 2026-11-26.
- Rama: `arman/image-cropper-frontend-branch`, creada desde `origin/main` tras actualizar `main`.
- Archivos agregados: `src/shared/image-cropper.tsx`, `src/shared/recorte.ts` y `src/shared/recorte.test.mjs`.
- Archivos modificados: `src/shared/fotos.ts`, `src/shared/foto-editable.tsx`, `src/shared/accessibility.ts`, `src/modules/business/business-profile.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/ong/ong-profile.tsx`, `src/styles/design-pro.css`, `package.json` y `AGENTS.md`.
- Cambio realizado: al elegir una foto para mascotas, animales en adopción, productos del catálogo, muro o portadas de negocios y ONG se abre un recortador con arrastre, zoom, controles de posición accesibles con teclado, confirmación y cancelación. Mascotas y productos usan marco cuadrado; portadas, 16:9; publicaciones permiten conservar la foto completa o elegir 4:3 o cuadrado. El recorte se dibuja en el mismo canvas que reduce y codifica a JPEG: se sube una sola vez, sin EXIF, mediante `POST /imagenes` y los mismos ids/URLs. Cancelar no sube nada. Los PDF y fotos de documentos de validación conservan su flujo anterior. El diálogo de recorte funciona encima de los formularios modales sin que Escape cierre ambos.
- Motivo: dejar que cada persona decida el encuadre que se verá en PetSuite, sin cambiar el API ni la estructura de la base.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` (61/61, incluidas 2 pruebas nuevas de geometría) y `git diff --check`. Edge Chromium a 320 y 1366 px en claro y 390 px en oscuro: cancelar sin crear imagen, guardar una foto cuadrada que conserva solo la mitad azul de una imagen de dos colores, sin EXIF ni desbordamiento; dentro del editor del muro, Escape cierra solo el recortador y se puede elegir foto completa o 4:3; portada del negocio 16:9, cancelación y confirmación. Sin errores de JavaScript. Los guiones de navegador quedan fuera del repositorio.

### Recortador con un solo zoom y arrastre

- Fecha: 2026-11-26.
- Rama: `arman/image-cropper-frontend-branch`.
- Archivos modificados: `src/shared/image-cropper.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: el recortador muestra la foto dentro de un marco sobre un fondo oscuro, con un único control de zoom y arrastre para encuadrar. El marco acepta las flechas del teclado para mover la imagen sin ratón; las publicaciones conservan la elección de formato. Se eliminaron los dos controles de posición.
- Motivo: acercar la edición al flujo visual de X/Twitter sin perder la accesibilidad ni la precisión del recorte.
- Foto de perfil: no se agregó; `usuarios` no tiene una referencia al avatar y persistirla entre dispositivos requeriría una migración. El usuario eligió mantener la base intacta, por lo que no se simula una foto guardada solo en el navegador.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` y `git diff --check`. En Edge Chromium a 320, 390 y 1366 px: un solo control de zoom, arrastre con ratón y flechas, recorte cuadrado guardado sin EXIF, cancelación sin subida, editor del muro con Escape y portada 16:9; sin errores de JavaScript ni desbordamiento horizontal. Revisión visual en claro y oscuro.

## 2026-11-30

### Chat del tutor con negocios y ONG

- Fecha: 2026-11-30.
- Rama: `patricioampuero/chat-tutor-negocio-ong`, creada desde `origin/main`.
- Archivos agregados: `backend/db/migrations/013_conversaciones.sql`, `backend/api/chat.ts`, `src/shared/chat.ts`, `src/mock/chat.ts` y `src/modules/chat/chat.tsx`.
- Archivos modificados:
  - API: `backend/api/index.ts` y `backend/api/privacidad.ts`.
  - Mock: `src/mock/server.ts`, `src/mock/db.ts` (clave `petsuite-mock-db-v9`) y `src/mock/suite.ts`.
  - Base y demo: `backend/db/seed.mjs` y `backend/db/demo-poblar.mjs`.
  - Compartidos: `src/shared/limites.ts`.
  - Interfaz: `src/App.tsx`, `src/modules/directory/directory.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/business/business-contacts.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/ong/ong-profile.tsx`, `src/modules/tutor/tutor.tsx` y `src/styles/design-pro.css`.
  - Otros: `backend/api/paridad.test.mjs` y `AGENTS.md`.
- Cambio realizado:
  - **Una conversación por pareja.** El tutor escribe a un negocio validado o a una ONG verificada, y su mensaje nuevo se suma a la conversación que ya tenían. Del lado del negocio responden el dueño y el equipo con el módulo de consultas. Del lado de la ONG responde su dueña. Una ficha con información pública responde 422, porque nadie del local leería el mensaje.
  - **Rutas**, iguales en el mock y el API:
    - `POST /conversaciones` (abre o continúa la conversación).
    - `GET /conversaciones` (las del tutor).
    - `GET /conversaciones/:id` (la abre y la marca como leída para ese lado).
    - `POST /conversaciones/:id/mensajes`.
    - `GET /pymes/:id/conversaciones` y `GET /ong/conversaciones`.
    - Quien no participa recibe 404.
    - El texto va de 1 a 1.000 caracteres y no admite enlaces.
    - El límite es de 60 mensajes por cliente y hora.
  - **Migración 013**: tablas `conversaciones` y `mensajes_chat` con RLS. Las consultas que ya existían (`contactos_pymes`) pasan al chat con su pregunta y su respuesta. Las rutas antiguas de consultas siguen en el API, pero la interfaz ya no las usa.
  - **Interfaz**:
    - El perfil del negocio (Explorar y directorio), el perfil público de la ONG y la ficha de adopción muestran el chat con esa entidad. Sin sesión, el perfil invita a crear una cuenta.
    - Nueva vista «Mensajes» para el tutor y la ONG. En el negocio y el clínico, «Consultas» pasa a llamarse «Mensajes».
    - La bandeja muestra la lista de conversaciones y la conversación abierta. En el teléfono, la conversación ocupa la pantalla y tiene un botón para volver.
    - Las conversaciones se actualizan cada 8 segundos y la lista cada 15.
    - El menú y el botón ☰ muestran cuántos mensajes hay sin leer.
    - `#mensajes` abre la bandeja del rol.
  - **Privacidad**: la descarga de datos incluye los mensajes del tutor, y la supresión de la cuenta borra sus conversaciones.
  - **Demo poblada**: las consultas de `demo-poblar.mjs` pasan a chats, y se agregan 3 chats con ONG. El seed del mock trae 2 chats de Ana.
- Motivo: el usuario notó que el tutor no veía la respuesta del negocio a su consulta. Pidió que se abriera un chat con la veterinaria o la Pyme, y lo mismo para las ONG, antes de presentar.
- Base real: la migración 013 se aplicó antes de fusionar, con `node --env-file=.env.production.local backend/db/migrate.mjs`. Las 11 consultas que había pasaron a 11 conversaciones con 18 mensajes, y las dos tablas tienen RLS. Los 3 chats con ONG de `demo-poblar.mjs` no están en la base real, porque la demo no se volvió a cargar: recargarla borraría lo creado en ella.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto y `git diff --check` correcto.
  - `npm test`: 61 de 61. La paridad suma los pasos del chat con negocio y ONG en ambos backends: validación (vacío, sin entidad, con enlace), ficha pública 422, negocio inexistente 404, cuenta sin rol de tutor 403, conversación reutilizada, jefe de local con el permiso, clínico de otra Pyme 404, ONG no verificada 404, segunda ONG sin acceso, mensajes sin leer y lectura.
  - Revisión con Chromium sobre la build de Pages (mock): el tutor escribe desde el perfil de Huellitas Osorno; el negocio ve «1 sin leer» en el menú y responde; el tutor recibe la respuesta en Mensajes; la ONG responde la pregunta sobre Canela, y el tutor la ve en el perfil de la ONG y en la ficha de adopción. También se revisó el perfil sin sesión. Se hizo a 1366 px en claro y oscuro y a 390 px en oscuro, sin errores de JavaScript ni desbordamiento horizontal.
  - Durante la revisión se corrigieron dos fallas: el texto de las burbujas propias no se leía, y en el teléfono la caja de texto quedaba bajo el borde de la pantalla.

### Chat con quien encuentra la mascota y estilo Messenger

- Fecha: 2026-11-30.
- Rama: `patricioampuero/chat-messenger-hallazgo`, creada desde `origin/main` después de fusionar el chat con negocios y ONG.
- Archivos agregados: `backend/db/migrations/014_chat_hallazgo.sql`, `backend/api/chat-base.ts`, `src/modules/chat/messenger.tsx` y `src/modules/chat/hallazgo.tsx`.
- Archivos modificados:
  - API: `backend/api/chat.ts` y `backend/api/ficha.ts`.
  - Mock: `src/mock/chat.ts`, `src/mock/server.ts` y `src/mock/db.ts` (clave `petsuite-mock-db-v10`).
  - Compartidos: `src/shared/chat.ts`, `src/shared/avisos.ts` y `src/shared/limites.ts`.
  - Base: `backend/db/seed.mjs`.
  - Interfaz: `src/main.tsx`, `src/App.tsx`, `src/modules/chat/chat.tsx`, `src/modules/tutor/tutor.tsx`, `src/modules/directory/directory.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/ong/ong-profile.tsx` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs` y `backend/api/limites.test.mjs`.
  - Otros: `AGENTS.md`.
- Cambio realizado:
  - **Chat sin cuenta para quien encuentra la mascota.**
    - El aviso desde la ficha pública del QR abre un chat con el tutor. Su mensaje es el primero de la conversación.
    - Quien avisó recibe un enlace privado, que queda guardado en su navegador. Al volver a escanear la medalla ve «Ya le escribiste al tutor» y puede abrir el chat.
    - El tutor ve el chat en Mensajes, con la etiqueta «Encontró a tu mascota», el contacto que dejó esa persona y el botón «Cerrar chat». Un chat cerrado se sigue viendo, pero nadie puede escribir.
    - Quien avisó no ve ningún dato del tutor: la ventana dice «Tutor de Luna». La respuesta pública es una lista blanca: la mascota, los mensajes y si el chat está cerrado, sin ids internos.
    - El chat sigue abierto aunque el tutor reemplace o desactive la medalla. Vence tras 30 días sin mensajes.
  - **Avisos por correo.**
    - Si quien avisó dejó un correo como contacto, la respuesta del tutor le llega con un enlace nuevo a `#hallazgo/<enlace>`, la página del chat. La copia de la bandeja omite el mensaje y el enlace.
    - Cuando esa persona vuelve a escribir, el tutor recibe un aviso para leerlo en Mensajes.
    - Cada lado recibe como mucho un correo cada 10 minutos.
    - El correo del aviso QR ahora invita al tutor a responder por chat.
  - **Rutas.**
    - `POST /qr/:token/mensajes` devuelve el enlace del chat. Si el chat no se puede abrir, por ejemplo antes de aplicar la migración, el aviso igual se guarda.
    - Nuevas: `GET /qr-chat/:secreto`, `POST /qr-chat/:secreto/mensajes` y `POST /conversaciones/:id/cerrar`.
    - `GET /conversaciones/:id` suma `visto_en`, que indica hasta cuándo leyó el otro lado.
    - El límite es de 30 mensajes por chat y hora, además de los 60 por cliente.
  - **Migración 014.** La conversación puede apuntar a una mascota, con los datos de quien la encontró y la fecha de cierre. La tabla `secretos_chat` guarda los enlaces como SHA-256 y tiene RLS.
  - **Estilo Messenger para todos los chats.**
    - Burbujas redondeadas y agrupadas, con la hora entre grupos. El último mensaje propio muestra «Enviado» o «Visto».
    - Avatar con la foto del negocio, la ONG o la mascota, y caja redonda para escribir.
    - En el perfil del negocio o de la ONG, una tarjeta con el último mensaje y el botón «Enviar mensaje» abre una ventana flotante abajo a la derecha. La ventana se minimiza, sigue abierta al cambiar de vista y caben dos a la vez.
    - En el teléfono, la ventana ocupa la pantalla.
    - En el directorio y en la ficha de adopción, abrir el chat cierra el modal para que la ventana se pueda usar.
  - La lógica que comparten la ficha pública y el chat pasó a `backend/api/chat-base.ts`, para evitar una importación circular entre módulos del API.
- Motivo: el usuario pidió un chat estilo Facebook cuando alguien encuentra la mascota, y el mismo estilo para el chat con negocios y ONG. Eligió que quien encuentra la mascota no necesite cuenta y que reciba la respuesta por correo con un enlace.
- Base real: la migración 014 se aplicó antes de fusionar. Quedan 14 migraciones, `secretos_chat` tiene RLS y la versión publicada siguió respondiendo (`/healthz` con `"base":"ok"`), porque la migración solo agrega columnas opcionales y una tabla.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm test`: 61 de 61 y `git diff --check` correcto. `limites.test.mjs` ahora comprueba que el aviso devuelve el enlace del chat.
  - La paridad suma 21 pasos en ambos backends, entre ellos:
    - enlace inválido o inexistente, mensaje vacío, chat ajeno y cierre por quien no corresponde;
    - correo a quien avisó con enlace nuevo, y uno solo aunque el tutor envíe dos mensajes;
    - cierre de un chat con un negocio, que responde 422, y escritura en un chat cerrado, que responde 409 desde los dos lados;
    - chat abierto después de desactivar la medalla.
  - Revisión con Chromium sobre la build de Pages (mock), a 1366 px en claro y a 390 px en oscuro:
    - Pedro avisa desde el QR con su correo y se abre la ventana. Ana ve «3 sin leer», responde, y Pedro recibe la respuesta sola en su ventana.
    - El correo a Pedro trae el enlace y la página `#hallazgo` muestra el chat cerrado.
    - Ana chatea con Huellitas en una ventana flotante. En el directorio, el modal se cierra y la ventana se abre y se minimiza.
    - Sin errores de JavaScript ni desbordamiento horizontal.

## 2026-12-02

### Mercado Pago simulado para las cuentas de demostración

- Fecha: 2026-12-02.
- Rama: `patricioampuero/mercado-pago-simulado`, creada desde `origin/main`.
- Archivos agregados: `src/modules/business/pago-simulado.tsx`.
- Archivos modificados:
  - API: `backend/api/mercadopago.ts` y `backend/api/pymes.ts`.
  - Mock: `src/mock/server.ts`.
  - Compartidos: `src/shared/pagos.ts`.
  - Interfaz: `src/App.tsx`, `src/modules/business/business.tsx` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs` y `backend/api/mercadopago.test.mjs`.
  - Otros: `AGENTS.md`.
- Cambio realizado:
  - **Quién lo ve.** Sin `MP_ACCESS_TOKEN`, las Pymes cuyo dueño es una cuenta de demostración (`@demo.petsuite.space`) y todas las de la demo de GitHub Pages ven «Mercado Pago (simulado: no se cobra dinero)» en el alta y en Suscripción. Las cuentas reales siguen viendo solo transferencia. Con el token configurado, todas usan Mercado Pago de verdad y la simulación deja de existir.
  - **La página.** «Ir a pagar» abre `#pago-simulado/<pago>`, marcada como simulación, con el comercio, el plan, el negocio, el total y una tarjeta de prueba. Tiene tres acciones:
    - «Pagar» confirma el pago con `POST /pymes/:id/pagos/:pagoId/mercadopago/simular`. Usa la misma función que un pago aprobado por Mercado Pago (`aplicarPagoMp`): monto exacto en CLP, activación del plan, referencia `MP-SIMULADO` y correo de pago recibido.
    - «Simular un pago rechazado» deja la solicitud pendiente, como un rechazo real.
    - «Volver sin pagar».
    Después vuelve a Suscripción con `?pago=mercadopago`, igual que desde Mercado Pago.
  - **Seguridad.** El API decide en el servidor si se puede simular, mirando el dueño del negocio. Una cuenta real que llama a la ruta recibe 403, y no puede elegir Mercado Pago sin token (422). `GET /pagos/medios` responde según la sesión (`simulado: true` solo para cuentas de demostración). `MP_SIMULADO=1` abre la simulación a todas las cuentas y solo lo usan las pruebas, para comparar el API con la demo.
  - **Mock.** La demo implementa las mismas rutas: alta y cambio de plan con Mercado Pago, reemplazo de un pago sin completar, reintento, verificación y simulación.
- Motivo: el usuario pidió el botón de Mercado Pago para las Pymes para poder simularlo, mientras Vercel no tenga la clave de la aplicación de Mercado Pago.
- Base real: sin migraciones.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 62 de 62 y `git diff --check` correcto.
  - `mercadopago.test.mjs` suma una prueba sin token: los medios según quién pregunta, una cuenta común que recibe 422 al elegir Mercado Pago, y una cuenta de demostración que abre la página, paga, recibe el correo y no puede pagar dos veces. Con token, la simulación responde 403.
  - La paridad suma el pago simulado en ambos backends: abrirlo, reabrirlo, reemplazarlo por otro plan, pagarlo una vez y verificarlo. Incluye un pago reemplazado (404) y una cuenta sin el negocio.
  - Revisión con Chromium sobre la build de Pages (mock), a 1366 px en claro y a 390 px en oscuro: la peluquería elige Plata con Mercado Pago, entra a la página simulada, simula un rechazo, reintenta, paga y vuelve a Suscripción con «Mercado Pago confirmó tu pago» y «operación SIMULADO» en el historial. Sin errores de JavaScript ni desbordamiento horizontal.

## 2026-12-06

### Foto de portada en el Inicio del asesor

- Fecha: 2026-12-06.
- Rama: `patricioampuero/portada-asesor`, creada desde `origin/main`.
- Archivos modificados: `src/modules/admin/admin.tsx` y `AGENTS.md`.
- Cambio realizado: la portada del Inicio del asesor usa la foto `/img/collares.jpg`, la misma del rubro tienda, en vez del patrón genérico de mascotas. El administrador conserva su portada sin foto. La ruta pasa por `assetUrl`, así que respeta la base de GitHub Pages.
- Motivo: en la revisión de la presentación BETA 1, la portada del asesor era la única de los roles sin foto y se veía vacía junto a las demás.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 62 de 62 y `git diff --check` correcto.
  - Edge Chromium sobre la build de Pages (mock), con la cuenta del asesor, a 1366 y 390 px, en claro y oscuro: la portada muestra la foto (responde 200), sin errores de JavaScript ni desbordamiento horizontal.
## 2026-12-09

### Panel de moderación con historial, restauración y reportes ampliados

- Fecha: 2026-12-09.
- Rama: `efrax2/moderacion-historial-y-reportes-ampliados`, creada desde `origin/main`.
- Archivos agregados: `backend/db/migrations/015_moderacion_ampliada.sql`, `backend/api/moderacion.ts`, `src/mock/moderacion.ts`, `src/shared/moderacion.ts` y `src/shared/report-dialog.tsx`.
- Archivos modificados:
  - API: `backend/api/index.ts`, `backend/api/admin.ts`, `backend/api/muro.ts`, `backend/api/adopcion.ts` y `backend/api/chat.ts`.
  - Mock: `src/mock/server.ts`, `src/mock/db.ts` y `src/mock/chat.ts`.
  - Interfaz: `src/modules/admin/admin.tsx`, `src/modules/community/community.tsx`, `src/modules/ong/adoption.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/directory/directory.tsx`, `src/modules/chat/chat.tsx`, `src/modules/chat/messenger.tsx`, `src/shared/chat.ts` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs`.
  - Bitácora: `AGENTS.md`.
- Cambio realizado:
  - **Historial y restauración.** El panel «Moderación» del administrador tiene las pestañas «Por revisar» e «Historial», y un filtro por tipo de contenido. El historial muestra las últimas 100 decisiones con quién las tomó y cuándo. Lo quitado se puede restaurar con «Restaurar contenido» (`POST /admin/reportes/:id/restaurar`), salvo que su autor lo haya eliminado (responde 422). El botón «Ocultar» pasa a llamarse «Quitar contenido».
  - **Reportes ampliados.** `POST /reportes` acepta además animales en adopción, negocios y mensajes de chat:
    - Animal: la ONG lo deja oculto (`animales.oculto_en`) y desaparece de Adopciones, de su ficha, de las solicitudes y de «Difundir en el muro». La ONG lo ve en «Mis animales» como «Quitado por moderación».
    - Negocio: pasa a «suspendida» y sale de Explorar. Restaurar lo devuelve a «aprobada». Las fichas con información pública no se pueden reportar.
    - Mensaje: lo reporta quien participa en la conversación, y solo uno del otro lado. Queda oculto (`mensajes_chat.oculto_en`) y ambos lados ven «Mensaje quitado por moderación». Los chats con quien encontró una mascota no se reportan. El administrador ve solo ese mensaje, no la conversación.
    - Nadie puede reportar su propio contenido (422), y un reporte repetido responde 409.
  - **Interfaz.** Botones «Reportar esta ficha» (adopción), «Reportar este negocio» (perfil público y directorio) y «Reportar» en los mensajes del otro lado. La ventana de reporte pasó de `community.tsx` a `src/shared/report-dialog.tsx` y la usan los cinco tipos. «Quitar y suspender» sigue solo para publicaciones y comentarios.
  - **Migración 015.** Columnas `animal_id`, `pyme_id` y `mensaje_id` en `reportes`, más `resuelto_en` y `resuelto_por`; nuevo estado `resuelto_restaurado`; las dos columnas `oculto_en`; y una restricción que obliga a que el reporte apunte a un solo objeto, el de su tipo.
  - Las rutas de reportes se movieron de `muro.ts` y `admin.ts` (y del `server.ts` del mock) a `moderacion.ts`. `GET /admin/reportes` sigue devolviendo la cola abierta; con `?estado=resueltos` devuelve el historial.
- Motivo: el administrador pidió un panel con el contenido reportado y la opción de quitarlo. Ya existía para el muro; el usuario eligió sumar el historial con restauración y ampliar los reportes a adopciones, negocios y chat.
- Pendiente: aplicar la migración 015 en la base real y en la de la demo antes de fusionar, porque la fusión publica la versión nueva al instante (`node --env-file=.env.production.local backend/db/migrate.mjs`). Sin ella, `GET /admin/reportes` y la lista de Adopciones fallan. Desde esta sesión no se aplicó.
- Verificación ejecutada:
  - `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/` y `git diff --check` correctos.
  - `npm test`: 63 de 63. El guion nuevo de paridad compara el mock y la base PGlite en 63 pasos: reportes inválidos (tipo, id, motivo corto, propio, ficha pública, chat de hallazgo, sin sesión), duplicado, cola, historial vacío, quitar y mantener, lo que deja de verse, restaurar (permisos, ya restaurado, inexistente) y restaurar una publicación que su autor eliminó.
  - Chromium (Edge) sobre la build de Pages: un tutor reporta un animal y un negocio desde la interfaz; el administrador ve la cola, filtra por tipo, quita el animal, lo ve en el historial y lo restaura. A 1366 px en claro y a 390 px en claro y oscuro, sin errores de JavaScript ni desbordamiento horizontal.
  - No se probó en el navegador el botón «Reportar» de los mensajes de chat ni la marca «Quitado por moderación» de «Mis animales»; las rutas y los datos que usan sí están cubiertos por la prueba de paridad en el API y el mock.

## 2026-12-10

### Perfil clínico, fase 1: urgencias, domicilio, especies y equipo visible

- Fecha: 2026-12-10.
- Rama: `efrax2/perfil-clinico-publico`, creada sobre `efrax2/moderacion-historial-y-reportes-ampliados`, que aún no está en `main`, a pedido del usuario. Se fusiona después de ella.
- Archivos agregados: `backend/db/migrations/016_perfil_atencion.sql` y `src/shared/atencion.ts`.
- Archivos modificados:
  - API: `backend/api/negocio.ts`, `backend/api/pymes.ts` y `backend/api/equipo.ts`.
  - Mock: `src/mock/db.ts` (clave `petsuite-mock-db-v11`), `src/mock/server.ts` y `src/mock/suite.ts`.
  - Base: `backend/db/seed.mjs`.
  - Compartidos: `src/shared/api.ts` y `src/shared/validators.ts`.
  - Interfaz: `src/modules/directory/explore.tsx`, `src/modules/directory/explore-search.ts`, `src/modules/directory/public-business.tsx`, `src/modules/directory/directory.tsx`, `src/modules/business/business-profile.tsx`, `src/modules/business/team.tsx` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs` y `src/modules/directory/explore-search.test.mjs`.
  - Bitácora: `Agents.md`.
- Cambio realizado:
  - **Cómo atiende el negocio.** En «Perfil del negocio», la tarjeta «Atención» permite marcar urgencias 24 horas (solo veterinarias), atención a domicilio y las especies que atiende (perros, gatos, exóticos, aves, conejos y roedores, caballos y animales de granja; las tiendas no las eligen). `PATCH /pymes/:id/perfil` acepta `urgencias_24h`, `a_domicilio` y `especies`. Si no vienen, el negocio conserva lo que tenía. Las especies se guardan sin repetir y en un orden fijo.
  - **Explorar.** Nuevos filtros «Urgencias 24 h», «A domicilio» y por especie, que quedan en la dirección (`urgencias=1`, `domicilio=1`, `especie=`). Las tarjetas muestran «Urgencias 24 h» y «A domicilio». La búsqueda también los encuentra: «emergencia», «domicilio» o «exóticos». Los filtros van en una fila propia, para no recortar las categorías. El orden de los resultados no cambia.
  - **Perfil público** (`#local/<id>` y la ficha del directorio): insignias de urgencias y domicilio, «Especies que atiende» y la sección «Equipo».
  - **Equipo visible.** En «Equipo», el botón «Perfil público» deja al dueño mostrar a un integrante con su cargo (obligatorio) y su especialidad (opcional), con la ruta nueva `PUT /pymes/:id/equipo/:mid/perfil-publico`. `GET /pymes/:id` devuelve `equipo` como lista blanca (`nombre`, `cargo` y `especialidad`): nunca el correo, los permisos ni ids. Solo aparecen integrantes con la cuenta activa, y las fichas con información pública no tienen equipo.
  - **Migración 016.** Columnas `urgencias_24h`, `a_domicilio` y `especies` en `pymes` (con las especies válidas en una restricción), y `perfil_publico`, `cargo` y `especialidad` en `miembros`. Una restricción impide mostrar a alguien sin cargo.
  - La lista de especies vive en `explore-search.ts`, porque las pruebas cargan ese archivo con Node sin empaquetar y no admite importaciones; `src/shared/atencion.ts` la reutiliza para las validaciones.
  - Demo: la Clínica Veterinaria Sur atiende urgencias, a domicilio y cuatro especies, y muestra al Dr. Luis Pérez en su equipo.
- Motivo: el usuario pidió aplicar las ideas para ampliar el perfil clínico, por fases. Esta es la fase 1 (perfil público). Los servicios con precio y los convenios con ONG ya se mostraban en el perfil (catálogo y cupones), así que no se tocaron.
- Pendiente: aplicar las migraciones 015 y 016 en la base real y en la de la demo antes de fusionar (`node --env-file=.env.production.local backend/db/migrate.mjs`). Sin la 016, `GET /pymes` falla. No se aplicaron desde esta sesión.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 64 de 64 y `git diff --check` correcto.
  - La paridad suma la atención (especie inválida, tipo inválido, guardado, campos que se conservan y lectura pública con lista blanca) y el perfil público del integrante (sin cargo, especialidad larga, inexistente, jefe de local sin permiso 403, otra Pyme 404, mostrar, ver con la cuenta pendiente y activa, y ocultar). `explore-search.test.mjs` suma los filtros, la búsqueda por atención y la dirección compartible.
  - Edge Chromium sobre la build de Pages: Explorar con «Urgencias 24 h» y la especie «Aves», y el perfil de la clínica, a 1366 y 390 px en claro y oscuro. Además, la dueña edita la atención y el perfil público del clínico (1366 claro y 390 oscuro), y el cambio se ve en `#local/<id>`. Sin errores de JavaScript ni desbordamiento horizontal. La revisión llevó a dos correcciones: los filtros recortaban las categorías y las casillas quedaban encima de su texto.

### Perfil clínico, fase 2: recordatorios de vacunas, plantillas y peso

- Fecha: 2026-12-10.
- Rama: `efrax2/perfil-clinico-herramientas`, creada sobre `efrax2/perfil-clinico-publico`, que aún no está en `main`. Se fusiona después de ella.
- Archivos agregados: `backend/db/migrations/017_recordatorio_vacuna.sql`, `src/shared/clinica.ts`, `src/shared/clinica.test.mjs`, `src/shared/peso-chart.tsx` y `src/modules/clinical/plantillas.ts`.
- Archivos modificados:
  - API: `backend/api/ficha.ts` y `backend/api/auth.ts`.
  - Mock: `src/mock/server.ts` y `src/mock/db.ts` (clave `petsuite-mock-db-v12`).
  - Compartidos: `src/shared/api.ts` y `src/shared/limites.ts`.
  - Interfaz: `src/modules/clinical/clinical.tsx`, `src/modules/tutor/tutor.tsx` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs` y `package.json`.
  - Bitácora: `Agents.md`.
- Cambio realizado:
  - **Peso.** Una atención puede llevar `peso_kg`, de 0,05 a 200 kg. `POST` y `PATCH /mascotas/:id/registros` lo aceptan solo en atenciones; en una vacuna o un tratamiento responden 400. Si el `PATCH` de una atención no lo trae, el peso se quita. Va dentro de la ficha (JSONB), sin columnas nuevas.
  - **Curva de peso.** La ficha que abre la clínica y la del tutor (Mis mascotas) muestran «Peso (kg) por fecha de atención»: el último peso con su cambio desde el anterior, la línea con detalle al pasar el cursor o al enfocar cada punto con el teclado, y una tabla con todos los registros. Las atenciones anuladas no cuentan.
  - **Plantillas.** El formulario de la clínica ofrece ocho registros comunes (control sano, consulta digestiva y dermatológica; Óctuple, Antirrábica y Triple felina con la próxima dosis a 12 meses; desparasitación y antibiótico). Llenan el tipo, el título, las notas y la próxima dosis, y la clínica ajusta lo que necesite. Es solo interfaz.
  - **Recordatorios de vacunas.**
    - `GET /mascotas/accesibles` suma `proxima_vacuna` (nombre y fecha). De cada vacuna cuenta solo la dosis más reciente no anulada. El historial no viaja en la lista.
    - En el Inicio y en Pacientes, el panel «Vacunas por vencer» lista las dosis que vencen en 30 días o ya vencieron.
    - «Avisar al tutor» (`POST /mascotas/:id/recordatorio-vacuna`) le envía un correo con solo la mascota, la vacuna y la fecha. Lo puede usar el personal clínico con acceso vigente, de lectura o de registro. Responde 403 a otros, 404 si la mascota no existe y 422 si no hay una dosis por vencer.
    - Límite en `src/shared/limites.ts`: un aviso por mascota cada 7 días, venga de la clínica que venga.
  - **Migración 017**: el tipo de correo `recordatorio_vacuna`.
  - Demo: Luna tiene tres pesos y una Óctuple que vence en 12 días. La clínica la ve cuando Ana le da acceso.
- Motivo: fase 2 de las herramientas del clínico, pedidas por el usuario.
- Pendiente: aplicar las migraciones 015, 016 y 017 en la base real y en la de demo antes de fusionar (`npm run db:migrate` y `node --env-file=.env.production.local backend/db/migrate.mjs`). Sin la 017, «Avisar al tutor» responde con error en el API real. En esta sesión no hay archivos `.env` con las conexiones, así que no se aplicaron.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 68 de 68 y `git diff --check` correcto.
  - `clinica.test.mjs` (nuevo) prueba la próxima vacuna (dosis más reciente, anuladas, sin próxima fecha), los días que faltan, los pesos y el texto del correo.
  - La paridad suma, en ambos backends:
    - el peso en vacunas (400), en cero o como texto (400), el guardado y su edición;
    - el recordatorio antes del acceso (403), del tutor (403), de una mascota inexistente (404), sin vacuna por vencer (422), el aviso enviado, la repetición (429) y el correo en la bandeja.
  - Edge sobre la build de Pages, a 1366 y 390 px en claro y oscuro:
    - Ana ve la curva de Luna.
    - La clínica ve «Luna · Óctuple, vence en 12 días» y envía el aviso, que llega a la bandeja.
    - En la ficha, la plantilla Antirrábica propone la próxima dosis a un año. Una atención con 29,1 kg suma el cuarto punto a la curva, y el detalle aparece al pasar el cursor.
    - Sin errores de JavaScript ni desbordamiento horizontal.
    - La revisión llevó a mover el detalle debajo del punto cuando tapaba el título.

### Perfil clínico, fase 3: certificados con QR y adjuntos

- Fecha: 2026-12-10.
- Rama: `efrax2/perfil-clinico-certificados`, creada sobre `efrax2/perfil-clinico-herramientas`, que aún no está en `main`. Se fusiona después de ella.
- Archivos agregados: `backend/db/migrations/018_certificados_y_adjuntos.sql`, `backend/api/certificados.ts`, `src/mock/certificados.ts`, `src/shared/certificados.ts`, `src/shared/certificados.test.mjs` y `src/modules/clinical/certificados.tsx`.
- Archivos modificados:
  - API: `backend/api/ficha.ts` (exporta los permisos de la ficha), `backend/api/index.ts`, `backend/api/privacidad.ts` y `backend/http.mjs`.
  - Mock: `src/mock/server.ts`, `src/mock/suite.ts` y `src/mock/db.ts` (clave `petsuite-mock-db-v13`).
  - Base: `backend/db/seed.mjs`.
  - Compartidos: `src/shared/documentos.ts` (`archivoSchema`, compartido con los adjuntos).
  - Interfaz: `src/App.tsx`, `src/modules/clinical/clinical.tsx`, `src/modules/tutor/tutor.tsx` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs` y `package.json`.
  - Bitácora: `Agents.md`.
- Cambio realizado:
  - **Certificados.** La clínica con acceso de registro emite un certificado de vacunación o de salud, con observaciones opcionales (`POST /mascotas/:id/certificados`).
    - Cada certificado guarda una copia de los datos al emitirse: la mascota (nombre, especie, raza, sexo y nacimiento) y, en el de vacunación, las dosis vigentes. Si después se edita la ficha, el certificado no cambia.
    - No incluye alergias, condiciones, medicamentos ni datos del tutor.
    - Uno de vacunación sin vacunas vigentes responde 422.
  - **Verificación pública** en `#certificado/<código>` (`GET /certificados/:codigo`), sin sesión.
    - El código es aleatorio, de 32 caracteres.
    - La respuesta es una lista blanca: tipo, mascota, vacunas, observaciones, clínica, veterinario, fecha y si está anulado. No lleva ids ni el motivo de la anulación.
    - La página muestra «Certificado válido» o «Certificado anulado: ya no es válido», un QR que vuelve a la misma dirección y los botones Imprimir y Compartir enlace. Impreso sale en blanco y negro, sin los botones.
  - **Anular.** Solo la clínica que lo emitió puede anularlo, indicando un motivo (`POST …/certificados/:cid/anular`). El certificado no se borra y la verificación pública muestra que ya no es válido.
  - **Lista.** El tutor y las clínicas con acceso ven los certificados de la mascota (`GET /mascotas/:id/certificados`), con «Ver e imprimir». La clínica además los emite y anula desde la ficha del paciente.
  - **Adjuntos.**
    - La clínica adjunta a sus registros vigentes un PDF, JPG o PNG de hasta 2 MB: exámenes, informes o recetas (`POST /mascotas/:id/registros/:rid/adjuntos`).
    - Se aplican las mismas reglas que a los documentos de validación: se revisa la firma real del archivo y una foto se reduce y pierde sus metadatos.
    - Cada registro admite hasta 5 archivos. No se borran, para que el historial sea trazable.
    - El tutor y las clínicas con acceso los ven bajo cada registro y los descargan como adjunto privado (`GET /mascotas/:id/adjuntos` y `…/adjuntos/:aid/archivo`).
    - El cuerpo HTTP de esa ruta acepta hasta 3 MB, como el de los documentos.
  - **Migración 018**: tablas `adjuntos_clinicos` y `certificados`, con RLS. Se borran con la mascota.
  - **Privacidad**: la descarga de datos del tutor incluye sus certificados y la lista de adjuntos, sin el contenido de los archivos. La supresión de la cuenta los borra.
  - En la demo, un adjunto de más de 300 KB queda registrado sin su contenido, como los documentos.
- Motivo: fase 3 de las herramientas del clínico, pedida por el usuario.
- Pendiente: aplicar las migraciones 015 a 018 en la base real y en la de demo antes de fusionar. Sin la 018, los certificados, los adjuntos y la descarga de datos fallan en el API real. En esta sesión no hay archivos `.env` con las conexiones, así que no se aplicaron.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 70 de 70 y `git diff --check` correcto.
  - `certificados.test.mjs` (nuevo) comprueba la copia de las vacunas vigentes y la lista blanca de la verificación pública.
  - La paridad suma, en ambos backends:
    - **Certificados:** emisión por el tutor (403) y sin acceso de registro (403); tipo inválido y observaciones largas (400); los dos tipos; la lista para el tutor, la clínica y otro tutor (403); la verificación pública con un código corto o inexistente (404); y la anulación con un motivo corto (400), un certificado inexistente (404), por el tutor (403), correcta y repetida (422).
    - **Adjuntos:** subida por el tutor (403), a un registro anulado (422), inexistente (404) o ajeno (403); un tipo o un archivo falso (400); cinco archivos y el sexto (422); la lista; y la descarga por el tutor, por la clínica, inexistente y por otro tutor.
    - **Solo lectura:** con ese acceso la clínica ve, pero no emite ni anula.
  - Edge sobre la build de Pages, a 1366 y 390 px en claro y oscuro:
    - La clínica registra una atención, le adjunta un PDF y lo descarga; emite los dos certificados y anula el de salud.
    - La verificación pública muestra las vacunas, la firma y el QR; el anulado y el código inexistente muestran sus mensajes.
    - El tutor ve los certificados y el adjunto.
    - Se revisó la versión impresa.
    - Sin errores de JavaScript ni desbordamiento horizontal.

### Perfil clínico, fase 4: agenda de citas

- Fecha: 2026-12-10.
- Rama: `efrax2/perfil-clinico-agenda`, creada sobre `efrax2/perfil-clinico-certificados`, que aún no está en `main`. Se fusiona después de ella.
- Archivos agregados: `backend/db/migrations/019_agenda_citas.sql`, `backend/api/agenda.ts`, `src/mock/agenda.ts`, `src/shared/agenda.ts` y `src/modules/agenda/agenda.tsx`.
- Archivos modificados:
  - API: `backend/api/index.ts`, `backend/api/negocio.ts`, `backend/api/pymes.ts`, `backend/api/auth.ts` y `backend/api/privacidad.ts`.
  - Mock: `src/mock/server.ts`, `src/mock/suite.ts` y `src/mock/db.ts` (clave `petsuite-mock-db-v14`).
  - Base: `backend/db/seed.mjs`.
  - Compartidos: `src/shared/api.ts`, `src/shared/atencion.ts`, `src/shared/limites.ts`, `src/modules/directory/directory-hours.ts` (turnos libres en hora de Chile).
  - Interfaz: `src/App.tsx`, `src/modules/tutor/tutor.tsx`, `src/modules/business/business.tsx`, `src/modules/business/business-profile.tsx`, `src/modules/clinical/clinical.tsx`, `src/modules/directory/public-business.tsx`, `src/modules/directory/directory.tsx` y `src/styles/design-pro.css`.
  - Pruebas: `backend/api/paridad.test.mjs` y `src/modules/directory/directory-hours.test.mjs`.
  - Bitácora: `Agents.md`.
- Cambio realizado:
  - **Agenda en línea.** En «Perfil del negocio», la tarjeta Atención suma «Agenda en línea», solo para veterinarias y peluquerías (`agenda_activa`). En otro rubro el API la deja apagada aunque se pida.
  - **Turnos libres.** Salen del horario semanal del negocio, en bloques de 30 minutos, para los próximos 14 días y con al menos 60 minutos de anticipación, calculados en hora de Chile (verano e invierno). `GET /pymes/:id/agenda` es público y devuelve solo `activa`, la duración y los horarios libres, sin datos de quién reservó. Una ficha con información pública responde 404.
  - **Pedir hora** (`POST /citas`, solo tutores):
    - Desde el perfil del negocio (Explorar y el directorio), el tutor elige día, hora, mascota y motivo.
    - Sin sesión, la tarjeta invita a crear una cuenta.
    - Rechazos: mascota ajena (403), negocio sin agenda (422), más de 3 horas activas con el mismo negocio (422) y un turno tomado o fuera del horario (409).
    - Un índice único en la base impide que dos solicitudes tomen el mismo turno, y la ruta bloquea el negocio mientras revisa.
    - Límite en `src/shared/limites.ts`: 10 solicitudes por cliente y hora.
    - El dueño del negocio recibe un correo.
  - **Mis citas** (tutor, `GET /citas`): próximas, anteriores y canceladas, con el estado, el motivo del rechazo y «Cancelar hora». `#citas` abre esta vista (o la agenda, en un negocio).
  - **Agenda del negocio** (`GET /pymes/:id/citas`), en «Clientes» para el dueño y el equipo con Mensajes, y en «Atención» para el personal clínico:
    - Pestañas «Por confirmar», «Confirmadas» e «Historial», agrupadas por día.
    - Muestra la mascota, su especie, el nombre del tutor y el motivo; nunca su correo ni su teléfono.
    - «Confirmar» (`POST /citas/:id/confirmar`), «Rechazar» con un motivo obligatorio (`…/rechazar`) y «Cancelar» con un motivo opcional (`…/cancelar`, que también usa el tutor). Cada cambio avisa por correo al otro lado.
    - Si la agenda está apagada, la vista lo dice y lleva al perfil.
  - **Migración 019**: columna `pymes.agenda_activa`, tabla `citas` con RLS (se borra con la mascota, el tutor o el negocio) y el tipo de correo `cita`.
  - **Privacidad**: la descarga de datos del tutor incluye sus citas, y la supresión de la cuenta las borra.
  - Demo: la Clínica Veterinaria Sur tiene la agenda activa.
- Motivo: fase 4 de las herramientas del clínico, pedida por el usuario.
- Pendiente: aplicar las migraciones 015 a 019 en la base real y en la de demo antes de fusionar. Sin la 019, `GET /pymes` falla en el API real. En esta sesión no hay archivos `.env` con las conexiones, así que no se aplicaron.
- Verificación ejecutada:
  - `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `npm test` 72 de 72 y `git diff --check` correcto.
  - `directory-hours.test.mjs` suma los turnos libres: hora de Chile en verano e invierno, anticipación, turnos ocupados y un horario sin días abiertos.
  - La paridad suma un guion de agenda en ambos backends: la agenda activa, apagada, de una tienda, de una ficha pública y de un negocio inexistente; las reservas sin sesión, de otro rol, con datos inválidos, en un negocio inexistente o sin agenda, con una mascota ajena y fuera del horario; el turno repetido (409) y la cuarta hora (422); quién ve las citas (tutor, otro tutor, dueño, clínico, jefe de otro local); confirmar, rechazar y cancelar con sus permisos y repeticiones; volver a pedir un turno liberado; los correos y la descarga de datos. Los turnos dependen de la hora en que corre cada backend, así que la agenda se compara por forma.
  - Edge sobre la build de Pages, a 1366 y 390 px en claro y oscuro: el tutor pide dos horas desde el perfil público (y ve el error sin motivo); la veterinaria confirma una y rechaza la otra (con el error sin motivo); el clínico ve el historial; el tutor ve «Mis citas» y cancela; llegan los cuatro correos; la tarjeta sin sesión y la reserva dentro del modal del directorio. Sin errores de JavaScript ni desbordamiento horizontal.

## 2026-12-11

### Foto de perfil para tutores en la cuenta y el muro

- Fecha: 2026-12-11.
- Rama: `arman/fotos-de-perfil`.
- Archivos agregados: `backend/db/migrations/020_foto_perfil_tutor.sql` (las migraciones 016 a 019 están en ramas clínicas pendientes de integrar).
- Archivos modificados: `backend/api/cuentas.ts`, `backend/api/imagenes.ts`, `backend/api/muro.ts`, `backend/api/privacidad.ts`, `backend/api/paridad.test.mjs`, `backend/db/seed.mjs`, `src/App.tsx`, `src/mock/db.ts`, `src/mock/server.ts`, `src/mock/suite.ts`, `src/modules/auth/account-settings.tsx`, `src/modules/community/community.tsx`, `src/modules/tutor/tutor.tsx`, `src/shared/api.ts`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: la migración agrega `usuarios.foto_url` opcional y reutiliza la tabla `imagenes`; solo el tutor puede asignar o quitar una foto suya desde Configuración → Perfil con el recortador existente. La foto aparece en el Inicio, menú, barra superior, editor del muro y junto a publicaciones y comentarios, incluso los anteriores; las cuentas sin foto conservan sus iniciales. Al cambiarla o quitarla se libera la imagen anterior si nadie más la usa. La supresión limpia la referencia y la descarga de datos incluye la foto. El mock replica las rutas y reglas; su clave pasa a `petsuite-mock-db-v11`.
- Motivo: identificar visualmente a cada tutor en su cuenta y en la comunidad, sin crear otra tabla de archivos ni alterar cuentas existentes.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` (64/64, incluido el guion de paridad de foto y muro) y `git diff --check`. No se revisó la interfaz en el navegador a 390/1366 px ni en claro/oscuro en esta sesión.
- Pendiente antes de fusionar: aplicar la migración 020 en la base real; comprobar también el estado de la 015 y coordinar la integración de las migraciones clínicas 016 a 019. No hay archivo `.env.production.local` disponible en esta sesión, por lo que no se modificó la base real.

### Confirmación antes de cambiar la foto de perfil

- Fecha: 2026-12-11.
- Rama: `arman/fotos-de-perfil`.
- Archivos modificados: `src/modules/auth/account-settings.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: después del recorte, la foto del tutor queda en vista previa sin subir ni modificar la cuenta. «Confirmar foto» la sube y la asigna; «Cancelar» conserva la anterior. Quitarla también requiere «Confirmar eliminación». Un fallo al guardar permite reintentar sin volver a subir el mismo archivo.
- Motivo: permitir revisar y confirmar el resultado antes de que se refleje en la cuenta y en el muro.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` (64/64) y `git diff --check`. No se revisó la interfaz en el navegador a 390/1366 px ni en claro/oscuro en esta sesión.

### La foto de perfil usa «Guardar cambios»

- Fecha: 2026-12-11.
- Rama: `arman/fotos-de-perfil`.
- Archivos modificados: `src/modules/auth/account-settings.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: agregar, cambiar y quitar la foto del tutor se confirma con el botón «Guardar cambios» del formulario de Perfil, igual que el nombre y la comuna. El recorte deja una vista previa sin subir la foto; cancelar la selección conserva la foto anterior. Se quitaron los botones independientes de confirmación y el texto explicativo a la derecha de la foto. Si falla el guardado después de subir la imagen, el reintento conserva su identificador.
- Motivo: unificar la confirmación de los cambios del perfil en la acción principal indicada por el usuario.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` (64/64) y `git diff --check`. No se revisó en navegador a 390/1366 px ni en claro/oscuro en esta sesión.

### Vista previa de la foto sin texto adicional

- Fecha: 2026-12-11.
- Rama: `arman/fotos-de-perfil`.
- Archivos modificados: `src/modules/auth/account-settings.tsx`, `src/styles/design-pro.css` y `AGENTS.md`.
- Cambio realizado: se quitaron los textos «Foto lista para guardar» y «La foto se quitará al guardar» de la vista previa de la foto del tutor. La selección se sigue confirmando con «Guardar cambios».
- Motivo: evitar texto redundante junto a la foto, como pidió el usuario.
- Verificación ejecutada: `npx tsc -b`, `npm run build -- --base=/mockap-petsuite/`, `npm test` y `git diff --check`. No se revisó en el navegador en esta sesión.

### Migraciones 015 y 020 aplicadas en la base real

- Fecha: 2026-12-11.
- Rama: `patricioampuero/migraciones-015-020-base-real`.
- Archivos modificados: `Agents.md`. La base real se cambió con las migraciones que ya estaban en `main`; no se modificó código.
- Cambio realizado:
  - Se aplicaron la 015 (moderación ampliada) y la 020 (foto de perfil del tutor) con `node --env-file=.env.production.local backend/db/migrate.mjs`.
  - Las dos entradas anteriores las dejaron pendientes, pero sus ramas se fusionaron sin aplicarlas. Mientras tanto, la versión publicada usaba columnas que no existían: `usuarios.foto_url`, las columnas `oculto_en` y las nuevas columnas de `reportes`.
  - Las restricciones de `reportes` que reemplaza la 015 tenían los nombres esperados, y el único reporte que había cumple la restricción nueva.
- Motivo: la foto de perfil y la moderación fallaban en la versión real.
- Verificación ejecutada:
  - Antes, con una transacción de solo lectura, la base real tenía 14 migraciones (hasta la 014) y ninguna de las columnas nuevas. Después tiene 16 y todas las columnas nuevas. `reportes` tiene la restricción `reportes_un_objeto`, y una segunda ejecución respondió «La base ya está al día».
  - En `https://www.petsuite.space`, `/healthz` responde `"base":"ok"`, y `GET /pymes`, `/ongs`, `/adopciones` y `/comunas` responden 200.
  - No se revisó la interfaz con sesión.
- Pendiente:
  - La base de la demo sigue pausada en Supabase («tenant/user not found»), así que no recibió la 015 ni la 020. La demo de GitHub Pages no se ve afectada, porque usa el mock.
  - Las migraciones clínicas 016 a 019 siguen en las ramas `efrax2/perfil-clinico-*`. Hay que aplicarlas en la base real antes de fusionar esas ramas.

## 2026-12-15

### Pruebas en la CI, dependencias e informes de incidentes

- Fecha: 2026-12-15.
- Rama: `efrax2/ci-pruebas-dependencias-incidentes`, creada desde `origin/main`.
- Archivos agregados:
  - CI: `.github/workflows/calidad.yml`, `.github/scripts/pruebas-ci.mjs` y `.github/dependabot.yml`.
  - Documentación: `docs/calidad/README.md`, `docs/incidentes/README.md`, `docs/incidentes/plantilla.md` y seis informes en `docs/incidentes/`.
- Archivos modificados: `.github/workflows/discord-notifications.yml`, `.github/scripts/notify-discord.mjs`, `package.json` (script `test:cobertura`), `package-lock.json` y `Agents.md`.
- Cambio realizado:
  - **Workflow Calidad.** En cada PR hacia `main`, en cada cambio en `main` y a mano. Tiene dos trabajos:
    - Tipos y pruebas: `npx tsc -b` y `npm run test:cobertura`. Este comando comprueba que cada `*.test.mjs` esté en `npm test` y que la lista no nombre archivos que ya no existen. Luego corre las pruebas con la cobertura de Node y falla si baja de 90 % de líneas, 85 % de ramas o 90 % de funciones. El reporte queda como artefacto `cobertura`.
    - Dependencias: `npm audit --omit=dev --audit-level=high`.
    - Si falla en `main`, Discord lo avisa con su propio mensaje.
  - Hasta ahora ninguna CI ejecutaba `npm test`: Pages solo compilaba.
  - **Dependabot.** Abre los lunes un PR con los parches y versiones menores de npm, y uno por cada versión mayor. Las GitHub Actions se revisan una vez al mes. Sus ramas (`dependabot/…`) ya cumplen el formato de ramas.
  - **Vulnerabilidades corregidas** con `npm audit fix`. Había tres altas en dependencias de producción: Zod 4.6.5, que podía agotar la memoria al validar colecciones muy grandes, y dos de Vite 7.3.6 en el servidor de desarrollo. Quedan Zod 4.6.7, Vite 7.3.8 y `source-map-js` 1.3.0 (interna de Vite). No cambió `package.json`.
  - **`docs/calidad/README.md`**: qué asegura cada tipo de prueba, qué mide la cobertura (el API, el mock y la lógica en `.ts`; no las pantallas), los umbrales, la política de dependencias con plazos y la tabla de dependencias de producción.
  - **`docs/incidentes/`**: niveles de severidad, cuándo escribir un informe, los 5 porqués, la plantilla y la notificación según la Ley 21.719. Seis informes reconstruidos desde esta bitácora y Git:
    - el merge `d91b94b` sin compilar;
    - la semana de trabajo en `main` sin la base;
    - el stash olvidado;
    - `DATABASE_URL` vacía en Vercel;
    - las migraciones aplicadas después de publicar (007 y 008), que sigue abierto;
    - la base de la demo pausada, que también sigue abierto.
  - **Reglas nuevas** en `Agents.md`: Calidad en verde para fusionar; anotar cada dependencia de producción nueva; la descripción del PR dice qué migraciones necesita; y la sección «Incidentes».
- Motivo: el usuario pidió llevar las pruebas a la CI con cobertura, revisar las dependencias y documentar el análisis de causa raíz de los incidentes.
- Pendiente:
  - Marcar los dos trabajos de Calidad como obligatorios en **Settings → Branches → main** y activar **Dependabot security updates**. Requiere permisos de administración del repositorio.
  - Las acciones abiertas de los informes: validar las variables al arrancar, que `/healthz` compare las migraciones con la base y decidir qué hacer con la base de la demo.
- Verificación ejecutada:
  - `npx tsc -b` sin errores y `npm run build -- --base=/mockap-petsuite/` correcto.
  - `npm run test:cobertura`: 19 archivos listados, 64 de 64 pruebas, 97,4 % de líneas, 89,7 % de ramas y 95,8 % de funciones.
  - Al quitar un archivo de `npm test`, el comando lo nombra y termina con error.
  - `npm audit --omit=dev --audit-level=high`: 0 vulnerabilidades.
  - El mensaje de Discord para Calidad se probó con un evento simulado.
  - `git diff --check` correcto.
  - El workflow y Dependabot no se ejecutaron en GitHub: lo harán al publicar la rama.
  - En la primera corrida de cobertura, en este computador, fallaron 3 guiones de paridad: a la base de prueba le faltaba la columna `usuarios.foto_url` (migración 020). No se repitió en cuatro corridas más (la paridad sola, con y sin cobertura, y la suite completa, con y sin cobertura), y la causa no se encontró. Si vuelve a pasar en la CI, corresponde un informe de incidente.


### Integraci?n de las cuatro fases del perfil cl?nico en una rama

- Fecha: 2026-12-15.
- Rama: `efrax2/fusion-perfil-clinico-branch`, creada desde `origin/main` y publicada. Contiene `efrax2/perfil-clinico-publico`, `...-herramientas`, `...-certificados` y `...-agenda`; la ?ltima ya inclu?a las tres anteriores.
- Archivos modificados: `Agents.md`, `package.json`, `src/App.tsx` y `src/mock/db.ts` para resolver los conflictos de fusi?n; el resto de los 51 archivos cambi? como parte de las cuatro fases ya documentadas.
- Cambio realizado: se unificaron las cuatro ramas del perfil cl?nico (atenci?n y equipo visible, recordatorios y plantillas, certificados con QR y adjuntos, agenda de citas) en una sola rama lista para PR. Los conflictos se resolvieron conservando el men? y la foto de perfil de `main`, las pruebas de cobertura de la CI, las importaciones de las vistas de agenda y la clave del mock `petsuite-mock-db-v14`.
- Motivo: el usuario pidi? fusionar las ramas de perfil cl?nico en `main`. No se fusion? en `main` porque falta aplicar las migraciones 016 a 019 en la base real y no hay `gh` para abrir el PR desde esta sesi?n; la rama publicada queda lista para revisi?n.
- Verificaci?n ejecutada: `npx tsc -b` sin errores, `npm run build -- --base=/mockap-petsuite/` correcto, `git diff --check origin/main...HEAD` correcto y `node --test` en lotes: 73 pruebas (las 63 anteriores m?s 2 de l?gica cl?nica y 8 nuevos pasos de paridad), todas correctas. La ejecuci?n completa de `npm test` est? en curso.
- Pendiente: aplicar las migraciones 016 a 019 en la base real antes de fusionar en `main` (`node --env-file=.env.production.local backend/db/migrate.mjs`), abrir el PR y fusionarlo. Sin la 019, `GET /pymes` falla en el API real.
