# Etapa 3b: revisión de código, vuelta 2 (2026-12-05)

Resultado: LISTO (sin bloqueantes ni importantes; 3 menores). La etapa queda `en tests`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` sobre `features/offline`, `get-queue-owner-id.ts` y el helper de tests: limpio. `bun run test offline`: 446 pasan y fallan solo los 4 casos esperados de `offline-bootstrap.test.tsx` (los reescribe el tester). `lanzate_pos`: ningún archivo de `features/sales` tocado salvo `get-queue-owner-id.ts` (delegación).

## Estado de lo pedido

| Hallazgo | Estado | Notas |
|---|---|---|
| B1 escritura fallida da "completo" | Aplicado | `write` lanza `StorageWriteError` si el puerto da `false`; `getCatalogKeysByStore` en `null` también. `catalog:meta` y `preload:status` se escriben solo después de todas las escrituras, así que una corrida con fallo o cortada nunca deja `complete`/`ok`. |
| B2 / #1 error transitorio borra | Aplicado | `isAccessRefusal` + `ServerError`. Ver (c). |
| I1 sin BroadcastChannel | Aplicado | `hasSession` (cookie) dentro de `assertCurrent`, antes y después de cada llamada y escritura. |
| I2 borrado sin reintento | Aplicado a medias, justificado | Una sola solicitud con tope de 5 s (no apila); el reintento es el watcher. Ver (b). |
| I3 borrados uno por uno | Aplicado | `deleteRecords`, `deleteWhere`, `getCatalogKeysByStore` (`index.getAllKeys` devuelve claves primarias, es lo que se necesita). |
| I4 `persist()` | Aplicado, con un matiz (menor 2) | |
| I5 `open` colgado | Aplicado | Tope de 8 s; si responde tarde cierra la conexión. |
| I6 `getSession` y el lock | Verificado y mitigado | Ver (a). La anotación en la spec es honesta sobre el costo que queda. |
| #2 listener `online` | Aplicado | Registrado primero; `preload()` resuelve el dueño de nuevo. |
| #3 tope de acciones | Aplicado | `Promise.race`, timer limpiado en `finally`. |
| #4 borrado fuera de transacción | Aplicado | `assertCurrent` antes de cada paso de `clearStoreSnapshots`; sobrantes en lote. |
| #5 `pos:stores` | Aplicado a medias, justificado | Sin tiendas vendibles se borra; la tienda perdida en medio de una corrida con otras vendibles se corrige en la siguiente (`pos:stores` se reescribe de `getPosStartup`, que ya filtra por acceso). Alcanza. |
| #6 `stores/<sub>` | Aplicado | Solo dueños; anotado en spec y en las tareas de la etapa 4. `offlineLocale` en el `PRECACHE_DOCS` del bootstrap. |
| M2, M3 | Aplicados | |

## Puntos pedidos

**(a) I6, `resolve-local-owner-id.ts:68-75`.** No devuelve un dueño equivocado: exige `!navigator.onLine`, cookie de sesión legible con `user.id` y `meta/session.ownerId === cookie user.id`, ambos ids de Supabase (`getOfflineSessionService` guarda `authUserId`). Sesión cerrada: el cierre normal borra la cookie y la base, así que no hay cookie y cae a `getSession` y a `decideLocalOwnerId`, que da `null`. Si el borrado de la base falló pero entra otra cuenta, la cookie es la de la nueva y no coincide con el registro viejo, no hereda. Cookie vencida (la cookie en sí): el navegador no la entrega, `null`. Token de acceso vencido dentro de una cookie vigente: devuelve el dueño, que es lo que se quiere sin red (antes `getSession` habría dado el mismo usuario o colgado hasta el tope). Cookie de otro usuario: no coincide, sigue al camino de `getSession`, que sin red acaba en `null` por `decideLocalOwnerId`. Sesión revocada en el servidor mientras no hay red: no se puede saber, lo cubre la revalidación de la etapa 5. Nunca lanza (`try/catch` externo) y `readSessionRecord` está acotado por el tope de `open`. Sin hallazgo.

**(b) I2.** La spec 4.5 ya decía que la limpieza al cerrar depende del `OfflineSessionWatcher` porque todo cierre termina en una pantalla de `PublicShell`; el reintento por ese camino es coherente con eso. Capas que cubren el hueco: (1) la solicitud `deleteDatabase` bloqueada queda en cola y se completa cuando la otra conexión se suelta (`onversionchange` en todas las conexiones de `lanzate_offline`); (2) cada visita pública sin cookie vuelve a correr todo (borrar una base inexistente no la crea); (3) `CLEAR_DOCS` ya borró el HTML privado en el primer intento; (4) el próximo login de otra cuenta corre `clearSnapshotsIfOtherOwner`. Queda un hueco real y estrecho: fallo no transitorio del borrado (no `blocked`) y la persona no vuelve a ninguna página pública ni inicia sesión con otra cuenta; los datos (correo, tiendas, catálogo) siguen en el aparato bajo la misma cuenta del navegador. Se acepta: es el criterio de la spec 4.5, la etapa 5 cablea los caminos de cierre y no se agregó una marca en `localStorage` con razón (el watcher ya hace de reintento). Sin cambio pedido.

**(c) `isAccessRefusal`.** Comparado con `require-store-access.service.ts`: `assertActionAccess`/`assertNotClosed` lanzan exactamente `NOT_FOUND`, `DISABLED`, `NO_PERMISSION` y `CLOSED` de `STORE_ERROR_MESSAGES`; están los cuatro. `requireAuth` de las 4 acciones del POS usa `SALE_ERROR_MESSAGES.NOT_AUTHENTICATED` (top productos, store data, startup) u `ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED` (catálogo), y la sesión usa `AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED`: los tres están. `STORE_ERROR_MESSAGES.NOT_AUTHENTICATED` existe pero ninguna acción de la precarga lo usa. La lista usa las constantes, no literales: renombrar un texto no la rompe. Un mensaje nuevo que no esté en la lista falla del lado seguro (no borra, `failed: 'server'`, se reintenta); el costo es que un rechazo nuevo no limpiaría. El test de la lista (con las constantes de los dos módulos) lo escribe el tester.

**(d) `complete`/`ok` tras fallo.** Recorrido: fallo de `putRecords` de una página, de la lectura de claves, del borrado de sobrantes o de `catalog:meta` lanza `StorageWriteError` antes de `preload:status`; `AccessRefusedError` limpia la tienda y la deja `skipped`; `ServerError`, `NoResponseError` y `EpochChangedError` salen del `try` sin escribir el estado. Un `aborted` o `failed` nunca escribe `preload:status`. Bien.

**(e) Reintentos del bootstrap.** Solo tras `skipped: closing` o `aborted`, máximo 3 por efecto, uno a la vez (`retryTimer`), con timer limpiado al desmontar y `cancelled` comprobado. Cada reintento vuelve a resolver el dueño, así que sin cookie corta en `setupOwner`. Sin bucles. Un `failed` (red, servidor, almacenamiento) no reintenta solo: espera el evento `online` o el próximo montaje (anotado como mejor esfuerzo).

**(f) IndexedDB real contra el fake.** `deleteWhere` y `deleteCatalogByStore` solo usan callbacks del cursor dentro de la transacción; `cursor.delete()` es válido en `readwrite` con `keyPath` (también compuesto). `deleteRecords` con claves `[storeId, productId]` es válido. Las transacciones se arman con `onabort`/`oncomplete` pegados en la misma tarea (los microtasks no la cierran). Lo que el fake no cubre: transacciones que se abortan por cuota, `InvalidStateError`, y un `predicate` que lanza (en IndexedDB aborta toda la transacción y da `false`; en el fake lanza). Para el tester: un `dbtest` o un test con `indexedDB` falso mínimo de `deleteWhere` sobre `meta`/`kv`/`catalog` real es deseable, no bloqueante.

**(g) `lanzate_pos`.** Solo aparece en `listClearTargets` con `keepQueue: false`; `clearOfflineData` usa `true` por defecto y el watcher no pasa nada. Ninguna función nueva de la 3b abre esa base. Intacta.

## Menores (sin bloqueo; el implementador puede tomarlos en la 4 o con los tests)

1. **`run-offline-preload.ts:422-425`, `NOT_AUTHENTICATED` por tienda.** Una respuesta `NOT_AUTHENTICATED` de una acción por tienda se trata como "sin acceso a esa tienda": se limpian los datos de esa tienda y la corrida sigue; si la sesión cayó a mitad de corrida se limpian todas y se escribe `preload:status` con `skipped: 'access'`, que no se reintenta hasta 6 h. Es raro (el paso 1 ya validó la sesión) y lo guardado es solo caché, pero lo coherente es que `NOT_AUTHENTICATED` termine `failed: 'not-authenticated'` sin limpiar ni escribir estado (el cierre real lo limpia el watcher). Propuesta: separar los tres mensajes de autenticación de los cuatro de tienda en `is-access-refusal.ts` (dos listas o una función `isAuthRefusal`) y que `payloadOrThrow` lance otro error para el segundo grupo.
2. **`ensure-persistent-storage.ts` y `offline-bootstrap.tsx`: escribe fuera de la época y fuera del lock.** `saveSnapshot(storagePersist)` no pasa por `assertCurrent`; si un cierre termina justo antes, vuelve a crear `lanzate_offline` con un registro (solo `ownerId`, un booleano y una fecha, sin datos del negocio). Además, como el registro vive en la base que se borra al cerrar sesión, se vuelve a pedir `persist()` en cada login (en Firefox, un aviso por inicio de sesión). Propuesta: aceptar y anotarlo, o guardar la respuesta en `localStorage` fuera del prefijo `pos:` (no lo borra el cierre) y comprobar la época antes de escribir.
3. **Documentación vieja.** Quedaban la línea de `clear-offline-data` en `tasks.md` y la de 4.5 en `spec.md` con "reintenta hasta 3 veces con 300 ms": ya actualizadas en esta revisión. La fila de riesgos de `spec.md` (punto 3 de "Riesgos", cierre ordenado: "reintento de `blocked`") y el punto 4.8 hablan del mismo reintento; el implementador debe revisarlos al cerrar la etapa si se quiere coherencia total (no cambia el comportamiento).

## Tests pendientes (para el tester)

Los de 3b de `tasks.md` y los de la vuelta 1 del informe 1, más: `isAccessRefusal` con cada constante (y un mensaje ajeno da `false`); error genérico no borra y no escribe `preload:status`; página de catálogo que falla (`failWrites`) no escribe `catalog:meta` ni `preload:status` (`failed: 'storage'`); `hasSession` en `false` corta como `aborted` sin escribir; `resolveLocalOwnerId` sin conexión con cookie igual, distinta y sin registro; `deleteIndexedDatabase` que vence (`blocked`) devuelve `false` y no apila solicitudes; `open` que no responde; reintentos del bootstrap (máx. 3, timer limpio al desmontar); `ensurePersistentStorage` pregunta una sola vez; reescribir los 4 casos de `offline-bootstrap.test.tsx`; el `dbtest` del catálogo de la 3a sigue sin ejecutarse.

## Documentación

`tasks.md`: estado de la etapa 3 (3b `en tests`) y la línea de `clear-offline-data`. `spec.md`: línea de 4.5 sobre el borrado; "Lo que cambió al implementar" ya tenía las diferencias de la vuelta 1 (revisadas, correctas). Sin UI nueva (sin fila en `refactor-log.md`); sin notas en `audits/` ni `docs/` que cambiar.
