# Etapa 4 (POS en frío): tests, vuelta 1

Fecha: 2026-12-06. Resultado: **LISTO** (40 archivos, 762 tests, 0 fallas; un hallazgo menor). Estado de la etapa: `lista para QA manual`.

Base de datos: `TEST_DATABASE_URL` no está definida, así que `test:db` no se corrió. La etapa no escribe en la base (todo es IndexedDB, caché del worker y acciones simuladas), por eso no hay `*.dbtest.ts` nuevos.

## Tests escritos (archivos nuevos)

### `__tests__/features/offline/`
- `decide-pos-data-source.test.ts` (6): `ok` va al servidor aunque haya guardado; `no-response` con guardado del mismo dueño usa el guardado; con dueño distinto, sin dueño actual o sin guardado da vacío; **`refused` nunca cae al guardado** (con y sin guardado, con y sin dueño).
- `search-offline-catalog.test.ts` (14): sin tildes ni mayúsculas, coincidencia por nombre, SKU y código (parcial), consulta vacía o en blanco, catálogo vacío; SKU o código exacto primero aunque sea más viejo; resto por `createdAt` descendente; tope de 20 (los 20 más nuevos) y `limit` explícito; stock de la sucursal elegida (0 si no hay) y suma de todas sin sucursal; `isStockFromSaved`, sin campaña ni stock vivo; pasa sin cambios por `mapPosSearchResults` (costo 0, `totalStock`, `trackInventory` de producto Y variante).
- `find-offline-variant-by-barcode.test.ts` (6): forma de `getVariantByBarcodeAction`, `cost: 0`, `totalStock` sumado, código exacto sin mayúsculas ni espacios, variante sin stock o digital, `null` para código desconocido, vacío o catálogo vacío.
- `catalog-memory.test.ts` (11): una lectura por tienda; una copia por tienda; otro dueño no reutiliza la memoria; vacío se guarda; guardar una página invalida solo esa tienda; `clearStoreSnapshots` y `clearSnapshotsIfOtherOwner` invalidan; `notify(null)` invalida todo; una lectura en vuelo cuando cambia el catálogo no guarda su resultado viejo; TTL de 10 min (a 1 ms antes sirve, al límite vuelve a leer); lectura fallida (`null`) no se guarda.
- `pos-snapshots.test.ts` (18, `read-pos-snapshots` y `write-pos-snapshots`): escribe si la época no cambió; no escribe si hubo un cierre de sesión después de capturarla (los cuatro tipos); la época se compara antes de **cada** escritura del arranque; `ownerId` nulo no escribe; un almacén que falla no lanza; el arranque guarda tiendas y datos sin turno de caja; respuesta parcial (sin sucursales o sin ajustes) no es copia; número de venta fallido se guarda como `null`; lecturas en forma de respuesta del servidor; otro dueño no lee nada; valores corruptos leen como nada; `readPosStartupSnapshot` (tienda recordada, primera con datos, sin lista o sin datos).
- `allowed-documents-proxy-redirect.test.ts` (20): **regresión A-m3**. Con el `proxy` real y sin sesión, `/dashboard`, `/new-sale`, `/stores/<sub>/operations` y `/stores/<sub>` (es y en) responden redirección a `/login`, sin cabecera `x-middleware-rewrite` ni 200; esa redirección no es cacheable (ni seguida ni `opaqueredirect`); solo un 200 HTML llano es cacheable; y un patrón permitido nuevo hace fallar la lista (hay que sumarlo y probarlo).
- `saved-data-banner.test.tsx` (7, es y en): título, "Actualizado hace 5 minutos" / "Updated 5 minutes ago", copia de días, `role=status`, sin acción si no se pasa `onRefresh`, "Actualizar" / "Refresh" llama a `onRefresh`.
- `pos-no-saved-data-state.test.tsx` (6, es y en): textos, reintento que responde (sin toast), `false` muestra el toast `retryFailed`, un reintento que lanza también, botón con `isLoading` (deshabilitado, un segundo clic no reintenta).
- `offline-pos-messages-parity.test.ts` (12): `offline.pos.*` y `offline.saved.*` con las mismas claves en es y en, sin textos vacíos, mismos `{placeholders}`, en inglés realmente traducido y las claves que leen los componentes.

### `__tests__/features/sales/`
- `is-pos-variant-out-of-stock.test.ts` (3): `isStockFromSaved` **nunca** bloquea (0 ni negativo); con stock del servidor en 0 sí; sin seguimiento de stock no.
- `pos-startup-context.offline.test.tsx` (53): el proveedor real con los servicios de lo guardado sobre un almacén en memoria.
  - Arranque sin respuesta: con guardado del mismo dueño queda `ready` con `source: 'snapshot'` y `savedAt` (sin pedir los datos de la tienda); usa la tienda recordada; `savedAt` es el más viejo de las partes; sin guardado, con guardado de otro dueño, sin sesión o con lista pero sin datos de tienda queda `empty`; respuesta con error queda `error` aunque haya copia buena.
  - Respuesta buena: guarda tiendas y datos; **si la época cambió en vuelo no escribe**; sin dueño no escribe; `dataError` guarda solo la lista.
  - Cambio de tienda: sin respuesta usa el guardado de esa tienda o queda `error` (nunca los datos de la anterior); con error no usa el guardado; guarda lo bueno; época cambiada no guarda.
  - `refreshCheckoutData`: guarda los medios; sin respuesta devuelve la lista guardada con `fromSavedAt`; sin guardado o de otro dueño devuelve el rechazo; con error **nunca** la guardada.
  - `setMethodsSavedAt`: aparece y se va; tienda ajena no cuenta; un refresco bueno la apaga; gana la fecha más vieja.
  - Reconexión (tabla del code-review-3): la misma tienda reemplaza los datos y apaga la franja, otra tienda solo renueva la lista, tienda que ya no está se aplica como primer arranque, sin respuesta / con error / parcial no tocan nada, sin guardado el evento `online` no pide, pide una sola vez; desde `empty`: respuesta buena, sin tienda recordada, usuario sin tienda elegible vuelve a "Crear tienda" (`ready`, sin tiendas), parcial queda tienda en `error`, sin respuesta o con error sigue `empty`.
  - `reloadStartup` devuelve `Promise<boolean>`: `false` sin respuesta o con error, `true` con respuesta (también sin tienda elegible), sin arrastre entre llamadas.
  - `requestRef`: con un cambio de tienda en vuelo, la reconexión fallida, parcial o que eligió otra tienda deja aterrizar el cambio; la que eligió la misma lo reemplaza con datos buenos (ninguna en `loading`); una respuesta de reconexión posterior a un cambio nuevo se descarta.
- `pos-payment-methods-context.offline.test.tsx` (14): lista guardada publicada `ready` con `loadedAt: 0` y avisa su fecha; la del servidor, el error y `offline` avisan `null`; **la franja solo cuando el proveedor publica la guardada**: un refresco silencioso que solo encuentra la copia con lista buena en pantalla se descarta y no avisa nada (`savedAt` queda `null`); un rechazo silencioso conserva la lista; `reload()` bloqueante con la guardada la publica; al volver la red con la guardada en pantalla pide **una** lista real (con ajustes), la publica y apaga la franja; el evento repetido pide una vez; sin respuesta otra vez queda la guardada sin bucle; con lista del servidor o estado `offline`/`error` no pide; desmontado no escucha.
- `use-pos-product-search.offline.test.tsx` (10): con respuesta nunca lee lo guardado; con error devuelve vacío sin leer lo guardado; si el pedido lanza busca en el catálogo guardado (sin tildes, stock de la sucursal, suma sin sucursal, filas `isStockFromSaved`), sin catálogo, sin dueño o con lectura rota da vacío sin romper, resultado que llega después de limpiar el texto se descarta.
- `use-pos-barcode-handler.offline.test.tsx` (10): con respuesta no lee lo guardado; `hasError` es "no encontrado" y **no** cae al guardado aunque el código esté guardado; sin stock del servidor sigue rechazando; si el pedido lanza encuentra la variante guardada (costo 0, sin "sin stock" aunque el guardado diga 0, suma una unidad al repetir), código no guardado, sin catálogo, sin dueño o lectura rota dan "no encontrado".
- `use-pos-top-products.offline.test.tsx` (12): el dueño sale del contexto de arranque; guarda la respuesta buena; sin contexto o con dueño nulo no lee ni guarda; época cambiada no guarda; error no guarda ni usa lo guardado; sin respuesta y sin nada mostrado usa lo guardado del mismo dueño y tienda; de otro dueño u otra tienda no; con filas ya mostradas de la misma tienda las conserva.
- `use-pos-cart.offline.test.tsx` (4): stock guardado en 0 se agrega sin tope (`availableStock` indefinido) y deja seguir sumando; con stock del servidor en 0 sigue rechazando y con stock del servidor se acota.
- `pos-page-content-offline.test.tsx` (13): **el chequeo `getPosStockAvailabilityAction` que rechaza sin red no marca `outOfStock`**, no avisa y no deja rechazos sin manejar; con error tampoco cambia nada; control: con respuesta sí marca los agotados; franja "Datos guardados" con "Actualizado hace" mientras haya `savedAt`, ausente sin él, el turno de caja vuelve a pedirse una sola vez cuando la franja se apaga y nunca si nunca hubo guardado; estado `empty` muestra "Todavía no hay datos guardados" con el botón, el reintento llama a `reloadStartup`, `false` muestra el toast, `true` no, y sin `reloadStartup` recarga la página.

### Tests existentes tocados
- `pos-startup-context.test.tsx`: el caso "rechaza" ahora espera `empty` (sin guardado); el de `hasError` sigue en `error`.
- `sw-routing.test.ts`: `/stores/<sub>` (con y sin barra, es y en) y `/new-sale` pasan a `document-allowed`; `/stores`, `/stores/<sub>/operations/x` siguen privadas; `isAllowedDocumentPath` cubre `/new-sale` y la home.
- `sw-handlers.test.ts` (bloque "store home"): con red el 200 se guarda con su fecha; el `opaqueredirect` del dueño pasa tal cual y no se guarda; una respuesta `redirected` no se guarda; empleado sin red sirve su copia (con la nota de copia guardada), la home gana a `operations` si están las dos, el dueño cae a `operations`, el tope de 6 s sirve la copia, otro idioma, otra tienda sin copia da la pantalla; `PRECACHE_DOCS` guarda la home y reporta `redirect` para el dueño; `/new-sale` (guarda, sirve, no guarda redirección, sin subrutas); `storeDocument` borra la clave hermana al guardar `operations` o la home en **ambos** idiomas y solo de esa tienda, también desde el precache, nada si no se guardó, y `CLEAR_DOCS` vacía todo.
- `run-offline-preload.test.ts`: los 2 rojos reescritos. `listPreloadDocuments` incluye `/new-sale` y la home de cada tienda no propia (`operations` para las propias).
- `use-pos-checkout-data.test.tsx`: `usingSavedData` falso con `savedAt` nulo y verdadero con fecha.

Helper nuevo: `__tests__/helpers/offline-catalog-fixtures.ts` (`makeCatalogProduct`).

## Corridas

| Corrida | Resultado |
|---|---|
| Antes de escribir, los archivos existentes de la etapa | 18/22 archivos; 5 rojos, exactamente los esperados (`pos-startup-context` "rechaza", `sw-routing` stores/tienda-1, `sw-handlers` store home, 2 de `run-offline-preload`) |
| `bun run test` con 27 filtros (lista abajo) | **40/40 archivos, 762 tests, 0 fallas** (16 s) |
| `bunx tsc --noEmit` | sin errores (salida vacía, código 0) |
| `bunx eslint` sobre los 23 archivos de test tocados o nuevos | sin salida |
| `bun run test:db` | no corrido: falta `TEST_DATABASE_URL`. La etapa no tiene `*.dbtest.ts` |

Filtros (comprobados antes con el glob: 40 archivos, ninguno `.integration.` ni `dbtest`): `decide-pos-data-source`, `search-offline-catalog`, `find-offline-variant`, `is-pos-variant-out`, `catalog-memory`, `pos-snapshots`, `pos-startup-context`, `pos-payment-methods`, `use-pos-top-products`, `get-pos-startup.action`, `search-pos-products.action`, `offline-queue-rules`, `offline-cash-shift`, `offline-order-sync-sale-event`, `pos-page-content-`, `use-pos-checkout-data`, `sw-routing`, `sw-handlers`, `run-offline-preload`, `allowed-documents-proxy`, `use-pos-barcode-handler.offline`, `use-pos-product-search`, `use-pos-cart.offline`, `saved-data-banner`, `pos-no-saved-data-state`, `offline-pos-messages`. Siguen pasando todos los que el plan nombra: `pos-startup-context`, `pos-payment-methods-context`, `pos-payment-methods-real-startup`, `use-pos-top-products`, `get-pos-startup.action`, `search-pos-products.action`, `offline-queue-rules`, `offline-cash-shift-queue`, `offline-cash-shift-components`, `offline-order-sync-sale-event`, los `pos-page-content-*` y `use-pos-checkout-data`.

## Hallazgos

### 1. menor: reconexión con tienda actual y el servidor responde "sin tiendas" no se aplica
`features/sales/context/pos-startup-context.tsx:206` (`if (mode === 'reconnect' && currentStore && (answer.dataError || !answer.data)) return`).
La fila de la tabla del code-review-3 "tienda actual que ya no está en la lista: aplica como el primer arranque (elige otra o `null`)" solo se cumple cuando el servidor elige **otra** tienda. Si el servidor responde con la lista vacía (`stores: []`, `data: null`, el usuario perdió todas sus tiendas mientras estaba sin red), o con tiendas pero ninguna elegible (`dataError`), la respuesta cae en la regla "parcial" de la línea 206 y la pantalla sigue con la tienda guardada y su franja hasta recargar la página. No pierde datos ni deja nada en `loading`, y una venta de esa tienda igual la rechazaría el servidor al subir, por eso es menor. El test `pos-startup-context.offline.test.tsx` ("current store that is gone and the server answers with NO stores at all") **documenta el comportamiento actual**; si se corrige, hay que invertir esa aserción.
Propuesta: que la regla "parcial" solo valga si la tienda actual sigue en `answer.stores` (`answer.stores.some((s) => s.id === currentStore.id)`); si ya no está, aplicar como primer arranque.

### 2. menor (observación, sin acción): el chequeo de la lista de más vendidos al volver la red
Ya anotado en code-review-2 (los más vendidos guardados no se refrescan solos al volver la red). Sin test porque es una decisión del spec.

No hay hallazgos bloqueantes ni importantes. Ningún código de la app fue modificado.

## Prueba manual

Preparación común:
- Terminal: `bun run build && bun start` (nunca `bun dev`: no registra el service worker). Abrí `http://localhost:3000` en Chrome con una ventana normal (no incógnito).
- DevTools, F12: **Application** (Service Workers, Cache Storage, IndexedDB `lanzate_offline`) y **Network**. "Sin conexión" es la casilla *Offline* del panel Network (o modo avión de Chrome).
- Usuarios: **dueño** con al menos una tienda, dos sucursales, medios de pago con efectivo y Mercado Pago, productos con código de barras y con stock; **empleado** con permiso `can_create_orders` en esa tienda; **empleado sin `can_create_orders`**. Una tienda con cajas en modo "con turno" para el paso 6.

### 0. Medir el arranque con conexión contra antes (el POS ahora pasa por el worker, tope de 6 s)
1. Dueño, Online. Abrí `/es/new-sale` con Network abierto, *Disable cache* **apagado**, y recargá 5 veces con F5 normal (el documento pasa por el worker; no uses Ctrl+Shift+R, que lo saltea). Anotá, para el documento `new-sale`, el tiempo de "Finish" y desde la recarga hasta que aparece la grilla de productos (con un cronómetro del teléfono alcanza). Tomá la mediana de las 5.
2. Repetí en la versión de antes: en otra carpeta, `git worktree add ../lanzate-antes 2d66a1788`, `bun install` y `bun run build && bun start -p 3100` (puerto distinto, el mismo navegador pero otro origen, así que iniciá sesión de nuevo). Mismas 5 recargas, misma mediana.
3. Criterio: la diferencia tiene que ser imperceptible (menos de medio segundo de más). Si el POS tarda claramente más, avisá con las dos medianas. Borrá el worktree al terminar (`git worktree remove ../lanzate-antes`).
4. Red lenta con copia guardada: en el origen de la versión nueva, Network → Throttling → *Add custom profile* con latencia 8000 ms. Recargá `/es/new-sale`: tiene que abrir en unos 6 a 7 segundos (sirve la copia guardada al vencer el tope) y mostrar el POS completo, no la pantalla "sin conexión". Volvé el throttling a *No throttling*.
5. En Network, filtrando por *Fetch/XHR*, verificá que al abrir `/new-sale` con conexión salen los mismos pedidos de siempre (arranque del POS, medios de pago, más vendidos); no tiene que aparecer ningún pedido nuevo.

### 1. Precarga
1. Dueño, Online: abrí `/es/new-sale` y esperá un minuto (precarga). En Application → Cache Storage tiene que haber `lanzate-docs-v1` con `/es/new-sale`, `/es/dashboard`, `/es/stores/<sub>/operations`; en IndexedDB → `lanzate_offline` → `kv` las claves `pos:stores`, `pos:storeData:<id>`, `pos:methods:<id>:<sucursal>`, `pos:top:<id>`, y `catalog` con productos.

### 2. POS en frío con la franja de datos guardados
1. Network → *Offline*. Recargá `/es/new-sale`.
2. Tiene que abrir con la tienda, la sucursal, los más vendidos y arriba la franja ámbar "Datos guardados" con "Actualizado hace X" (X es la antigüedad de lo más viejo que se está usando). No tiene que aparecer la pantalla "sin conexión" ni "Crear tienda".

### 3. Búsqueda y código de barras sin red
1. Buscá por nombre con tilde y sin tilde (por ejemplo "camiseta" y "camísetá"), en mayúsculas, por SKU y tecleando el código de barras completo. Aparecen. El stock que se ve es el guardado.
2. Un producto cuyo stock guardado es 0: se puede agregar igual (no dice "Sin stock" ni queda deshabilitado, ni con Enter).
3. Escaneá (o tecleá rápido y Enter) un código de barras guardado: se agrega al carrito. Uno que no existe: "Código de barras no encontrado" y el código queda en el buscador.
4. Subí la cantidad de una línea más allá del stock guardado: no hay tope ni aviso de "incluye N vencidas". Los totales se ven estimados.

### 4. Cobrar sin red
1. Abrí el cobro: se ven los medios de la sucursal (los guardados). Cobrá en efectivo: "venta guardada para subir", el carrito se limpia y la barra ámbar de la cola dice 1.
2. Con stock guardado en 0 en un producto, repetí la venta de ese producto: se cobra igual (nada la bloquea).

### 5. Mercado Pago sin red
1. Sin red, agregá un producto y abrí el cobro, elegí Mercado Pago como medio. Tiene que aparecer el aviso "Sin conexión no se puede confirmar un pago con Mercado Pago. Cobrá con otro medio o con el alias, y confirmá a mano que llegó."
2. Cambiá a la pestaña **Alias** del bloque de Mercado Pago: se ve el alias y se puede cobrar con él (queda a la cola).
3. Volvé a Online sin recargar: el aviso desaparece en cuanto vuelve la lista real de medios.

### 6. Turnos de caja sin red
1. Tienda con cajas en modo "con turno", sin red: abrí un turno y cerrá otro; las operaciones quedan en la cola. Vendé con el turno abierto: la venta queda en la cola.

### 7. Volver la red: la franja se va sola
1. Con el POS abierto desde lo guardado (paso 2), apagá *Offline*. **Sin recargar**: en unos segundos la franja ámbar desaparece, las tiendas y la sucursal se actualizan con las del servidor, la venta de la cola sube sola y aparece en "Últimas ventas". La barra de la cola vuelve a 0.
2. Caso solo medios de pago: con red, abrí `/es/new-sale` (sin franja). Pasá a *Offline*. Esperá **más de 10 minutos** (la lista de medios se considera vencida a los 10) y abrí el cobro: ahora los medios salen de lo guardado y la franja aparece. Cerrá el cobro. Apagá *Offline*: la franja tiene que desaparecer sola, sin abrir el cobro de nuevo y sin recargar.
3. Caso contrario: con red y lista de medios buena en pantalla, pasá a *Offline* y abrí el cobro (aunque la lista esté vencida): tiene que seguir con la lista buena y **no** aparecer la franja.

### 8. Empleado sin red entrando por el inicio de su tienda
1. Iniciá sesión como **empleado** (con `can_create_orders`) en un perfil de Chrome aparte (o ventana de invitado no: perfil con sesión persistente), Online. Esperá un minuto en `/es/new-sale` (precarga, que también guarda `/es/stores/<sub>`).
2. Cerrá Chrome por completo y abrilo con *Offline*. Entrá a `/es/stores/<sub>` (el inicio de su tienda): tiene que abrir el inicio **de empleado** (no el del dueño ni la pantalla "sin conexión"). Luego `/es/new-sale` abre en frío.
3. Como **dueño**, sin red, `/es/stores/<sub>` tiene que mostrar el panel de operaciones de la tienda.
4. Cambio de rol (opcional, necesita dos cuentas): una persona que era empleado y pasa a ser dueño de esa tienda, con red entra al inicio y luego va sin red al mismo inicio: tiene que ver `operations`, no el inicio viejo de empleado.

### 9. Cambio de cuenta
1. Con el dueño ya precargado, cerrá sesión (con red) e iniciá sesión con **otra cuenta** (otro usuario). Pasá a *Offline* **antes** de que termine su precarga y recargá `/es/new-sale`: tiene que mostrar "Todavía no hay datos guardados" (no las tiendas ni productos de la cuenta anterior). En Application, el catálogo y las claves de la cuenta anterior ya no están.
2. Esperá la precarga de la cuenta nueva con red y repetí sin red: abre con **sus** datos.

### 10. Estado vacío y su reintento
1. Perfil de Chrome vacío (o borrá todo en Application → Storage → *Clear site data*), con *Offline* desde el principio y la página `/es/new-sale` servida (si el navegador no la tiene, ver paso 11.1): tiene que decir "Todavía no hay datos guardados. Conectate una vez…" con el botón "Reintentar"; no "Crear tienda" ni el selector de tienda.
2. **Reintentar sin red**: tiene que aparecer un aviso rojo "Todavía no hay conexión. Probá de nuevo en unos segundos." y la pantalla queda igual (el botón muestra su estado de carga un instante).
3. **Reintentar con red**: apagá *Offline* y tocá "Reintentar" (sin recargar): el POS abre con tus tiendas y datos. (También se arregla solo al volver la red, sin tocar nada.)
4. Usuario sin ninguna tienda (cuenta nueva): al reintentar con red tiene que pasar a "Crear tienda", no quedar en el estado vacío.

### 11. Aparato nuevo y precarga incompleta
1. Perfil de Chrome vacío y sin red desde el inicio: `/es/new-sale` muestra la pantalla "sin conexión" del navegador o de la app, con "conectate una vez".
2. Cortá la red a mitad de la precarga (a los pocos segundos de abrir): con la página guardada pero sin datos, el POS dice "Todavía no hay datos guardados".

### 12. Permisos
1. **Empleado sin `can_create_orders`**: sin red, no ve el catálogo de esa tienda (no se guardó); la búsqueda no devuelve productos y `/es/new-sale` no lo deja vender.

### 13. Cerrar el navegador y volver a abrir (aplicación instalada)
1. Cerrá Chrome por completo, abrilo *Offline*, abrí la app instalada: `/dashboard` abre; ir a `/new-sale` desde el menú de usuario y el POS abre en frío con la franja.

### 14. Cosas que los tests no ven
- **Visual:** la franja ámbar y el estado vacío en celular (ancho 375) y en escritorio, claro y oscuro: sin cortes de texto ni solapes con la barra de la cola; los textos en español y en inglés (cambiá el idioma y repetí 2 y 10).
- **Varios dispositivos:** el POS abierto en dos pestañas o dos aparatos; en una cerrá sesión, en la otra sin red recargá: no tiene que mostrar datos de esa cuenta.
- **Impresión y mail:** una venta hecha sin red y subida después imprime el ticket y manda el mail como cualquier venta (si la tienda los tiene activos). Revisá el ticket impreso: nada de "estimado" ni costo en 0 en el ticket.
- **Modo avión del navegador** (en vez de la casilla Offline de DevTools): repetí los pasos 2 y 7; el evento `online` tiene que dispararse igual.
- **Red mentirosa:** Network → *Slow 3G* con "Offline" apagado, recargá el POS: abre (con el tope de 6 s del worker) y la franja aparece solo si el servidor no respondió; al terminar de cargar debería irse sola o con "Reintentar".

## Archivos tocados por el tester
- Nuevos en `__tests__/features/offline/`: `decide-pos-data-source.test.ts`, `search-offline-catalog.test.ts`, `find-offline-variant-by-barcode.test.ts`, `catalog-memory.test.ts`, `pos-snapshots.test.ts`, `allowed-documents-proxy-redirect.test.ts`, `saved-data-banner.test.tsx`, `pos-no-saved-data-state.test.tsx`, `offline-pos-messages-parity.test.ts`.
- Nuevos en `__tests__/features/sales/`: `is-pos-variant-out-of-stock.test.ts`, `pos-startup-context.offline.test.tsx`, `pos-payment-methods-context.offline.test.tsx`, `use-pos-product-search.offline.test.tsx`, `use-pos-barcode-handler.offline.test.tsx`, `use-pos-top-products.offline.test.tsx`, `use-pos-cart.offline.test.tsx`, `pos-page-content-offline.test.tsx`.
- Nuevo helper: `__tests__/helpers/offline-catalog-fixtures.ts`.
- Modificados: `__tests__/features/offline/sw-routing.test.ts`, `sw-handlers.test.ts`, `run-offline-preload.test.ts`; `__tests__/features/sales/pos-startup-context.test.tsx`, `use-pos-checkout-data.test.tsx`.
- `agent-os/specs/2026-12-05-offline-pwa-compliance/tasks.md` (línea `Estado` de la etapa 4).
- Este informe.
