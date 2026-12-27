# Etapa 2b: contraste con la skill `pwa-expert` y los docs de Next (revisión 1)

Solo lectura. Fuentes: `.claude/skills/pwa-expert/SKILL.md`, `references/offline-handling.md`, `references/service-worker-patterns.md`; `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route-groups.md`; código de Next 16.4.6 (`client/components/app-router.js`, `router-reducer/create-initial-router-state.js`); `@supabase/ssr` 0.8.0 (`cookies.js`, `chunker.js`, `constants.js`); `proxy.ts`. Decisiones no reabiertas: network-first, sin Background Sync, sin Workbox.

## Resumen

Sin bloqueantes. El patrón de pantalla de respaldo está bien hecho en lo central (solo navegaciones, guardada bajo su propia clave, nunca como página de otra ruta, redirecciones no guardadas). Hay 2 hallazgos importantes (la pantalla depende de datos del usuario para existir) y varios menores.

## Lo que está bien (verificado)

- **Solo navegaciones.** `classifyRequest` solo devuelve `document-*` con `mode === 'navigate'` (`sw-routing.ts:92-104`); RSC y `_rsc` se ignoran (`:86`). El respaldo solo sale de `handleAllowedDocument` y `handlePrivateDocument` (`sw-handlers.ts:329,351`). La skill (`service-worker-patterns.md:76-79`) hace lo mismo con `request.mode === 'navigate'`.
- **No se cachea como página de otra ruta.** Se guarda con clave `origin + /es/offline` (`documentCacheKey`), y al servirla no se re-guarda bajo la clave de la ruta fallida (`sw-handlers.ts:235-246`: ni siquiera cuenta como "copia servida"). Evita el riesgo clásico de la skill/SW: respuesta de error o de fallback guardada bajo la URL pedida.
- **Redirecciones y login nunca se guardan** (`isCacheableDocumentResponse`, `sw-routing.ts:192-202`; precache con `redirect: 'manual'`, `sw-handlers.ts:538-555`). Cubre el riesgo "login guardado bajo ruta privada".
- **Route group `(offline)` con layout raíz.** Los docs de Next dicen que un route group no entra en la URL y que solo varios *root layouts* fuerzan recarga completa. `(offline)/layout.tsx` no tiene `<html>`: hereda `app/layout.tsx` (con `<html>`) y `app/[locale]/layout.tsx` (providers, `setRequestLocale`). No hay choque de rutas (`/[locale]/offline` no existe en otro grupo). Sin sesión: el layout no llama a nada del servidor. Correcto.
- **`proxy.ts` no redirige `/offline` a login.** `PROTECTED_ROUTES = ['/dashboard','/profile','/stores','/new-sale','/reply','/legal']` (`features/auth/constants/routes.ts:17`) y `isProtectedRoute` usa `startsWith`: `/offline` no coincide. Tampoco es `AUTH_ROUTES`. Pasa por el proxy (el matcher solo excluye `api`, `_next/*`, `sw.js`, estáticos, etc.), así que `/offline` sin locale recibe el 307 de next-intl a `/es/offline`; el precache usa siempre `/<locale>/offline` (`offline-bootstrap.tsx:21`), sin pasar por ese redirect. Sin sesión se sirve 200. Ojo: `updateSession` llama a `getClaims()` en cada pedido, o sea que el precache de la pantalla es un pedido con ida a Supabase (solo online, no es un problema).
- **URL conservada al servir la copia.** `createInitialRouterState` toma `location.href` como `canonicalUrl` inicial en el navegador (`create-initial-router-state.js:28-30`), así que el `replaceState` de `app-router.js:110` no cambia la URL a `/es/offline`. El comentario de `offline-page-content.tsx:46` ("la URL es la página que falló: recargar la reintenta") es correcto.
- **Cookies de Supabase.** `@supabase/ssr` 0.8.0 usa `sb-<ref>-auth-token` (y trozos `.0`, `.1`, ...) con `httpOnly: false` (`utils/constants.js:7`); el proyecto no pone `cookieOptions.name`/`storageKey` (grep en `lib/supabase`), así que el nombre es el estándar. `SESSION_COOKIE_NAME = /^sb-[^=;\s]+-auth-token(\.\d+)?$/` los cubre y excluye `-code-verifier`. El valor puede empezar con `base64-`: no importa, solo se mira que no esté vacío.
- **`Link prefetch={false}`** en la pantalla (`offline-page-content.tsx:50,57`): evita pedidos RSC de prefetch sin red.

## Hallazgos

### Importante

**I1. La pantalla "sin conexión" no sobrevive a `CLEAR_DOCS` ni al cambio de dueño: vive en `lanzate-docs-v1`.**
- Dónde: `sw-handlers.ts:484-487` (`clearDocs` borra `DOCS_CACHE` y `META_CACHE`), `:493-496` (`setOwner` con otro dueño borra `DOCS_CACHE`); la pantalla se guarda en `DOCS_CACHE` vía `PRECACHE_DOCS` (`offline-bootstrap.tsx:21,94`).
- Fuente: skill, `SKILL.md` (Basic Service Worker Structure: `STATIC_ASSETS = ['/', '/offline', ...]` en `install`) y `service-worker-patterns.md:8-24`: la página de respaldo se precachea en `install`, junto a los estáticos, sin depender de la sesión. Aquí no tiene datos privados, pero comparte el ciclo de vida de los datos del usuario.
- Efecto: tras el cierre de sesión (watcher en landing/login) el aparato queda sin pantalla de respaldo hasta el próximo inicio de sesión con red; con un worker todavía activo y sin red, una navegación a una ruta privada termina en el error del navegador (`Response.error()`, `sw-handlers.ts:351`). También hay una ventana tras un cambio de dueño: `setOwner` borra todo y la pantalla vuelve recién con el `PRECACHE_DOCS` siguiente.
- Corrección sugerida: guardarla fuera de `docs`: en el precache de `install` (cache estático por build o un cache propio `lanzate-offline-v1` que `CLEAR_DOCS` no toque) y que `serveSavedDocument` la lea de ahí. Si se prefiere dejarla en `docs`, documentarlo como límite conocido en spec/tasks y en el comentario de `clearDocs`.

**I2. La pantalla solo se guarda si hay `ownerId` y red, y después de otras tareas.**
- Dónde: `offline-bootstrap.tsx:74-78` (`if (cancelled || !ownerId) return` antes del precache) y `:84` (`!navigator.onLine`). `listPagesToPrecache` espera `getUserStoresAction` antes de enviar nada (`:88-94`), con lo cual la pantalla ("primera para que se guarde aunque falle otra", comentario `:17`) no se envía hasta que esa acción responde o falla.
- Fuente: skill (mismo punto que I1): el respaldo debe estar disponible desde la instalación del worker.
- Efecto: si `getQueueOwnerId()` devuelve `null` (sin cola/IndexedDB no disponible, modo privado de algunos navegadores) o `getUserStoresAction` queda colgada, la pantalla no existe. La rama sin `ownerId` también deja sin SET_OWNER, así que no hay copia de `dashboard`.
- Corrección: enviar `PRECACHE_DOCS` con `[/<locale>/offline]` antes de la lista de tiendas, o (mejor) resolver con I1 en `install`. Menor relacionado: `precacheDocs` guarda uno por uno en serie (`sw-handlers.ts:509`) y `PRECACHE_CONCURRENCY` no se usa para documentos; sin consecuencias con 7 páginas como máximo.

### Menor

**M1. Las navegaciones privadas no tienen tope de espera: sin conexión "falsa" (lie-fi) cuelgan hasta el tiempo límite del navegador.**
`handlePrivateDocument` hace `await deps.fetch(event.request)` sin `NETWORK_TIMEOUT_MS` (`sw-handlers.ts:334`), mientras `handleAllowedDocument` sí lo usa (`:266`). Con `navigator.onLine === true` y red muerta, `Productos` etc. no muestran la pantalla hasta que el fetch falla (decenas de segundos). Coherente con "network-first", pero inconsistente entre ambos handlers. Sugerido: documentarlo o aplicar un tope más largo (por ejemplo 10 s) también ahí.

**M2. Rutas privadas sin cobertura (el worker las ignora y se ve el error del navegador).** `ALLOWED` es solo `/dashboard` y `/stores/*/operations`; `PRIVATE` (`offline.constants.ts:79-85`) no incluye `/new-sale` (está en `PROTECTED_ROUTES`) ni `/dashboard/*` (hoy no hay subrutas). El criterio de la etapa ("una página no guardada sin red muestra 'sin conexión'") queda cumplido para `/stores/*`, `/profile`, `/notifications`, `/reply`, `/legal`, pero no para `/new-sale`. Previsto para la etapa 4 (comentario `:76-77`); si la 2b se despliega antes, `/new-sale` sin red = error del navegador. Opción mínima: sumar `/^\/new-sale$/` a `PRIVATE_DOCUMENT_PATTERNS` hasta la etapa 4. Landing, login y tienda pública (`/s/`, `/u/`) también muestran el error del navegador: coherente con la spec (la pantalla es del área privada), solo dejarlo anotado.

**M3. El watcher no limpia con una cookie vencida o ajena.** `hasSupabaseSessionCookie` solo mira que exista un `sb-*-auth-token` con valor; una sesión revocada o vencida cuyas cookies quedaron no dispara la limpieza (el proxy igual redirige a login, pero `docs` queda). Ya figura como limitación en spec (línea 248). Además acepta la cookie de cualquier `sb-<ref>`, lo cual es irrelevante mientras haya un solo proyecto por origen.

**M4. No hay reintento automático al volver la red.** La skill (`offline-handling.md`) muestra solo botón "Try Again" con `window.location.reload()`; aquí es igual y correcto. Opcional: escuchar `online` y recargar. No hace falta para la etapa.

**M5. Mensajería del watcher en carrera con el inicio de sesión.** `OfflineSessionWatcher` envía `CLEAR_DOCS` al montar en `/login`; `sendServiceWorkerMessage` puede esperar `navigator.serviceWorker.ready` (hasta 15 s, `send-service-worker-message.ts:26,35`). Si la persona inicia sesión rápido y `OfflineBootstrap` ya envió `SET_OWNER`/`PRECACHE_DOCS`, un `CLEAR_DOCS` tardío borraría sus páginas recién guardadas (el generation protege lo que está en curso, no lo que ya terminó). Es un caso de borde (worker que tarda en activarse justo en la pantalla de login); dejarlo anotado o hacer que el watcher chequee la cookie de nuevo justo antes de enviar.

**M6. `clearOfflineData` ignora `null` como fallo.** `sendServiceWorkerMessage` devuelve `null` (sin worker, timeout, error del worker) sin lanzar, así que `failedSteps` nunca se llena en la práctica (`clear-offline-data.ts:26-31`; el `catch` solo cubre un throw). Para la etapa 2b no importa (no hay otro paso), pero el criterio del test "un paso que falla no frena el resto" debería probar el `null` como fallo, no solo el throw. Corrección: `const answer = await ...; if (answer === null) failedSteps.push('CLEAR_DOCS')` (con cuidado: "sin worker" es un `null` legítimo y no es un error; distinguirlo si hace falta).

## Dudas que quedan fuera de lo revisado

- No ejecuté el navegador: la hidratación sin red (30 s) y Safari siguen siendo prueba manual.
