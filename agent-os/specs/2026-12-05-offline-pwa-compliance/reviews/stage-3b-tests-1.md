# Etapa 3b: tests, vuelta 1 (2026-12-05)

Resultado: LISTO. Sin hallazgos bloqueantes ni importantes (1 menor, 1 pendiente). La etapa queda `lista para QA manual`.

## Tests escritos (15 archivos, 227 casos, todos en `__tests__/features/offline/`)

Los de memoria usan `__tests__/helpers/create-memory-offline-storage.ts`. Ninguno toca una base de datos ni IndexedDB real.

| Archivo | Casos | Qué cubre |
|---|---|---|
| `read-supabase-auth-cookie.test.ts` | 13 | cookie entera, fragmentos `.0/.1` en orden numérico (12 fragmentos al revés), `base64-` con y sin relleno y con acentos, JSON plano viejo, URL-encoded, entera gana a fragmentos, falta un fragmento, sin prefijo, corrupta, sin `user.id` o id no string, otras cookies y `-code-verifier` |
| `offline-lifecycle.test.ts` | 17 | épocas (closing y closed la suben), `isOfflineClosing` entre las dos marcas y vence a los 10 s (reloj simulado), `resetOfflineClosing`, `BroadcastChannel` falso entre "pestañas" (closing / closing-done / mensaje ajeno / canal que abre al primer uso / pestaña que abre durante el cierre), sin `BroadcastChannel`, constructor que lanza, `postMessage` que lanza |
| `resolve-local-owner-id.test.ts` | 21 | matriz pura de `decideLocalOwnerId`; con red: sesión válida sin latencia y sin leer registro ni cookie, sin sesión da `null`, error de red (en `error`, rechazado, `status 0`), cookie de otra cuenta, error de auth que no es de red, tope de 3 s (real, ~3 s), sin registro; sin red: cookie igual a `meta/session` devuelve el dueño SIN llamar a `getSession` ni `createClient`, cookie distinta, sin registro, cookie vencida (ni lee el registro), sesión local válida gana, registro que lanza |
| `snapshot-rules.test.ts` | 7 | `isSnapshotUsable` y `selectSnapshotsToDelete` |
| `should-run-preload.test.ts` | 11 | primera vez, fresco, orden de tiendas, `force`, cambio de dueño/idioma/tiendas, borde exacto de 6 h, intervalo propio, reloj atrasado, fecha ilegible; `shouldSkipCatalog` con `saveData`, `2g`, `slow-2g`, `3g`, `4g`, sin datos |
| `build-catalog-record.test.ts` | 8 | `normalizeSearchText` y `buildCatalogRecord` (campos de 3.2, `searchText`, sin `cost` aunque el producto lo traiga, copia del stock, sin variantes) |
| `list-clear-targets.test.ts` | 4 | con `keepQueue` nunca `lanzate_pos`, sin `keepQueue` las dos, solo claves `pos:` (con mayúsculas y prefijos parecidos que no entran) |
| `is-access-refusal.test.ts` | 13 | `isStoreAccessRefusal` con las 4 constantes de tienda y un mensaje ajeno; `isNotAuthenticated` con las 3 constantes (AUTH, ORDER, SALE) y mensaje ajeno; sin `hasError` no cuenta; las listas no se cruzan |
| `run-offline-preload.test.ts` | 60 | guarda todo por tienda y `preload:status` va último; sin `cost`; paginado con cursor; sobrantes (solo de esa tienda); tope de 10 sucursales y 5 tiendas con la recordada primera; partes que no llegaron; `PRECACHE_DOCS`; fresco / `force` / `owner-mismatch` / dueño de otra cuenta; Web Lock (ocupado, concedido, que lanza); tienda con `canSell: false` y tienda que desaparece de la sesión se limpian; rechazo del servidor (las 4 constantes, en datos de tienda y en el catálogo) limpia solo esa tienda y la corrida sigue; sin tiendas vendibles borra `pos:stores`; error genérico (5 puntos) NO borra y NO escribe `preload:status`; `NOT_AUTHENTICATED` (4 puntos + la sesión) da `failed 'not-authenticated'` sin limpiar; acción que rechaza y acción colgada (tope), timer limpiado, constante en 30 s; `failWrites`, página del catálogo que no guarda, lectura de claves en `null`, borrado de sobrantes que falla, almacenamiento que lanza; `saveData`, `2g`, `slow-2g` no bajan catálogo ni tocan `catalog:meta` ni lo viejo; cierre en curso, cierre durante una acción (aborta, sin recrear la base), durante una escritura, durante la limpieza de una tienda, `hasSession` falso al inicio y a mitad |
| `offline-snapshots.data.test.ts` | 16 | guardado/lectura por dueño y `schema`, sesión, catálogo por dueño, `clearStoreSnapshots` (solo esa tienda, `assertCurrent` antes de cada paso, que lanza al inicio no recrea la base, que lanza entre pasos no corre el segundo), `clearSnapshotsIfOtherOwner` |
| `ensure-persistent-storage.test.ts` | 6 | pregunta una sola vez (también si dijo que no), ya persistente, sin `persist()`, otra persona, `persist()` que lanza no deja registro y se vuelve a preguntar |
| `get-queue-owner-id.test.ts` | 3 | misma firma, delega, sin espera propia |
| `clear-offline-data.order.test.ts` | 10 | orden `closing` → `CLEAR_DOCS` → borrado → `closed`; solo claves `pos:` de `localStorage`; con `keepQueue` (por defecto o explícito) nunca `lanzate_pos`; sin `keepQueue` borra las dos; `closed` en `finally` aunque falle el worker o el borrado; falla de un paso no corta los demás; `shouldSend` falso no destruye pero cierra; marcas que lanzan |
| `offline-storage.data.test.ts` | 12 | con un `indexedDB` falso mínimo: `deleteIndexedDatabase` una sola solicitud, bloqueada vence a los 5 s con `false` sin apilar otra y sin aviso tardío, cierra su propia conexión antes de borrar `lanzate_offline` y no la de `lanzate_pos`; `open` colgado se da por vencido a los 8 s (lectura `null`, escritura `false`), una respuesta tardía cierra su conexión y el siguiente intento abre de nuevo; sin `indexedDB` no lanza |
| `offline-bootstrap.test.tsx` (reescrito) | 26 | los 4 casos rojos reescritos y los demás: desarrollo; producción en orden (listener `online`, registro, pantalla sin conexión, borrado de otros dueños, `SET_OWNER`, persist, precarga); parámetros que recibe la precarga y que las acciones pasan a las reales; sin soporte de service worker aún corre dueño y precarga; sin dueño solo pide la pantalla; sin red solo `SET_OWNER`; desmontar antes de saber el dueño; precarga que lanza; `online` con dueño aún desconocido, con primer montaje sin red, durante una precarga (no corre dos), sin repetir `SET_OWNER`; reintento tras `closing` y tras `aborted` (re-resuelve el dueño), reintento sin dueño corta, máximo 3 y de a uno, sin apilar, `done/fresh/locked/failed` no reintentan, desmontar limpia el timer y el reintento no corre, desmontar quita el listener y corta las revisiones |

Los casos de `offline-bootstrap.test.tsx` captura los timers de reintento con funciones simples (no `spyOn`: `waitFor` de Testing Library toma un `setTimeout` espiado por reloj falso de Jest) y los dispara a mano; no espera los 15 s.

## Corridas

- `bun run test features/offline offline-queue-rules offline-cash-shift-queue plan-offline-sync pos-startup-context`: **40 archivos, 629 pasan, 0 fallan** (9,3 s). Filtros comprobados antes con un listado: 40 archivos, ninguno `.integration.` ni `dbtest` (los 36 de `__tests__/features/offline/` y los 4 de `__tests__/features/sales/`).
- Los que usan `getQueueOwnerId` y siguen verdes: `bun run test offline-cash-shift-components use-my-cash-shift-device use-my-cash-shift-seed offline-cash-shift-sync offline-order-sync-sale-event pos-cash-shift-branch-and-scan pos-page-content pos-payment-methods-real-startup`: 11 archivos, 132 pasan, 0 fallan. Sin `.integration.`.
- `bunx tsc --noEmit`: sin errores en los 15 archivos nuevos ni en el helper; sin errores fuera de `__tests__/`.
- `bunx eslint` sobre los 15 archivos: limpio.
- `bun run test:db`: no corrido. dbtests escritos, no ejecutados: falta `TEST_DATABASE_URL` (en esta etapa no se escribió ninguno; el `dbtest` del catálogo de la 3a, `get-pos-offline-catalog.dbtest.ts`, sigue sin ejecutarse).

## Hallazgos

1. **menor**, `features/offline/data/offline-snapshots.data.ts:97-102` (`clearStoreSnapshots`). Los prefijos de `kv` para la tienda (`pos:storeData:<id>`, `pos:top:<id>`, `catalog:meta:<id>`) no terminan en un separador, así que limpiar la tienda `s1` también borraría las claves de una tienda cuyo id empiece igual (`s10`). Con los ids reales (`cuid()`, todos del mismo largo) no se puede dar, así que no hay falla hoy y no se escribió un test rojo. `pos:methods:<id>:` sí termina en `:`. Propuesta: sumar `:` al final o comparar la clave exacta con `startsWith(prefix + ':')` donde corresponda (`pos:top:<id>`, `pos:storeData:<id>` y `catalog:meta:<id>` son claves exactas, sin sufijo, así que alcanza comparar igualdad); no bloquea.

## Pendiente (no es un fallo)

- **IndexedDB real**: `fake-indexeddb` no está en el proyecto y no se instaló nada. Un `dbtest` no aplica (IndexedDB es del navegador). Queda sin cobertura automática lo que el almacenamiento falso no ejercita: transacciones reales, el borrado con cursor (`deleteWhere`, `deleteCatalogByStore`), claves compuestas de `catalog`, el índice `byStore`, el aborto por cuota y `InvalidStateError`. Se cubre con la prueba manual 2, 3 y 4 de abajo. Si se quiere automatizar, agregar `fake-indexeddb` como dependencia de desarrollo (decisión de Horacio) y escribir un test de `offline-storage.data.ts` contra él.
- El `dbtest` del catálogo de la 3a: correrlo con `bun run test:db get-pos-offline-catalog` y una base descartable antes de fusionar.

## Prueba manual (la hace el usuario, en su servidor)

Preparación: `bun run build && bun start` (la precarga y el service worker solo funcionan en producción; con `bun dev` el bootstrap desinstala el worker y no guarda nada). Chrome con DevTools abierto en Application. Usar una ventana normal, no incógnito, salvo en el paso 12.

1. **Guardado completo, dueño con varios productos.**
   - Ruta: `/es/login`, iniciar sesión con un dueño que tenga al menos una tienda con varios productos y más de una sucursal.
   - Esperar unos segundos en `/es/dashboard`.
   - DevTools → Application → IndexedDB → `lanzate_offline`. Tiene que existir con tres almacenes: `meta`, `kv`, `catalog`.
   - `meta` → clave `session`: `ownerId` (el id de Supabase), `email`, `locale: "es"`, `stores` con `canSell`, `validatedAt`.
   - `kv` → claves: `pos:stores`, `pos:storeData:<id de tienda>`, `pos:methods:<id de tienda>:<id de sucursal>` (una por sucursal, hasta 10), `pos:top:<id de tienda>`, `catalog:meta:<id de tienda>` (`complete: true` y `productCount` igual a los productos vendibles), `preload:status` (con `finishedAt`, `stores` en `ok`) y `storage:persist` (`persisted` verdadero o falso y `askedAt`).
   - `catalog`: un registro por producto, índice `byStore` visible, claves `[storeId, productId]`. Abrir un registro: tiene `searchText`, `variants` con `price` y `stockByBranch`, y **ningún campo `cost`** en ningún lado.
   - Application → IndexedDB → `lanzate_pos` (la cola de ventas, si existe) sin cambios: no apareció ni desapareció nada por esto.
2. **No vuelve a bajar el catálogo a los pocos minutos.**
   - Network (filtrar `Fetch/XHR`), marcar "Preserve log". Recargar `/es/dashboard` dos o tres veces a los pocos minutos del paso 1.
   - Tiene que verse a lo sumo la llamada de la sesión (`getOfflineSessionAction`) y ninguna de las acciones del catálogo (`getPosOfflineCatalogAction`) ni de tienda. En `kv` → `preload:status` el `finishedAt` no cambia (se refresca recién después de 6 h, o si cambian dueño, idioma o tiendas).
3. **Idioma.** Cambiar el idioma a inglés (`/en/dashboard`): tiene que volver a correr la precarga (cambió `locale`) y `meta/session.locale` pasa a `"en"`.
4. **Cambios en el catálogo.** En otra pestaña, archivar o borrar un producto de la tienda y, en la primera, forzar una precarga nueva (borrar `preload:status` en DevTools y recargar). El producto desaparece de `catalog` y `catalog:meta.productCount` baja.
5. **Empleado con y sin permiso.**
   - Con un empleado que tenga `can_create_orders` en una tienda: iniciar sesión (ventana nueva o perfil distinto) y repetir el paso 1: `pos:stores`, `pos:storeData:<id>`, `pos:top:<id>`, `catalog` y `catalog:meta` de esa tienda. En `meta/session.stores` esa tienda tiene `canSell: true`.
   - Con un empleado sin `can_create_orders` (o con la tienda deshabilitada): esa tienda aparece en `meta/session.stores` con `canSell: false` y **no** hay `pos:*`, `catalog:meta` ni `catalog` de ella. `preload:status.stores[<id>]` dice `skipped` con `reason: "access"`.
   - Si el empleado tiene la tienda con permiso y se lo quitás desde el dueño, en la siguiente precarga (borrar `preload:status` y recargar) esos datos desaparecen.
6. **Cerrar sesión con red.** Con todo guardado, cerrar sesión desde el menú. Tiene que llevar a login. En Application → IndexedDB: `lanzate_offline` **desapareció** (refrescar la lista con el botón de recargar); `lanzate_pos` sigue exactamente igual. Application → Local storage: no queda ninguna clave que empiece con `pos:`; el resto (por ejemplo `theme`) sigue. Application → Cache storage → `lanzate-docs-v1` sin páginas privadas.
7. **Cerrar sesión durante una precarga en curso.**
   - En Network poner "Slow 3G" y, apenas iniciás sesión con un dueño con muchos productos, cerrar sesión **antes** de que termine (se ve en Network que las acciones del catálogo siguen llegando).
   - Cuando todo termina, `lanzate_offline` no existe (o, si el navegador lo muestra, está vacío, sin `session`, sin `kv` ni `catalog`). Nunca tiene que quedar `preload:status` ni `catalog:meta` de esa corrida.
8. **Dos pestañas.** Abrir el dashboard en dos pestañas con la sesión iniciada y borrar `preload:status`. Recargar las dos a la vez: solo una tiene que llamar al catálogo (la otra encuentra el candado ocupado). Cerrar sesión en una: la otra, sin tocar nada, no tiene que volver a crear `lanzate_offline` con datos cuando termine.
9. **Cambio de cuenta.** Iniciar sesión con el dueño A, esperar el guardado, cerrar sesión, iniciar con el dueño B. Mientras B navega, `meta/session.ownerId` es el de B y no hay registros con el `ownerId` de A en `kv` ni en `catalog`. Variante sin cerrar sesión de forma ordenada: borrar la cookie `sb-…-auth-token` a mano y entrar con B; lo de A tiene que desaparecer al bootstrap de B.
10. **Sin conexión después de guardar.** Con el guardado completo, DevTools → Network → "Offline". Recargar `/es/dashboard`: debe abrir la copia guardada. Application → IndexedDB sigue con los datos. En consola no tiene que haber errores rojos por el bootstrap. Volver a "No throttling": dentro de unos segundos corre una precarga (evento `online`, solo si pasaron las 6 h o cambió algo, si no se salta).
11. **Pasos de la 3a que ahora se pueden ver** (DevTools → Network, filtro `Fetch/XHR`, y consola):
    - Al iniciar sesión se ve una llamada de la acción `getOfflineSessionAction`; en la respuesta (pestaña Response o Preview): `ownerId`, `email`, `stores` con `canSell`. Un empleado sin permiso en una tienda la trae con `canSell: false`.
    - Se ven llamadas de `getPosOfflineCatalogAction` con páginas de hasta 300 productos y el cursor (`nextCursor`) que pasa de una a la siguiente; la última trae `nextCursor: null`. En la respuesta no aparece ningún `cost`. La cantidad de productos sumados coincide con los productos vendibles de la tienda.
    - Cuenta de una tienda cerrada o deshabilitada: la acción responde con el mensaje de rechazo y la tienda queda `skipped/access` sin datos.
12. **Modo privado y Safari/iOS (si hay dispositivo).**
    - Ventana privada de Chrome o Firefox: la app tiene que funcionar normal. Si IndexedDB no está disponible o tiene poca cuota, no hay pantalla de error ni bucle; a lo sumo avisos en consola y `preload:status` ausente.
    - Safari (Mac) e iPhone/iPad: repetir el paso 1 en navegador y, si se puede, como app agregada a la pantalla de inicio (Compartir → Agregar a inicio). Mirar `storage:persist` (en Safari el navegador suele decir `persisted: false`; como app instalada puede ser `true`). En iOS, inspeccionar IndexedDB con el Web Inspector del Mac (Safari → Desarrollo → el dispositivo). Controlar que cerrar sesión borre `lanzate_offline` también en Safari.
    - Firefox: la primera vez puede aparecer un aviso del navegador para guardar datos de forma persistente; tiene que aparecer una sola vez por persona y no en cada inicio de sesión a partir del guardado (mientras `lanzate_offline` exista; después de cerrar sesión se borra la respuesta guardada y se vuelve a preguntar al volver a entrar, es lo esperado).
13. **Sin conexión durante el guardado (modo avión del navegador).** Iniciar sesión, y en cuanto aparece el dashboard poner Network → "Offline" antes de que termine. Esperar un minuto. No tiene que haber `preload:status` ni `catalog:meta` de esa corrida, la app sigue usable y al volver la red corre la precarga sola (sin recargar).
14. **Ahorro de datos.** En Chrome para Android (o con DevTools → Network → throttling "Slow 4G"/modo "Save-Data" si el navegador lo expone): no se baja el catálogo (no hay llamadas de `getPosOfflineCatalogAction`), pero sí los datos de tienda y los medios de pago, y `preload:status.stores[<id>].reason` dice `saveData`.
15. **Pasos que los tests no cubren y no se ven en pantalla:** el HTML privado guardado se borra al cerrar sesión (paso 6, Cache storage), el borrado de `lanzate_offline` no queda bloqueado con dos pestañas abiertas (paso 6 con dos pestañas: debe borrar sin esperar más de unos segundos; si queda bloqueado, abrir una página pública, p. ej. `/es/login`, y la base se borra sola al llegar), y que la cola de ventas pendientes (`lanzate_pos`) sobrevive a cerrar sesión (crear una venta sin conexión, cerrar sesión con red y mirar que sigue en `lanzate_pos`).

## Archivos tocados

Nuevos (todos en `C:\dev\lanzate\__tests__\features\offline\`): `read-supabase-auth-cookie.test.ts`, `offline-lifecycle.test.ts`, `resolve-local-owner-id.test.ts`, `snapshot-rules.test.ts`, `should-run-preload.test.ts`, `build-catalog-record.test.ts`, `list-clear-targets.test.ts`, `is-access-refusal.test.ts`, `run-offline-preload.test.ts`, `offline-snapshots.data.test.ts`, `ensure-persistent-storage.test.ts`, `get-queue-owner-id.test.ts`, `clear-offline-data.order.test.ts`, `offline-storage.data.test.ts`.

Reescrito: `C:\dev\lanzate\__tests__\features\offline\offline-bootstrap.test.tsx`.

Documentación: este informe y la línea `Estado:` de la etapa 3 en `tasks.md`. Ningún archivo de la app tocado.
