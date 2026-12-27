# Offline y PWA (primera fase): etapas

Plan aprobado: 2026-12-05

Plan del 2026-12-05. Leer primero `spec.md` (diseño) y `planning/requirements.md` (decisiones). Cada etapa se mergea por separado (salvo la 2a y la 2b, que van juntas) y deja la app funcionando. Las referencias "4.x", "10.x", "11.x" son secciones de `spec.md`. Todas las rutas son desde la raíz del repo. Rama: `feature/offline-compliance`.

Reglas de este trabajo (además de `agent-os/standards/feature-pipeline.md`):
- Una etapa por vez (comparten `messages/*.json`, `private-shell.tsx` y `package.json`). Orden de merge: 1, 2a, 2b, 3, 4, 5, 6, 7, 8. **La 2a y la 2b se mergean y se despliegan juntas** (mismo merge, o el mismo día antes de desplegar): la 2a guarda HTML privado y su limpieza al cerrar sesión (watcher y `CLEAR_DOCS`) es de la 2b. La etapa 1 conviene mergearla junto con la 2a. La etapa 6 puede ir antes que la 5 (no depende de ella), siempre una por vez.
- Imports con `@/`; **IndexedDB, cachés y service worker no son Prisma**: las funciones de IndexedDB van en `features/offline/data/*.data.ts` (igual que `pending-orders-queue.data.ts`). Prisma solo en `*.data.ts` del servidor. Acciones con `actionWrapper`, Yup, componentes globales de `agent-os/refactor-log.md` (sección 2).
- **Antes de usar una API de Next, leer su guía en `node_modules/next/dist/docs/`** (para este trabajo: `01-app/02-guides/progressive-web-apps.md`, `01-app/02-guides/offline-support.md`, `01-app/03-api-reference/03-file-conventions/01-metadata/manifest.md`, `04-functions/generate-viewport.md`). `experimental.useOffline` **no se activa** (10.1).
- **No tocar** `createPosOrderAction`, `create-order-transaction.service.ts`, `create-pos-order.service.ts`, `PosOrderResult`, ni nada que escriba órdenes, pagos o reembolsos (5.1). Ni `next.config.ts`, `vercel.json`, `prisma/`, ni agregar dependencias (10.2, 10.6).
- No se edita `features/products/utils/is-stock-tracked.ts` ni `build-product-where.ts` (solo se importan).
- Nunca correr un `*.integration.test.ts` ni `bun run test` sin lista de archivos (regla del pipeline). Los `*.dbtest.ts` los corre `feature-tester` con `test:db` si la base local está arriba; si no, `BLOQUEADO`.
- **Probar el service worker siempre con `bun run build` + `bun start`** (nunca con `bun dev`: no registra el service worker, 4.5). Chrome → DevTools → Application → Service Workers / Cache Storage / IndexedDB; Network → "Offline".
- **Zonas de Arturo** (sección 11.2): avisarle antes de mergear las etapas 1, 2a, 2b, 5, 6 y 7 (tocan `proxy.ts`, `private-shell.tsx`, encabezado, menú de usuario, `package.json`, mensajes y los cierres de sesión).

---

## Etapa 1. Manifest e instalación

Estado: hecha (2026-12-05, 1d5de5aa3) con un pendiente conocido: la prueba manual repetida NO confirmó la corrección de la captura temprana de `beforeinstallprompt` (tras desinstalar, el ítem "Instalar la app" no reaparece y `window.__lanzateInstallPrompt` da `undefined`). Horacio decidió seguir. Retomar: revisar en navegador si el `<script>` captor sale en el HTML de `/es/dashboard` y si el evento llega (ver `reviews/stage-1-manual-1.md`).

**Depende de:** nada. **Avisar a:** Arturo (`proxy.ts`, `(private)/layout.tsx`, menú de usuario, mensajes).

**Objetivo:** que la app se pueda instalar (celular y escritorio) con ícono, nombre y color, con botón de instalar y las instrucciones para iPhone, sin tocar la tienda pública.

**Tareas**
- [x] `scripts/generate-pwa-icons.ts` (con `@resvg/resvg-js`, ya instalado): genera `public/pwa/icon-192.png`, `icon-512.png` y `icon-maskable-512.png` (logo al 80 % dentro de un fondo del color de marca) a partir de `public/brand/lanzate-icon-*.svg` (elegir la variante que se lea sobre fondo claro y oscuro). Correrlo una vez y **commitear los PNG**. Script `icons:pwa` en `package.json`.
- [x] `app/manifest.webmanifest/route.ts`: `GET` que devuelve el manifest (10.3) con `Content-Type: application/manifest+json`: `id: '/'`, `name: 'Lanzate'`, `short_name: 'Lanzate'`, `start_url: '/dashboard'`, `scope: '/'`, `display: 'standalone'`, `orientation: 'any'`, `theme_color` y `background_color` en hex (convertir `--brand` y `--background` de `app/globals.css:91,95` y dejar el cálculo en un comentario), íconos 192/512 `any` y 512 `maskable`. Sin texto de interfaz traducible. Verificar en el primer `bun run build` que esta ruta no choca por nombre con la convención de metadata de Next; si choca, usar `app/pwa/manifest/route.ts` con `metadata.manifest = '/pwa/manifest'` y ajustar la exclusión del `matcher` (spec 10.3).
- [x] `proxy.ts` (`matcher`, `:160-165`): agregar `sw\\.js` y `manifest\\.webmanifest` a la exclusión. No tocar nada más.
- [x] `app/[locale]/(private)/layout.tsx`: `metadata.manifest = '/manifest.webmanifest'`, `metadata.appleWebApp = { capable: true, title: 'Lanzate', statusBarStyle: 'default' }` y `export const viewport` con `themeColor` (solo este layout; **no** `app/layout.tsx`). Conservar `robots` actual.
- [x] `features/offline/utils/detect-install-platform.ts` (pura): `detectInstallPlatform({ userAgent, platform, maxTouchPoints, isStandalone })` → `'ios' | 'chromium' | 'other'` y `isInstalled`.
- [x] `features/offline/hooks/use-install-prompt.ts`: guarda `beforeinstallprompt`, expone `{ canPromptInstall, promptInstall, platform, isInstalled }`, escucha `appinstalled` (4.11).
- [x] `features/offline/components/install-app-button.tsx` y `ios-install-instructions-dialog.tsx` (6.1: `Dialog responsive="drawer-mobile"`, `Item` por paso, `ActionButton action="close"`). El botón no se muestra si está instalada, ni en Firefox de escritorio ni sin evento ni sin ser iOS.
- [x] `features/layout/components/user-avatar-menu.tsx`: ítem "Instalar la app" (`DropDrawerItem`) después de "Repetir el recorrido". No tocar `handleLogout` (es de la etapa 5).
- [x] `messages/es.json` y `messages/en.json`: `offline.install.*` (6.3).

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos. La app anda igual. El código fuente de la tienda pública (`/es/s/<sub>`) **no** tiene `<link rel="manifest">`. Esta etapa **no promete uso sin conexión**: sin service worker, la app instalada abre sin red con la pantalla del navegador; lo resuelve la 2a (conviene mergearlas juntas).

**Tests de la etapa** (los escribe `feature-tester`)
- `__tests__/features/offline/detect-install-platform.test.ts`: iPhone Safari, iPad en modo escritorio (`MacIntel` con `maxTouchPoints > 1`), Chrome Android, Edge escritorio, Firefox escritorio, standalone.
- `__tests__/features/offline/manifest-route.test.ts`: forma del manifest (nombre, `start_url`, `scope`, `display`, hex válidos, íconos 192 y 512 `any` y uno `maskable`, que cada `src` exista en `public/`).
- `__tests__/features/offline/proxy-matcher.test.ts`: el `matcher` de `proxy.ts`, convertido a `RegExp`, no captura `/sw.js` ni `/manifest.webmanifest` y sigue capturando `/es/dashboard`, `/es/login` y `/es/s/tienda`.
- `__tests__/features/offline/install-app-button.test.tsx` (con `__tests__/helpers/render-with-intl.tsx`): oculto si instalada; llama `prompt()` con evento; en iOS abre el diálogo con los tres pasos.
- Siguen pasando: tests de `features/layout` que montan el menú de usuario (si los hay) y los de `__tests__/features/auth` del proxy.

**Prueba manual** (la hace el usuario)
1. `bun run build && bun start`, Chrome (escritorio). Entrar a `/es/dashboard`. DevTools → Application → Manifest: sin errores, ícono 192 y 512 visibles.
2. Menú de usuario → "Instalar la app": instala y abre en ventana propia con el nombre y el ícono. (Si el botón no aparece sin service worker, anotarlo: lo resuelve la etapa 2a. La app instalada todavía no abre sin red.)
3. Chrome Android (o emulación): lo mismo, el ícono queda en la pantalla de inicio.
4. iPhone, Safari: menú de usuario → "Instalar la app" abre las instrucciones con los 3 pasos y el aviso de que la app instalada empieza sin sesión; seguir los pasos y comprobar que se agrega.
5. Abrir una tienda pública (`/es/s/<subdominio>` y el subdominio real): ver código fuente, no hay `rel="manifest"`; no ofrece instalar.

---

## Etapa 2a. Service worker, build y registro

Estado: hecha (2026-12-05, c18300ab1; prueba manual aprobada por Horacio, tests: 147 del worker + 18 de tarjeta). No se despliega sola: va junto con la 2b. Antes de desplegar: Build Command de Vercel vacío o `bun run build`.

**Depende de:** etapa 1 (conviene mergearlas juntas). **No se despliega sola: se mergea y despliega junto con la 2b** (guarda HTML privado; la limpieza al cerrar sesión es de la 2b). **Avisar a:** Arturo (`package.json`, `.gitignore`, `private-shell.tsx`; `proxy.ts` ya avisado). Probar en la primera vista previa de Vercel que `/sw.js` responde 200 (4.4).

**Objetivo:** que `/dashboard` y `operations`, ya visitados con conexión, se abran en frío sin conexión, con un service worker propio generado en el build y registrado desde el área privada.

**Tareas**
- [x] `features/offline/constants/offline.constants.ts`: nombres de cachés, tiempo de espera (6 s), lista de rutas permitidas (`/dashboard`, `/stores/<sub>/operations`; el comentario dice que la etapa 4 suma `/new-sale`), `PRECACHE_MAX_FILE_BYTES`, topes (5 tiendas para `PRECACHE_DOCS`), `SW_UPDATE_CHECK_INTERVAL_MS` (1 h).
- [x] `features/offline/types/service-worker.types.ts`: mensajes `SET_OWNER`, `PRECACHE_DOCS`, `CLEAR_DOCS`, `GET_STATUS`, `GET_SERVE_INFO` y sus respuestas (4.3).
- [x] `features/offline/utils/sw-routing.ts` (puro): `classifyRequest`, `documentCacheKey`, `pickCachedDocument`, `isCacheableDocumentResponse` (descarta `redirected`, `opaqueredirect`, estado 0 y distinto de 200), `offlineFallbackPath` (4.3).
- [x] `features/offline/utils/build-precache-manifest.ts` (puro): filtra y codifica la lista de `.next/static` (4.4).
- [x] `features/offline/sw/sw-handlers.ts`: `handleFetch`, `handleMessage`, `handleInstall`, `handleActivate` con las dependencias inyectadas (`caches`, `fetch`, reloj, `clients`) para poder probarlos con falsos. Tipos locales mínimos, **sin** la librería `webworker` (no se cambia `tsconfig`). Reglas de 4.3: network-first con `fetch(event.request)` (la `opaqueredirect` se devuelve tal cual y no se guarda), `cache.put` con la cabecera `x-lanzate-saved-at` y `match(..., { ignoreVary: true })`, anotación de `GET_SERVE_INFO` con **una entrada por cliente** `meta/serve/<resultingClientId>` en `lanzate-meta-v1` (sin mapa; poda al pasar de 10) escrita con `event.waitUntil` antes de entregar la navegación; **generación de `docs`** (`docsGeneration`: `CLEAR_DOCS` y `SET_OWNER` con otro dueño la suben; `PRECACHE_DOCS` y las navegaciones network-first la capturan al empezar y la comparan tras cada `await` y antes de cada `cache.put`, descartando lo viejo); `CLEAR_DOCS` borra también todas las `meta/serve/*`. Si no hay documento guardado ni pantalla `/offline` (todavía no existe en esta etapa), devuelve `Response.error()`.
- [x] `features/offline/sw/service-worker.ts`: solo conecta los `addEventListener` a los manejadores y lee `__BUILD_ID__` y `__PRECACHE_MANIFEST__`.
- [x] `scripts/build-service-worker.ts` y `package.json` (`build`, `build:sw`): lee `.next/BUILD_ID` y `.next/static`, arma la lista y compila con `Bun.build` a `public/sw.js` (4.4). `.gitignore`: `/public/sw.js`.
- [x] `features/offline/utils/register-service-worker.ts`: registro en producción con `{ scope: '/', updateViaCache: 'none' }`; en desarrollo, desregistra y borra cachés `lanzate-*` (4.5, paso 1). Suma la búsqueda de versión nueva: `registration.update()` cada `SW_UPDATE_CHECK_INTERVAL_MS` (1 h) y al volver el foco si pasó más de ese intervalo, solo con conexión, errores ignorados; la decisión de "toca buscar" va en una función pura (`shouldCheckForServiceWorkerUpdate(now, lastCheck, online)`) con test.
- [x] `features/offline/components/offline-bootstrap.tsx`: registra el service worker, manda `SET_OWNER { ownerId, locale }` con `getQueueOwnerId()` y, con conexión, `PRECACHE_DOCS` de `/<idioma>/dashboard` y `/<idioma>/stores/<sub>/operations` de las tiendas propias, **hasta 5** (la lista de tiendas sale de `getUserStoresAction`, ya existente; la etapa 3 la cambia por `getOfflineSessionAction`).
- [x] `features/layout/components/private-shell.tsx`: montar `<OfflineBootstrap />` dentro de `TooltipProvider` (sin cambiar ningún gate).

**Criterio de terminado:** `bun run build` termina y deja `public/sw.js` con la lista; la etapa **no se despliega sin la 2b**; `bunx tsc --noEmit` y `bun lint` sin errores nuevos; en desarrollo (`bun dev`) la app anda igual y no deja service worker; una página no guardada sin red muestra el error del navegador como hoy (la pantalla "sin conexión" llega en la 2b).

**Tests de la etapa** (los escribe `feature-tester`)
- `__tests__/features/offline/sw-routing.test.ts`: `classifyRequest` (navegación permitida, otra ruta privada, `/_next/static`, imagen, POST de acción, `RSC: 1`, `/api/*`, `/auth/*`, login, tienda pública `/es/s/x`, `/sw.js`); `pickCachedDocument` (idioma pedido, sin prefijo con idioma del dueño, otro idioma, nada); `isCacheableDocumentResponse` (200 HTML sí; redirección, `opaqueredirect`, estado 0, 404, JSON, login bajo ruta privada no).
- `__tests__/features/offline/build-precache-manifest.test.ts`: excluye `.map` y archivos de más de 1,5 MB, codifica segmentos con corchetes y espacios, prefijo `/_next/static/`, orden estable.
- `__tests__/features/offline/sw-handlers.test.ts` (con `caches`, `fetch` y `clients` falsos): network-first con tiempo de espera (la red vence, se sirve el guardado y la petición sigue); **navegación con `redirect: 'manual'` que devuelve una `opaqueredirect`: se entrega tal cual y no se guarda; la URL de `PRECACHE_DOCS` redirigida no se guarda**; lectura con `ignoreVary`; `GET_SERVE_INFO` dice `fromCache: true` solo cuando se sirvió el guardado; `SET_OWNER` con otro dueño vacía `docs`; `CLEAR_DOCS`; **`GET_SERVE_INFO`: la anotación ya es visible cuando se entrega la navegación (`waitUntil`) y sigue ahí tras reiniciar el worker; dos navegaciones concurrentes dejan dos entradas (sin pérdida) y al pasar de 10 se poda; precarga en vuelo y `CLEAR_DOCS`: lo que vuelve después no se guarda; navegación network-first en vuelo y `CLEAR_DOCS`: tampoco**; el POST y el RSC no se interceptan; un archivo de la precarga que falla no cancela la instalación; `activate` conserva la compilación actual y la anterior.
- `__tests__/features/offline/register-service-worker.test.ts`: `shouldCheckForServiceWorkerUpdate` (sin conexión no; antes de 1 h no; pasada 1 h con conexión sí; primera vez sí).
- Siguen pasando: todos los tests existentes de `layout` y `auth`.

**Prueba manual** (la hace el usuario)
1. `bun run build && bun start`. Iniciar sesión, abrir `/es/dashboard` y `/es/stores/<sub>/operations`. DevTools → Application → Service Workers: `sw.js` activo; Cache Storage: `lanzate-static-<id>` con cientos de archivos y `lanzate-docs-v1` con las páginas.
2. Network → Offline. Recargar `/es/dashboard`: abre con lo último. Lo mismo con `operations`. Abrir desde cero la app instalada: abre en `/dashboard`. Una página no guardada muestra el error del navegador (es lo esperado hasta la 2b).
3. Entrar a la tienda pública: Network → la columna "Size" no dice "(ServiceWorker)" para el HTML de sus páginas (los archivos estáticos y las imágenes del mismo origen sí pueden decirlo: excepción documentada, 4.3).
4. Con la sesión vencida (borrar la cookie de sesión) y conexión, abrir `/dashboard` sin idioma: va al login sin error de consola del service worker.
5. Detener `bun start`, levantar `bun dev` en el mismo puerto y abrir la app: el service worker desaparece y las cachés `lanzate-*` se borran.
6. En la primera vista previa de Vercel: `/sw.js` responde 200 con el `BUILD_ID` de ese despliegue.

---

## Etapa 2b. Pantalla "sin conexión", watcher y limpieza

Estado: hecha (2026-12-05, 62d8b904c; prueba manual aprobada por Horacio salvo el paso 10, POS offline, que no se puede probar hasta la etapa 4). Junto con la 2a se fusiona y despliega: Build Command de Vercel vacío o `bun run build`, y avisar a Arturo antes.

**Depende de:** etapa 2a. **Se mergea y despliega junto con la 2a.** **Avisar a:** Arturo (`public-shell.tsx`, mensajes).

**Arrastrado de la 2a (prueba manual, `reviews/stage-2a-manual-1.md`):** el fallback del worker para la raíz de una tienda quedó hecho en la 2b; la precarga de la página de inicio del empleado **pasa a la etapa 3** (decidido al implementar).

**Objetivo:** que una página no guardada muestre la pantalla "sin conexión", que lo guardado se borre al cerrar sesión (red de seguridad mínima) y que la pantalla guardada se hidrate sin red sin romperse.

**Tareas**
- [x] `app/[locale]/(offline)/offline/page.tsx` y `features/offline/components/offline-page-content.tsx`: pantalla "sin conexión" (6.1: `EmptyState`, `Button` "Reintentar", enlaces a lo que sí está guardado según `GET_STATUS`). `generateMetadata` con `offline.page.title`. Debe poder verse sin sesión.
- [x] `features/offline/components/offline-bootstrap.tsx`: sumar `/<idioma>/offline` a `PRECACHE_DOCS`; el service worker ya cae a esa ruta (`offlineFallbackPath`).
- [x] `features/offline/services/clear-offline-data.ts` (versión mínima de esta etapa): `CLEAR_DOCS` al service worker. **`clearOfflineData()` sin parámetros es `keepQueue: true` por defecto** (la etapa 3 le suma IndexedDB y `localStorage`; la 5, el resto).
- [x] `features/offline/components/offline-session-watcher.tsx`: red de seguridad: al montar, si no hay cookie de sesión de Supabase, `clearOfflineData()` (4.8), que manda `CLEAR_DOCS` **sin condición** (es idempotente; el watcher no puede saber si el service worker tiene un dueño, porque `GET_STATUS` no lo devuelve). Se monta en `features/layout/components/public-shell.tsx` (login y landing, **no** en la tienda pública). **La limpieza al cerrar sesión depende de este watcher, no de los caminos de cierre** (se cablean en la etapa 5): funciona porque el cierre navega a una pantalla de `public-shell`. Dejarlo escrito en un comentario.
- [x] **Auditoría de hidratación sin red:** listar las Server Actions que corren al montar `PrivateShell` (campanita, asistente de IA, onboarding, tema/idioma si las hay, etc.) y los dos inicios (`dashboard` y `operations`). Para cada una: que el rechazo se capture y falle en silencio, y que ninguna se espere en render para decidir qué mostrar. Corregir lo que rompa (cambio mínimo en el componente, con su test) y **anotar la lista y lo corregido en el informe de la etapa**. Sin esto, `error.tsx` reemplaza la pantalla guardada.
- [x] `features/layout/components/public-shell.tsx`: montar el watcher.
- [x] `messages/es.json` y `messages/en.json`: `offline.page.*`.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; una página no guardada sin red muestra "sin conexión"; **la pantalla guardada (`/dashboard` y `operations`) se mantiene hidratada y sin error durante 30 s sin red**; cerrar sesión deja `lanzate-docs-v1` vacío.

**Tests de la etapa** (los escribe `feature-tester`)
- `__tests__/features/offline/offline-page-content.test.tsx`: textos en es y en; enlaces solo si el documento está guardado.
- `__tests__/features/offline/offline-session-watcher.test.tsx`: sin cookie → limpia (manda `CLEAR_DOCS` sin consultar nada); con cookie → no hace nada.
- `__tests__/features/offline/clear-offline-data.test.ts` (versión mínima): sin parámetros equivale a `keepQueue: true`; manda `CLEAR_DOCS`; un paso que falla no frena el resto.
- Un test por cada componente del shell corregido en la auditoría: la acción rechaza → no tira ni muestra error.
- Siguen pasando: todos los tests existentes de `layout` y `auth`.

**Prueba manual**
1. Con la 2a ya probada: Network → Offline; tocar un enlace a una pantalla no guardada (por ejemplo Productos): aparece "sin conexión" con "Reintentar".
2. Volver a Online y "Reintentar": carga normal.
3. Offline, recargar `/es/dashboard` y dejarla 30 s: sigue mostrando la pantalla guardada, sin pantalla de error, sin errores rojos en la consola que rompan la pantalla.
4. Cerrar sesión (con conexión): Cache Storage → `lanzate-docs-v1` vacío (lo hace el watcher al llegar al login).

---

## Etapa 3. Almacenamiento y precarga

Estado: hecha (2026-12-05; 3a: 8008ab6c0, 3b: 2500fd1b5; prueba manual del 3b aprobada por Horacio en el navegador). Pendientes: ejecutar `get-pos-offline-catalog.dbtest.ts` con una base descartable (`bun run test:db get-pos-offline-catalog`) antes de fusionar; decidir si se agrega `fake-indexeddb` como dependencia de desarrollo; la página de inicio del empleado se precarga y sirve en la etapa 4. Avisar a Arturo: `find-user-pos-stores.data.ts` (ownerId) y `get-queue-owner-id.ts`.

**Depende de:** etapa 2b. **Avisar a:** Arturo (si hace falta el campo de dueño en `findUserPosStoresData`, 4.1). Se implementa y se revisa en **dos bloques con commit propio**: 3a (servidor, 1 jornada) y 3b (aparato, 3 jornadas); la estimación es de 4 jornadas.

**Objetivo:** que tras iniciar sesión el aparato guarde la sesión, las tiendas, sucursales, ajustes, medios de pago, top productos y el catálogo buscable, sin que nada de la pantalla cambie todavía; y que `getQueueOwnerId` sepa quién es la persona aunque el token haya vencido sin red.

**Tareas 3a: servidor**
- [x] `features/offline/types/offline-storage.types.ts` (3.2): `OfflineSessionRecord`, `OfflineStoreAccess`, `OfflineSnapshotRecord`, `OFFLINE_KEYS`, `OfflineCatalogProduct`, `OFFLINE_SNAPSHOT_SCHEMA`.
- [x] `features/offline/services/get-offline-session.service.ts` y `features/offline/actions/get-offline-session.action.ts` (4.1). Si `findUserPosStoresData` no distingue dueño de empleado, agregar el campo al `select` sin cambiar a los otros llamadores.
- [x] `features/sales/types/pos-offline-catalog.types.ts`, `schemas/pos-offline-catalog.schema.ts`, `data/get-pos-offline-catalog.data.ts`, `services/get-pos-offline-catalog.service.ts`, `actions/get-pos-offline-catalog.action.ts` (4.2). El `select` **no** incluye `cost`. Exportar de `features/sales/actions/index.ts` solo si el resto de las acciones del POS se exporta ahí.

**Tareas 3b: aparato**
- [x] `features/offline/data/offline-storage.data.ts`: abre `lanzate_offline` (versión 1; almacenes `meta`, `kv`, `catalog` con índice `byStore`), funciones `getRecord`, `putRecord`, `deleteRecord`, `deleteDatabase`; todo en `try/catch` que no tira (un fallo devuelve `null`/`false` y se registra con `console.warn`).
- [x] `features/offline/data/offline-snapshots.data.ts`: `saveSnapshot`, `readSnapshot` (ignora `schema` distinto y dueño distinto), `saveCatalogPage`, `readCatalogByStore`, `clearStoreSnapshots(storeId)`, `clearSnapshotsIfOtherOwner(ownerId)`.
- [x] `features/offline/utils/is-snapshot-usable.ts` (`isSnapshotUsable(record, ownerId, schema)`) y `utils/select-snapshots-to-delete.ts` (`selectSnapshotsToDelete(records, ownerId)`), puras; `readSnapshot` y `clearSnapshotsIfOtherOwner` las usan. Interfaz `OfflineStorage` (`features/offline/types/offline-storage-port.types.ts`) con la implementación de IndexedDB, y `__tests__/helpers/create-memory-offline-storage.ts` con una en memoria (sin `fake-indexeddb`).
- [x] `features/offline/utils/offline-lifecycle.ts` (época, no bandera; spec 4.5): `captureOfflineEpoch()`, `isEpochCurrent(epoch)`, `markOfflineClosing()` (sube la época y manda `closing` por `BroadcastChannel`), `markOfflineClosed()` (sube la época otra vez y manda `closing-done`), `isOfflineClosing()` (entre los dos incrementos, vence a los `OFFLINE_CLOSING_TIMEOUT_MS` (10 s); solo impide **arrancar** una precarga, no cancela las que están en vuelo) y `resetOfflineClosing()`. Las otras pestañas escuchan los dos mensajes. `offline-storage.data.ts` cierra su conexión en `onversionchange`.
- [x] `features/offline/utils/normalize-search-text.ts` (pura) y `utils/build-catalog-record.ts` (pura: del producto del servidor al `OfflineCatalogProduct`, con `searchText`).
- [x] `features/offline/utils/read-supabase-auth-cookie.ts` (lee la cookie `sb-*-auth-token*`, con fragmentos `.0`, `.1` y el prefijo `base64-` que escribe `@supabase/ssr`, y devuelve su `user.id`) y `utils/resolve-local-owner-id.ts` (`decideLocalOwnerId({ sessionUserId, timedOut, networkError, onLine, cookieUserId, recordOwnerId })` pura + la función que lee Supabase, cookie y registro; 4.7). `getSession` con tope de 3 s (`OWNER_SESSION_TIMEOUT_MS`); "sin conexión" incluye `onLine` falso, tope vencido y error de red reintentable (`unreachable`); el dueño del registro solo se hereda si coincide con el `user.id` de la cookie. `features/sales/utils/get-queue-owner-id.ts:12-19`: delega en `resolveLocalOwnerId` (mismo nombre y firma; los **7 archivos llamadores** no cambian).
- [x] `features/offline/utils/should-run-preload.ts` (pura): 6 h, dueño distinto, tiendas o idioma distintos, `saveData`/2g para el catálogo.
- [x] `features/offline/services/run-offline-preload.ts` (4.6): sesión, `PRECACHE_DOCS`, por tienda arranque + medios por sucursal + top productos + catálogo paginado; escribe `preload:status`; Web Lock `lanzate-offline-preload`. Recibe el almacenamiento (`OfflineStorage`) y las acciones **inyectados** (para probarlo con falsos); captura la época al empezar y la compara con `isEpochCurrent` **después de cada `await` y antes de cada escritura**; no arranca si `isOfflineClosing()`.
- [x] `features/offline/services/clear-offline-data.ts`: `markOfflineClosing()` primero, y al terminar `markOfflineClosed()`; suma `deleteDatabase('lanzate_offline')` (una sola solicitud que espera su `success` hasta `DELETE_DATABASE_TIMEOUT_MS` = 5 s aunque quede `blocked`; si vence, el paso falla y lo reintenta `OfflineSessionWatcher` en la próxima visita pública) y las claves `pos:*` de `localStorage`; **nunca** `lanzate_pos` con `keepQueue` (4.8; sin parámetros es `keepQueue: true`). Con `utils/list-clear-targets.ts` (pura).
- [x] `features/offline/components/offline-bootstrap.tsx`: `clearSnapshotsIfOtherOwner`, escribe `session`, dispara la precarga (con `online` / `navigator.onLine`; el hook de conectividad llega en la etapa 7), pide `navigator.storage.persist()` una vez; (opcional y redundante: limpiar `isOfflineClosing()` al arrancar con un dueño nuevo, ya cubierto por `closing-done` y el vencimiento); reemplaza la lista de tiendas de la etapa 2a por `getOfflineSessionAction`.
- [x] (Arrastrado de la 2b) Precargar el HTML de la página de inicio del empleado (`/<idioma>/stores/<sub>` o la que lleve a su inicio) con la lista de `getOfflineSessionAction`; hoy `OfflineBootstrap` solo guarda `operations` de las tiendas propias. **Parcial (revisión 3b, vuelta 1):** la precarga ya pide `/<idioma>/stores/<sub>` para el empleado, pero el worker la descarta (`isAllowedDocumentPath` no la admite, `PRECACHE_DOCS` la salta) y no la sirve sin red. Decisión: el arreglo del worker pasa a la etapa 4 (sin red el empleado entra por `/dashboard` y `/new-sale`); hasta entonces `listPreloadDocuments` puede dejar de pedirla.
- [x] `features/offline/constants/offline.constants.ts`: `OFFLINE_DB_NAME`, `PRELOAD_MIN_INTERVAL_MS`, `OFFLINE_MAX_PRELOAD_STORES`, `CATALOG_PAGE_SIZE`, `OFFLINE_CLOSING_TIMEOUT_MS = 10_000` (vencimiento de `isOfflineClosing()`).

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; tras iniciar sesión con conexión, IndexedDB `lanzate_offline` tiene la sesión, las claves del POS y el catálogo completo de cada tienda con acceso; `lanzate_pos` (la cola) no cambió; el POS se ve y anda exactamente igual.

**Tests de la etapa**
- `__tests__/features/offline/get-offline-session.service.test.ts` (servicios de tiendas y acceso falsos): solo tiendas con acceso, `canSell` según `resolvePosStoreAccess`, tope de 5 para la lista de precarga, `role`.
- `__tests__/features/sales/get-pos-offline-catalog.action.test.ts` (patrón de `search-pos-products.action.test.ts`): sin sesión, sin `can_create_orders` (empleado) rechaza; valida el esquema (límite 50 a 500); el resultado no tiene la propiedad `cost`.
- `__tests__/features/sales/get-pos-offline-catalog.service.test.ts`: `Decimal` a número, `label`, stock por sucursal sumado, `nextCursor`.
- `__tests__/features/sales/get-pos-offline-catalog.dbtest.ts` (`*.dbtest.ts`, lo corre `test:db`): tres páginas sobre una tienda con productos activos, archivados y borrados (solo vienen los vendibles, igual que `searchPosProductsData`), sucursal cerrada sin stock, sin fuga de otra tienda.
- `__tests__/features/offline/read-supabase-auth-cookie.test.ts`: cookie entera, en fragmentos `.0` y `.1` (reensamblados en orden), con prefijo `base64-`, sin prefijo, cookie corrupta o sin `user.id` → `null`, otras cookies ignoradas.
- `__tests__/features/offline/offline-lifecycle.test.ts`: la época sube con `markOfflineClosing` y otra vez con `markOfflineClosed`; una época capturada antes deja de ser actual; mensajes `closing` y `closing-done` entre dos instancias (`BroadcastChannel` falso) suben la época de la otra; `isOfflineClosing()` vence a los `OFFLINE_CLOSING_TIMEOUT_MS` (10 s, con reloj falso); `closing-done` lo limpia.
- `__tests__/features/offline/resolve-local-owner-id.test.ts`: matriz de `decideLocalOwnerId` (sesión válida; sin sesión, sin red, con cookie y registro; sin cookie; con red; **tope de 3 s vencido; error de red reintentable (`unreachable`); cookie de otra cuenta que no coincide con el registro**).
- `__tests__/features/offline/is-snapshot-usable.test.ts` y `select-snapshots-to-delete.test.ts`: dueño distinto, `schema` distinto, lo de otro usuario se borra y lo propio no.
- `__tests__/features/offline/catalog-memory.test.ts` y `run-offline-preload.test.ts` (con `createMemoryOfflineStorage` y acciones falsas): guarda por tienda; salta la tienda con error de acceso y borra su catálogo; no baja el catálogo con `saveData`; **precarga en curso y después "cerrando": se corta y no escribe; "la acción vuelve después de terminado el cierre" (la acción falsa resuelve cuando ya pasaron `markOfflineClosing` y `markOfflineClosed`): no escribe y no recrea el almacenamiento**; dueño distinto no mezcla datos.
- `__tests__/features/offline/clear-offline-data.test.ts` (extender): orden `markOfflineClosing` → `CLEAR_DOCS` → borrado → `markOfflineClosed`; reintento ante `blocked`; con `keepQueue` nunca toca `lanzate_pos`.
- `__tests__/features/offline/should-run-preload.test.ts`, `normalize-search-text.test.ts`, `build-catalog-record.test.ts`, `list-clear-targets.test.ts`.
- Siguen pasando: `offline-queue-rules.test.ts`, `offline-cash-shift-queue.test.ts`, `plan-offline-sync.test.ts`, `pos-startup-context.test.tsx`.

**Prueba manual**
1. `bun run build && bun start`. Iniciar sesión con un dueño con una tienda de varios productos. DevTools → Application → IndexedDB → `lanzate_offline`: `meta/session`, `kv` con `pos:stores`, `pos:storeData:<id>`, `pos:methods:<id>:<sucursal>`, `pos:top:<id>`, `preload:status`, y `catalog` con tantos registros como productos activos.
2. `lanzate_pos` no cambió (misma cantidad de ventas pendientes que antes).
3. Recargar con conexión a los pocos minutos: no vuelve a bajar el catálogo (Network: sin pedidos de acciones de catálogo).
4. Entrar con un empleado con `can_create_orders`: guarda el catálogo de su tienda. Entrar con un empleado sin ese permiso: no guarda catálogo de esa tienda.
5. (Larga, opcional) Dejar el aparato sin red más de una hora con la pestaña abierta, vender en efectivo: la venta queda en la cola con el `userId` real (no `unknown`).

---

## Etapa 4. POS en frío

Estado: hecha (2026-12-06, 7c0398178; prueba manual aprobada por Horacio, incluida la corrección de UI del cobro). Tests: 762 en 40 archivos de la etapa más 53 de la corrección de UI. Pendientes: el hallazgo menor del tester sobre la reconexión sin tiendas elegibles (decisión del spec, anotado); medir el arranque de `/new-sale` con conexión contra antes (ahora pasa por el worker); `useIsOnline` se unifica con `useConnectivity` en la etapa 7. Avisar a Arturo: `mp-dynamic-qr-block.tsx` (marketplace) y mensajes.

**Depende de:** etapa 3. **Avisar a:** Horacio (es su zona: `pos-startup-context.tsx`, `pos-page-content.tsx`, hooks de búsqueda y código de barras) y a Arturo (mensajes).

**Objetivo:** que `/new-sale` abra desde cero sin conexión, con tiendas, sucursales, ajustes, medios de pago, top productos y **búsqueda** salidos del aparato, y permita vender y operar turnos de caja con la cola de siempre.

**Tareas**
- [x] (Arrastrado de la 2b y la 3b) Inicio del empleado sin red: que el worker guarde y sirva `/<idioma>/stores/<sub>` para quien no es dueño (hoy `ALLOWED_DOCUMENT_PATTERNS` no lo admite y `PRECACHE_DOCS` lo salta). Cuidar que el dueño siga cayendo en `operations` (`storeHomeToOperationsPath`) y que una redirección no se guarde.
- [x] `features/offline/constants/offline.constants.ts`: agregar `/new-sale` a la lista de rutas permitidas; `run-offline-preload.ts` suma `/<idioma>/new-sale` a los documentos.
- [x] `features/offline/utils/decide-pos-data-source.ts` (pura, 4.6).
- [x] `features/offline/utils/search-offline-catalog.ts` y `utils/find-offline-variant-by-barcode.ts` (puras) + `features/offline/data/catalog-memory.ts` (lee `readCatalogByStore` una vez y la guarda en memoria por tienda; se invalida al guardar un catálogo nuevo).
- [x] `features/sales/types/pos-startup.types.ts`: `PosStartupStatus` suma `'empty'`; el estado de datos suma `source: 'server' | 'snapshot'` y `savedAt`.
- [x] `features/sales/context/pos-startup-context.tsx` (`:89-162`, `:238-263`): arranque, cambio de tienda y `refreshCheckoutData` con `decidePosDataSource`; escritura "al pasar" de cada respuesta buena (captura la época antes de llamar a la acción y la compara antes de guardar); nunca usa lo guardado si el servidor **respondió** con error (4.6).
- [x] `features/sales/hooks/use-pos-product-search.ts` (`:33-46`): si la acción rechaza, `searchOfflineCatalog` y marca los resultados como guardados.
- [x] `features/sales/hooks/use-pos-barcode-handler.ts` (`:76`): si rechaza, `findOfflineVariantByBarcode`; si no está, el aviso de hoy.
- [x] `features/sales/hooks/use-pos-top-products.ts` (`:27-42`): si rechaza y no hay nada mostrado, `pos:top:<storeId>`.
- [x] `features/offline/components/saved-data-banner.tsx` (`ListBanner variant="warning"`, "Datos guardados · actualizado hace X", `formatTimeAgo`) y `features/offline/components/pos-no-saved-data-state.tsx` (`EmptyState`).
- [x] `features/sales/components/pos-page-content.tsx`: mostrar la franja cuando alguna parte viene del aparato y el estado `empty`. No cambiar el cableado de la cola (es la etapa 7).
- [x] Auditar que ningún chequeo local de stock bloquee una venta sin conexión (por ejemplo la verificación por ítem de `pos-page-content.tsx` y `getPosStockAvailabilityAction`): al fallar la acción no se marca `outOfStock`. Anotar el resultado en el informe de la etapa.
- [x] Auditar `PosPaymentMethodsProvider` sin red: con la lista guardada el cobro muestra los medios habilitados de la sucursal; los medios que necesitan conexión (QR/link de Mercado Pago) no pueden confirmarse y se explica (reutilizar el texto del estado `offline` si existe, si no, `offline.pos.usingSaved`).
- [x] `messages/es.json` y `messages/en.json`: `offline.pos.*`, `offline.saved.*`.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos. Con conexión el POS se comporta **exactamente igual** (mismos pedidos al abrir: M1 de `2026-12-01-pos-new-sale-fast-load` no empeora). Sin conexión y con datos guardados, el POS abre en frío, busca, escanea, cobra a la cola y opera turnos.

**Tests de la etapa**
- `__tests__/features/offline/decide-pos-data-source.test.ts`: `ok` → servidor; `no-response` con guardado del mismo dueño → guardado; con dueño distinto → vacío; sin guardado → vacío; **`refused` nunca cae al guardado**.
- `__tests__/features/offline/search-offline-catalog.test.ts`: sin tildes y sin mayúsculas, coincidencia por nombre, SKU y código, exacto primero, orden `createdAt desc`, tope de 20, consulta vacía, stock de la sucursal elegida y suma sin sucursal, formato compatible con `mapPosSearchResults`.
- `__tests__/features/offline/find-offline-variant-by-barcode.test.ts`.
- `__tests__/features/sales/pos-startup-context.offline.test.tsx` (con `__tests__/helpers/pos-startup-fixtures.ts`): la acción rechaza + guardado → `ready` con `source: 'snapshot'`; rechaza sin guardado → `empty`; responde con error → `error` como hoy; con respuesta buena escribe el guardado; **si la época cambió mientras la acción estaba en vuelo, no escribe**.
- `__tests__/features/sales/use-pos-product-search.offline.test.tsx` y `use-pos-barcode-handler.offline.test.tsx`.
- `__tests__/features/offline/saved-data-banner.test.tsx` y `pos-no-saved-data-state.test.tsx` (es/en, "actualizado hace X").
- Siguen pasando: `pos-startup-context.test.tsx`, `pos-payment-methods-context.test.tsx`, `pos-payment-methods-real-startup.test.tsx`, `use-pos-top-products.test.tsx`, `get-pos-startup.action.test.ts`, `search-pos-products.action.test.ts`, `offline-queue-rules.test.ts`, `offline-cash-shift-queue.test.ts`, `offline-cash-shift-components.test.tsx`, `offline-order-sync-sale-event.test.tsx`.

**Prueba manual**
1. `bun run build && bun start`. Iniciar sesión, abrir `/es/new-sale` con conexión, esperar un minuto (precarga). Network → Offline.
2. **Recargar `/es/new-sale`**: abre con la tienda, la sucursal, el top de productos y la franja "Datos guardados · actualizado hace…".
3. Buscar un producto por nombre (con tilde y sin ella), por SKU y por código de barras (teclear el código): aparecen. Agregar al carrito: los totales se muestran estimados.
4. Cobrar en efectivo: "venta guardada para subir"; el carrito se limpia; la barra ámbar de la cola dice 1.
5. Con una tienda en modo de cajas con turno, abrir y cerrar un turno sin conexión (operaciones a la cola) y vender con el turno abierto.
6. Cerrar el navegador por completo, volver a abrir offline la app instalada: `/dashboard` abre; ir a `/new-sale` desde el menú de usuario y el POS abre en frío.
7. Volver a Online: la franja desaparece sin recargar, la venta sube sola y aparece en "Últimas ventas".
8. Aparato nuevo (perfil de Chrome vacío) sin red nunca: `/es/new-sale` muestra "sin conexión" con "conectate una vez". Con la página guardada pero sin precarga (cortar la red a mitad): el POS dice "Todavía no hay datos guardados".
9. Un empleado sin `can_create_orders` no ve el catálogo de esa tienda sin red (no se guardó).

---

## Etapa 5. Cierre de sesión y permisos

Estado: **probada a mano en Chrome 159 (Windows, `localhost`) el 2026-12-11**: pasaron el aviso con pendientes (también sin red), el cierre sin pendientes, el cambio de cuenta con y sin cierre, la sesión vencida, la cuenta eliminada y la revalidación de accesos; no se pudo provocar la carrera de cierre del paso 12 ni probar el internet "falso" del router (resultado paso a paso en `reviews/manual-qa-checklist.md` y `audits/offline-pwa.md` sección 9). Antes: lista para QA manual (tests vuelta 2 pasan; ver reviews/stage-5-tests-2.md; antes: en revisión; implementada en ec7e56766, 0d37006aa y 792932603; vuelta 2: CON OBSERVACIONES, `reviews/stage-5-code-review-2.md`; vuelta 3 de 2026-12-08: CON OBSERVACIONES, ver `reviews/stage-5-code-review-3.md`: la promesa en vuelo del bootstrap no tiene tope de tiempo y un pedido colgado bloquea focus, visibilitychange y online). Corrección de la vuelta 2 hecha: tope de 5 min solo para focus y visibilitychange (el evento `online` lo ignora y solo un resultado `answered` lo activa), recuento de la cola justo antes de `keepQueue: false`, diálogo también sin red con pendientes, `cancelLogout` ignorado mientras corre el cierre, aviso de sesión vencida una vez por montaje, promesa en vuelo compartida entre focus y visibilitychange. Diferido a la etapa 8 por decisión del usuario: borrar la URL de la tienda perdida en la caché `docs` (hallazgo 3, `DELETE_DOCS`). Falta: avisar a Arturo (archivos de auth y perfil). Hechas: fila en `refactor-log` y sección 15 en `agent-os/legal/06`.

**Depende de:** etapa 3 (puede ir antes que la 4 si el cierre con borrado urge, pero el criterio de "conservar la cola" se prueba mejor con el POS en frío). **Avisar a:** Arturo (cuatro archivos de auth y perfil).

- [x] (Arrastrado de la 3b, M9) `pending-orders-queue.data.ts` y `pending-cash-shift-operations.data.ts` abren `lanzate_pos` sin `onversionchange`: agregar `db.close()` en ese evento antes de usar `clearOfflineData({ keepQueue: false })`, o el borrado quedará `blocked` mientras otra pestaña tenga el POS abierto.

**Objetivo:** que cerrar sesión avise de lo pendiente y conserve solo la cola (o borre todo si no hay), que cambiar de usuario en el aparato no deje datos del anterior y que los permisos se revaliden al volver la red.

**Tareas**
- [x] `features/offline/utils/plan-offline-logout.ts` (pura, 4.8): `planOfflineLogout({ pendingCount, online })`, con `online` = solo `navigator.onLine` (en esta etapa no existe `useConnectivity` ni `unreachable`; no depender de la etapa 7).
- [x] `features/offline/utils/list-supabase-auth-storage-keys.ts` (pura: de los nombres de cookies y de las claves de `localStorage`, cuáles son de auth de Supabase: `sb-*-auth-token*` con fragmentos y `-code-verifier`) y `features/offline/utils/local-sign-out.ts`: `supabase.auth.stopAutoRefresh()` **antes de borrar**, borra esas cookies con `path=/` (sin `domain`, como se crearon: `lib/supabase/proxy.ts:44-48`, `lib/supabase/client.ts`) y las claves de `localStorage`. **No usar `signOut({ scope: 'local' })` sin red**: `GoTrueClient._signOut` (`@supabase/auth-js` 2.89, `:2145-2175`) devuelve el error de red antes de `_removeSession()` (spec 4.8 y 10.4).
- [x] `features/offline/hooks/use-offline-safe-logout.ts`: cuenta la cola (ventas y operaciones de caja de todos los dueños), abre el diálogo si hay, llama `handleLogoutAction` **con tope de 5 s** (`LOGOUT_REQUEST_TIMEOUT_MS`, en `offline.constants.ts`, `Promise.race`); si `navigator.onLine` es falso, si la acción rechaza o si vence el tope (error de red = `no-response`, igual que `use-offline-order-sync.ts:119-130`), usa `localSignOut`; si la acción **devuelve** `hasError` (error del servidor) no borra nada y muestra el toast de hoy; después `clearOfflineData({ keepQueue })`. En el camino de cierre local termina con `window.location.assign(LAYOUT_HOME_ROUTE)` (recarga completa) en lugar de `router.push`.
- [x] `features/offline/components/offline-logout-dialog.tsx` (`ConfirmDialog` global, 6.1).
- [x] `features/layout/components/user-avatar-menu.tsx` (`:66-71`), `features/dashboard/components/logout-button.tsx` (`:27-40`) y `features/auth/components/store-continue-actions.tsx` (`:28-37`): usan el hook. El `router.push` posterior queda como está salvo en el camino de cierre local (recarga completa).
- [x] `features/profile/components/danger-zone-container.tsx` (`:63-70`) y `features/auth/components/AccountRemovedHandler.tsx` (`:35-41`): llaman `clearOfflineData({ keepQueue: false })` (también borra la cola: esas ventas ya no se pueden subir) después de `signOut`.
- [x] `features/offline/services/revalidate-offline-access.ts` + `utils/diff-offline-access.ts` (pura, 4.7): llama `getOfflineSessionAction` y borra los datos de las tiendas con acceso perdido, dispara la precarga con tiendas nuevas, avisa con toast (`offline.session.accessLost`); `NOT_AUTHENTICATED` solo muestra el aviso (toast `offline.session.expired`) sin borrar nada: **el estado `needsLogin` no existe todavía** (vive en `OfflineQueueProvider`, etapa 7).
- [x] `features/offline/components/offline-bootstrap.tsx`: llama `revalidateOfflineAccess` al volver la red o el foco (máximo cada 5 min).
- [x] Verificar que `clearSnapshotsIfOtherOwner` y `SET_OWNER` cubren el cambio de usuario sin pasar por el cierre (sesión vencida y otra cuenta entra).
- [x] `messages/es.json` y `messages/en.json`: `offline.logout.*`, `offline.session.*`.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los cinco caminos que terminan una sesión limpian lo guardado; la cola sobrevive al cierre con pendientes.

**Tests de la etapa**
- `__tests__/features/offline/plan-offline-logout.test.ts`: con pendientes → confirmar y conservar la cola; sin pendientes → directo y borrar todo; sin red → cierre local.
- `__tests__/features/offline/list-supabase-auth-storage-keys.test.ts` y `local-sign-out.test.ts`: con `signOut` que devuelve error de red, el camino manual borra las cookies `sb-*-auth-token*` (con `.0`, `.1`) con `path=/` (la cookie de prueba creada con `path=/` desaparece) y las claves de `localStorage`, y no toca otras; llama `stopAutoRefresh()` antes de borrar.
- `__tests__/features/offline/diff-offline-access.test.ts`: tienda que desaparece, tienda que pasa a `canSell: false`, tienda nueva, sin cambios.
- `__tests__/features/offline/offline-logout-dialog.test.tsx` y `use-offline-safe-logout.test.tsx`: no cierra si se cancela; si `handleLogoutAction` devuelve `hasError` no borra; **la acción no responde (promesa que nunca resuelve, reloj falso a 5 s) → cierre local; la acción rechaza → cierre local; `navigator.onLine` falso → cierre local sin llamar a la acción; el camino local termina con recarga completa**; el aviso cuenta todo lo que queda en el aparato, también lo de otros usuarios.
- `__tests__/features/offline/clear-offline-data.test.ts` (completar la de la etapa 3): sin parámetros es `keepQueue: true` y nunca toca `lanzate_pos`; con `keepQueue: false` (cuenta eliminada) también borra la cola; un paso que falla no frena los demás; **precarga en curso y después cierre de sesión: `lanzate_offline` no se vuelve a crear, ni cuando la acción vuelve antes ni cuando vuelve después de terminado el cierre**.
- Siguen pasando: tests de `__tests__/features/auth` y de perfil/cuenta eliminada.

**Prueba manual**
1. Con una venta pendiente (hecha sin conexión y sin subir): cerrar sesión desde el menú: aparece el aviso con la cantidad; "Cancelar" no cierra; "Cerrar sesión igual" cierra. Application → IndexedDB: `lanzate_offline` no existe y `lanzate_pos` conserva la venta; `lanzate-docs-v1` vacío; sin claves `pos:` en `localStorage`.
2. Entrar con **otra** cuenta en el mismo aparato: la venta de la primera no se ve, el panel dice "1 venta de otro usuario esperando"; no se sube. Volver a entrar con la primera cuenta: sube sola.
3. Sin pendientes: cerrar sesión no muestra aviso y se borra todo.
4. Sin red: cerrar sesión funciona (cierre local manual) y borra igual; la página se recarga completa. Comprobar en Application → Cookies y Local Storage que no queda ninguna clave `sb-*-auth-token*`, y que recargar con conexión pide iniciar sesión.
5. Con una tienda y un empleado: quitarle `can_create_orders` desde otra sesión, volver a la red en el aparato del empleado: aparece "Perdiste acceso a «X»" y su catálogo desaparece del aparato.
6. Eliminar cuenta (cuenta de prueba): se borra todo, también la cola.
7. Wifi sin salida (por ejemplo, Network → "Slow 3G" con bloqueo de `/_next/*` y de las acciones, o desconectar el router dejando la wifi): cerrar sesión no queda girando; a los 5 s cierra de forma local y borra igual.

---

## Etapa 6. Inicios en solo lectura

Estado: hecha (2026-12-08, 24ff7f4f3; prueba manual aprobada por Horacio tras una vuelta de corrección: franja con `Item` industrial, un solo tooltip en "Crear tienda", con red la franja se queda con "Ya hay conexión" y "Actualizar"). Fuera del plan: la renovación al volver el foco pasa a la fase 2. Avisar a Arturo: `private-shell.tsx`, `create-store-button.tsx`, `branch-edit-button.tsx`, `edit-store-images-button.tsx`, `stale-shifts-card.tsx` y mensajes. Pendientes ajenos: 3 tests de `stores/` fallan de antes (`branch-payment-methods*`, `store-basic-info-messages`).

**Depende de:** etapas 2a, 2b, 3 y 4 (usa `saved-data-banner.tsx` de la 4). **Avisar a:** Arturo (`private-shell.tsx`, `new-store-card.tsx`, mensajes).

**Objetivo:** que los dos inicios guardados digan cuándo se actualizaron, que no ofrezcan acciones que necesitan red y que si falta algo se vea "todavía no hay datos guardados, conectate una vez".

**Tareas**
- [x] `features/offline/components/offline-freshness-stamp.tsx` (cliente, sin props): al hidratar pregunta una vez al service worker `GET_SERVE_INFO` (`utils/read-serve-info.ts`) y expone en un contexto `isDocumentFromCache` y `savedAt`. **No compara relojes** (un reloj del aparato adelantado mostraría la franja con conexión; spec 6.2). Sin service worker o sin respuesta: no es copia.
- [x] `features/layout/components/private-shell.tsx`: montar `<OfflineFreshnessStamp />` (sin tocar gates).
- [ ] **DEJADA AFUERA (decisión del implementador, 2026-12-08; pasa a la fase 2):** Opcional (fase 2 si el tiempo aprieta; se puede sacar sin romper ningún requisito):** `features/offline/components/offline-bootstrap.tsx`: al volver el foco con conexión y más de 30 min desde que se guardó cada página, `PRECACHE_DOCS` otra vez (spec 4.5, paso 5). Lo no opcional de esta tarea (hecho): la franja ofrece "Actualizar" (recarga) cuando hay conexión. Motivo de dejarla afuera: suma una consulta a `GET_STATUS` por cada foco y una escritura de `PRECACHE_DOCS` fuera de la precarga con su cierre ordenado (época, 6 h), y el bootstrap ya tiene tres caminos de concurrencia (focus, visibilitychange, online); no entra sin riesgo.
- [x] `features/offline/components/saved-data-banner.tsx` (de la etapa 4): variante para las páginas guardadas ("Estás viendo una copia guardada · actualizado hace X · Solo lectura"). Se monta en `app/[locale]/(private)/dashboard/page.tsx` y `.../operations/(home)/page.tsx` (solo agregar el componente; no cambiar el resto).
- [x] Auditar los dos inicios: `grep` de acciones de servidor en los componentes cliente que usan (`StaleShiftsHomeCard`, `AdminPanelSection`, `BranchSetupChecklist`, `DashboardModeToggle`, `DashboardQuickTips`, `MpReauthAlertBanner`, `NewStoreCard`, `OperationsOnboardingAutoStart`). Cada botón que escriba: deshabilitado sin conexión con tooltip `offline.saved.needsConnection` (`Button tooltip`). `features/stores/components/new-store-card.tsx` es el primero conocido. Anotar la lista en el informe de la etapa. **Lista hecha (2026-12-08):** botones que escriben y se deshabilitan sin conexión con tooltip `offline.saved.needsConnection`: "Crear tienda" (`create-store-button.tsx`, usado por `NewStoreCard` y `FirstStoreCta` vía `CreateStoreButtonGate`), "Editar sucursal" (`branch-edit-button.tsx`, checklist y aviso de medios de pago de `BranchSetupChecklist`), subir logo y portada (`edit-store-images-button.tsx`, clona el disparador que llega del servidor) y "Cerrar turno" (`stale-shifts-card.tsx`, bajo `StaleShiftsHomeCard`). Sin escritura (solo enlaces o estado local): `AdminPanelSection`, `MpReauthAlertBanner`, `DashboardModeToggle`, `DashboardQuickTips`, `OperationsOnboardingAutoStart`, tarjetas de tienda. Fuera de la lista y sin tocar: el chat de Lanzatito de `StoresGrid` (ya falla en silencio sin red, etapa 2b).
- [x] `features/offline/components/offline-page-content.tsx`: si el documento pedido no está guardado, el mensaje "Todavía no hay datos guardados. Conectate una vez…" (`offline.page.noDataYet`) en lugar del genérico.
- [x] `messages/es.json` y `messages/en.json`: ajustar `offline.saved.*` y `offline.page.*`.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; con conexión los inicios se ven igual (la franja no aparece); sin conexión muestran la franja con la antigüedad y los botones que escriben no se pueden usar.

**Tests de la etapa**
- `__tests__/features/offline/read-serve-info.test.ts` y `offline-freshness-stamp.test.tsx`: `fromCache: true` → copia con su `savedAt`; `false` → sin franja; sin service worker → sin franja; **reloj del aparato adelantado (con conexión): nunca muestra la franja**; el "hace X" sale de `savedAt`.
- (Opcional, junto con la tarea de renovación al volver el foco) `__tests__/features/offline/offline-bootstrap.focus-refresh.test.tsx`: con conexión y páginas de más de 30 min, vuelve a pedir `PRECACHE_DOCS`; con menos, no.
- `__tests__/features/offline/saved-data-banner.test.tsx` (extender): variante de páginas guardadas, es y en, "actualizado hace X".
- `__tests__/features/dashboard/new-store-card.offline.test.tsx`: deshabilitada sin conexión, con tooltip.
- Siguen pasando: `__tests__/features/dashboard/*`, `__tests__/features/stores/*` de los componentes tocados.

**Prueba manual**
1. Con conexión: `/es/dashboard` y `operations` se ven como siempre, sin franja.
2. Con las dos páginas ya visitadas: Offline y recargar cada una: aparece la franja "copia guardada · actualizado hace…" con la hora correcta (comparar con la última vez que se abrió con red); la tarjeta "Crear tienda" está deshabilitada con tooltip.
3. Perfil de Chrome nuevo, sin red, abrir `/es/dashboard`: "Todavía no hay datos guardados. Conectate una vez".
4. Volver a Online y recargar: la franja desaparece y el dato es nuevo.
5. Con conexión, adelantar el reloj del aparato 10 minutos y recargar `/es/dashboard`: **no** aparece la franja de copia guardada.

---

## Etapa 7. Indicador global y estados

Estado: **probada a mano en Chrome 159 (Windows, `localhost`) el 2026-12-11**: indicador y panel en todos sus estados, ventas y turnos que suben solos desde cualquier pantalla, conectividad ("Hay red, pero no llegamos al servidor", tope de 8 s, una comprobación cada 20 s) y varias pestañas sin duplicados. Hallazgos en `branch-plan.md` filas 21 a 26 (la 21 y la 22 ya arregladas, sin commitear la verificación final). Sin probar: venta rechazada en pantalla, modo avión real, celular y CPU/batería. Antes: lista para QA manual (commiteada el 2026-12-08, código 60cb0c550; la prueba manual de Horacio sigue PENDIENTE, 23 pasos en reviews/stage-7-tests-1.md; sin ella no pasa a hecha) (tests vuelta 1 pasan, ver reviews/stage-7-tests-1.md; los fallos de `use-my-cash-shift-seed`, `order-detail-fulfillment`, `balance-*`, `supplier-payment-surfaces`, `order-permission-gating` y `refund-cancelled-order` son de antes de la etapa; antes: en tests; implementada 2026-12-08, sin commit; revisión 2 LISTO el 2026-12-08, ver reviews/stage-7-code-review-2.md). Revisión 1 (2026-12-08): CON OBSERVACIONES, ver reviews/stage-7-code-review-1.md (2 importantes: ping con `navigator.onLine` viejo y escrituras tardías de `recentSynced` tras cerrar sesión). Corregida el mismo día: hallazgos 1, 2 y 4, y tope del ping a 8 s por decisión de Horacio (hallazgo 3: `unreachable` sigue bloqueando); 5, 6 y 7 sin cambios. Notas del implementador: `useIsOnline` ahora delega en `useConnectivity` (mismo nombre, sus 3 usos no cambian); `OfflineBootstrap` escucha la transición a `online` de `useConnectivity` en lugar del evento `online` suelto (rompe 10 tests de `offline-bootstrap*.test.tsx`, que mandan ese evento); `private-shell.test.tsx` necesita mockear los dos proveedores nuevos; los tests de `pos-page-content-*` que mockean `use-offline-order-sync` ya no lo usan (siguen pasando, la cola sale vacía del contexto por defecto). Se agregó fuera del plan: `pos-offline-queue-list.tsx` (la lista del cajón del POS, extraída para que la compartan el cajón y el panel global), `derive-offline-readiness.ts` + `use-offline-readiness.ts` ("Listo para trabajar sin conexión"), `use-offline-status.ts`, y los eventos `OFFLINE_REFRESH_*` para el botón "Actualizar" del panel (fuerza la precarga).

**Depende de:** etapas 3 y 4 (usa la cola y la precarga; el orden respecto de la 5 y la 6 es libre, pero **nunca simultáneo**: comparten `messages/*.json`, `private-shell.tsx` y `package.json`). **Avisar a:** Horacio (`pos-page-content.tsx` y el hook de sincronización, que es su zona) y Arturo (`private-shell.tsx`, `private-header-nav.tsx`, mensajes). **Decisión del usuario ✅ D1** (2026-12-05): fuera del POS se sube todo lo del usuario logueado, `OUTSIDE_POS_STORE_SCOPE = 'any'` (spec 4.9 y 10.10).

**Objetivo:** que haya un indicador visible en toda la app con el estado de lo hecho sin conexión (pendiente / sincronizado / rechazado), que la cola suba desde cualquier pantalla y que el POS y el indicador compartan una sola sincronización.

**Tareas**
- [x] `app/api/health/route.ts` (`GET` y `HEAD`, 204, `Cache-Control: no-store`, sin base de datos) y `features/offline/providers/connectivity-provider.tsx` + `hooks/use-connectivity.ts` (4.10); `utils/decide-connectivity.ts` (pura). Al hacerlo, que `features/offline/hooks/use-is-online.ts` (etapa 4, solo `navigator.onLine` + eventos) delegue en `useConnectivity` o se reemplace su único uso (`checkout-single-step.tsx`), para no tener dos señales de conectividad.
- [x] `features/offline/providers/offline-queue-provider.tsx` y `hooks/use-offline-queue.ts`: mover la instancia de `useOfflineOrderSync` (`features/sales/hooks/use-offline-order-sync.ts:93`) a este proveedor (4.9); el hook gana `storeScope`, `needsLogin`, `lastSyncedAt` y `recentSynced` sin cambiar sus reglas de reintento ni de orden. **Cómo recibe la tienda elegida:** el contexto del proveedor expone `setActiveStoreId(storeId | null)`; con una tienda activa llama al hook con `storeScope: 'selected'` y esa tienda; sin ella usa `OUTSIDE_POS_STORE_SCOPE = 'any'` (`features/offline/constants/offline.constants.ts`): sube todo lo del usuario logueado (con `storeId = null`, `select-sync-candidates.ts:27` no consideraría "mía" ninguna venta con `storeId`; por eso hace falta el `storeScope`). La rama `'selected'` sin tienda y el texto `openPosToSync` quedaron descartados.
- [x] `features/sales/utils/select-sync-candidates.ts` (`:19-50`) y `isMyOperation`: parámetro `storeScope`.
- [x] `features/sales/components/pos-page-content.tsx` (`:136,446,652`): lee la cola con `usePosOfflineQueue()` y le pasa su tienda elegida al proveedor con `setActiveStoreId(storeId)` en un efecto (y `null` al desmontarse); mantiene los eventos `POS_SALE_COMPLETED_EVENT` y `POS_CASH_SHIFT_OPERATION_SYNCED_EVENT`.
- [x] (cableado en `offline-bootstrap.tsx`, `onExpired` llama a `markNeedsLogin`; el servicio no cambió) `features/offline/services/revalidate-offline-access.ts` (de la etapa 5): cuando `getOfflineSessionAction` responde `NOT_AUTHENTICATED`, además del toast marca `needsLogin` en `OfflineQueueProvider`; `derive-offline-status` lo muestra. Test: `NOT_AUTHENTICATED` en la revalidación → estado `needsLogin`.
- [x] `features/offline/data/offline-snapshots.data.ts`: `pushRecentSynced` / `readRecentSynced` (`queue:recentSynced`, tope 20, 24 h). El proveedor lo llama tras cada subida buena (`orderId`, `saleNumber`, `total` ya vienen en `PosOrderResult`).
- [x] `features/offline/utils/derive-offline-status.ts` (pura): de conectividad + cola + `needsLogin` + `recentSynced` al estado del indicador (6.1: `idle`, `offline`, `pending`, `synced`, `rejected`, `needsLogin`).
- [x] `features/offline/components/offline-status-indicator.tsx` (en `private-header-nav.tsx:45-60`, antes de la campanita) y `offline-status-panel.tsx` (`SheetDrawer`; reutiliza la lista de `PosOfflineQueueDrawer` y `PosOfflineCashShiftOperations`; secciones de 7.2). `features/sales/components/pos-offline-queue-drawer.tsx` (`:42`): "Descartar" usa el `storeId` de la propia venta.
- [x] `features/sales/components/pos-header-indicators.tsx` (`:53-61`): usa `useConnectivity`.
- [x] `features/offline/components/offline-bootstrap.tsx`: la precarga y la revalidación pasan a escuchar `useConnectivity` (en lugar del evento `online` suelto).
- [x] `features/layout/components/private-shell.tsx`: montar `ConnectivityProvider` y `OfflineQueueProvider` por encima del encabezado.
- [x] `features/offline/components/install-app-button.tsx`: también en el panel (sección 5 de 7.2).
- [x] `messages/es.json` y `messages/en.json`: `offline.status.*`.

**Criterio de terminado:** `bunx tsc --noEmit` y `bun lint` sin errores nuevos; el POS sigue sincronizando como antes con su tienda elegida; el indicador aparece en el encabezado de toda pantalla privada; hay una sola instancia de sincronización (un solo candado).

**Tests de la etapa**
- `__tests__/features/offline/derive-offline-status.test.ts`: prioridad entre estados (rechazado gana a pendiente, pendiente a sincronizado, sin conexión sin cola), `needsLogin`, de otro usuario.
- `__tests__/features/offline/decide-connectivity.test.ts`: `onLine` falso → `offline`; `onLine` verdadero y ping falla → `unreachable`; ping bien → `online`.
- `__tests__/features/offline/offline-status-indicator.test.tsx` y `offline-status-panel.test.tsx`: estados, contador, secciones, "Reintentar ahora", descarte con el `storeId` de la venta.
- `__tests__/features/sales/select-sync-candidates.store-scope.test.ts`: `'selected'` igual que hoy; `'any'` toma todo lo del usuario de cualquier tienda; lo de otro usuario espera.
- `__tests__/features/offline/offline-queue-provider.test.tsx`: una sola instancia; `setActiveStoreId` desde el POS lo hace subir con `'selected'`; fuera del POS, con `OUTSIDE_POS_STORE_SCOPE = 'any'` sube desde cualquier pantalla (ventas de dos tiendas distintas); `selectSyncCandidates` con `storeScope: 'selected'` sigue filtrando por tienda (dentro del POS); `needsLogin` con `NOT_AUTHENTICATED`; dispara `POS_SALE_COMPLETED_EVENT`.
- Siguen pasando (críticos, el hook se movió): `offline-order-sync-sale-event.test.tsx`, `offline-cash-shift-sync.test.tsx`, `offline-queue-rules.test.ts`, `plan-offline-sync.test.ts`, `offline-cash-shift-components.test.tsx`, `pos-page-content` (si hay tests de componente).

**Prueba manual**
1. Con conexión, sin pendientes: el indicador está apagado, sin número.
2. Offline: se pone gris; hacer una venta en el POS: se pone ámbar con "1".
3. Salir del POS a `/dashboard` (sin red): el indicador sigue ámbar con "1" y el panel lista la venta con su estado.
4. Volver a Online **estando en `/dashboard`**: la venta sube sola desde `/dashboard` (aunque sea de otra tienda del mismo usuario); el indicador pasa a verde "Se subieron 1" y la venta figura en "Sincronizadas" con enlace a la orden. (La opción "abrí el POS para subir" quedó descartada por D1.)
5. Forzar una venta rechazada (producto borrado después de encolar): el indicador se pone rojo, el panel muestra "Rechazada" con el motivo; "Reintentar ahora" y "Descartar" (con `can_update_orders`) funcionan.
6. Dejar vencer la sesión (cerrar sesión desde otra pestaña/aparato) con una venta pendiente: "Tu sesión venció: entrá de nuevo para subir 1 venta"; al entrar de nuevo sube sola.
7. Dos pestañas abiertas: una sola sincroniza (sin errores falsos), igual que antes.
8. "Listo para trabajar sin conexión" aparece en el panel después de la precarga; con el catálogo a medias dice qué falta.

---

## Etapa 8. Dispositivos y documentación

Estado: en implementación (parcial: código DELETE_DOCS hecho y con tests — 98 archivos de `offline` pasan, ver `reviews/stage-8-tests-1.md`; **su prueba manual se hizo en Chrome el 2026-12-11** (pasos 24 a 27 pasaron; el 28, el reintento con el worker mudo, no se probó). Perder solo `can_create_orders` cuenta como perder la tienda y borra también las páginas guardadas; documentación hecha el 2026-12-08: `audits/offline-pwa.md`, `mission`, `roadmap`, nota en `pos-point-8`, `branch-plan` fila 19; faltan la matriz de dispositivos (prueba real de Horacio), corregir 10.5 con su resultado y decidir la sección en `launch-roadmap-2026-11.md`)

**Depende de:** etapas 1 a 7. **Avisar a:** nadie.

**Objetivo:** probar en aparatos reales los navegadores que pide el requisito 11, documentar las limitaciones concretas de cada uno y dejar la documentación del producto al día.

**Tareas**
- [x] (Diferido de la etapa 5, hallazgo 3; código hecho, faltan los tests y los hallazgos 1 a 3 de `reviews/stage-8-code-review-1.md`) `DELETE_DOCS` al perder acceso a una tienda: tipo `DeleteDocsMessage { type: 'DELETE_DOCS'; urls: string[] }` (respuesta `{ deleted: number }`) en `service-worker.types.ts`; handler en `sw-handlers.ts` que valida como `precacheDocs`, borra de `DOCS_CACHE` y `META_CACHE` (`savedAt` y `serve`) y sube `docsGeneration`; helper de URLs `stores/<sub>` y `stores/<sub>/operations` en `features/offline/utils/`; usarlo en `revalidateOfflineAccess` (nombre y subdominio salen de `previousStores`) y en el bucle de borrado de `run-offline-preload`; tests del tipo, del handler (con generación), de `revalidate-offline-access.test.ts` y de la precarga.
- [x] (matriz vacía, a completar con la prueba real) `agent-os/audits/offline-pwa.md` (nuevo): qué hace la fase, cómo se prueba, matriz de dispositivos con el resultado de la prueba real, limitaciones (Safari 7 días, iPhone con datos aparte, Firefox sin instalar, y las imágenes del catálogo sin red: `/_next/image` es stale-while-revalidate, así que solo se ven las que ya se vieron), fases siguientes (las del pedido).
- [~] (parcial: se anotó que nada está verificado y dónde está la matriz; el texto se corrige con la prueba real) Corregir `spec.md` 10.5 con lo que muestre la prueba real (lo que allí está marcado como "no verificado").
- [x] `agent-os/product/mission.md:59,78` y `agent-os/product/roadmap.md:21`: "Offline-Capable POS" pasa a "hecho en la fase 1 (POS, cajas e inicios)", con el enlace a la auditoría y las fases pendientes.
- [x] `agent-os/audits/pos-point-8-offline-sales.md`: nota al principio que apunta a esta auditoría (la cola ahora sube desde toda la app).
- [x] (sin fila nueva: la etapa 8 no suma componentes; `DELETE_DOCS` no tiene interfaz) `agent-os/refactor-log.md`: fila de historial con los componentes nuevos usados y las excepciones, si las hay.
- [ ] (pendiente: preguntar a Arturo y Horacio) Agregar una sección "Offline y PWA" a `agent-os/audits/launch-roadmap-2026-11.md` o dejar la nota para Arturo según se acuerde (zona compartida; preguntar antes de editar).

**Criterio de terminado:** matriz completa; cada limitación escrita con el aparato y la versión donde se vio.

**Tests de la etapa:** no hay tests de código. `feature-tester` arma la matriz como lista de comprobación y corre `bunx tsc --noEmit` y `bun lint` por si la documentación tocó código por error.

**Prueba manual (matriz)**, para cada uno: instalar (o ver por qué no), precarga, apagar la red y recargar `/new-sale`, vender, abrir y cerrar turno, cerrar sesión con pendientes:
1. Chrome escritorio (Windows) y Edge escritorio.
2. Chrome Android.
3. Safari iPhone en el navegador (sin instalar) y **instalada** en la pantalla de inicio; comprobar que la instalada pide sesión de nuevo y precarga otra vez.
4. Safari escritorio (macOS).
5. Firefox escritorio y Firefox Android: service worker y caché sí; instalar escritorio no.
   Para cada navegador, anotar además si `GET_SERVE_INFO` funciona: **`resultingClientId` no está verificado en Safari** (iPhone y escritorio); si falta, los inicios no muestran la franja de copia guardada y hay que decidirlo (spec 4.3).
6. Safari iPhone sin abrir 7 días (si se puede esperar): ¿se conservan los datos? Anotar.

---

## Estimación

Una jornada = una sesión de implementación, más revisión de código, tests y prueba manual. Supuestos: 4 días productivos por semana (hoja de ruta, sección 1), merges el mismo día, la base de pruebas local arriba cuando se corran los `*.dbtest.ts`, prueba manual del usuario sin demoras largas, Vercel sirve `public/sw.js` generado en el build (si no, +0,5 jornada para el plan B de 4.4), un solo desarrollador por etapa y que D1, D2 y D3 ya están decididas (2026-12-05). **Buffer del 30 % declarado como supuesto** sobre el mejor caso (riesgos: Vercel y `sw.js`, hidratación sin red, Safari, mover el hook de sincronización).

| Etapa | Mejor caso | Con buffer 30 % | Riesgo principal |
|---|---|---|---|
| 1. Manifest e instalación | 1 | 1,3 | Íconos y color de tema; instalación en Safari; nombre de la ruta del manifest |
| 2a. Service worker, build y registro | 1,5 | 2 | `Bun.build` y `/sw.js` en Vercel; redirecciones en `respondWith`; generación de `docs` |
| 2b. Pantalla "sin conexión", watcher y limpieza | 1,5 | 2 | Hidratar HTML guardado sin red (auditoría del shell) |
| 3. Almacenamiento y precarga (3a 1 + 3b 3) | 4 | 5,2 | Catálogo grande; token vencido sin red; época del cierre; tests con almacenamiento en memoria |
| 4. POS en frío | 3 | 3,9 | Que con conexión no cambie nada; chequeos locales de stock |
| 5. Cierre de sesión y permisos | 2,5 | 3,3 | Cinco caminos de cierre; cierre local manual con tope de 5 s; prueba entre usuarios |
| 6. Inicios en solo lectura | 1,5 | 2 | `GET_SERVE_INFO`; botones de escritura que aparezcan en la auditoría (la renovación al volver el foco es opcional: -0,25 si se saca) |
| 7. Indicador global y estados | 2,5 | 3,3 | Mover el hook de sincronización sin romper los tests ni el POS |
| 8. Dispositivos y documentación | 0,5 | 0,7 | Tener aparatos reales (iPhone) a mano |
| **Total** | **18** | **23,7** | |

Cada fila con buffer está redondeada hacia arriba a 0,1; **el total y los acumulados son la suma de las filas redondeadas** (sin redondear por fila, 18 × 1,3 = 23,4). Acumulado con buffer: etapas 1 a 2b = 5,3; 1 a 3 = 10,5; 1 a 4 = 14,4; 1 a 5 = 17,7. Mejor caso acumulado: 1 a 2b = 4; 1 a 3 = 8; 1 a 4 = 11; 1 a 5 = 13,5. Con 4 jornadas por semana desde el lunes 7/12 (sin feriados) hay unas 8 jornadas hasta el 18/12: entran seguras las etapas 1 a 2b; **la 3 ya no entra con margen ni en el mejor caso** (1 a 3 = 8 de 8 jornadas); 1 a 4 terminan hacia fines de diciembre, 1 a 5 hacia primeros de enero y todo entre mediados y fines de enero. La 2a y la 2b se despliegan juntas. Decisión D2: se hacen las 9 etapas y se mueve el lanzamiento; fechas estimadas en `spec.md` 11.3 (mejor caso 5/1/2027, con buffer ~14/1/2027). D1 a D3 en `spec.md` 10.10 a 10.12.
