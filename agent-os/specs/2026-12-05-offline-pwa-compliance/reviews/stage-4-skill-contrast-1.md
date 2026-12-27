# Etapa 4: contraste con la skill `pwa-expert` y los docs de Next (ronda 1)

Revisión de solo lectura y acotada: (A) cambio del service worker, (B) patrones offline-first de la UI. No cubre búsqueda, stock ni cobro. Decisiones respetadas: network-first, sin Background Sync, sin Workbox.

Fuentes: skill `pwa-expert` (SKILL.md, `references/offline-handling.md`, `references/service-worker-patterns.md`), `node_modules/next/dist/docs/01-app/02-guides/redirecting.md` (el `redirect()` de un Server Component responde 307 al navegador), Service Worker spec (navegación con `redirect: 'manual'` devuelve `opaqueredirect`, válido para `respondWith`), MDN Cache API (`ignoreVary`, `put`). La skill muestra `if (response.ok) cache.put(...)` y un solo patrón de banner/`useOnlineStatus`; no trata redirecciones, `Vary` ni varios usuarios por aparato, así que A se apoya en la spec y en MDN.

## Lo que está bien (no tocar)
- `/stores/<sub>` en `ALLOWED_DOCUMENT_PATTERNS` es correcto para una ruta que a veces redirige: `isCacheableDocumentResponse` (`sw-routing.ts:~185`) solo guarda 200 HTML sin `redirected`, sin `opaqueredirect` y sin status 0. El dueño (307 a `operations`) y el empleado sin acceso (307 a `/stores`) reciben el `opaqueredirect` tal cual (`sw-handlers.ts:357`) y no se guarda nada. `redirect:'manual'` + `fetch(event.request)` evita el `redirected === true` que `respondWith` rechaza.
- Copia de otro usuario: `setOwner` borra `lanzate-docs-v1` y sube `docsGeneration` cuando cambia el dueño (`:596-608`), `CLEAR_DOCS` hace lo mismo, y `storeDocument` revisa la generación antes y después de cada `await` (`:139-165`). Una respuesta de B que llega antes de `SET_OWNER` queda borrada por ese `SET_OWNER`; una de A que llega tarde no se guarda. Sin red nadie puede cambiar de cuenta, así que no hay forma de que A reciba la copia de B ni al revés. Mientras se respete "un solo dueño por aparato", esto cubre el caso del empleado.
- `/new-sale` con datos de sesión: el HTML guardado lleva el payload de la sesión de ese usuario, pero vive solo en la caché que se borra al cerrar sesión o cambiar de dueño; los datos del POS salen de IndexedDB, no del HTML.
- `Vary`: Next marca el HTML con `Vary: rsc, next-router-state-tree, ...`; todos los `match` usan `ignoreVary: true` (`:196, :210, :283`), y las RSC no pasan por el worker (`classifyRequest`). Correcto. `Set-Cookie` dentro de la respuesta guardada no se aplica (Cache API no ejecuta cookies).
- `listPreloadDocuments` (`run-offline-preload.ts:141-151`): `/new-sale` para todos y `operations` (dueño) o home (empleado). Si un rol no puede vender, la respuesta es redirección y se cuenta como `skipped: redirect` (`sw-handlers.ts:665`), sin daño.

## Bloqueantes
Ninguno.

## Importantes
Ninguno en A. Ver B1 y B2 en B.

## Menores (A)

### A-m1. Rama muerta en `privateFallback`
- `features/offline/sw/sw-handlers.ts:410-421`. `/stores/<sub>` ahora se clasifica `document-allowed` (`classifyRequest` mira ALLOWED antes que PRIVATE), así que `handlePrivateDocument` nunca recibe esa ruta y `storeHomeToOperationsPath` + `readOwner()` no se ejecutan ahí. El comentario (`:411-413`) y el nombre prometen algo que ya no ocurre.
- Fuente: lectura de `classifyRequest` (`sw-routing.ts:~95-105`).
- Corrección: dejar `privateFallback` como `allowScreen ? serveSavedDocument(event, { offlineScreen: true }) : null` (o inlinearla en `handlePrivateDocument`), borrar el comentario, y quitar el caso correspondiente de `__tests__/features/offline/sw-routing.test.ts` si ya no tiene sentido. `storeHomeToOperationsPath` sigue viva por `serveSavedCopy`.

### A-m2. Copia vieja de otro rol sobre la misma tienda
- `sw-handlers.ts:313-327` + `run-offline-preload.ts:144-148`. Si una persona pasa de empleado a dueño de una tienda, la copia guardada de `/stores/<sub>` (home de empleado) sigue en caché y, sin red, gana a `operations` (`serveSavedDocument` encuentra copia propia y nunca llega al reemplazo). En línea el servidor redirige, así que solo se ve sin conexión. Al revés (dueño a empleado) queda un `operations` viejo, pero solo se sirve si falta la home, que ya se guardó en el siguiente preload.
- Fuente: orden de `serveSavedCopy`.
- Corrección: en `precacheDocs`/`storeDocument`, al guardar `operations` de una tienda borrar la clave de su home y al revés (o en el preload pasar la lista completa y borrar las claves `stores/<sub>` que no estén en ella). Bajo impacto: el preload corre en cada login y cada 6 h.

### A-m3. `isCacheableDocumentResponse` confía en 200 + `text/html`
- `sw-routing.ts:~185-195`. Si alguna vez un proxy/middleware reescribe (no redirige) una ruta privada a la pantalla de login con 200, esa HTML quedaría guardada bajo `/new-sale`. Hoy Next responde 307 (`redirecting.md`), así que no pasa; es una comprobación de regresión.
- Corrección opcional: un test (o una marca `x-` en la respuesta de login) que fije que el middleware redirige y no reescribe. Sin cambio de código ahora.

## Importantes (B)

### B1. La franja "Datos guardados" no desaparece al volver la red si lo guardado son solo los métodos de pago
- `features/sales/context/pos-startup-context.tsx:243-246` (`onOnline`) y `:415` / `:427`.
- `onOnline` solo reintenta si `storeDataRef.current?.source === 'snapshot'` o `storesSavedAtRef.current !== null` (o `empty`). `methodsSaved` (`:415`) se limpia solo cuando `refreshCheckoutData` termina bien (`:427`), es decir, cuando se abre el cobro. Caso real: la red cae con el POS ya abierto con datos del servidor, se abre el cobro, los métodos salen del aparato y aparece la franja; vuelve la red y no hay `online` handler que mire `methodsSaved`, así que la franja "actualizado hace X" queda hasta el próximo cobro aunque ya haya conexión. Tampoco `loadStartup('reconnect')` llama a `setMethodsSaved(null)`.
- Fuente: `offline-handling.md` (el banner depende de `isOnline` y se quita cuando el estado vuelve a ser `true`); criterio de la spec "la franja desaparece sola cuando responde el servidor".
- Corrección: incluir `methodsSaved !== null` en la condición de `onOnline` y, en la rama de éxito de `loadStartup('reconnect')`, refrescar los métodos de la tienda actual (volver a llamar a `refreshCheckoutData` para el branch en uso) o limpiar `methodsSaved` solo cuando ese refresco responda bien.

### B2. Al volver la red, una respuesta parcial (`dataError`) reemplaza lo guardado por un estado de error
- `pos-startup-context.tsx:213-216` (rama `reconnect`).
- Si el reintento trae `stores` pero `answer.dataError` (timeout parcial, lie-fi), `commitStoreData(emptyStoreData(chosen.id, 'error'))` sustituye los datos guardados que el cajero está usando y la franja desaparece sin que haya datos buenos. La skill propone para offline-first "mostrar lo guardado y refrescar si hay red; si el refresco falla, conservar lo guardado" (`useOfflineData`: el `catch` no borra `data`).
- Corrección: en `mode === 'reconnect'`, si `answer.dataError` o falta `answer.data`, no tocar `storeData` (ni `stores`/`storesSavedAt`): `return` antes de `setStores/setStoresSavedAt`, igual que ya se hace con el fallo total (`if (mode === 'reconnect') return`).

## Menores (B)

### B3. Solo se reacciona al evento `online`; la franja no tiene "Actualizar"
- `pos-startup-context.tsx:243-248`; `saved-data-banner.tsx:10-12` define `onRefresh`, pero `pos-page-content.tsx:463` no lo pasa.
- `navigator.onLine`/`online` dicen "hay interfaz de red", no "hay servidor" (lie-fi: el worker ya agotó `NETWORK_TIMEOUT_MS` y sirvió la copia, pero el navegador se cree conectado y nunca dispara `online`). Sin acción manual, la persona solo puede recargar. La skill usa el mismo `online`/`offline`, pero siempre con un botón "Try Again".
- Corrección: exponer desde el contexto un `refreshStartup()` (= `loadStartup('reconnect')`) y pasarlo como `onRefresh` cuando `navigator.onLine`; opcional, reintentar también en `visibilitychange`.

### B4. "actualizado hace X" no se actualiza solo y no distingue datos viejos
- `saved-data-banner.tsx:21-26`. `formatTimeAgo` se calcula en cada render; sin renders nuevos el texto queda congelado ("hace 1 min" durante una hora). Tampoco cambia de tono cuando la copia lleva días.
- Corrección: un `setInterval` de 60 s que fuerce el render, y `variant="destructive"`/texto distinto pasado un umbral (por ejemplo 24 h).

### B5. `PosNoSavedDataState` reintenta con recarga completa
- `pos-page-content.tsx:471-472`: `onRetry={() => window.location.reload()}`; el comentario del componente dice "asks the server again (the POS startup)". La recarga sin red pasa por el worker, que ahora sirve `/new-sale` guardado (por eso quedó en ALLOWED), así que no se rompe, pero es más pesado y pierde el carrito en memoria.
- Corrección: el mismo `refreshStartup()` de B3. Sin cambio de texto: el estado vacío ("conectate una vez") es lo que recomienda la skill (página offline con "datos guardados disponibles / reintentar").

### B6. Sin indicador global de "sin conexión" cuando todo en pantalla es del servidor
- La skill pone un `OfflineBanner` basado en `useOnlineStatus`. Aquí la franja solo habla de datos guardados; si la red cae con datos ya cargados no hay aviso hasta el siguiente pedido. Puede ser deliberado (la cola de ventas ya tiene su propio banner `PosOfflineQueueBanner`); anotarlo como decisión.
