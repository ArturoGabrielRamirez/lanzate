# Etapa 3b: contraste con la skill `pwa-expert` y con MDN (ronda 1)

Revisión de solo lectura. Alcance: `features/offline/data/{offline-storage,offline-snapshots}.data.ts`, `services/{run-offline-preload,clear-offline-data}.ts`, `utils/{offline-lifecycle,resolve-local-owner-id,read-supabase-auth-cookie,should-run-preload,list-clear-targets}.ts`, `components/offline-bootstrap.tsx` (más `offline-session-watcher.tsx`, `send-service-worker-message.ts` y `action-wrapper.ts` por contexto).

Fuentes: skill `pwa-expert` (SKILL.md; `references/background-sync.md`, `offline-handling.md` y `update-flow.md` no tratan `onversionchange`, cuota, `persist()` ni cierre de sesión, solo el patrón básico de IndexedDB y la oferta de estado en línea, así que lo que sigue se apoya sobre todo en MDN y en la spec), MDN (IDBFactory.deleteDatabase, IDBDatabase `versionchange`, IDBTransaction, StorageManager.persist, Web Locks API, BroadcastChannel) y WebKit (ITP, "Updates to Storage Policy"). Los docs de Next no aplican a esta capa (todo es cliente). Decisiones respetadas y no reabiertas: network-first, sin Background Sync, sin Workbox, época para el cierre.

Lo que está bien (para no tocarlo): ninguna transacción espera nada que no sea IndexedDB (sin auto-cierre en Safari); `deleteCatalogByStore` usa solo callbacks del cursor dentro de la transacción; `onversionchange` cierra la conexión y la saca del caché; `putRecords` guarda una página entera en una transacción; la época se revisa antes y después de cada escritura; `ifAvailable` más degradación a "correr igual" cuando no hay `navigator.locks`; `persist()` envuelto en try/catch y precedido de `persisted()`.

## Bloqueantes

### B1. Una escritura fallida (cuota, modo privado) se ignora y el preload termina como "completo"
- `features/offline/services/run-offline-preload.ts:196-204` (`write` devuelve el booleano) y todos los usos que lo descartan: `:221`, `:265`, `:271`, `:291`, `:379`, `:389`, `:398`, `:430`, `:448`, `:454`, `:325`.
- `offline-storage.data.ts:201-229` convierte cualquier fallo (incluido `QuotaExceededError`, que llega como `abort` de la transacción) en `false` y solo hace `console.warn`.
- Efecto: si `saveCatalogPage` falla (disco lleno, Safari con cuota baja, Firefox/Safari en modo privado con IndexedDB efímero o roto), `preloadCatalog` sigue, escribe `catalogMeta` con `complete: true` y `productCount` de lo "visto", y `preload:status` con `status: 'ok'`. El POS offline (etapa 4) confiaría en un catálogo que no está, y `shouldRunPreload` no reintentaría hasta 6 h después. Además `persist()` se pide sobre un preload "done" que no guardó nada.
- Fuente: MDN `QuotaExceededError` / transacción abortada; spec 4.6 ("un run que falló nunca deja un estado done").
- Corrección: que `write` lance un error propio (`StorageWriteError`) si `ok === false` (o que el llamador revise). En `preloadCatalog`, si una página no se guarda: no borrar sobrantes, no escribir `catalogMeta` ni el estado `ok`; devolver `{ status: 'error', reason: 'storage' }` por tienda y no escribir `preload:status` (o escribirlo con esa tienda en error para que se reintente). Distinguir `QuotaExceededError` en el almacenamiento (`transaction.error?.name`) para poder mostrar un mensaje en la etapa de UI.

### B2. Un error transitorio del servidor se trata como "se perdió el acceso" y borra lo guardado
- `run-offline-preload.ts:359-363` (`refuse`), `:372-374` y `:420-424`: `response.hasError` ⇒ `clearStoreSnapshots(store.id)` + `{ status: 'skipped', reason: 'access' }`.
- `ServerResponse.hasError` (por `actionWrapper`) cubre también timeouts de Postgres, 500, Prisma, `55P03` (lock timeout). Un fallo pasajero justo en el preload borra el catálogo bueno de esa tienda, precisamente cuando la persona puede quedarse sin red después. Es lo contrario de la promesa "el dato guardado es lo último que sirvió".
- Fuente: principio de network-first de la skill (el caché viejo gana a un error del servidor); spec 4.6 ("falla de red termina como `failed` sin tocar lo guardado").
- Corrección: borrar solo ante una señal explícita de acceso (por ejemplo un código/`message` de "forbidden"/`STORE_ACCESS_DENIED` que ya exponga `getPosStoreData`, o que `session.stores[].canSell` diga que no, que ya se hace en `:263-274`). Cualquier otro `hasError` ⇒ `NoResponseError`/`failed: 'error'` sin tocar nada, y la tienda queda con su estado anterior. Si el action no distingue hoy, agregar el código al contrato (etapa 3a) y cubrirlo con un test.

## Importantes

### I1. Sin `BroadcastChannel` (Safari < 15.4, o frame sin acceso) otra pestaña sigue escribiendo y recrea datos tras el cierre
- `offline-lifecycle.ts:33-36`, `:56-62`: si no hay canal, `epoch` es solo por pestaña. Una pestaña B con un preload en vuelo no se entera del cierre de la pestaña A; sus escrituras posteriores (`openConnection` vuelve a crear la base con `onupgradeneeded`) dejan datos del dueño anterior en el aparato después de cerrar sesión (la base se recrea vacía y se llena). `clearSnapshotsIfOtherOwner` lo limpiaría en el próximo login, pero hasta entonces queda en el aparato (el correo está en `meta/session`).
- Tampoco lo oye una pestaña congelada/descartada o recuperada de bfcache cuando vuelve a la vida con un preload retomado.
- Fuente: MDN BroadcastChannel (compatibilidad); spec 4.5.
- Corrección (barata): además del canal, publicar la época en `localStorage` (`lanzate-offline-epoch`) y escuchar el evento `storage` (funciona en todos los navegadores y entre pestañas), o, más simple, en cada `write` del preload comprobar `hasSupabaseSessionCookie(document.cookie)` (ya existe en `has-supabase-session-cookie.ts`) y abortar si no hay sesión. Un test con `BroadcastChannel` indefinido.

### I2. Cierre de sesión sin reintento ni marca pendiente: lo guardado puede quedar si el borrado falla
- `clear-offline-data.ts:92-101`: si `deleteIndexedDatabase` termina `blocked`/`error`, solo se devuelve `failedSteps`. Nadie reintenta (el watcher `offline-session-watcher.tsx:27` descarta el resultado). Si el aparato no vuelve a tener otro login, `meta/session` (correo, tiendas) y el catálogo del dueño anterior se quedan. `clearSnapshotsIfOtherOwner` solo corre con un login de otra persona.
- Además `deleteOnce` (`offline-storage.data.ts:127-150`) resuelve en `blocked` y abandona la solicitud, pero esa solicitud sigue en cola y se completará cuando la otra conexión se cierre: el resultado real ("borrada") difiere del informado (`false`). Es inofensivo pero el reintento crea otra solicitud encolada más (hasta 4).
- Fuente: MDN `IDBOpenDBRequest` `blocked` (la solicitud sigue pendiente); spec 4.5.
- Corrección: (a) reintentar el borrado desde el watcher/bootstrap cuando no hay sesión (si `lanzate_offline` existe y no hay cookie de sesión); (b) marcar en `localStorage` `lanzate-offline-clear-pending` antes de borrar y quitarla al terminar bien, para reintentar al siguiente arranque; (c) en `deleteOnce`, no resolver en `blocked` sino esperar `onsuccess` con un tiempo máximo (la solicitud original ya es la que avanza), y así no se apilan solicitudes.

### I3. Borrados uno por uno: miles de transacciones con catálogos grandes
- `offline-snapshots.data.ts:143-145` (`clearSnapshotsIfOtherOwner`) y `run-offline-preload.ts:444-450` (sobrantes) llaman `deleteRecord` por producto, una transacción `readwrite` cada una; `clearStoreSnapshots` también (`:102-105` para `kv`). Con 20-50 mil productos son decenas de miles de transacciones secuenciales (lento sobre todo en Safari, y el cierre de sesión espera esto detrás del borrado de la base solo si falla). Peor, el diff de sobrantes carga todos los registros completos con `getCatalogByStore` (`run-offline-preload.ts:444`) solo para leer dos claves.
- Fuente: MDN IDBTransaction (varias operaciones por transacción) y `IDBObjectStore.getAllKeys`.
- Corrección: agregar `deleteRecords(store, keys[])` al puerto (una transacción) y `getCatalogKeysByStore(storeId)` con `index('byStore').getAllKeys(storeId)` (o `objectStore.getAllKeys(IDBKeyRange.bound([storeId], [storeId, []]))`). Para "otro dueño", borrar con un cursor en una sola transacción. Para `kv`, lo mismo con las claves a eliminar.

### I4. `persist()` se pide en cada montaje, sin memoria, y sin gesto
- `offline-bootstrap.tsx:84`, `:105-108`: `persistAsked` es una variable del efecto; se vuelve a pedir en cada carga (siempre que ese preload termine en `done`, o sea cada 6 h o cambio). En Firefox `persist()` muestra un aviso al usuario; pedirlo sin gesto y repetidamente es molesto y puede ser denegado/ignorado. En Chrome se concede o no por heurística (instalada, marcada, engagement) y no hay aviso, por lo que repetir no sirve. En Safari solo responde de forma útil para web apps agregadas a la pantalla de inicio.
- No se registra el resultado: no hay forma de saber luego si el dato es "persistente" para decidir un aviso al usuario (por ejemplo "instalá la app para no perder los datos", relevante para ITP, ver M1).
- Fuente: MDN `StorageManager.persist()`; WebKit "Updates to Storage Policy".
- Corrección: guardar el resultado de `persisted()`/`persist()` en `meta` (`storagePersisted: boolean`, `askedAt`) y no volver a preguntar si ya se preguntó (o reintentar como mucho una vez al mes); pedirlo antes del primer guardado grande (antes del catálogo) es lo recomendado por MDN, ya que la política de desalojo aplica desde la primera escritura.

### I5. Sin límite de tiempo al abrir IndexedDB: un `open` colgado deja tomado el Web Lock y el flag `preloading`
- `offline-storage.data.ts:38-90`: no hay `setTimeout` en `openConnection`. Hay un fallo conocido en Safari (iOS 14.x y algunas versiones de macOS) donde `indexedDB.open` no responde justo al arrancar. Si no responde, `readSnapshot`/`write` no vuelven, `runPreload` queda dentro de `locks.request` (el lock `lanzate-offline-preload` queda tomado para todas las pestañas hasta cerrar esa) y `preloading` (`offline-bootstrap.tsx:83,92`) nunca vuelve a `false`.
- Corrección: `Promise.race` con un tiempo máximo (por ejemplo 5-10 s) que rechace y deje `pendingConnection = null`; el catch ya lo traduce a `null`/`false`. Un test con un `indexedDB.open` que nunca dispara.

### I6. `getSession` colgado retiene el lock interno de Supabase en la pestaña (verificar)
- `resolve-local-owner-id.ts:65-79`: el `Promise.race` suelta la espera a los 3 s pero la llamada `getSession()` sigue viva. Con token vencido y sin red, `@supabase/auth-js` intenta renovar con reintentos con espera creciente (hasta ~30 s) y mantiene su lock `lock:sb-…-auth-token` de `navigator.locks`; las demás llamadas de Supabase en esa pestaña quedan en cola. No lo confirmé en el código de la versión instalada; conviene un chequeo corto en `node_modules/@supabase/auth-js` (`_refreshAccessToken`, `AUTO_REFRESH_TICK_DURATION_MS`) y, si se confirma, anotar el costo en la spec (4.7) o evitar la renovación leyendo primero la cookie cuando `!navigator.onLine`.

## Menores

### M1. ITP de Safari (7 días) y desalojo: no hay detección de "perdí lo guardado"
- Safari en navegador (no instalada) borra el almacenamiento escribible por scripts (IndexedDB, caches) tras 7 días de uso del navegador sin interacción con el sitio; las web apps de pantalla de inicio están exentas. Además la cookie de sesión escrita por JS (`document.cookie` desde `@supabase/ssr` en el navegador) queda limitada a 7 días; la escrita por `Set-Cookie` del servidor no. Efecto: sin red, `resolveLocalOwnerId` no encuentra `meta/session` y devuelve `null` (correcto y seguro: `decideLocalOwnerId` exige cookie y registro), pero la persona no sabe por qué.
- Corrección: documentar en la spec (4.7/riesgos) y, en la etapa de UI, distinguir "nunca guardado" de "guardado y borrado por el navegador" (marca en `localStorage` `lanzate-offline-had-data` que también se podría borrar... mejor `meta.storagePersisted` + aviso de instalar la app, ver I4).

### M2. `transactionDone` rechaza con `null` ante un error de petición
- `offline-storage.data.ts:104-106`: `transaction.onerror` recibe los errores que burbujean de las peticiones, y en ese momento `transaction.error` es `null` (se llena en el `abort`). `reject(null)` pierde el nombre del error (`QuotaExceededError`, `ConstraintError`) en el `warn`.
- Corrección: usar solo `onabort` (y `oncomplete`), o `reject(transaction.error ?? event.target.error)`. Esto además alimenta el distingo de B1.

### M3. `db.transaction()` puede lanzar `InvalidStateError` si la conexión se está cerrando
- `offline-storage.data.ts:112,119`: tras `onversionchange` la conexión se cierra y se saca del caché, pero una operación que ya obtuvo `db` de `openConnection` (la promesa resuelta) y llama `transaction()` justo después recibe `InvalidStateError`, hoy convertido en `null`/`false` con un `warn`. Con B1 corregido, un `false` por esto abortaría el preload sin ser un fallo real.
- Corrección: reintentar una vez abriendo de nuevo cuando el error es `InvalidStateError`.

### M4. `request.onblocked` en `open` rechaza pero deja la solicitud viva
- `offline-storage.data.ts:87`: con la versión fija `1` `open` no dispara `blocked` (solo en actualización de versión), pero cuando se suba `OFFLINE_DB_VERSION` el rechazo dejará `cachedConnection` poblada después por `onsuccess`. Anotarlo para cuando se agregue una migración; hoy no es un fallo.

### M5. Cambio de idioma en pleno preload
- `offline-bootstrap.tsx:167`: el efecto depende de `locale`; al cambiar, la limpieza marca `cancelled` pero el preload en vuelo sigue (con el idioma viejo) y el nuevo efecto lanza otro que, con Web Locks, termina `skipped: 'locked'` y no se reintenta hasta el próximo montaje o evento `online`. Sin Web Locks corren dos a la vez (idempotente, pero doble carga). Menor: se corrige solo al próximo montaje porque `shouldRunPreload` ve el cambio de idioma.

### M6. `online` no reintenta tras `skipped: 'locked'`
- `offline-bootstrap.tsx:117-119`: si la pestaña B quedó `locked` mientras A corría y A falla, B no reintenta hasta otro evento `online` o recarga. Aceptable (mejor esfuerzo); anotarlo.

### M7. Pestaña que se abre durante un cierre no oye el `closing`
- `offline-lifecycle.ts:39-46`: el estado de "cerrando" no se sincroniza al abrir (solo mensajes en vivo); la pestaña nueva arranca con `closingSince = null` hasta el tiempo máximo. Casi inocuo: sin cookie de sesión el primer action responde `NOT_AUTHENTICATED`, pero conviene un test que lo deje escrito.

### M8. Cuota del catálogo grande
- `CATALOG_PAGE_SIZE = 300` por página, una transacción por página: bien para memoria y para el límite de transacción. No hay verificación previa con `navigator.storage.estimate()`; la cuota por origen es amplia en Chrome/Firefox (porcentaje del disco) y menor en Safari. Con B1 corregido la falta de cuota ya se maneja. Opcional: antes del catálogo, si `estimate()` indica `quota - usage` menor al tamaño esperado, saltar con `reason: 'storage'`, igual que `saveData`.
- Para el POS (etapa 4): `getCatalogByStore` hace `getAll` de toda la tienda en memoria; con decenas de miles de productos conviene paginar con cursor o buscar por índice de texto normalizado (`normalize-search-text.ts` ya existe).

### M9. `lanzate_pos` sin `onversionchange` (para la etapa 5, `keepQueue: false`)
- `features/sales/data/pending-orders-queue.data.ts:32` y `pending-cash-shift-operations.data.ts:25` abren la cola sin manejar `onversionchange`; `deleteIndexedDatabase('lanzate_pos')` (cuenta eliminada) quedará `blocked` mientras otra pestaña con el POS abierto tenga la conexión, sin ese `close()`. Hoy no se usa (`keepQueue` es `true`). Anotarlo en las tareas de la etapa 5.

## Resumen
- Bloqueantes: 2 (B1 escrituras fallidas dan "completo"; B2 un error transitorio borra lo guardado).
- Importantes: 6 (I1 sin BroadcastChannel; I2 cierre sin reintento; I3 borrados por registro; I4 `persist()` sin memoria; I5 `open` sin tiempo máximo; I6 `getSession` y el lock de Supabase, por verificar).
- Menores: 9.
- Sin hallazgos en: transacciones y auto-cierre en Safari, `onversionchange`, degradación sin Web Locks, parseo de cookie fragmentada, `listClearTargets`, `shouldRunPreload`.
