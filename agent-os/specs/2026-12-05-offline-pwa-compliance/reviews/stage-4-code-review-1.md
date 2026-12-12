# Etapa 4 (POS en frío): revisión de código, vuelta 1

Fecha: 2026-12-06. Resultado: **CON OBSERVACIONES** (sin bloqueantes; 1 importante, 6 menores). Estado de la etapa: `en revisión`.

Verificación: `bunx tsc --noEmit` sin errores fuera de `__tests__/`. `bunx eslint` sobre los archivos tocados: solo errores que ya existían (`react-hooks/refs` en `use-pos-barcode-handler.ts:51-59`, `This value cannot be modified` en `checkout-single-step.tsx:352`, 2 advertencias viejas); nada nuevo. Tests existentes: rojos exactamente los 5 esperados (`pos-startup-context` "rejects", `sw-routing` stores/tienda-1, `sw-handlers` store home, 2 de `run-offline-preload`); `pos-payment-methods-context` (53) y `use-pos-top-products` (10) pasan.

## Hallazgos

### 1. importante: la franja "Datos guardados" puede quedar pegada con conexión
`features/sales/context/pos-startup-context.tsx` (`refreshCheckoutData`, `setMethodsSaved`) y `pos-payment-methods-context.tsx:134`.
Camino: el POS abre con red y carga los medios del servidor; se cae la red; se abre el cobro (lista vencida, pedido silencioso) y el pedido rechaza. `refreshCheckoutData` lee la lista guardada y hace `setMethodsSaved(...)` **antes** de que el proveedor decida si la usa; el proveedor la descarta (`mode === 'quiet'` con `latest.status === 'ready'`, línea 134) pero `methodsSaved` queda puesto, así que `savedAt` pasa a no nulo y aparece la franja (y el aviso de Mercado Pago, por `usingSavedData`) aunque en pantalla están los medios del servidor. Al volver la red nada la limpia: el `online` de la raíz solo actúa si `storeData.source === 'snapshot'` o `storesSavedAtRef` y el del proveedor de medios solo si `loadedAt === 0`; se limpia recién en el próximo `refreshCheckoutData` bueno (próxima apertura del cobro). Incumple "la franja desaparece sin recargar al volver la red" (spec 4.6, prueba manual 7).
Qué cambiar: no marcar `methodsSaved` desde `refreshCheckoutData` sino cuando el proveedor **publica** la lista guardada (por ejemplo, que el contexto de medios exponga el `fromSavedAt` publicado y el de arranque lo lea), o limpiar `methodsSaved` en el `online` del arranque. Con cualquiera de las dos, agregar un test (rechaza en `quiet` con lista buena en pantalla: `savedAt` queda `null`).

### 2. menor: lo guardado que se muestra a mitad de sesión no activa la franja
`use-pos-product-search.ts:47-52`, `use-pos-top-products.ts:55-59`, `use-pos-barcode-handler.ts:22-30`.
`savedAt` solo mira lista de tiendas, datos de la tienda y medios. Si el POS abrió con red y se cae después, la búsqueda y los más vendidos salen del catálogo guardado (precios y stock de hasta 6 h o más) sin ningún rótulo; la barra ámbar de la cola es lo único que avisa. Spec 4.6: "el `savedAt` más viejo de lo que se está usando". Propuesta: o documentar que la franja cubre solo el arranque (aceptable para esta fase, anotarlo en el spec), o que esos hooks publiquen su `savedAt` (el catálogo guarda `meta` con fecha) al contexto de arranque. No bloquea.

### 3. menor: rama muerta en `privateFallback`
`features/offline/sw/sw-handlers.ts:410-425`. La raíz de tienda ahora es `document-allowed`, así que `handlePrivateDocument` nunca recibe un camino para el que `storeHomeToOperationsPath` devuelva algo; el bloque `operationsPath && readOwner()` es inalcanzable. Borrarlo (queda `return allowScreen ? serveSavedDocument(...) : null`) y actualizar el test "store home falls back to the saved operations page" para que pase por `handleAllowedDocument`.

### 4. menor: duplicación del chequeo de sin stock
`use-pos-barcode-handler.ts:109` repite `!variant.isStockFromSaved && variant.trackInventory && variant.totalStock <= 0`, que es `isPosVariantOutOfStock` (`features/sales/utils/is-pos-variant-out-of-stock.ts`). Usar la función.

### 5. menor: carrera reconexión contra cambio de tienda
`pos-startup-context.tsx` (`loadStartup('reconnect')`): sube `requestRef` antes de pedir. Si en ese momento hay un cambio de tienda en vuelo (su respuesta se descarta por `requestId`) y el pedido de reconexión falla sin respuesta (`return` de "A failed retry keeps what is on screen"), la tienda nueva queda en `loading` para siempre. Ventana muy chica (cambio de tienda en el mismo instante del evento `online` con wifi sin salida). Propuesta: en el `return` de reconexión fallida, si `storeDataRef.current?.status === 'loading'` volver a lanzar la lectura de esa tienda, o no incrementar `requestRef` en reconexión hasta tener respuesta.

### 6. menor: textos sin uso
`messages/*.json`: `offline.pos.usingSaved`, `offline.saved.readOnly` y `offline.saved.needsConnection` no se usan en esta etapa (los dos últimos son de las etapas 6 y 7). Está bien si se dejan para ellas; anotarlo. `PosNoSavedDataState` recarga la página (`window.location.reload()`) en vez de volver a pedir el arranque; funciona (el worker sirve la copia) y el evento `online` ya lo cubre, solo difiere del comentario del componente ("asks the server again").

### 7. menor: `getQueueOwnerId` por cada carga de más vendidos
`use-pos-top-products.ts:49`. No agrega latencia (corre después de `setTopProducts`, sin `await`, y `getSession` es local), pero llama `getSession` en cada carga y evento de venta, y toma el bloqueo de auth de Supabase. Sugerencia (no obligatoria): leer `ownerId` una vez del contexto de arranque (`usePosStartup().ownerId`) en vez de pedirlo de nuevo.

## Respuestas a los puntos pedidos

1. **Con conexión no cambia.** Mismos pedidos y mismo orden al abrir (`getQueueOwnerId` → `getPosStartupAction`; lo único nuevo es `captureOfflineEpoch()` sin red y `void savePosStartupSnapshot(...)`). Las escrituras son `void`, nunca lanzan (`writeIfCurrent` con `try/catch`) y no bloquean los `setState`. M1 no empeora en pedidos de red. Observación: `/new-sale` pasó a navegación `document-allowed` del worker, o sea que cada carga fría pasa por el worker con red primero y tope de 6 s (si el servidor tarda más y hay copia, se sirve la copia); es el comportamiento de `/dashboard` y no cambia el contenido (el POS carga sus datos por acciones), pero es un costo de arranque nuevo para medir en la prueba manual.
2. **Solo `no-response` cae al guardado.** Verificado en los cinco usos: arranque, cambio de tienda, medios, búsqueda/barcode (solo en el `catch`) y más vendidos (solo `result === null`). `hasError` → `refused` → `error`/lista vacía/"no encontrado" como hoy. `decidePosDataSource` exige además dueño igual (`userId` nulo → `empty`). Cambio de comportamiento aceptado por el spec: con rechazo y sin guardado el arranque pasa de `error` ("Crear tienda") a `empty`.
3. **Stock.** Ningún camino bloquea con stock guardado: `isPosVariantOutOfStock` (grilla, atajo Enter, carrito), barcode, `availableStock: undefined` (sin tope en el carrito y sin "incluye N vencidas"), y `getPosStockAvailabilityAction` ya no deja un rechazo sin manejar y no marca `outOfStock` al fallar. Auditoría pedida: `use-pickup-branch-stock.ts` ya capturaba el rechazo. Con conexión solo se ve el stock guardado si la acción de búsqueda **lanza** (5xx o tiempo vencido); el servidor no rechaza por stock de todos modos (`STOCK_SHORT` acepta y avisa), así que no se pierde ninguna protección, solo la etiqueta "sin stock" en ese caso. Resultados guardados con conexión: solo en ese caso (ver hallazgo 2).
4. **Código de barras sin red.** `cost: 0` solo se usa para mostrar el margen (`pos-cart-items.tsx:113` lo oculta con 0) y no viaja en la venta; el servidor toma `costSnapshot` de la base (`create-order-items.data.ts:68`). `totalStock` (suma de sucursales) solo se compara con `isStockFromSaved` y nunca se muestra ni se envía. El catálogo guardado no tiene `cost` y solo trae tiendas con `canSell`; sin fuga.
5. **Época.** Se captura antes de cada acción (arranque, cambio de tienda, medios, más vendidos) y `writeIfCurrent` la compara antes de cada escritura (también entre `pos:stores` y `pos:storeData`); `ownerId` nulo no escribe. Queda la ventana mínima entre la comparación y el `put`, la misma que acepta la precarga.
6. **Lista guardada con `loadedAt: 0`.** No pisa datos buenos: en `quiet` con lista `ready` se descarta (línea 134) y un fallo silencioso ya se descartaba (132). No hay bucle: el `online` dispara un solo `ensureFresh('open')`, y offline cada apertura del cobro es un pedido que rechaza (igual que el estado `offline` de antes). El problema es el contrario: ver hallazgo 1.
7. **Evento `online`.** Sin bucles ni doble disparo dañino: `loadStartup('reconnect')` una vez, `ensureFresh` una vez, `refreshCashShift` una vez cuando `savedAt` pasa a nulo (el `appliedSeedStoreRef` del turno usa la semilla una sola vez por tienda, así que la del servidor no pisa un turno local). Una reconexión que falla o que el servidor rechaza deja la pantalla como estaba. Solo la carrera del hallazgo 5.
8. **`empty` y selector.** Correcto: `PosStoreSelector` devuelve `null`, `PosPageContent` muestra `PosNoSavedDataState` en lugar de la grilla, y "Crear tienda" sigue solo para `error` con lista vacía (como antes). El `online` saca el estado `empty` sin recargar.
9. **Worker.** Dueño: la raíz de tienda devuelve `opaqueredirect`, no se guarda, y sin red cae en `operations`. Empleado: se guarda y se sirve la copia propia. No se mezclan dueño y empleado: `SET_OWNER` con otro dueño borra `docs`; el respaldo a `operations` exige dueño registrado. Rama muerta: hallazgo 3 (borrarla). El patrón `/^\/stores\/[^/]+$/` no admite subrutas ni `/stores` (siguen privadas).
10. **`/new-sale`** está en las rutas permitidas y en `listPreloadDocuments` (siempre, y la raíz de tienda para cada tienda no propia).
11. **UI.** `ListBanner`, `EmptyState`, `Button` e `Item` globales; claves es/en completas y con la misma forma; la franja se va con `savedAt` nulo (con la excepción del hallazgo 1). El aviso `mpNeedsConnection` **se acepta**: la tarea decía "se explica (reutilizar el texto si existe, si no, `usingSaved`)", no había texto para Mercado Pago, y es solo informativo (no bloquea ni cambia la cola). Se anota en el spec. Detalle: aparece también con conexión si la lista aún es la guardada, y dice "Sin conexión"; aceptable.
12. **Tienda pública y cola `lanzate_pos`:** no se tocaron (ningún archivo de `features/storefront`, `app/[locale]/s/` ni de la cola en el diff).
13. **Documentación.** `tasks.md` (casillas y `Estado`, más la tarea arrastrada de la 3), `spec.md` ("Lo que cambió al implementar") y `agent-os/refactor-log.md` (fila nueva). No hay notas en `agent-os/audits/` ni `docs/` que esta etapa cierre.

## Preguntas para el usuario
Ninguna.

## Qué falta para pasar a tests
Corregir el hallazgo 1 (importante). Los 3 a 5 conviene hacerlos en la misma vuelta; 2, 6 y 7 pueden quedar anotados. Los 5 tests rojos se actualizan en la etapa de tests (el del hallazgo 3 junto con el borrado de la rama).

## Archivos tocados por la revisión
- `agent-os/specs/2026-12-05-offline-pwa-compliance/tasks.md` (casillas y estado)
- `agent-os/specs/2026-12-05-offline-pwa-compliance/spec.md` (cambios al implementar)
- `agent-os/refactor-log.md` (fila de la etapa 4)
- `agent-os/specs/2026-12-05-offline-pwa-compliance/reviews/stage-4-code-review-1.md`
