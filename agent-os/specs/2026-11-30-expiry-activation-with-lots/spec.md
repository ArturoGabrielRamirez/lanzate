# Activar vencimientos con stock existente, cargando los lotes iniciales: diseño técnico

Fecha: 2026-11-30. Requisitos: `planning/requirements.md` (decisiones de Horacio). Este plan se escribió contra el código de hoy (rama `refactor/some-fixes`, con el arreglo del mensaje de error del toggle sin commitear).

## 1. Resumen

- Se agrega una **activación atómica**: en una sola transacción se crean los lotes iniciales de todo el stock sin lote y se pone `tracksExpiry = true`. Los lotes se crean **sin mover stock** (`createMany` directo, no `createBatchService`).
- Se agrega una **vista previa** de solo lectura (desfases del producto + resumen de pedidos abiertos) y un **asistente** de dos pasos (aviso de pedidos si corresponde, tarjetas de lotes).
- Un **hook común** decide entre activar directo (sin desfase) o abrir el asistente, y lo usan los tres puntos de entrada: toggle del detalle, botón «Activar» de la pestaña Lotes y fila «Activar» de Vencimientos.
- El formulario de edición solo suma un aviso con enlace al detalle (condición decidida por Horacio el 2026-11-30: switch encendido y el producto no controla; ver D1). El guard del servidor (`updateFullProductData`, `enableExpiryTrackingService`) **no cambia**; solo cambia el texto de `productHasUntrackedStock`.
- No se toca el esquema de Prisma, no hay migraciones ni variables de entorno, no se cambia la regla de desactivación ni `isStockTracked`.

## 2. Estado del código de partida

| Qué | Dónde | Estado y qué cambia |
|---|---|---|
| Cálculo de desfases (stock ≠ suma de lotes con cantidad > 0) | `features/product-expiry/data/get-stock-lot-gaps.data.ts:20` | Existe, acepta `tx`. Se **reusa** (también dentro de la transacción y para el autochequeo). No cambia |
| Guard de activación | `features/product-expiry/data/has-undeclared-stock.data.ts:22` (usa `getStockLotGapsData`) | Existe. No cambia (solo un comentario) |
| Guard en el camino común | `features/products/data/update-full-product.data.ts:98-102` | Rechaza con `PRODUCT_HAS_UNTRACKED_STOCK`. Se mantiene. Se corrige el comentario de `:87-91` |
| Guard del servicio suelto | `features/product-expiry/services/enable-expiry-tracking.service.ts:38` (+ comentario `:4-18`, que habla de reescritura absoluta del stock y ya no es cierto desde A10) | Se mantiene; se corrige el comentario |
| Texto del rechazo | `messages/es.json:1114`, `messages/en.json:1092` (`errors.productExpiry.productHasUntrackedStock`) | Dice «ajustá a cero»: se reescribe para apuntar al nuevo camino |
| Cargar como lote (uno por vez, solo si ya controla) | `features/product-expiry/services/declare-untracked-stock.service.ts:34`, `actions/declare-untracked-stock.action.ts:19`, `components/declare-untracked-stock-dialog.tsx` | No cambia. Es el **análogo más cercano** del servicio nuevo (sin mover stock, `createBatchData`) |
| Creación de lote con stock | `features/product-expiry/services/create-batch.service.ts:38` | No se usa para los lotes iniciales (sumaría el stock otra vez: `applyBatchStockDeltaData`, `:105`) |
| Orden de locks | `features/stores/data/lock-branches-for-stock.data.ts:50,70,90,109`; `features/product-expiry/data/lock-batch-stock-row.data.ts:25`; `features/sales/data/lock-variant-inventories.data.ts:23` | Se **reusan** `lockOpenStoreBranchesForStockData` y `lockVariantInventoriesData` |
| Lock de producto con `FOR NO KEY UPDATE` | `update-full-product.data.ts:80` | Mismo modo y mismo lugar en el orden |
| Transacción abierta desde un `data` que recibe la función | `features/employees/data/run-employee-lifecycle-transaction.data.ts` | Modelo del nuevo `runExpiryActivationTransactionData` |
| `createBatchData` (un lote) | `features/product-expiry/data/create-batch.data.ts:14` | No cambia. Se agrega al lado un `createMany` |
| Reservas vivas | `features/sales/utils/active-reservation.ts:11` (`LIVE_RESERVATION_SQL`), `features/sales/data/sum-active-reserved-quantities.data.ts:11` | Se **reusa la definición** (`LIVE_RESERVATION_SQL`) en una consulta nueva por producto |
| Número de pedido | `Order.saleNumber Int` (`prisma/schema.prisma:1236`); se muestra como `#` + `String(n).padStart(4, '0')` (`features/sales/components/order-card-row.tsx:63`, `features/global/data/get-entity-labels.data.ts:37`) | Se usa ese formato. Estado: `paymentStatus` (el `lifecycleStatus` es siempre `OPEN` en el aviso) con `ORDER_PAYMENT_STATUS_TONE` (`features/sales/constants/order-status-tone.constants.ts:19`) |
| Contar pedidos abiertos por producto/variante | no existe. Lo más parecido: `hasOpenOrdersAtStoreData` (por tienda, incluye `QUOTE`) y `listReservingSaleNumbersData` (por reservas, excluye una orden) | Se crea un `data` nuevo (verificado con `Grep`) |
| Toggle del detalle | `features/products/components/admin-detail/product-expiry-toggle.tsx:31` (`updateProductAction` con `tracksExpiry`) | Con el arreglo del mensaje de error sin commitear. Cambia: usa el hook común. Hoy **no recibe `subdomain`** |
| Botón «Activar» de la pestaña Lotes | `product-admin-detail-tabs.tsx:19` (`BatchTabEnableState`, `:106`) | Idem; hoy no recibe `subdomain` |
| Fila «Activar» de Vencimientos | `features/product-expiry/components/expiry-untracked-row.tsx:25` (`handleEnableExpiryTrackingAction`) | Cambia: usa el hook común. Ya tiene `subdomain`. Muestra el error con `tGlobal(result.message)` sin `messageValues` |
| Formulario de edición | `features/products/utils/map-form-state-to-update-input.ts:96-132` | **No envía `tracksExpiry` ni `initialBatch`** (solo `initialStockBranchId`, `:115`): el switch no guarda nada, haya o no stock sin lote. Ver D1 |
| Tests que existen y cubren los caminos que no cambian | `__tests__/features/product-expiry/stock-lock-order.test.ts`, `create-batch-locks.test.ts`, `expiry-list.test.tsx`; `__tests__/features/products/update-full-product-lock-order.test.ts`, `edit-product-form-controlled.test.tsx` | Verificado con `find`. **Corregido en la revisión de código de la etapa 1:** `features/product-expiry/__tests__/enable-expiry-tracking.service.test.ts` **sí existe**, pero es un test contra la base real (usa `prisma`), no de unidad; `product-expiry-tab.test.ts` también existe en esa carpeta. El test de unidad del guard (con `hasUndeclaredStockData` mockeado) se agrega con otro nombre o se renombra el viejo a `.dbtest.ts` (ver hallazgo 1 de `reviews/stage-1-code-review-1.md`) |
| `tracksExpiry` se escribe en | `updateFullProductData` (`:139`), `enableExpiryTrackingService` (`:44`), `disableExpiryTrackingService` (`:42`), `createFullProductData` (`:83`) | Se suma el servicio nuevo (los otros no cambian) |
| `ProductBatch.batchCode` | `prisma/schema.prisma:1966-2007` | **Sin restricción de unicidad** (solo índices por tienda, producto, variante, sucursal y fecha). Dos lotes pueden tener el mismo código |
| Cambiar la fecha de un lote ya creado | `approve-batch-adjustment.service.ts:188` | No se edita en el lugar: solo `RENOVADO` cierra el lote y crea uno de reemplazo con `newExpiryDate` (sin validar fecha pasada). Los lotes iniciales no se pueden corregir de otra forma |
| Fechas pasadas en lotes | `createBatchSchema` (`product-expiry.schema.ts:14`) y `declareUntrackedStockSchema` (`:42`) piden `yup.date()` sin mínimo; `declare-untracked-stock-dialog.tsx:124` y `create-batch-dialog` no ponen `min` | **No se bloquean hoy.** La regla nueva (fecha ≥ hoy en Argentina) vale solo para la activación; los otros diálogos no cambian |
| «Hoy» del vencimiento | `isBatchExpired` (`features/product-expiry/utils/plan-batch-movements.ts:62`): compara el día UTC del `expiryDate` con el día de Argentina | Se usa la misma convención. `formatDateInTimeZone` (`features/global/utils/time-zone.ts:15`) da el día de hoy |
| Error con valores para el mensaje | `features/product-expiry/utils/batch-stock-error.ts` (`BatchStockError`) | Se reusa para devolver la cantidad esperada |
| Permisos | `requireStoreAccessForActionBySubdomain(subdomain, userId, permiso?)` acepta **un** permiso (`features/stores/services/require-store-access.service.ts:105`) | Se llama dos veces (`can_update_products`, `can_manage_stock`) |
| Errores de lock | `actionWrapper` ya traduce el timeout de lock (`features/global/utils/action-wrapper.ts`, `lock-timeout-error.ts`) | No hace falta código nuevo |

## 3. Modelo de datos

**Sin cambios.** No hay modelos, enums, campos, índices ni migración nuevos. `onDelete` queda como está (`ProductBatch.variant` es `SetNull`; por eso la transacción bloquea las variantes: ver 4.1). No se toca la versión de Prisma. No se corre `prisma generate` ni `migrate`.

Qué se escribe en la transacción:
- `ProductBatch`: N filas nuevas (`createMany`), con `quantity` > 0, `receivedAt = now`, `holdStatus` nulo.
- `Product.tracksExpiry = true` (una fila).
- **No** se escribe `VariantInventory` ni `InventoryMovement` (el stock no cambia, igual que `declareUntrackedStockService`).

## 4. Reglas del servidor

### 4.0 Función pura de validación

`features/product-expiry/utils/validate-initial-lots.ts` (sin Prisma, sin fecha del sistema escondida: recibe `today`).

```ts
export interface InitialLotInput { variantId: string; branchId: string; quantity: number; expiryDate: string /* YYYY-MM-DD */; batchCode?: string | null }
export type InitialLotsError =
  | { code: 'NO_GAPS' }                                   // nada para declarar
  | { code: 'GAP_NOT_DECLARABLE'; variantId: string; branchId: string } // solo stock <= 0 o lotes > stock (lo único que ve esta función)
  | { code: 'MISSING_LOTS'; variantId: string; branchId: string }       // un desfase sin ningún lote
  | { code: 'UNEXPECTED_LOT'; variantId: string; branchId: string }     // lote para una combinación sin desfase
  | { code: 'SUM_MISMATCH'; variantId: string; branchId: string; expected: number; received: number }
  | { code: 'INVALID_QUANTITY' | 'INVALID_DATE' | 'DATE_IN_PAST'; variantId: string; branchId: string };
export function validateInitialLots(gaps: StockLotGap[], lots: InitialLotInput[], today: string): { ok: true } | { ok: false; error: InitialLotsError }
```

Reglas:
1. Por cada desfase, la cantidad a cubrir es `stock - lots` (los lotes ya existentes de esa combinación se descuentan: un producto con `tracksExpiry = false` puede tener lotes sueltos). Si `stock <= 0` o `lots > stock`, el desfase **no se puede declarar** acá (`GAP_NOT_DECLARABLE`): la salida es «Ajustar stock» desde el detalle de la variante (`adjust-inventory.service.ts:33` permite ajustar mientras `tracksExpiry = false`). **No** se manda a «Igualar a los lotes»: ese camino exige que el producto ya controle (`find-expiry-variant-branch.service.ts:21`, `PRODUCT_NOT_TRACKING_EXPIRY`), justo el caso que no se da acá.

`validateInitialLots` **no recibe** el estado de variantes ni de sucursales: no puede producir sucursal cerrada, variante archivada ni variante sin control de stock. Esos tres casos salen de `computeBlockingCause` en el paso 7 del servicio, **antes** de llamar a `validateInitialLots`.

`computeBlockingCause(gap, variantState, branchState)` (mismo archivo, puro) devuelve la causa de un desfase no declarable: `STOCK_NOT_POSITIVE`, `LOTS_EXCEED_STOCK`, `BRANCH_CLOSED`, `VARIANT_ARCHIVED` o `INVENTORY_NOT_TRACKED` (variante con `trackInventory = false` y fila de stock sobrante). La usan la vista previa (para separar `blockingGaps`) y el servicio (paso 7), así que la regla es una sola.
2. Cada desfase tiene ≥ 1 lote; la suma de sus lotes es exactamente la cantidad a cubrir.
3. Ningún lote cae en una combinación sin desfase.
4. Cantidad entera ≥ 1.
5. `expiryDate` es un día de calendario válido `YYYY-MM-DD` y `expiryDate >= today` (comparación de texto, igual que `isBatchExpired`; hoy mismo vale). `today` = `formatDateInTimeZone(new Date())`.

El mismo archivo exporta `computeDeclarableAmount(gap)` que usa el asistente para el «X de Y» (una sola fuente).

### 4.1 `getExpiryActivationPreview` (acción + servicio + data, solo lectura)

- **Entrada** (Yup, `getExpiryActivationPreviewSchema`): `{ productId: string }`; la acción recibe `(subdomain, productId)`.
- **Permisos (corregido en la revisión 1):** la vista previa acepta **cualquiera** de los dos permisos (`can_update_products` o `can_manage_stock`; el dueño pasa siempre). La acción hace **una sola** llamada a `requireStoreAccessForActionBySubdomain(subdomain, userId)` **sin** permiso: devuelve el `StoreAccessContext` (verificado en `require-store-access.service.ts:105-133`: trae `isOwner` y `permissions`; ya lanza `NOT_FOUND`, `DISABLED` y `CLOSED` por sí misma) y con eso calcula `canActivateDirect = isOwner || permissions.can_update_products` y `canDeclareLots = isOwner || permissions.can_manage_stock`. Si ninguna es verdadera, lanza `new Error(STORE_ERROR_MESSAGES.NO_PERMISSION)`. Sin `try/catch` ni comparación de `error.message`, y una sola consulta de acceso. Motivo: hoy la fila de Vencimientos activa con solo `can_manage_stock` (`handle-enable-expiry-tracking.action.ts:18`) y no tiene que perder ese camino. Si `canDeclareLots` es falso, **no** se calcula ni se devuelve el resumen de pedidos.
- **Validaciones:** el producto es de la tienda (`storeId` del acceso por subdominio), no está borrado. Si ya controla vencimientos devuelve `alreadyTracking: true` (el cliente refresca y no abre nada).
- **Sin transacción, sin locks** (es una foto; el servidor revalida bajo lock al confirmar).
- **Devuelve:**
  - `gaps: StockLotGapRow[]`: solo los **declarables** (reusa `getStockLotGapsData` y el armado de `variantLabel` que ya hace `get-products-with-expiry-tracking.data.ts:117-134`; se extrae a un util `buildStockLotGapRows` en `features/product-expiry/utils/` para no copiarlo);
  - `blockingGaps: (StockLotGapRow & { cause })[]`: los que **no** se pueden declarar acá, con su causa (`computeBlockingCause`, 4.0): stock ≤ 0, lotes > stock, sucursal cerrada, variante archivada, variante sin control de stock con fila sobrante. Para esto la vista previa lee también `deleted_at`/`track_inventory` de las variantes y el estado de las sucursales (lecturas simples, sin lock);
  - `openOrders: { count, reservedUnits, orders: { saleNumber, paymentStatus }[] } | null` (null si no hay desfases declarables o no puede declarar);
  - `canActivateDirect`, `canDeclareLots`, `today` (día de Argentina `YYYY-MM-DD`, para el `min` del campo de fecha: no depende del reloj del navegador).
  - Si hay más desfases que `EXPIRY_ACTIVATION_MAX_GAPS` (ver tope abajo), la vista previa devuelve `tooManyGaps: true` y el asistente muestra el aviso en vez de las tarjetas (no se entrega a un esquema que lo rechazaría sin salida).
- **Pedidos abiertos** (`getOpenOrdersSummaryData`, `features/product-expiry/data/get-open-orders-summary.data.ts`; un solo nombre en todo el plan): **dos consultas**, una de pedidos y una de reservas.
  - Pedidos: `lifecycle_status = 'OPEN'` y **al menos un ítem** (`order_items.variant_id`) de las variantes de este producto, `store_id` = la tienda; **no** cuenta `QUOTE`; cualquier `payment_status`. `count` = `COUNT(DISTINCT order_id)` y `orders` = hasta 5, ordenados por `sale_number` descendente, solo `sale_number` y `payment_status` (la consulta no selecciona nombre, email, teléfono ni importes). Indices: `orders(store_id, lifecycle_status)` y `order_items(variant_id)` ya existen; **no hace falta índice nuevo** (no agregarlo).
  - Reservas: `reservedUnits` = `SUM(quantity)` de `inventory_reservations` de esas variantes con `LIVE_RESERVATION_SQL` (la misma definición que la venta: `ACTIVE` y no vencida). Consulta propia sobre esa tabla sola, porque `LIVE_RESERVATION_SQL` usa columnas sin prefijo.
  - **`COUNT` y `SUM` de `$queryRaw` vuelven como `bigint`:** se pasan por `Number(...)` dentro del `data` antes de devolverlos (mismo patrón que `sum-active-reserved-quantities.data.ts:22`); un `bigint` rompe la serialización de la acción.
  - Es una consulta nueva (`$queryRaw`, en `*.data.ts`); no hay otra que cuente pedidos por producto.
- **Topes ligados a la constante de importación:** los desfases son **variante × sucursal**, no variantes. La importación permite hasta 250 variantes por producto; por eso se fijan `EXPIRY_ACTIVATION_MAX_GAPS = 1000` y `EXPIRY_ACTIVATION_MAX_LOTS = 1000` en `constants/expiry-activation.constants.ts`, con un comentario que dice que el tope cubre **250 variantes en hasta 4 sucursales** (250 × 4 = 1000) y cita `IMPORT_MAX_VARIANTS_PER_PRODUCT = 250` (`features/product-import/constants/product-import.constants.ts:30`). El test verifica `MAX_GAPS >= IMPORT_MAX_VARIANTS_PER_PRODUCT * 4` (no solo `>= 250`). Un producto de 250 variantes con stock en 5 sucursales (1250 desfases) cae en `tooManyGaps`; es raro y queda avisado. La consulta 4 de la etapa 0 mide el caso real. Los dos esquemas usan esas constantes. Si el producto supera el tope, la vista previa lo avisa (`tooManyGaps`) y no se puede activar desde el asistente (aviso, ver 6.1).
- **Errores:** `batchNotFound` (producto de otra tienda o inexistente), `batchTargetDeleted` (producto borrado), `unauthorized`/`noPermission` del acceso a la tienda.

### 4.2 `activateExpiryWithLots` (acción + servicio)

**Entrada** (`activateExpiryWithLotsSchema`, en `schemas/product-expiry.schema.ts`):

```ts
yup.object({
  productId: yup.string().required(),
  // What the person saw: the server compares it with what it reads under lock
  expectedGaps: yup.array(yup.object({
    variantId: yup.string().required(), branchId: yup.string().required(),
    stock: yup.number().integer().required(), lots: yup.number().integer().min(0).required(),
  })).required().max(EXPIRY_ACTIVATION_MAX_GAPS),
  lots: yup.array(yup.object({
    variantId: yup.string().required(), branchId: yup.string().required(),
    quantity: yup.number().integer().min(1).required(),
    expiryDate: yup.string().required().matches(/^\d{4}-\d{2}-\d{2}$/) /* además, día de calendario válido y no anterior a hoy en Argentina: lo verifica validateInitialLots */,
    batchCode: yup.string().trim().max(100).optional().nullable(),
  })).required().min(1).max(EXPIRY_ACTIVATION_MAX_LOTS),
})
```

`expiryDate` viaja como texto `YYYY-MM-DD` (no `Date`): así no cambia de día por la zona horaria. El servicio lo guarda como `new Date(`${expiryDate}T00:00:00.000Z`)` (medianoche UTC, lo que espera `isBatchExpired`).

**Permisos (acción):** `requireAuth` → `requireStoreAccessForActionBySubdomain(subdomain, userId, 'can_update_products')` → ídem con `'can_manage_stock'` (los dos a la vez; el dueño pasa siempre) → `isStoreOwnerPendingDeletionData` (mismo chequeo que `declare-untracked-stock.action.ts:24`, `OWNER_PENDING_DELETION`).

**Servicio** `activateExpiryWithLotsService({ storeId, productId, expectedGaps, lots, createdByUserId })` en `services/activate-expiry-with-lots.service.ts`. Todo corre dentro de `runExpiryActivationTransactionData(async (tx) => { ... })`. **El servicio no importa `prisma`**: decide qué se bloquea y en qué orden; cada consulta vive en un `*.data.ts` que recibe `tx`. Orden (el estándar de `lock-branches-for-stock.data.ts:8-15`, con la variante de "las sucursales de la tienda" como `updateFullProductData`):

| # | Paso | Función (`data`) | Bloqueo |
|---|---|---|---|
| 0 | Abre la transacción, `SET LOCAL lock_timeout = '10s'`, `STOCK_TRANSACTION_OPTIONS` | `runExpiryActivationTransactionData` (nuevo) | — |
| 1 | Sucursales de la tienda y cuáles siguen abiertas | `lockOpenStoreBranchesForStockData(tx, storeId)` (existe) | `branches … ORDER BY id FOR KEY SHARE` |
| 2 | Producto: existe en la tienda, no borrado, aún no controla | `lockProductForExpiryActivationData(tx, productId, storeId)` (nuevo) | `products … WHERE id AND store_id FOR NO KEY UPDATE` (como `update-full-product.data.ts:80`) |
| 3 | Variantes del producto | `lockProductVariantsData(tx, productId)` (nuevo): `SELECT id, deleted_at FROM product_variants WHERE product_id … ORDER BY id` | `FOR KEY SHARE` (como `create-batch.service.ts:137`: un archivado en curso espera o gana) |
| 4 | Filas de stock del producto | `listProductStockPairsData(tx, productId)` (nuevo, sin lock) → `lockVariantInventoriesData(tx, pairs)` (existe) | `variant_inventory … ORDER BY variant_id, branch_id FOR UPDATE` |
| 5 | Desfases con el stock ya bloqueado | `getStockLotGapsData({ productIds: [productId] }, tx)` (existe) | — |
| 6 | Comparar con `expectedGaps` | puro | — |
| 7 | Validar lotes y estados | `validateInitialLots` (puro) + chequeos de 4.2.1 | — |
| 8 | Crear los lotes | `createBatchesData(tx, rows)` (nuevo, `productBatch.createMany`) | — |
| 9 | `tracksExpiry = true` | `setProductTracksExpiryData(tx, productId, storeId)` (nuevo) | la fila ya está tomada en el paso 2 |
| 10 | Autoverificación | `getStockLotGapsData(…, tx)` debe dar `[]` | — |

**Cómo se evita cada carrera:**
- *Venta, ajuste o transferencia de stock a la vez:* todos toman la sucursal (KEY SHARE o FOR UPDATE) → variante → fila de stock FOR UPDATE. Con el paso 4 esperamos a que terminen y, mientras la tenemos, nadie cambia esas filas. Los lotes solo los cambia quien tiene el lock de la fila de stock, así que el paso 5 lee números firmes. **Excepción: ver «Limitación conocida» abajo.**
- *Doble clic o dos pestañas:* el paso 2 serializa por la fila del producto. El segundo ve `tracksExpiry = true` y falla con `PRODUCT_ALREADY_TRACKING_EXPIRY` antes de crear nada.
- *Fila de stock nueva entre la lectura del paso 4 y el lock:* no existe para bloquear. Lo cubre el paso 10 (relee con READ COMMITTED y, si apareció un desfase, revierte todo con `STOCK_LOT_GAP_CHANGED`).
- *Borrar el producto o archivar una variante a la vez* (FOR UPDATE sobre producto/variante): el paso 2/3 espera o gana; si ganó, los pasos 2/3 ven `deleted_at` y rechazan.
- *Cerrar una sucursal a la vez* (branch FOR UPDATE → stock): el paso 1 espera o gana; el paso 7 rechaza si la sucursal de un desfase quedó cerrada (`BATCH_BRANCH_CLOSED`).
- *Sin ciclos:* no se toma nada fuera del orden sucursal → producto → variante → stock → lotes.

**Limitación conocida (✅ decidida por Horacio, 2026-11-30, P1 opción a: se documenta y no se toca ventas).** Las ventas y otros escritores de stock deciden `tracksExpiry` **antes** de tomar sus locks: `features/sales/data/deduct-order-stock.data.ts:95-98` lee `product.tracksExpiry` sin lock y recién en `:130-131` toma sucursales y filas de stock; `restock-order-inventory.data.ts:118-121` y `:180` igual; `adjust-inventory.service.ts:33`, `transfer-inventory.service.ts:97` y `update-inventory.service.ts:59` lo leen antes de abrir su transacción. Secuencia: una operación lee `tracksExpiry = false`, espera la fila de stock que tiene la activación, la activación commitea y la operación sigue con su lectura vieja: descuenta stock **sin tocar lotes**. Queda un desfase inverso (stock < lotes), que no detecta la autoverificación (ocurre después del commit). No es un hueco nuevo (el toggle de hoy, por `updateFullProductData`, tiene la misma ventana), pero la activación con lotes lo hace más visible. La ventana es de milisegundos y solo con una operación de stock en vuelo sobre ese producto. **Este trabajo no la cierra:** no se toca `deductOrderStockData` ni `restockOrderInventoryData`. Se detecta después con `getStockLotGapsData` (el reporte de Vencimientos muestra el desfase). Cerrarla (releer `tracksExpiry` después de `lockVariantInventoriesData` en los dos `data` de ventas) queda como ítem aparte, fuera de alcance (sección 12), con su propio test. El `dbtest` «venta concurrente» prueba el caso en que la venta ya esperaba la fila **con `tracksExpiry` leído después** (rechazo por `STOCK_LOT_GAP_CHANGED`) y deja escrito en un comentario que **no** prueba la venta que ya leyó `tracksExpiry = false`.

#### 4.2.1 Validaciones

1. Producto inexistente o de otra tienda → `BATCH_NOT_FOUND`; borrado → `BATCH_TARGET_DELETED`; ya controla vencimientos → `PRODUCT_ALREADY_TRACKING_EXPIRY` (clave nueva).
2. Desfases releídos ≠ `expectedGaps` (otra combinación, otro `stock` o `lots`) → `STOCK_LOT_GAP_CHANGED` (existe). **El cliente recarga la vista previa.**
3. Sin desfases → `NO_GAPS`: `STOCK_LOT_GAP_CHANGED` (en el momento ya no hacía falta cargar lotes; el cliente recarga y activa directo).
4. `validateInitialLots` falla → clave según el `code` (tabla en 4.2.3). `SUM_MISMATCH` lleva `expected`/`received` como `BatchStockError` (valores para el mensaje).
5. (Paso 7, resuelto por `computeBlockingCause` **antes** de llamar a `validateInitialLots`, que no recibe estos estados; a `validateInitialLots` solo le quedan stock ≤ 0 y lotes > stock.) Una combinación con desfase en una sucursal cerrada, o en una variante archivada → `BATCH_BRANCH_CLOSED` / `BATCH_TARGET_DELETED`. Una variante con `trackInventory = false` y fila de stock sobrante → `GAP_NOT_DECLARABLE` (causa `INVENTORY_NOT_TRACKED`): `declareUntrackedStockService` también la rechaza (`find-expiry-variant-branch.service.ts:21`) y el guard de hoy la cuenta igual, así que no es un callejón nuevo; la interfaz lo muestra como `blockingGaps` (6.1). (Si hubiera stock en una sucursal cerrada la activación queda bloqueada hasta resolverlo; hoy en producción no hay.) El servidor aplica las mismas causas que la vista previa (`computeBlockingCause`).
6. Cantidad total de lotes ≤ `EXPIRY_ACTIVATION_MAX_LOTS` (esquema) y ≤ 50 por combinación (servicio).

#### 4.2.2 Efectos

- `fireLog` (como `update-product.action.ts:92`): `PRODUCT_UPDATED`, entidad `PRODUCT`, `toFieldsChangedDetail(['tracksExpiry'])`. No se agrega un tipo de actividad nuevo (se evita tocar `activity-log.constants.ts`, zona compartida).
- `revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout')` (cubre detalle, lista y `products/expiry`, como `declare-untracked-stock.action.ts:40`) y `await revalidateStorefront({ storeId })` (como `update-product.action.ts:105`).
- No hay notificaciones ni eventos de stock (el stock no cambia) ni movimientos de inventario.
- Respuesta: `formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.EXPIRY_ACTIVATED_WITH_LOTS, { lotsCreated })`.

#### 4.2.3 Errores (claves de mensaje)

Las claves nuevas van en `PRODUCT_EXPIRY_ERROR_MESSAGES` (`constants/messages.ts`) y en `errors.productExpiry.*` de `messages/es.json` / `en.json`, al lado de `stockLotGapChanged` (`es.json:1126`).

| Caso | Clave |
|---|---|
| Producto ya controla | `errors.productExpiry.productAlreadyTrackingExpiry` (nueva) |
| Desfases distintos a los que vio la persona, o ya no hay | `stockLotGapChanged` (existe) |
| Un desfase sin lotes | `initialLotsMissing` (nueva) |
| Suma distinta (`{expected}`, `{received}`) | `initialLotsSumMismatch` (nueva) |
| Lote en una combinación sin desfase | `initialLotsUnexpected` (nueva) |
| Fecha inválida | `initialLotDateInvalid` (nueva) |
| Fecha anterior a hoy | `initialLotDateInPast` (nueva) |
| Desfase que no se puede declarar (lotes > stock, stock ≤ 0, variante sin control de stock) | `initialLotsGapNotDeclarable` (nueva; el texto manda a «Ajustar stock» desde el detalle de la variante, **nunca** a «Igualar a los lotes») |
| Cantidad inválida | `initialLotsInvalidQuantity` (nueva) |
| Sucursal cerrada | `batchBranchClosed` (existe) |
| Producto/variante borrado | `batchTargetDeleted` (existe) |
| Sin permiso | `STORE_ERROR_MESSAGES.NO_PERMISSION` (existe) |
| Dueño con eliminación pendiente | `ownerPendingDeletion` (existe) |

### 4.3 Qué parte de la transacción vive en `data` y cuál en el servicio

| Capa | Hace | No hace |
|---|---|---|
| `run-expiry-activation-transaction.data.ts` | `prisma.$transaction`, `SET LOCAL lock_timeout`, `STOCK_TRANSACTION_OPTIONS`, entrega `tx: PrismaTransactionClient` | Lógica de negocio |
| `lock-product-for-expiry-activation.data.ts`, `lock-product-variants.data.ts` (devuelve también `track_inventory`), `list-product-stock-pairs.data.ts`, `create-batches.data.ts`, `set-product-tracks-expiry.data.ts` | Una consulta cada una, con `tx` | Decidir ni lanzar errores de negocio (devuelven filas) |
| `get-open-orders-summary.data.ts` (`getOpenOrdersSummaryData`) | **Dos** consultas (pedidos; reservas), sin `tx` (vista previa sin locks); convierte `bigint` con `Number()` | Devolver datos de clientes o importes |
| `activate-expiry-with-lots.service.ts` | Orden de locks, comparación, validación, lanzar errores, armar las filas | Importar `prisma` ni `$queryRaw` |
| `get-expiry-activation-preview.service.ts` | Pide desfases y resumen, arma las filas con etiqueta | Prisma directo |

Esto sigue la sección 4 del estándar (Prisma solo en `*.data.ts`; el tipo `PrismaTransactionClient` se importa desde `@/features/global/types`).

## 5. Cambios en código existente

Se recorrieron los tres caminos que escriben `tracksExpiry = true` (`updateFullProductData`, `enableExpiryTrackingService` y el nuevo). No hay otro: Navi (`update-product-from-ai.data.ts`) no lo escribe. Esta función no escribe pagos, reembolsos ni órdenes, y no mueve stock: no hay efecto sobre ventas salvo las reservas vivas, que quedan cubiertas porque el lote se crea por todo el stock (`assertReservationsCoveredData` no se invoca: no hay baja de stock).

| Archivo | Qué cambia | Por qué |
|---|---|---|
| `features/product-expiry/utils/validate-initial-lots.ts` (nuevo) | Validación pura | 4.0 |
| `features/product-expiry/utils/build-stock-lot-gap-rows.ts` (nuevo) y `data/get-products-with-expiry-tracking.data.ts:117-134` | Se extrae el armado de `variantLabel` a un util y esa función lo usa | Una sola fuente de la etiqueta; sin cambio de comportamiento |
| `features/product-expiry/schemas/product-expiry.schema.ts` y `schemas/index.ts` | Dos esquemas nuevos y sus tipos | 4.1, 4.2 |
| `features/product-expiry/constants/messages.ts` | Claves nuevas de error y éxito | 4.2.3 |
| `features/product-expiry/types/product-expiry.types.ts` y `types/index.ts` | Tipos del preview, del resumen de pedidos y de la entrada | — |
| `features/product-expiry/data/*.data.ts` (7 nuevos, ver 4.3: `run-expiry-activation-transaction`, `lock-product-for-expiry-activation`, `lock-product-variants`, `list-product-stock-pairs`, `create-batches`, `set-product-tracks-expiry`, más `get-open-orders-summary`) + `data/index.ts` | Funciones nuevas | 4.3 |
| `features/product-expiry/services/activate-expiry-with-lots.service.ts`, `get-expiry-activation-preview.service.ts` (nuevos) + `services/index.ts` | Servicios | 4.1, 4.2 |
| `features/product-expiry/actions/activate-expiry-with-lots.action.ts`, `get-expiry-activation-preview.action.ts` (nuevos) + `actions/index.ts` | Acciones | 4.1, 4.2 |
| `features/product-expiry/components/` (nuevos: asistente, paso de aviso, tarjeta) y `components/index.ts` | UI | Sección 6 |
| `features/product-expiry/hooks/use-expiry-activation.ts` (nuevo) + `hooks/index.ts` | Hook común | Sección 6 |
| `features/product-expiry/components/expiry-untracked-row.tsx:25-38` | Usa el hook: sin desfase llama a `handleEnableExpiryTrackingAction`; con desfase abre el asistente. El error se muestra con `translateMessageKey` y `messageValues` | Punto de entrada 3 |
| `features/products/components/admin-detail/product-expiry-toggle.tsx:31-45` | Usa el hook (la activación directa sigue siendo `updateProductAction`). Recibe `subdomain` | Punto de entrada 1 |
| `features/products/components/admin-detail/product-admin-detail-tabs.tsx:19-36,64,106` | Idem para `BatchTabEnableState`; `ProductAdminDetailTabs` recibe y pasa `subdomain` | Punto de entrada 2 |
| `features/products/components/admin-detail/product-admin-detail-content.tsx:86` y `product-details-card.tsx:208` | Pasan `subdomain` (ya lo tienen) | — |
| `features/products/types/components.ts:291,298,618` | `subdomain` en `BatchTabEnableStateProps`, `ProductAdminDetailTabsProps`, `ProductExpiryToggleProps` | — |
| `features/products/components/create-form/steps/options-variants-step.tsx` (cerca de `:2179-2204`) | **Decidido (D1 opción b, P3):** aviso con enlace al detalle cuando `isEditing`, el producto **no** controla hoy (`basicInfo.tracksExpiry` sembrado de la base, leído con el mismo `useFormContext` que el paso ya usa para `configurations`, **sin prop nueva**) y el switch está encendido; y se ocultan «Lote inicial» y «Agregar lote» en modo edición mientras el producto no controla. Sin dato nuevo: **no** hay `hasStockWithoutLots` ni cableado por `get-product-for-edit.data.ts`, `edit-product-form*.tsx`, `product-form-content.tsx` ni `types/components.ts:512` | El switch no guarda nada con o sin stock sin lote (`map-form-state-to-update-input.ts:96-132`). Archivo de 2260 líneas: cambio mínimo y localizado |
| `features/products/components/edit-form/edit-product-form-content.tsx:107` | Solo si hace falta para ocultar «Agregar lote» en edición mientras el producto no controla (un archivo; sin cableado nuevo) | D1 opción b |
| `features/product-expiry/constants/expiry-activation.constants.ts` (nuevo) | `EXPIRY_ACTIVATION_MAX_GAPS`, `EXPIRY_ACTIVATION_MAX_LOTS` (1000, ligados a `IMPORT_MAX_VARIANTS_PER_PRODUCT`), límites del asistente | 4.1 |

*Variante A pura de D1 (descartada por Horacio, 2026-11-30):* aviso solo con stock sin lote; habría costado sumar `hasStockWithoutLots` y cablearlo por unos 7 archivos (`get-product-for-edit.data.ts`, `edit-product-form.types.ts`, `edit-product-form.tsx`, `edit-product-form-content.tsx`, `shared/product-form-content.tsx`, `types/components.ts:512` y `options-variants-step.tsx`).
| `features/products/data/update-full-product.data.ts:87-91` | **Solo el comentario** (apunta a la activación con lotes) | Sin cambio de lógica |
| `features/product-expiry/services/enable-expiry-tracking.service.ts:1-18` | **Solo el comentario** (ya no hay reescritura absoluta) | Sin cambio de lógica |
| `features/product-expiry/data/has-undeclared-stock.data.ts`, `get-stock-lot-gaps.data.ts` | Comentarios (ya dicen la verdad; se agrega la referencia al camino nuevo) | — |
| `messages/es.json`, `messages/en.json` | Textos (ver 6.4) | — |
| `__tests__/features/product-expiry/expiry-list.test.tsx:432-470` | Se actualiza el test de `ExpiryUntrackedRow` (el hook consulta la vista previa antes de activar) | Tiene que seguir pasando |
| `features/product-expiry/utils/validate-initial-lots.ts` | Suma `computeBlockingCause` (ver 4.0) | Una sola regla para vista previa y servidor |
| `agent-os/audits/sales-full-audit-2026-10-28.md` (A10, M9), `agent-os/refactor-log.md`, `docs/inventory-batches-expiry.md`, `docs/product-edit-variants.md`, `agent-os/audits/navi-guide.md:137` | Notas de documentación | Requisito 10 |

**Sin cambio, a propósito:** `createBatchService`, `declareUntrackedStockService` y su diálogo, `createBatchSchema`, `declareUntrackedStockSchema` (las fechas pasadas siguen permitidas en esos flujos), `updateProductAction`, `disableExpiryTrackingService`, `getStockLotGapsData`, todo `features/sales`, `features/storefront` y `features/stores`.

## 6. Interfaz

Se leyó `agent-os/refactor-log.md` (sección 2). Casi nada de `className` propio.

### 6.1 Asistente (`ExpiryActivationWizard`)

- `Dialog responsive="drawer-mobile"` con `DialogHeader`, `DialogBody` y pie propio con `StepNavigation`/`ActionButton` (`cancel`, `back`, `next`, `confirm`), según «El pie de un diálogo». No se arma un `FormProvider` ni un `toast` a mano si se usa `Form` global; como el estado de las tarjetas es dinámico (varios lotes por tarjeta), el plan decía `useForm` + `Form` con `methods`; **al implementar se usó estado controlado con validación pura** (ver «Lo que cambió al implementar», etapa 4).
- **Paso 1: aviso de pedidos** (solo si `openOrders.count > 0`): `BaseSurface variant="warning"` con `role="status"` y `Text`; cantidad de pedidos, unidades reservadas hoy y hasta 5 filas con `#0012` y un `StatusBadge` con el estado de pago (`ORDER_PAYMENT_STATUS_TONE`; los textos salen de las claves de estado de pago que ya existen en `sales`, ver la tarea de la etapa 4). Si hay más de 5: «y N más». Sin clientes ni importes. Explica los cuatro puntos de la decisión de Horacio **más un quinto** (✅ decidido por Horacio, 2026-11-30, P2 opción a): los pedidos ya cobrados que se cancelen o reembolsen después devuelven sus unidades como stock sin lote, que se puede cargar como lote desde Vencimientos. Botones: «Cancelar» / «Entendido, continuar».
- **Desfases no declarables (`blockingGaps`) y producto demasiado grande.** Si la vista previa trae `blockingGaps` (o `tooManyGaps`), el asistente **no abre las tarjetas ni el paso de aviso**: muestra un `BaseSurface variant="warning"` por cada desfase bloqueante, con la variante, la sucursal y la causa, y la acción correcta: «Ajustá el stock desde el detalle de la variante» (nunca «Igualar a los lotes»). Solo queda el botón «Cerrar». Esto incluye la variante con `trackInventory = false` y fila de stock sobrante (causa `INVENTORY_NOT_TRACKED`: «esta variante no controla stock pero tiene unidades registradas; ajustá el stock»). Así el callejón se ve al abrir, no después de cargar fechas. Test de componente en la etapa 4.
- **Paso 2: tarjetas**. Una `BaseCard` por variante × sucursal con desfase: título con `describeGapTarget`, `Badge` «sin lote: Y», contador «asignadas X de Y» (`Text tabular`), y una fila por lote: `NumberField showStepper` (cantidad, entero, `min=1`), `InputField type="date"` con `min={today}` (el `today` del servidor) y `InputField` de código (automático `LOT-AAAA-MM-DD` hasta que se edita, la lógica de `declare-untracked-stock-dialog.tsx:32-65`, extraída a un util compartido para no copiarla). Botones por tarjeta: «Dividir en otro lote» y «Quitar» (de a uno, nunca deja menos de uno). Al agregar un lote nuevo se pre-llena con lo que falta.
- **«Misma fecha para todas»**: `Button variant="outline" size="sm"` + `InputField type="date"` arriba de las tarjetas; copia la fecha a todos los lotes que no tengan una.
- **Confirmar** (`ActionButton action="confirm"` con `label`): deshabilitado hasta que todas las tarjetas sumen exacto, todas las fechas sean válidas y ≥ `today`, y todas las cantidades ≥ 1. Cada tarjeta muestra su estado con `Text tone="success"` / `"warning"`.
- **Descartar:** cerrar con datos cargados abre `ConfirmDialog` («Se pierden los lotes cargados»). Sin datos, cierra directo.
- **Estados:** *cargando* de la vista previa: el botón que dispara el hook queda con `isLoading` (nada se abre hasta tener los datos; si tarda, `Spinner`). *Vacío:* si la vista previa vuelve sin desfases, no se abre el asistente (se activa directo). *Error* de la vista previa o del envío: `toast.error(translateMessageKey(result.message, tGlobal, fallback, result.messageValues))`. `STOCK_LOT_GAP_CHANGED`: el asistente vuelve a pedir la vista previa, **conserva las fechas** de las combinaciones que sigan con desfase (las cantidades se vuelven a pedir si la suma ya no coincide) y muestra un `BaseSurface variant="info"` arriba: «El stock cambió mientras cargabas los lotes. Revisá los números».
- **Teclado:** el área de Vencimientos no define atajos de pantalla para estos diálogos; se usa solo el foco y Enter de los componentes globales. Sin atajos nuevos.
- **Celular:** hoja inferior (`drawer-mobile`); tarjetas en una columna.

### 6.2 Hook común `useExpiryActivation`

`features/product-expiry/hooks/use-expiry-activation.ts` recibe `{ subdomain, productId, activateDirect: () => Promise<ServerResponse>, onActivated?: () => void }` y devuelve `{ start, isPending, wizard }` (`wizard` = el elemento `<ExpiryActivationWizard />` para renderizar junto al botón o al switch).

El hook recibe además `directPermission: 'can_update_products' | 'can_manage_stock'`: el permiso que necesita **la activación directa de ese punto de entrada**. Toggle y pestaña pasan `can_update_products`; la fila de Vencimientos pasa `can_manage_stock` (como `handle-enable-expiry-tracking.action.ts:18`).

`start()`: (1) pide la vista previa (que acepta cualquiera de los dos permisos); (2) `alreadyTracking` → `router.refresh()`; (3) sin `gaps` ni `blockingGaps` **y con `tooManyGaps` en `false`** (con `tooManyGaps` la vista previa devuelve las listas vacías y solo la bandera: mirarla ANTES de este caso, o se activaría directo y el servidor rechazaría con `PRODUCT_HAS_UNTRACKED_STOCK`) → si la bandera que corresponde a `directPermission` (`canActivateDirect` o `canDeclareLots`) es verdadera, `activateDirect()`; si no, `toast.error` de permiso; si `activateDirect()` falla con `PRODUCT_HAS_UNTRACKED_STOCK` (apareció stock entre medio) vuelve al paso 1; (4) con `gaps` (y sin `blockingGaps` ni `tooManyGaps`) y `!canDeclareLots` → `toast.error` con la clave única `store.productExpiry.activation.noPermission`; con `gaps` y sin `canActivateDirect` → mismo mensaje (la activación con lotes exige los dos); (5) con `blockingGaps` o `tooManyGaps` → abre el asistente en modo aviso (sin tarjetas); (6) con `gaps` declarables → abre el asistente. Al terminar bien la **activación directa**: `toast.success`, `router.refresh()`.

**El éxito de la activación con lotes lo hace el asistente, no este hook** (decidido al implementar la etapa 4, revisión de código): `ExpiryActivationWizard` (vía `useExpiryActivationForm`) muestra el `toast.success`, cierra (`onOpenChange(false)`), hace `router.refresh()` y recién después llama a `onActivated?.()`. Por eso el hook de este punto **no** repite toast ni refresh en ese camino: su `onActivated` solo actualiza su propio estado (por ejemplo, el switch del toggle queda encendido). Si el asistente se cierra sin `onActivated` (cancelar, descartar, `alreadyTracking`, o el aviso «el stock cambió y ya no quedan unidades sin lote»), el hook deja el estado como estaba (el switch vuelve a apagado). Además, el asistente toma la vista previa que recibe **al abrirse** (props `preview`, `open`) y descarta lo cargado al cerrar: el hook tiene que pedir una vista previa nueva en cada `start()` y montar el asistente con un `key` que cambie en cada apertura (así no se ve un cuadro con los datos de la vez anterior).

Cada punto de entrada pasa su propia activación directa: toggle y botón de la pestaña → `updateProductAction(productId, { basicInfo: { tracksExpiry: true } })` (como hoy); fila de Vencimientos → `handleEnableExpiryTrackingAction`. El toggle del detalle mantiene el estado optimista: se enciende al abrir el asistente solo cuando se confirma; si se cancela, vuelve a apagado.

Desactivar (`checked = false`) no cambia: va directo a `updateProductAction`.

### 6.3 Aviso del formulario de edición (✅ D1, decidido por Horacio el 2026-11-30)

En `options-variants-step.tsx`, junto al enlace de vencimientos que ya existe (`expiryManageLink`): cuando `isEditing`, el producto no controla hoy (`basicInfo.tracksExpiry`, sembrado de la base) y el switch (`configurations.tracksExpiry`) está encendido. El paso lee `basicInfo` con el **mismo `useFormContext`** que ya usa para `configurations` (`getValues('basicInfo')` o `watch`); **no se agrega ninguna prop** (una prop nueva reabriría el cableado que se evitó), un `BaseSurface variant="warning" padding="sm"` con `Text` y un `Link` al detalle del producto (`/${locale}/stores/${subdomain}/products/${productId}?tab=batches`, `PRODUCT_DETAIL_TAB_PARAM`). El texto es el de los requisitos. En ese mismo estado (edición, no controla hoy) se ocultan «Lote inicial» y «Agregar lote». Sin `hasStockWithoutLots` y sin cableado.

*Decisión del usuario que esto amplía:* requirements decidió «opción A: aviso con enlace cuando hay stock sin lote». Horacio confirmó (P3 opción b, 2026-11-30) la ampliación: (1) el aviso sale también sin stock sin lote y (2) se ocultan las secciones que no se guardan. La variante A pura quedó descartada (nota al final de la sección 5).

### 6.4 Textos nuevos (es y en)

Se agregan a `messages/es.json` y `messages/en.json` junto a la clave hermana `store.productExpiry.stockGaps` (`es.json:4123`) y `store.productExpiry.enableState` (`es.json:4335`). En `errors.productExpiry`, al lado de `stockLotGapChanged` (`es.json:1126`). En `success.productExpiry`, al lado de `untrackedStockDeclared`. En `products.create.steps.optionsVariants` para el aviso del formulario (junto a `expiryManageLink`).

```
store.productExpiry.activation.title / description / ordersTitle / ordersDescription / ordersReserved / ordersMore /
  ordersPoint1..5 / blockedTitle / blockedCause.* / blockedAdjustStock / tooManyGaps / close / ordersContinue / cancel / assigned / unassigned / pendingUnits / splitLot / removeLot /
  sameDateForAll / applyDate / quantityLabel / expiryDateLabel / batchCodeLabel / batchCodePlaceholder /
  confirm / discardTitle / discardDescription / discardConfirm / gapChangedNotice /
  stepOrders / stepLots
  (todas en la etapa 4, MENOS `noPermission`: esa clave se crea solo en la etapa 5a, junto al hook que la usa)
store.productExpiry.activation.noPermission   (etapa 5a, única clave de «falta permiso»)
errors.productExpiry.productAlreadyTrackingExpiry, initialLotsMissing, initialLotsSumMismatch, initialLotsUnexpected,
  initialLotDateInvalid, initialLotDateInPast, initialLotsGapNotDeclarable, initialLotsInvalidQuantity
  (una sola clave de «falta permiso de stock»: store.productExpiry.activation.noPermission, la del hook)
errors.productExpiry.productHasUntrackedStock   (texto nuevo, ver abajo)
success.productExpiry.expiryActivatedWithLots
products.create.steps.optionsVariants.expiryActivateFromDetail
```

Texto del quinto punto del aviso `ordersPoint5` (es, decidido, P2): «Los pedidos ya cobrados que se cancelen o reembolsen después devuelven sus unidades como stock sin lote; podés cargarlo como lote desde Vencimientos.» El punto 3 («al cobrarse descontarán de los lotes nuevos») queda como está para los pedidos por cobrar.

Texto de `initialLotsGapNotDeclarable` (es): «Este stock no se puede cargar como lote acá (hay más lotes que unidades, o el stock no es positivo). Ajustá el stock desde el detalle de la variante y volvé a intentar.»

Texto nuevo de `productHasUntrackedStock` (es): «En alguna sucursal, el stock de este producto no coincide con sus lotes. Activá el control desde el detalle del producto: ahí se cargan los lotes con sus fechas.» (en: equivalente).

## 7. Permisos

| Acción o pantalla | Permiso |
|---|---|
| Vista previa (`getExpiryActivationPreviewAction`) | **Cualquiera** de `can_update_products` o `can_manage_stock` (dueño: siempre), calculado desde `isOwner` y `permissions` del contexto de acceso (4.1). Devuelve `canActivateDirect` (`can_update_products`) y `canDeclareLots` (`can_manage_stock`); el resumen de pedidos solo con `canDeclareLots` |
| Activar con lotes (`activateExpiryWithLotsAction`) | `can_update_products` **y** `can_manage_stock` (dueño: siempre) + chequeo de dueño con eliminación pendiente (decisión del usuario, no cambia) |
| Activar sin desfase | Igual que hoy, **también en la fila de Vencimientos**: toggle y pestaña, `can_update_products` (`updateProductAction`); fila, `can_manage_stock` (`handleEnableExpiryTrackingAction`). Cada punto de entrada pasa su permiso al hook (6.2) |
| Asistente | Las **tarjetas** (y el paso de pedidos) solo se abren con `canDeclareLots` **y** `canActivateDirect` (los dos); si no, mensaje de permiso. El **modo aviso** (`blockingGaps` / `tooManyGaps`) se abre con cualquiera de los dos (solo muestra variante, sucursal y causa) |
| Aviso del formulario de edición | Se ve igual que el formulario (quien puede editar) |

No se agregan permisos ni se cambian los existentes.

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Sin conexión al abrir el asistente o al confirmar | La acción falla; `toast.error` genérico (`ACTION_FAILED`); nada se guardó; los datos del asistente siguen en pantalla para reintentar. No hay modo sin conexión para esta acción | `actionWrapper`, hook |
| Una venta cambia el stock mientras el asistente está abierto | Rechazo `STOCK_LOT_GAP_CHANGED`; el asistente recarga, conserva fechas y avisa | Servicio (paso 6), asistente |
| Una venta está en curso y toma la misma fila | La activación espera el lock de la fila (hasta 10 s); si no llega, mensaje de lock ocupado (ya traducido) | Pasos 4, `actionWrapper` |
| Doble clic / dos pestañas | La segunda falla con `PRODUCT_ALREADY_TRACKING_EXPIRY`; no hay lotes duplicados. Además el botón se deshabilita mientras está pendiente | Paso 2, asistente |
| Reserva viva (pedido abierto) | Los lotes cubren todo el stock, así que la reserva queda cubierta; el pedido no se toca | Diseño (sin bajas de stock) |
| Pedido abierto **por cobrar** que se cobra después | Descuenta de los lotes nuevos por FIFO (flujo normal de venta) | `deductOrderStockData` (sin cambios) |
| Sucursal cerrada con stock en el medio | `BATCH_BRANCH_CLOSED` y nada se guarda | Paso 7 |
| Variante archivada o producto borrado en el medio | `BATCH_TARGET_DELETED` | Pasos 2 y 3 |
| Producto de otra tienda (IDOR) | `BATCH_NOT_FOUND`; el `store_id` va en el lock del producto | Paso 2 |
| Producto ya controla vencimientos | `PRODUCT_ALREADY_TRACKING_EXPIRY`; el cliente refresca | Paso 2, hook |
| Stock negativo, o lotes que suman más que el stock | No se puede declarar acá: la vista previa lo separa en `blockingGaps`, el asistente muestra un aviso por cada uno (sin tarjetas) y manda a «Ajustar stock»; el servidor lo rechaza igual con `GAP_NOT_DECLARABLE` | `computeBlockingCause`, asistente, `validateInitialLots` |
| Variante con `trackInventory = false` y fila de stock sobrante | Mismo tratamiento: `blockingGaps` con causa `INVENTORY_NOT_TRACKED`; aviso en el asistente, la activación queda bloqueada hasta ajustar el stock. No es un callejón nuevo: el guard de hoy la cuenta igual | `computeBlockingCause`, asistente |
| Pedido ya cobrado (`PAID` / `PARTIALLY_PAID`) que se cancela o reembolsa después de activar | Ese pedido descontó stock antes de activar, sin `BatchConsumption`. Al reponer, `restockBatchInventory` no encuentra lotes consumidos (`features/sales/data/restock-order-inventory.data.ts:186-190`, `features/product-expiry/utils/deduct-batch-inventory-fifo.ts:84-124`) y las unidades vuelven como **stock sin lote**: aparece como desfase en Vencimientos y se resuelve con «Cargar como lote». El aviso lo advierte (quinto punto, ✅ P2). No se cambia ventas | Aviso del asistente, `declareUntrackedStockService` (sin cambio) |
| Venta offline que se sincroniza después de activar | Funciona por el camino normal: `deductOrderStockData` con `offlineReplay` descuenta de los lotes nuevos por FIFO; el caso `tolerateShortStock` sigue igual | `deductOrderStockData` (sin cambios) |
| Una venta o ajuste que ya había leído `tracksExpiry = false` y espera la fila de stock cuando commitea la activación | Descuenta stock sin tocar lotes: queda un desfase inverso. **Limitación conocida, no cubierta** (✅ P1 opción a); misma ventana que el toggle de hoy | Documentada en 4.2; se detecta en Vencimientos |
| Empleado con solo `can_manage_stock` en la fila de Vencimientos, producto sin desfase | Activa directo como hoy (la vista previa acepta cualquiera de los dos permisos) | Acción de vista previa, hook |
| Empleado con solo uno de los dos permisos y producto con desfase | La vista previa responde; el hook muestra el mensaje de permiso y no abre el asistente | Hook |
| Combinación con algunos lotes y stock mayor | Se pide solo la diferencia | `validateInitialLots` |
| Fecha pasada | Bloqueada en el campo (`min`) y en el servidor. Las unidades ya vencidas se sacan antes con un ajuste manual | Asistente, esquema, `validateInitialLots` |
| Cambia el día mientras el asistente está abierto (pasada la medianoche de Argentina) | El servidor usa su propio «hoy»: un lote con fecha de ayer se rechaza con `initialLotDateInPast` | Servicio |
| Variante con «Stock ilimitado» y filas de stock | No debería existir (se borran las filas al volverla ilimitada). El guard actual cuenta cualquier desfase; se mantiene igual; si existiera, cae en `blockingGaps` (arriba). Se verifica en la etapa 0 | Etapa 0 |
| Se cierra el asistente con datos | Confirmación para descartar; nada se persiste | Asistente |
| Falla a mitad de la transacción | Se revierte todo: no quedan lotes ni `tracksExpiry = true` | Transacción única |
| Desactivar justo después | Se rechaza con `PRODUCT_HAS_ACTIVE_BATCHES` (regla existente) | Sin cambio |
| Código de lote repetido entre tarjetas | Permitido: no hay unicidad en `ProductBatch.batchCode` | — |
| Muchas variantes × sucursales | Límites `EXPIRY_ACTIVATION_MAX_GAPS` / `MAX_LOTS` (1000 = 250 variantes × 4 sucursales, ligados a `IMPORT_MAX_VARIANTS_PER_PRODUCT = 250`); si se superan, la vista previa avisa (`tooManyGaps`) en vez de dejar que el esquema rechace sin salida; las tarjetas se listan con scroll en el cuerpo del diálogo | Esquema, vista previa, asistente |
| Fecha con formato inválido (no `YYYY-MM-DD`) | Rechazo del esquema (`matches`) antes del servicio; el día de calendario inválido (`2026-02-30`) lo rechaza `validateInitialLots` | Esquema, función pura |

## 9. Tests

Unitarios con `bun run test`; de base con `*.dbtest.ts` (**se escriben pero no se corren**, decisión de Horacio; ver `tasks.md`). Nunca correr `*.integration.test.ts`.

| Etapa | Unitarios | De base (`*.dbtest.ts`, solo escritos) |
|---|---|---|
| 0 | Toggle y `BatchTabEnableState` muestran el mensaje real del servidor (el arreglo sin commitear) | — |
| 1 | `validate-initial-lots.test.ts` (todos los códigos, hoy mismo vale, suma exacta, división, combinaciones con lotes existentes, desfase no declarable, `computeBlockingCause` con sus cinco causas); `activate-expiry-with-lots.schema.test.ts` (incluye formato de fecha `YYYY-MM-DD` y que `MAX_GAPS >= IMPORT_MAX_VARIANTS_PER_PRODUCT`); **nuevo:** `enable-expiry-tracking.service.test.ts` (unidad, con `hasUndeclaredStockData` mockeado: rechaza con desfase `PRODUCT_HAS_UNTRACKED_STOCK`, activa sin desfase, rechaza producto de otra tienda) | — |
| 2a | `activate-expiry-with-lots-lock-order.test.ts` (tx falsa que registra llamadas, al estilo de `__tests__/features/product-expiry/stock-lock-order.test.ts`: sucursales → producto → variantes → filas de stock ordenadas → lotes; **ningún** `variantInventory.update`/`inventoryMovement.create`; error de producto ya controlado, borrado, otra tienda, sucursal cerrada, variante sin control de stock con fila sobrante, `STOCK_LOT_GAP_CHANGED`, autoverificación que falla) | `expiry-activation.dbtest.ts` (éxito sin mover stock ni movimientos, rollback total si falla el último lote, venta concurrente —solo la que espera la fila con `tracksExpiry` leído después; el caso de la limitación 4.2 queda anotado como no probado—, doble envío, sucursal cerrada, variante archivada, producto borrado, tienda ajena, división en varios lotes) |
| 2b | `get-expiry-activation-preview.service.test.ts` (sin permiso de stock no hay resumen; `gaps` y `blockingGaps` separados con su causa, incluida la variante sin control de stock con fila sobrante; `tooManyGaps`; ya controla); test de conversión `bigint` → `Number` del resumen de pedidos | `expiry-activation-open-orders.dbtest.ts` (cuenta OPEN y no QUOTE, cualquier estado de pago, `DISTINCT`, límite de 5, reservas vivas vs vencidas, sin datos de cliente en el resultado) |
| 3 | `activate-expiry-with-lots.action.test.ts` (permisos: falta uno de los dos, dueño con eliminación pendiente, `revalidatePath` y `revalidateStorefront` llamados, `fireLog`) y `get-expiry-activation-preview.action.test.ts` (**solo `can_update_products`** → ok con `canActivateDirect` y sin `canDeclareLots`; **solo `can_manage_stock`** → ok con `canDeclareLots` y sin `canActivateDirect`; ninguno → `NO_PERMISSION`; sin `canDeclareLots` no hay resumen) | — |
| 4 | `expiry-activation-wizard.test.tsx` con `render-with-intl` (paso de aviso presente/ausente, quinto punto del aviso, «Entendido, continuar», tarjetas, dividir, contador, misma fecha, confirmar deshabilitado, descartar con confirmación, `STOCK_LOT_GAP_CHANGED` conserva fechas; **`blockingGaps`: un aviso por desfase con su causa, sin tarjetas, mensaje de «Ajustar stock» y nunca «Igualar a los lotes»; caso con `trackInventory = false` y fila de stock sobrante; `tooManyGaps`**) | — |
| 5a | `use-expiry-activation.test.tsx` (sin desfase → activación directa; con desfase → asistente; `blockingGaps` → asistente en modo aviso; `alreadyTracking`; permisos; **empleado solo con `can_manage_stock` en la fila, sin desfase: activa**; **solo `can_update_products` en el toggle, sin desfase: activa**); toggle del detalle | — |
| 5b | `BatchTabEnableState`, `ExpiryUntrackedRow` (con y sin desfase, con `directPermission`); aviso del formulario de edición (se ve con `isEditing` + no controla hoy + switch encendido; no se ve si ya controla; «Lote inicial» oculto) | — |
| 6 | Revisión de documentación y suite completa | — |

**Tienen que seguir pasando (existen, verificados):** `__tests__/features/product-expiry/stock-lock-order.test.ts` (incluye `declare-untracked`), `create-batch-locks.test.ts`, `expiry-list.test.tsx` (se ajusta la parte de la fila), `__tests__/features/products/update-full-product-lock-order.test.ts` y `edit-product-form-controlled.test.tsx`. El archivo `features/product-expiry/__tests__/enable-expiry-tracking.service.test.ts` **ya existe** y escribe en la base real (ver revisión de la etapa 1); el test de unidad del guard se agrega aparte en la etapa 1. `product-expiry-tab.test.ts` también existe y no se cita. Los `*.integration.test.ts` existentes (por ejemplo `stock-lot-gaps.integration.test.ts`, `batch-stock-delta.integration.test.ts`) **no se corren**.

## 10. Decisiones técnicas

- ✅ **D-1. Las fechas viajan como `YYYY-MM-DD`** y se guardan a medianoche UTC. Razón: es lo que lee `isBatchExpired`; un `Date` serializado cambia de día según la zona.
- ✅ **D-2 (decidida por Horacio, 2026-11-30, P4 opción a). La cantidad a cubrir es `stock − lotes existentes`**, no el stock entero. Razón: la regla de producto dice «suman exactamente su stock», pero un producto sin control puede tener lotes sueltos con cantidad > 0; con `stock − lotes` se cumple también la autoverificación («sin desfases al final»). Para la remera (sin lotes) es idéntico y en la práctica casi no ocurre (desactivar exige 0 lotes). Reinterpreta una decisión del usuario, y Horacio la confirmó.
- ✅ **D-3. Se bloquean todas las sucursales de la tienda y todas las filas de stock del producto**, no solo las del desfase. Razón: así el recálculo bajo lock no se pierde una combinación que apareció entre medio; son pocas filas (`lockStoreBranchesForStockData` ya lo hace en `updateFullProductData`). Lo que se cuele entre medio lo atrapa el autochequeo.
- ✅ **D-4. Producto con `FOR NO KEY UPDATE`** (no `FOR UPDATE`). Razón: serializa dos activaciones y las ediciones del producto sin frenar las ventas (sus claves foráneas piden `KEY SHARE`). Mismo modo que `update-full-product.data.ts:80`.
- ✅ **D-5. Transacción abierta desde un `data`** (`runExpiryActivationTransactionData`) con `SET LOCAL lock_timeout = '10s'`. Razón: el estándar (sección 4) y el análogo de empleados; detrás del pooler el `lock_timeout` de arranque se ignora.
- ✅ **D-6. Actividad: `PRODUCT_UPDATED`** con `tracksExpiry`, sin tipo nuevo. Razón: no tocar `activity-log.constants.ts`; es lo que registra hoy el toggle.
- ✅ **D-7. Vista previa sin permiso de stock:** devuelve `canDeclareLots = false` y no entrega el resumen de pedidos. Razón: lo mínimo que ve cada permiso.
- ✅ **D-8. El estado del pedido en el aviso es el estado de pago** (el `lifecycleStatus` siempre es `OPEN`). Razón: es lo que distingue un pedido de otro.
- ✅ **D-9. El pedido más reciente primero**, máximo 5, con «y N más».
- ✅ **D-10. Límites** 1000 desfases (variante × sucursal: 250 variantes × 4 sucursales) y 1000 lotes (constantes ligadas a `IMPORT_MAX_VARIANTS_PER_PRODUCT = 250`, con aviso `tooManyGaps` si se superan), 50 lotes por combinación, código de lote hasta 100 caracteres. Razón: defensa contra entradas enormes sin dejar productos legítimos sin salida; 1000 lotes × ~9 columnas ≈ 9000 parámetros, lejos del límite de Postgres.
- ✅ **D-13. Sin índice nuevo.** La consulta de pedidos usa `orders(store_id, lifecycle_status)` y `order_items(variant_id)`, que ya existen. No agregar índice ni migración.
- ✅ **D-14. La vista previa acepta cualquiera de los dos permisos** y devuelve `canActivateDirect` / `canDeclareLots`; cada punto de entrada pasa su permiso al hook. Razón: no quitarle a la fila de Vencimientos el acceso que hoy tiene con solo `can_manage_stock`. La activación con lotes sigue exigiendo los dos (decisión del usuario).
- ✅ **D-15. Los desfases no declarables se muestran como aviso** (`blockingGaps`) y no abren las tarjetas; la salida es «Ajustar stock». Resuelve D2 con la opción (a).
- ✅ **D-11. El util del código automático `LOT-AAAA-MM-DD` se extrae** y lo comparten el diálogo de «Cargar como lote» y el asistente (cambio sin cambio de comportamiento en el diálogo). Razón: evitar una tercera copia.
- ✅ **D-12. El mensaje de la fila de Vencimientos** pasa a `translateMessageKey` (como el arreglo del toggle). Razón: hoy ignora `messageValues`.

- ✅ **D1 (decidida por Horacio, 2026-11-30, P3 opción b). Formulario de edición: el switch de vencimientos no guarda nada hoy.** `map-form-state-to-update-input.ts:96-132` no envía `tracksExpiry` ni `initialBatch`; el switch del paso 3 solo cambia el estado del formulario y muestra la sección «Lote inicial» (que no se guarda) y la de «Agregar lote» (`edit-product-form-content.tsx:107`). Esa sección, después de guardar, llama a crear lote y falla con `PRODUCT_NOT_TRACKING_EXPIRY` porque el producto sigue sin controlar. O sea, la decisión «el switch no se guarda hasta que el producto esté activado» ya se cumple por accidente, pero el formulario engaña (parece que activa).
  - **Estado: ✅ decidido (b).** El plan implementa la opción (b): aviso con enlace siempre que el switch esté encendido y el producto no controle hoy, y ocultar «Lote inicial» y «Agregar lote» en edición mientras no controle. Se elimina `hasStockWithoutLots` y su cableado. Esto **amplía** la decisión del usuario («opción A: aviso con enlace cuando hay stock sin lote»); Horacio lo confirmó. La variante A pura (aviso solo con stock sin lote, con `hasStockWithoutLots` cableado por ~7 archivos) quedó descartada.
- ✅ **D2 (resuelta con la opción a). Desfase no declarable** (lotes que suman más que el stock, stock ≤ 0, sucursal cerrada, variante archivada o sin control de stock). Se rechaza y la interfaz lo muestra al abrir (`blockingGaps`, 6.1), mandando a «Ajustar stock» (no a «Igualar a los lotes», que exige control activo). Razón: un producto sin control casi no puede tener lotes con cantidad > 0 y en producción no hay stock negativo; igualar el stock movería stock y contradice «el stock no cambia». La etapa 0 confirma con `SELECT` si hay casos reales.

## 11. Coordinación con la hoja de ruta

Se leyó `agent-os/audits/launch-roadmap-2026-11.md` (zonas en la sección 2).

**Ítems que toca o resuelve**

| Ítem | Relación |
|---|---|
| R-10 (regla `isStockTracked`) | **No se llama ni se cambia.** El caso de variantes ilimitadas con filas de stock está en la sección 8 |
| R-19 (auditorías de cierre: «sucursales con lotes pendientes») | Cerca: un asistente que deja lotes consistentes ayuda; no lo resuelve |
| R-20 / H4 (rutas que mueven stock sin dejar movimiento) | No empeora: la activación no mueve stock, por eso no deja movimiento |
| R-33 (ruta de reportes de vencimientos en el sidebar) | No toca |
| R-34 (lápiz gris con explicación, enlace a la sección) | Mismo estilo de aviso con enlace al detalle |
| R-11, R-12, R-15, R-16 (POS y caja, de Horacio) | **No chocan:** no se modifica ningún archivo de `features/sales`, `features/storefront`, `features/cash-registers` ni `app/[locale]/s/` |
| R-17 (carga masiva), R-65, R-66 (sucursal en el alta) | Sin relación directa; si la carga masiva crea productos con control de vencimientos, usa el camino de creación (con lotes iniciales), no este |

**Archivos de zonas ajenas (zona de Arturo: administración de productos, stock, vencimientos) que se modifican, para avisarle antes**

- Todo `features/product-expiry/` (archivos nuevos y los comentarios de `has-undeclared-stock.data.ts`, `get-stock-lot-gaps.data.ts`, `enable-expiry-tracking.service.ts`, la fila `expiry-untracked-row.tsx`, `get-products-with-expiry-tracking.data.ts`, `declare-untracked-stock-dialog.tsx`).
- `features/products/`: `product-expiry-toggle.tsx`, `product-admin-detail-tabs.tsx`, `product-admin-detail-content.tsx`, `product-details-card.tsx`, `types/components.ts` (`:291,298,618`), `data/update-full-product.data.ts` (solo comentario), `edit-form/edit-product-form-content.tsx` (solo si hace falta ocultar «Agregar lote»), **`create-form/steps/options-variants-step.tsx`** (archivo grande y muy tocado; mayor riesgo de conflicto). Con D1 (b) **ya no** se tocan `types/edit-product-form.types.ts`, `data/get-product-for-edit.data.ts`, `edit-form/edit-product-form.tsx` ni `shared/product-form-content.tsx` (solo la variante A pura los toca).
- **`features/sales/`: no se toca nada** (la limitación de 4.2 no se corrige acá; si se cierra después, sumaría `deduct-order-stock.data.ts` y `restock-order-inventory.data.ts`, zona de Horacio).
- `messages/es.json` y `messages/en.json` (compartidos: riesgo de conflicto de merge; se editan solo bloques `store.productExpiry`, `errors.productExpiry`, `success.productExpiry` y `products.create.steps.optionsVariants`).
- `agent-os/audits/sales-full-audit-2026-10-28.md`, `agent-os/refactor-log.md`, `docs/*`.
- **Importados sin modificar** (zona de Horacio y compartida): `features/sales/utils/active-reservation.ts`, `features/sales/data/lock-variant-inventories.data.ts`, `features/sales/constants/order-status-tone.constants.ts`, `features/stores/data/lock-branches-for-stock.data.ts`, `features/storefront/services/revalidate-storefront.service.ts`.
- **Zona compartida (sección 2 del plan de la hoja de ruta):** no se toca `isStockTracked`; se **usan** los permisos de empleados (sin cambios), migraciones (ninguna), variables de entorno (ninguna). No hay que coordinar migraciones.

**Aviso a Arturo (corregido en la revisión 1): ANTES de la etapa 1**, porque la etapa 1 ya edita `messages/es.json`, `messages/en.json`, `update-full-product.data.ts` y `enable-expiry-tracking.service.ts`, y la etapa 2 crea archivos en `features/product-expiry/`. Es una tarea del coordinador en la etapa 0. Antes de la etapa 5b se repite solo el recordatorio por `options-variants-step.tsx`.

**Fechas.** Estimación total ≈ 6 días de trabajo (ver `tasks.md`). La hoja de ruta tiene la beta cerrada el ~30 de noviembre y el lanzamiento público del 14 al 18 de diciembre; este trabajo no es un ítem de la hoja de ruta, pero desbloquea a un cliente real (la remera de `lo-de-mauri`). Si no entra todo:
- **Mínimo para la beta:** etapas 0, 1, 2a, 2b, 3, 4 y 5a (activación atómica, vista previa, acciones, asistente, hook y toggle del detalle). Con eso un producto con stock se puede activar desde el detalle. Sin 2b no hay aviso de pedidos, que es una decisión del usuario: 2b es parte del mínimo.
- **Para el lanzamiento público:** 5b (pestaña Lotes, fila de Vencimientos y aviso del formulario) y la etapa 6 (documentación).

## 12. Fuera de alcance

- Cambiar la regla de desactivación (`PRODUCT_HAS_ACTIVE_BATCHES`).
- Activar con desfase por el camino genérico (`updateFullProductData`) sin pasar por los lotes.
- Meter el asistente dentro del formulario de edición.
- Mostrar presupuestos (`QUOTE`), datos de clientes o importes en el aviso.
- Corregir fechas de lotes ya creados (se usa el reporte y ajuste existente).
- Bloquear fechas pasadas en «Agregar lote» o «Cargar como lote» (hoy se permiten; solo la activación las bloquea).
- Cualquier cambio de Prisma, de su versión, del esquema o migraciones.
- Un tipo de actividad nuevo en el historial.
- Permitir que la activación iguale el stock a los lotes (ver D2).
- **Ítem aparte (no se hace acá):** cerrar la ventana de `tracksExpiry` en ventas y ajustes (releer `tracksExpiry` después de `lockVariantInventoriesData` en `deductOrderStockData` y `restockOrderInventoryData`, y en `adjust/transfer/update-inventory`), con su test propio. Zona de Horacio (`features/sales`). Ver 4.2 y P1 (decidida: opción a).
- Cambiar cómo se restituyen los pedidos ya cobrados que se reembolsan después (vuelven como stock sin lote; ver P2, decidida: opción a).

## Preguntas abiertas para el usuario

Ninguna. Las cuatro preguntas provisionales (P1 a P4) las respondió Horacio el 2026-11-30, todas con la opción recomendada que el plan ya implementaba. Registro:

- ✅ **P1. Ventana de `tracksExpiry` en ventas (hallazgo 2). Decidido: (a)** documentarla como limitación conocida, sin tocar ventas (ventana de milisegundos, la misma que tiene el toggle de hoy); la opción (b) (releer `tracksExpiry` después de tomar los locks en `deductOrderStockData` y `restockOrderInventoryData`) queda como ítem aparte con test propio, fuera de alcance.
- ✅ **P2. Pedidos ya cobrados que se cancelan o reembolsan después (hallazgo 3).** El punto «al cobrarse descontarán de los lotes nuevos» no vale para `PAID` / `PARTIALLY_PAID`. Opciones: (a) mantener el aviso y sumar un quinto punto («los pedidos ya cobrados que se cancelen o reembolsen después devuelven sus unidades como stock sin lote, que se puede cargar como lote desde Vencimientos»); (b) mostrar solo los pedidos por cobrar (cambia la decisión de «cualquier estado de pago»). **Decidido: (a).** El quinto punto amplía los cuatro de la decisión original.
- ✅ **P3. Aviso del formulario de edición (D1 + hallazgo 8).** Opciones: (a) lo decidido: aviso solo con stock sin lote (cuesta `hasStockWithoutLots` y unos 7 archivos de cableado, y el switch igual no guarda nada sin stock sin lote); (b) aviso siempre que el switch esté encendido y el producto no controle, más ocultar «Lote inicial» y «Agregar lote» en edición (sin dato extra); (c) reemplazar el switch por una fila con el enlace. **Decidido: (b).** Amplía la «opción A» que el usuario había decidido.
- ✅ **P4. Lectura de D-2.** Si un producto sin control tuviera lotes sueltos, el asistente pide solo la diferencia (`stock − lotes`) y no el stock entero. Opciones: (a) sí; (b) exigir el stock entero (duplicaría unidades). **Decidido: (a)** (es la única lectura con la que el stock no cambia y no queda desfase).

## Cambios por revisión 1

| Hallazgo | Gravedad | Cómo se resolvió |
|---|---|---|
| 1 | importante | 4.1, 6.2, 7 y 9: la vista previa acepta cualquiera de los dos permisos y devuelve `canActivateDirect` / `canDeclareLots`; el hook recibe `directPermission`; tests en etapas 3 y 5a. La activación con lotes sigue exigiendo los dos |
| 2 | importante | 4.2 («Limitación conocida»), 8 y 12: documentada como limitación y como ítem aparte; no se toca ventas. ❓ P1 |
| 3 | importante | 6.1, 6.4, 8: quinto punto del aviso y dos filas nuevas (pedido pagado reembolsado después; venta offline sincronizada después). ❓ P2 |
| 4 | importante | 4.0 (`computeBlockingCause`), 4.1 (`gaps` vs `blockingGaps`), 4.2.3, 6.1, 6.2, 8, 9: aviso por desfase, sin tarjetas, mensaje a «Ajustar stock»; test en etapa 4. D2 resuelta con (a) |
| 5 | importante | 2 y 9: tests reales citados; test nuevo `enable-expiry-tracking.service.test.ts` en etapa 1 |
| 6 | menor | 11 y `tasks.md`: el aviso a Arturo es antes de la etapa 1 |
| 7 | menor | `tasks.md` etapa 0: cómo correr los `SELECT` |
| 8 | menor | 5, 6.3, 10 (D1): condición simplificada, sin `hasStockWithoutLots`. ❓ P3 |
| 9 | menor | 4.1: `Number()` en `bigint`; un solo nombre (`getOpenOrdersSummaryData`) y «dos consultas»; topes de 1000 ligados a la constante de importación con `tooManyGaps`; regex de fecha en 4.2; variante sin control de stock en 4.2.1 y 8 |
| 10 | menor | `tasks.md`: etapas 2a/2b y 5a/5b; «mínimo para la beta» en 11 coincide con las etapas |
| 11 | menor | 10 (D-2) pasa a ❓ provisional. P4 (hoy ✅, ver revisión 2) |
| 12 | menor | 6.4: una sola clave `store.productExpiry.activation.noPermission` |
| 13 | menor | 4.1 y D-13: no hace falta índice nuevo |

## Cambios por revisión 2

Decisiones: Horacio respondió P1 a P4 el 2026-11-30 (todas con la opción recomendada). P1, P2, P3, P4 y D-2 pasan de ❓ provisional a ✅ decidido; «Preguntas abiertas» queda en «Ninguna»; la variante A pura de D1 queda como alternativa descartada en una línea (sección 5).

| Observación | Cómo se resolvió |
|---|---|
| 1 | 4.1 y 7: la vista previa hace **una** llamada sin permiso a `requireStoreAccessForActionBySubdomain` (verificado: devuelve el contexto con `isOwner` y `permissions`) y calcula `canActivateDirect` / `canDeclareLots`; lanza `NO_PERMISSION` si ninguna. Sin `try/catch` |
| 2 | 4.0: comentario de `GAP_NOT_DECLARABLE` acotado a stock ≤ 0 o lotes > stock, y párrafo nuevo (los otros tres casos salen de `computeBlockingCause` antes de la función pura); 4.2.1 punto 5 lo repite |
| 3 | 7: las tarjetas piden los dos permisos; el modo aviso se abre con cualquiera. 6.2 paso 4 acotado a «sin `blockingGaps` ni `tooManyGaps`» para que coincida |
| 4 | 4.1 «Topes», D-10 y fila de 8: se aclara que son variante × sucursal; 1000 = 250 × 4 y el test pasa a `MAX_GAPS >= IMPORT_MAX_VARIANTS_PER_PRODUCT * 4` (también en `tasks.md`, etapa 1) |
| 5 | 5 (fila de `options-variants-step.tsx`) y 6.3: `basicInfo` se lee con el mismo `useFormContext`, sin prop nueva; «~9 archivos» y «unos 6» unificados en «unos 7 archivos» (spec y tasks) |
| 6 | 6.4 y `tasks.md` etapa 4: `store.productExpiry.activation.noPermission` se crea solo en la etapa 5a |

## Lo que cambió al implementar

### Etapa 1

- `GapRowVariant` (tipo de `buildStockLotGapRows`) quedó exportado desde `utils/build-stock-lot-gap-rows.ts` y no desde `types/`: menor, anotado en la revisión.
- `INITIAL_LOT_ERROR_CODE_TO_MESSAGE` (en `constants/messages.ts`) usa `satisfies Record<InitialLotsError['code'], string>`, así que un código nuevo sin mensaje no compila.
- Se agregaron `EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP = 50` y `EXPIRY_ACTIVATION_BATCH_CODE_MAX_LENGTH = 100` como constantes exportadas (D-10).

### Etapa 2a

- `GapRowVariant` pasó de `utils/build-stock-lot-gap-rows.ts` a `types/product-expiry.types.ts` (exportado por `types/index.ts`), como pide la regla de tipos en `types/`; sin cambio de comportamiento, los únicos usos (el util y su test) se actualizaron.
- El tope de 50 lotes por combinación (`EXPIRY_ACTIVATION_MAX_LOTS_PER_GAP`) se rechaza en el servicio con `ACTION_FAILED` genérico: el spec no define clave propia (hallazgo menor de la revisión de código 1 de la etapa 2a).
- `lockVariantInventoriesData` solo bloquea las filas de stock que existen al listarlas (`listProductStockPairsData`, sin lock); una fila creada después la cubre la autoverificación del paso 10 (como dice 4.2).

### Etapa 2b

- Se agregaron dos lecturas que el plan no nombraba: `getProductForExpiryPreviewData` (producto de la tienda con TODAS sus variantes, archivadas incluidas, con `deletedAt`/`trackInventory`) y `getStoreBranchOpenStatesData` (sucursales de la tienda con `isOpen`). Son lecturas simples sin lock, como pide 4.1; no se reusó `getStoreBranchesData` porque filtra las archivadas y la vista previa necesita saber cuáles están cerradas. El servicio de activación sigue usando los helpers con lock.
- `count` del resumen se arma con `COUNT(*) OVER ()` sobre pedidos con `EXISTS` de ítems (cada pedido cuenta una vez), no con `COUNT(DISTINCT order_id)`; el resultado es el mismo. La ventana se calcula antes del `LIMIT 5`.
- Las variantes archivadas cuentan como ítems del pedido abierto (un pedido abierto que las incluye igual consume stock del producto).
- La etiqueta de variante (`variantLabel`) se arma con todas las variantes, archivadas incluidas: un producto con una variante activa y una archivada muestra etiqueta en los desfases (necesaria para identificar el de la archivada). Distinto de Vencimientos, que usa solo las activas. Aceptado.
- Con `tooManyGaps: true` el servicio devuelve `gaps` y `blockingGaps` vacíos y `openOrders: null`: el hook (5a) debe mirar `tooManyGaps` antes del caso «sin desfases → activar directo». Anotado en 6.2 y en `tasks.md` 5a.

### Etapa 4

- **Sin `useForm` ni `Form` global en el hook** (el plan, 6.1, decía `useForm` + `Form` con `methods`). `useExpiryActivationForm` usa estado controlado (`useState`) y una única validación pura (`validateInitialLots`, la del servidor). Aceptado en la revisión de código: la lista de lotes por tarjeta es dinámica y se valida entera con una función, los campos (`NumberField`, `InputField`) se usan en modo controlado y no hay envío de formulario (el botón llama a `confirm()`); `useForm` solo habría duplicado el estado. Consecuencia: Enter dentro de un campo no confirma (no hay `<form>`), lo que además evita enviar por accidente.
- **El tope de 50 lotes por combinación pasó a `validateInitialLots`** (código nuevo `TOO_MANY_LOTS`, clave `errors.productExpiry.initialLotsTooManyPerGap` con `{max}`, `BatchStockError` en el servicio). Antes el servicio lo rechazaba con `ACTION_FAILED` (etapa 2a). Así el asistente y el servidor usan la misma regla y el mensaje es real. El orden de los chequeos del servicio no cambió; el tope se evalúa ahora dentro de `validateInitialLots`, después de los controles por lote y antes de la suma.
- **Texto nuevo fuera de 6.4:** `blockedDescription`, `ordersIntro`, `complete`, `lotsIncomplete`, `exceeded`, `discardKeep`, `gapsClearedNotice`, `stepOrders`, `stepLots` (todas se usan; `noPermission` sigue sin crearse hasta 5a).
- **Recarga que deja sin desfases:** si tras `STOCK_LOT_GAP_CHANGED` la vista previa ya no trae desfases, el asistente **no activa directo** (6.1 decía «se activa directo»): muestra un aviso (`gapsClearedNotice`), cierra y refresca; la persona vuelve a activar. Motivo: no activar sin que vea de nuevo el aviso de pedidos.
- **Recarga con la suma cambiada:** la tarjeta conserva el primer lote (fecha y código) con la cantidad nueva; las fechas de los otros lotes de esa tarjeta no se conservan (si la suma sigue coincidiendo se conservan todos).
- **Dividir con todo asignado** agrega un lote con la cantidad vacía (no se puede pre-llenar con lo que falta si no falta nada); no puede confirmarse hasta completarlo. Aceptado.
- **Utilidades nuevas:** `utils/expiry-activation-drafts.ts` (puro; estado de borradores) además de `utils/auto-batch-code.ts` (`autoBatchCodeFromDate`, usado también por «Cargar como lote» sin cambio de comportamiento).
- **Los avisos usan `Item`, no `BaseSurface` + `Text`** (el plan decía `BaseSurface variant="warning"`): aviso de pedidos, desfases bloqueantes, `tooManyGaps` y «el stock cambió» son `Item` global (`variant` warning/info, `icon`, `iconVariant`, `role="status"`, `description` con `descriptionClassName="whitespace-normal overflow-visible"`), como indica el catálogo del refactor-log. En los bloqueantes, destino + causa + remate van en una sola `description` de texto corrido (sin negrita en el destino). Quedan 7 `className` que no tienen opción en un global: contenedores de layout (`flex`/`grid`) en wizard, pasos y tarjeta, y la lista con viñetas (`list-disc pl-5`). Además: `aria-live="polite"` en el contador de la tarjeta, `aria-label` de «Quitar» con el destino y clave nueva `sameDatePast` (error de «Misma fecha para todas» con fecha pasada).
- **Pendiente de producto (no bloquea):** el remate «Ajustá el stock desde el detalle de la variante» de `blockedAdjustStock` no resuelve `BRANCH_CLOSED` (ajustar en sucursal cerrada da `BRANCH_NOT_FOUND`), `VARIANT_ARCHIVED` (`adjustInventoryService` lo rechaza) ni `INVENTORY_NOT_TRACKED` (`STOCK_NOT_TRACKED`). Es lo que pide 6.1 y en producción hay 0 casos (consultas de la etapa 0); ver pregunta en `reviews/stage-4-code-review-1.md`.

### Etapa 5a

- **El switch del toggle ya no es optimista al encender** (6.2 decía «estado optimista: se enciende al abrir el asistente solo cuando se confirma»): queda apagado desde el clic hasta `onActivated`, con el switch deshabilitado mientras corre la vista previa (`activation.isPending`). Apagar sigue siendo optimista y va directo a `updateProductAction`.
- **El toggle se sincroniza con `initialTracksExpiry` durante el render** (patrón de estado derivado con `syncedInitial`), porque dos caminos terminan sin `onActivated` pero con el producto ya controlando (`alreadyTracking` en el hook y en la recarga del asistente): el `router.refresh()` trae `tracksExpiry = true` y el switch lo sigue.
- **El texto de error al encender cambió de `store.productExpiry.loadError` a `ACTION_FAILED`** cuando el mensaje del servidor viene vacío: el error ahora sale del hook (compartido con los otros puntos de entrada). La activación directa que sale bien muestra `toast.success` (`TRACKING_ENABLED`), que el toggle de antes no mostraba (6.2 lo pide).
- **Sin conexión:** `start()` del hook y `confirm()` del asistente envuelven su cuerpo en `try/catch` (una excepción dentro de una transición llega al error boundary). El hook muestra `ACTION_FAILED` y hace `router.refresh()` (la activación directa pudo aplicarse); el asistente muestra `ACTION_FAILED` y queda abierto con los datos, sin refrescar. `start()` ignora la llamada si hay una transición en curso o el asistente está abierto.
- **Apagar y guardar días de alerta sin conexión:** `handleToggle(false)` y `handleAlertDaysBlur` del toggle envuelven su cuerpo en `try/catch`. El `catch` muestra `ACTION_FAILED` y hace `router.refresh()` (el cambio pudo aplicarse antes de perderse la respuesta); al apagar además vuelve el switch a encendido, y `syncedInitial` lo corrige si el servidor sí apagó. Al guardar días de alerta, el campo no se revierte (menor, ver `reviews/stage-5a-code-review-3.md`).
- `product-admin-detail-content.tsx` no se tocó: ya pasaba `subdomain` a `ProductDetailsCard`; solo faltaba pasarlo de ahí al toggle.

### Etapa 5b

- **Clave de texto extra:** además de `expiryActivateFromDetail` se creó `expiryActivateFromDetailLink` («Ir al detalle del producto») para el texto del enlace; 6.4 solo nombraba la primera.
- **La condición del aviso es `expiryPendingActivation = isEditing && !basicInfo.tracksExpiry`** y también alimenta `simpleBatchValid`, `allBatched` y el botón de lote por variante: con el producto sin controlar, el paso no exige lote inicial (nada se guardaría). El aviso reemplaza al de `hasVariants && tracksExpiry` y esconde el enlace/«Lote inicial».
- **«Agregar lote» (`edit-product-form-content.tsx`)** se oculta con `basicInfo.tracksExpiry` falso (`showBatchSection`).
- **Menor, no corregido:** con el switch encendido en edición y el producto sin controlar, el campo de stock sigue bloqueado con `stockExpiryManagedTooltip` (usa `tracksExpiry`, no `expiryPendingActivation`).

