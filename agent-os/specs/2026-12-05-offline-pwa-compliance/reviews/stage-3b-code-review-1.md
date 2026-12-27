# Etapa 3b: revisión de código, vuelta 1 (2026-12-05)

Resultado: CON OBSERVACIONES (1 importante, 6 menores, sin bloqueantes). La etapa queda `en revisión`.

Verificado: `bunx tsc --noEmit` (sin errores fuera de `__tests__/`) y `bunx eslint` sobre `features/offline`, `get-queue-owner-id.ts` y el helper de tests: limpios. `offline-bootstrap.test.tsx`: 3 pasan y 4 fallan, como se esperaba (los mocks no conocen IndexedDB, `getOfflineSessionAction` ni el cambio de orden; los reescribe el tester). Siguen pasando `pos-startup-context`, `offline-order-sync-sale-event`, `use-my-cash-shift-device` y `clear-offline-data`.

## Hallazgos

1. **importante**, `run-offline-preload.ts:359-363, 372-374, 420-424`: cualquier `hasError` de la acción se toma como "perdió el acceso" y se llama `clearStoreSnapshots`. `actionWrapper` convierte también un error pasajero del servidor (base caída un segundo, 500) en `hasError`. Con la tienda que ya estaba guardada, un fallo en la página 3 del catálogo borra la tienda entera (datos, medios de pago, top y catálogo) y además la corrida escribe `preload:status` con `finishedAt` nuevo, así que `shouldRunPreload` no vuelve a intentar hasta dentro de 6 h. El caso real que se quiere proteger (poco servicio, servidor lento) es justo el que deja al POS en frío sin datos. El spec 4.2 dice "un error de acceso", no cualquier error. Propuesta: borrar solo cuando el mensaje es de acceso (`STORE_ERROR_MESSAGES.*` de `requireStoreAccessForAction`, `ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED`, `AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED`; una función pura `isAccessRefusal(response)` con test). Cualquier otro error: dejar lo guardado como está, devolver `{ status: 'skipped', reason: 'error' }` y que la corrida no cuente como terminada (no escribir `finishedAt`, o escribirlo sin esa tienda), para que se reintente en el próximo montaje. Test: acción que devuelve un error genérico no borra lo guardado y no deja el estado "fresco".

2. **menor**, `offline-bootstrap.tsx:141-143, 153`: si `getQueueOwnerId()` da `null` (primera vez con el token vencido y el refresco lento, `getSession` pasa los 3 s y no hay registro todavía), la función corta antes de registrar el listener `online`; al volver la red no hay precarga hasta recargar. Propuesta: registrar `online` antes de resolver el dueño y que `preload()` lo resuelva de nuevo si es `null`. Lo mismo para `skipped: 'closing'` y `aborted`: nada reintenta.

3. **menor**, `run-offline-preload.ts:178-193`: las acciones no tienen tope de tiempo. Con wifi sin salida una acción puede quedar colgada mucho; mientras tanto `preloading` queda en `true` y el Web Lock (`ifAvailable`) queda tomado, así que las otras pestañas hacen `skipped: 'locked'`. El lock se libera bien al terminar la promesa y al cerrar la pestaña, y sin Web Locks sigue sin lock. Propuesta: `Promise.race` de cada `call` con un tope nombrado (por ejemplo `PRELOAD_ACTION_TIMEOUT_MS = 30_000`) que se trate como `NoResponseError`.

4. **menor**, `offline-snapshots.data.ts:90-112` y `run-offline-preload.ts:444-449`: `clearStoreSnapshots` hace varias esperas seguidas dentro de un solo `write`, y la época solo se mira antes y después. Si el cierre borra la base en el medio, el `deleteRecord` siguiente vuelve a abrir `lanzate_offline` y la recrea vacía (no queda ningún dato, pero el criterio del spec es "no recrea el almacenamiento"). Lo mismo en el barrido de productos que ya no se venden (una transacción por producto). Propuesta: pasar `assertCurrent` a estas funciones (o hacer el borrado de claves y del catálogo en una sola transacción por `deleteByPrefix`) y usar un solo `putRecords`/borrado en lote para el barrido.

5. **menor**, `run-offline-preload.ts:287-298`: `pos:stores` solo se escribe si hay una tienda vendible. Quien pierde el acceso a todas conserva el `pos:stores` viejo con las tiendas perdidas, y la etapa 4 las ofrecería. Propuesta: con `sellable.length === 0` borrar la clave `pos:stores` (`deleteRecord('kv', OFFLINE_KEYS.posStores)`), y también al limpiar una tienda sacarla de esa lista.

6. **menor**, `run-offline-preload.ts:109-117` y `offline-bootstrap.tsx:135`: `listPreloadDocuments` pide `/<idioma>/stores/<sub>` a los empleados, pero el worker no la admite (la descarta como `not-allowed`). Ver diferencia (2) más abajo: no se arregla en esta etapa. Hasta entonces conviene no pedirla (menos tráfico, resultado más claro). Además `offline-bootstrap.tsx:135` usa `locale` en crudo y el resto `offlineLocale`.

7. **menor**, `resolve-local-owner-id.ts:61-97`: comportamiento nuevo para los 7 llamadores, aceptado por el spec 4.7: con el token vencido y una red lenta (más de 3 s) y sin registro guardado todavía, `getQueueOwnerId` ahora responde `null` donde antes esperaba el refresco y devolvía el id. Con sesión válida (la gran mayoría) `getSession` resuelve del almacenamiento local, sin red, así que no hay latencia nueva; firma y nombre intactos. Sin cambio pedido; lo cubre la prueba manual 5.

## Evaluación de las diferencias informadas

1. **`getPosStartupAction` en la precarga: se acepta.** Es de lectura, sin efectos; se guardan solo `branches`, `checkoutSettings` y `nextSaleNumber`, no el turno. Va a `spec.md`.
2. **Inicio del empleado `/stores/<sub>`: no tocar el worker en la 3b.** `PRECACHE_DOCS` solo guarda rutas de `ALLOWED_DOCUMENT_PATTERNS`, y la raíz de tienda es `document-private` con un caso especial hacia `operations` (dueño). Admitir la raíz exige distinguir dueño (redirección, que no se guarda) de empleado, con tests del worker y sin romper `storeHomeToOperationsPath`. Va a la etapa 4 (sin red el empleado entra por `/dashboard` y `/new-sale`). La casilla de `tasks.md` quedó sin marcar, con la explicación, y se agregó la tarea a la etapa 4.
3. **`PRECACHE_DOCS` sujeto a las 6 h: se acepta.** Cada navegación con red ya refresca su copia (`cache.put`); la corrida cuesta una llamada a `getOfflineSessionAction` por montaje, necesaria para comparar tiendas. Va a `spec.md`.
4. **El bootstrap ya no corta sin service worker: se acepta** (lo pide 4.5 punto 2).
5. **La precarga borra datos de tiendas con `canSell: false`: se acepta** (4.7), con el hallazgo 1 y el 5.
6. **No limpiar `isOfflineClosing()` al arrancar: se acepta** (opcional y redundante en 4.5; `markOfflineClosed` corre siempre en `finally` y el vencimiento es de 10 s). Falta el reintento (hallazgo 2).

## Revisado a fondo, sin hallazgos

- **Época:** `call` comprueba antes, después de `run()` y en el `catch`; `write` antes y después; el `readSnapshot` de `preload:status` se comprueba después; `PRECACHE_DOCS` antes y después. Las llamadas a IndexedDB arrancan en la misma microtarea que la comprobación, así que el pedido de apertura queda antes del `deleteDatabase` (que cierra o hace cerrar la conexión por `onversionchange`). Las excepciones son las del hallazgo 4.
- **Cola:** `lanzate_pos` solo entra en `listClearTargets` con `keepQueue: false` (`clearOfflineData` usa `true` por defecto; el watcher no pasa nada). Nada de la 3b escribe en `lanzate_pos`.
- **Cambio de dueño:** el bootstrap borra `meta`, `kv` y `catalog` ajenos antes de `SET_OWNER` y de la precarga; `readSnapshot` y `readCatalogByStore` filtran por dueño; la precarga no escribe si el servidor responde otro `ownerId` (`owner-mismatch`). Un `/` de otro dueño en `lanzate-docs-v1` lo vacía `SET_OWNER`.
- **IndexedDB que falla:** todo `try/catch` sin tirar; `indexedDB` ausente (modo privado) da `null`/`false`; `onversionchange` y `onclose` sueltan la conexión; el borrado reintenta 3 veces. Al enviar `SET_OWNER` después de un cierre en vuelo queda un `meta/owner` huérfano (sin HTML), inofensivo.
- **Web Lock:** `ifAvailable`, se libera al resolver la promesa; sin `navigator.locks` corre igual.
- **Cookie de Supabase:** entera y en fragmentos `.N` ordenados, prefijo `base64-` con base64url y relleno, JSON plano antiguo, `-code-verifier` y otras cookies ignorados, cookie corrupta da `null`; se prefiere la entera sobre los fragmentos.
- **`decideLocalOwnerId`:** sin sesión y con red (sin tope vencido ni error de red) da `null`; cookie de otra cuenta no hereda; sin cookie (cierre local) da `null`.
- **Datos guardados:** `buildCatalogRecord` copia solo los campos de 3.2 (sin `cost`); `PosTopProduct`, `PosStore` y `CheckoutSettingsRow` no traen costos ni secretos; `pos:storeData` no guarda el turno de caja. Tamaño: páginas de 300 en una transacción; el `getCatalogByStore` final carga el catálogo de la tienda en memoria (unos MB con 5.000 productos, aceptable). `saveData`/2g salta el catálogo y no escribe `catalog:meta` (queda lo anterior).
- **Convenciones:** sin Prisma, imports con `@/`, sin textos nuevos, `OfflineStorage` con implementación en memoria sin `fake-indexeddb`. Sin ciclos de imports entre `sales` y `offline`. Sin UI nueva (sin fila en `refactor-log.md`); sin notas en `audits/` ni `docs/` que cambiar.

## Tests pendientes (para el tester)

Los de 3b de `tasks.md`, más: error genérico del servidor no borra lo guardado (hallazgo 1); `closing` y `aborted` sin reintento (hallazgo 2, si se corrige); tope de tiempo de las acciones (hallazgo 3); sin tiendas vendibles borra `pos:stores` (hallazgo 5); reescribir los 4 casos de `offline-bootstrap.test.tsx` con almacenamiento en memoria y acciones falsas; el `dbtest` del catálogo de la 3a sigue sin ejecutarse.

## Documentación

`tasks.md`: estado de la etapa 3 (3b `en revisión`), casilla del inicio del empleado sin marcar con la explicación, tarea nueva en la etapa 4. `spec.md`: 6 líneas en "Lo que cambió al implementar".
