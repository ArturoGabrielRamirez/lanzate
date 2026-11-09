# Bajo (Lotes): la sucursal de la venta en `FOR KEY SHARE`, el retiro en otra sucursal en orden, y la sucursal releída al cargar un lote o ajustar stock

**Estado: implementado (2026-11-09).** Ver "Lo que cambió al implementar". El hallazgo que salió de acá (el stock inicial al crear, duplicar y con Lanzatito) también quedó implementado el mismo día: sección "Stock inicial".

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Lotes". Cierra juntos los tres ⏳ que quedaron al cerrar el orden de candados del stock ([`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md), "Fuera de alcance"):
- **1059 — la venta con su sucursal en `FOR SHARE`** contra "Cambiar sucursal principal".
- **1060 — la venta del POS con retiro en otra sucursal** contra una transferencia entre esas dos sucursales (o cerrar una transfiriendo a la otra).
- **1061 — cargar un lote o "Ajustar stock"** en una sucursal que se cierra en ese mismo instante.

La regla de orden de candados está en el JSDoc de `features/stores/data/lock-branches-for-stock.data.ts`: **sucursales (`FOR KEY SHARE`, por id) → (producto) → variante → stock → lotes**.

> **Para quien lo retome:** antes de tocar algo, volvé a leer los archivos citados. Varias sesiones tocaron estos archivos el 2026-11-09; los números de línea son de ese día, después del cambio.

---

## El problema, en simple

Un deadlock es cuando dos operaciones se esperan una a la otra; Postgres cancela una al segundo y la otra sigue. No se pierden datos, pero quien hizo la cancelada ve un error y tiene que repetir.

1. **1059.** La venta (POS y tienda) tomaba su sucursal `FOR SHARE` y, más tarde, al insertar la orden, Postgres pedía la tienda (clave foránea). "Cambiar sucursal principal" toma la **tienda** `FOR UPDATE` y después actualiza las sucursales, y esa actualización choca con `FOR SHARE`. Cada una tenía lo que la otra pedía.
2. **1060.** Una venta del POS con retiro en la sucursal B tomaba su sucursal A, bloqueaba el stock de **B** (el stock sale de la de retiro) y recién al crear la entrega Postgres pedía B. Transferir stock entre A y B (o cerrar una transfiriendo a la otra) toma las dos sucursales `FOR UPDATE` primero y el stock después: al revés. Además, B se validaba con una lectura sin candado: si se cerraba en ese instante, la venta podía quedar con retiro en una sucursal cerrada.
3. **1061.** Cargar un lote y "Ajustar stock" miran que la sucursal esté abierta **afuera** de la transacción. Si un cierre termina entre esa lectura y la transacción, el lote (con su stock) o la fila de stock quedan en la sucursal cerrada, donde nadie los ve ni los vende.

## Decisiones

Aprobadas por el usuario antes de empezar:

1. **La venta toma su sucursal `FOR KEY SHARE`**, como el resto de los escritores de stock ([`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md), decisión 1). Sigue esperando a cerrar y a transferir (`FOR UPDATE`), que era la razón del `FOR SHARE`. **Consecuencia aceptada:** editar la sucursal (costo de envío, "hace retiros", etc.) ya no espera a una venta en curso; la venta usa el valor confirmado cuando lo leyó.
2. **Retiro en otra sucursal: las dos sucursales se toman juntas, ordenadas por id, al empezar la transacción**, en la misma consulta que lee los campos de la sucursal de venta; recién después se valida la de retiro. Sin conexión se mantiene lo de hoy: si la de retiro no sirve, la venta se queda en su sucursal con el aviso `PICKUP_BRANCH_UNAVAILABLE`.
3. **Cargar un lote y ajustar stock releen `deleted_at` de la sucursal bajo su candado** y rechazan con un mensaje claro.

Una más, tomada al implementar (no estaba cubierta; ver "Todos los caminos revisados", cierre de tienda):

4. **La venta toma primero la fila de la tienda, `FOR KEY SHARE`.** Sin esto, pasar la sucursal a `FOR KEY SHARE` abría un hueco nuevo contra "Cerrar tienda". Insertar la orden ya pedía ese mismo candado (clave foránea); solo se adelanta.

Y una del hallazgo que salió de este cierre, aprobada por el usuario el mismo día (sección "Stock inicial"):

5. **Crear un producto con stock o lote inicial, duplicarlo y Lanzatito toman todas las sucursales de la tienda `FOR KEY SHARE`, ordenadas por id, como primera consulta de su transacción, y deciden con las abiertas leídas bajo ese candado** (una sola consulta). Mismo patrón que la decisión 3. Un lote inicial pedido a una sucursal cerrada (o de otra tienda) rechaza con el mensaje de siempre, "Sucursal no encontrada." (`PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND`).

## Auditoría contra el código

| Lo que dicen los hallazgos | Lo que había (2026-11-09, antes del cambio) | ¿Seguía? |
|---|---|---|
| 1059: la venta toma su sucursal `FOR SHARE` | `create-order-transaction.service.ts:155-178`: `SELECT … FROM "branches" WHERE id = ${branchId} FOR SHARE`, y el JSDoc (`:119-129`) explicaba por qué (cerrar sucursal) | Sí |
| 1059: "Cambiar sucursal principal" toma la tienda y después actualiza sucursales | `set-main-branch.service.ts:33` (tienda `FOR UPDATE`) → `setBranchAsMainData` (`set-branch-as-main.data.ts:20-23`, dos `branch.update`) | Sí |
| 1060: el retiro en otra sucursal se valida sin candado | `create-order-transaction.service.ts:228-236`: `findPickupBranchData` (`findFirst` plano), `stockBranchId = pickupBranchId` | Sí |
| 1060: transferir y cerrar toman las dos sucursales ordenadas | `transfer-inventory.data.ts:34` y `delete-branch.service.ts:69`, `transfer-main-and-delete-branch.service.ts:57` (`lockBranchesForUpdate`, ordenadas) | Sí |
| 1061: cargar un lote mira la sucursal afuera | `create-batch.service.ts:59-66` antes del cambio (`branch.findUnique` con `deletedAt: null`, afuera) y adentro solo `lockBranchesForStockData` (sin leer nada) | Sí |
| 1061: "Ajustar stock" mira la sucursal afuera | `get-inventory-adjust-context.data.ts` (afuera, `deletedAt: null`) → `adjust-inventory.data.ts` adentro solo toma el candado | Sí |
| 1061: "Cargar como lote" e igualar no lo necesitan | `declare-untracked-stock.service.ts:39-43`: después de un cierre el stock está en 0 (transferido o descartado) → `STOCK_LOT_GAP_CHANGED`. `reconcile-stock-to-lots.service.ts:33-34`: stock y lotes se mueven (o descartan) juntos al cerrar, no queda diferencia que igualar | Confirmado |

### Todos los caminos revisados

**Quién depende de que la venta bloquee la sucursal:**

| Camino | Qué toma | Con la venta en `FOR KEY SHARE` |
|---|---|---|
| Cerrar sucursal (`deleteBranchService`, `transferMainAndDeleteBranchService`) | sucursales `FOR UPDATE` → chequeo de pedidos abiertos → `deletedAt` | Sigue esperando a la venta (o la venta a él): `FOR KEY SHARE` choca con `FOR UPDATE`. La razón del `FOR SHARE` sigue cubierta |
| Transferir stock (`transferInventoryData`) | sucursales `FOR UPDATE` → variante → stock | Igual que antes: se ordenan sobre la sucursal |
| Editar la sucursal (`updateBranchData`, `branch.update`) | `FOR NO KEY UPDATE` | **Ya no espera a la venta** (consecuencia aceptada). `update-branch.service.ts` no mira pedidos abiertos ni nada de la venta |
| "Cambiar sucursal principal" (`setMainBranchService`) | tienda `FOR UPDATE` → `branch.update` | Ya no hay ciclo (1059) |
| Crear sucursal (`createBranchService`) | tienda `FOR UPDATE` → `INSERT` de una sucursal nueva | Sin cruce: la venta nunca tiene la sucursal nueva |
| **Cerrar tienda** (`deleteStoreService`, `forceCloseAbandonedStoresService`) | tienda `FOR UPDATE` → pedidos abiertos → `deleteStoreData` → `archiveStoreBranchesData` (`updateMany` de sucursales, `FOR NO KEY UPDATE`) | **Hueco nuevo, cerrado con la decisión 4.** Antes, con `FOR SHARE`, si la venta ya había leído la sucursal, el cierre se trababa con ella (deadlock: una de las dos cancelada; nunca un pedido abierto en una tienda cerrada). Con solo `FOR KEY SHARE` el archivado de sucursales no espera, el cierre confirma, y la venta inserta su orden después: un pedido abierto en una tienda cerrada. Con la tienda tomada primero en `FOR KEY SHARE`: si la venta llega antes, el cierre espera y ve el pedido (`HAS_OPEN_ORDERS`); si el cierre llega antes, la venta espera sin tener nada y después lee la sucursal archivada y rechaza |
| `getPosBranchDeliveryRatesData` | lectura plana (vista previa del carrito) | Sin cambio; el comentario decía `FOR SHARE` y se corrigió |
| `getNextSaleNumberData` | candado consultivo por tienda | Sin cambio; el orden que cita su JSDoc pasa a ser tienda → sucursales → número → variantes |

**Por qué la tienda `FOR KEY SHARE` antes de la sucursal no forma ciclo:** solo choca con `FOR UPDATE` de la tienda (crear sucursal, cambiar principal, cerrar tienda). Ninguno de esos, con la tienda tomada, pide después algo que la venta tenga antes (la venta no tiene nada antes). Y los que toman la sucursal `FOR UPDATE` (transferir, cerrar sucursal) no toman la tienda `FOR UPDATE`: cumple la regla de `lock-branches-for-stock.data.ts` para candados anteriores a la sucursal.

**Retiro en otra sucursal (1060), el resto del camino:** `createOrderFulfillmentsData` crea la entrega en B (la clave foránea pide B, ya tomada); `validateVariantAvailabilityData` y `reserveOrderInventoryData` (pedido reservado) y `deductOrderStockData` (pagado; vuelve a pedir la sucursal del stock con `lockBranchesForStockData`, ya tomada, no espera) trabajan sobre B. Si el tipo de entrega termina siendo otro (todo digital, envío), B queda tomada en `FOR KEY SHARE` hasta el final de la venta sin efecto.

**La tienda (checkout online):** no tiene un caso de dos sucursales. `map-storefront-order-input.ts:19` manda una sola `branchId`, que es la de venta y la del stock; no hay `pickupBranchId`.

**Otros escritores de stock con el chequeo de sucursal afuera (1061):**
- Cargar un lote y "Ajustar stock": arreglados acá.
- "Cargar como lote" e igualar: no lo necesitan (tabla de arriba).
- Aprobar un reporte y resolver un reclamo: ya releen el lote y su sucursal bajo el candado (`lockBatchLocationData`, bajo 1054).
- Transferir: toma las dos sucursales `FOR UPDATE` y mira `deletedAt` adentro (`transfer-inventory.data.ts:34-41`).
- Cancelar y devolver: la sucursal de devolución se decide adentro (M12).
- **Crear producto con stock o lote inicial, duplicar, crear con IA y el stock inicial del formulario de edición:** leen las sucursales abiertas **adentro** de la transacción pero sin candado (`create-full-product.data.ts:45-49` y `:152`, `duplicate-full-product.data.ts:101`, `create-product-from-ai.data.ts:63`). Un cierre que confirma entre esa lectura y el `INSERT` deja stock en la sucursal cerrada. Anotado como hallazgo nuevo y cerrado el mismo día (decisión 5, sección "Stock inicial"; el formulario de edición ya estaba cubierto).

## Cambio

1. **`features/sales/services/create-order-transaction.service.ts`:**
   - Lo primero después de `SET LOCAL lock_timeout`: `SELECT id FROM "stores" WHERE id = … FOR KEY SHARE` (`:180`).
   - La consulta de la sucursal pasa a `WHERE id IN (…) AND store_id = … ORDER BY id FOR KEY SHARE` (`:194-212`), con la sucursal de venta y, si viene `pickupBranchId` distinta, la de retiro. La sucursal de venta se busca por id en el resultado; otra tienda o cerrada → el mismo rechazo de antes.
   - El retiro en otra sucursal se valida después (`:265-266`), con `findPickupBranchData` (misma regla: de la tienda, abierta, hace retiros), ahora con B ya tomada.
   - JSDoc "Concurrency" (`:116-155`) reescrito: tienda, sucursales en `FOR KEY SHARE` y por qué no `FOR SHARE`, el retiro en otra sucursal, el orden completo.
2. **`features/stores/data/lock-branches-for-stock.data.ts`:** el JSDoc nombra a la venta. Función nueva `lockOpenBranchForStockData(tx, branchId)`: `SELECT deleted_at FROM branches WHERE id = … FOR KEY SHARE`, devuelve si está abierta.
3. **`features/product-expiry/services/create-batch.service.ts`:** `lockOpenBranchForStockData` en vez de `lockBranchesForStockData`; cerrada → `BATCH_BRANCH_CLOSED` (nuevo, en `features/product-expiry/constants/messages.ts`, al lado de `BATCH_BRANCH_ARCHIVED`):
   - es: *"Esta sucursal se cerró: no se le pueden cargar lotes."*
   - en: *"This branch was closed: batches can't be added to it."*
4. **`features/products/data/adjust-inventory.data.ts`:** lo mismo; cerrada → `PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND` ("Sucursal no encontrada."), el mismo que da el servicio cuando la ve cerrada afuera.
5. Comentarios que decían `FOR SHARE`: `find-pickup-branch.data.ts`, `get-next-sale-number.data.ts`, `get-pos-branch-delivery-rates.data.ts`, `delete-branch.service.ts`, `transfer-main-and-delete-branch.service.ts`.

Sin migración.

### Tests

Unitarios con transacción falsa que anota cada consulta, sin base:
- **Nuevo `__tests__/features/sales/sale-branch-locks.test.ts`** (7): la venta toma la tienda y después la sucursal, `FOR KEY SHARE` y nunca `FOR SHARE`, antes de todo; la tienda online igual; sucursal cerrada o de otra tienda → rechazo antes de seguir; retiro en otra sucursal → las dos en una consulta, ordenadas por id, y la validación de B después; retiro en la misma sucursal → una sola; B inválida online → `PICKUP_BRANCH_INVALID`; sin conexión → sigue.
- **`__tests__/features/product-expiry/create-batch-locks.test.ts`** (8 → 10): la primera consulta es `SELECT deleted_at … FOR KEY SHARE`; sucursal cerrada o sin fila → `BATCH_BRANCH_CLOSED`, sin nada escrito ni otro candado.
- **`__tests__/features/sales/stock-writers-branch-lock.test.ts`** (3 → 4): el ajuste empieza con ese candado; sucursal cerrada → `BRANCH_NOT_FOUND`, sin tocar el stock.

**Tests existentes que tienen que seguir pasando:** `stock-lock-order.test.ts`, `approve-batch-adjustment-lock-order.test.ts`, `adjust-inventory.service.test.ts`, `expiry-view-actions.test.ts`, `archived-product-lots.test.ts`, `pos-order-rules.test.ts`, `pos-order-schema.test.ts`, `update-full-product-lock-order.test.ts`, `archive-or-delete-variant.test.ts`, `archive-or-delete-product.test.ts`, `reopen-archived-variant.test.ts`, `bulk-delete-products.service.test.ts`, `restock-archived-variant.test.ts`. Los que escriben en la base de `.env` (`*.integration.test.ts`, `pickup-branch-stock.integration.test.ts`, `variant-inventory-lock-order.service.test.ts`) y los `*.dbtest.ts` no se corren.

## Documentación (al terminar)

- **Este doc:** "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`**, sección Lotes: los tres ⏳ → ✅ **Hecho (2026-11-09)** con link acá; el hallazgo nuevo; el tablero (Bajos +3 resueltos, −3 pendientes +1 nuevo); "Qué queda: código"; "Orden sugerido", punto 8.
- **`sales-bajo-stock-lock-order.md`:** nota en decisión 1, en la fila de la venta de "Todos los caminos" y en "Fuera de alcance".
- **`pos-manual-test-plan.md`:** sección con prefijo **SL** (no usado), después de CS.

## Fuera de alcance

- ~~**Crear un producto con stock o lote inicial, duplicarlo, crearlo con IA o cargar stock inicial en el formulario de edición** en una sucursal que se cierra en ese mismo instante.~~ *Resuelto el 2026-11-09: sección "Stock inicial" (el formulario de edición ya estaba cubierto).*
- **La lectura de la sucursal afuera** en cargar un lote sigue respondiendo "Lote no encontrado" para una sucursal ya cerrada (`create-batch.service.ts:59-66`, `BATCH_NOT_FOUND`). Es lo de siempre; el mensaje nuevo solo sale si se cierra en el medio.
- **Un `*.dbtest.ts` con la carrera real** contra Postgres: no hay `TEST_DATABASE_URL`; el orden lo fijan los unitarios.

## Lo que cambió al implementar

- **Decisión 4 (la tienda primero):** no estaba en lo aprobado. Apareció al revisar quién dependía del `FOR SHARE`: el cierre de tienda archiva las sucursales con un `UPDATE` que no espera a `FOR KEY SHARE`, así que sin la tienda tomada primero una venta podía quedar abierta en una tienda cerrada. Es un candado que la venta ya tomaba (al insertar la orden), adelantado.
- **El retiro en otra sucursal se sigue validando con `findPickupBranchData`**, después del candado, en vez de con los campos leídos en la misma consulta: es la misma regla y ya tiene su JSDoc. Una consulta más, sin candado nuevo.
- **"Ajustar stock" reusa `BRANCH_NOT_FOUND`**; cargar un lote usa una clave nueva (`BATCH_BRANCH_CLOSED`), porque la de afuera (`BATCH_NOT_FOUND`, "Lote no encontrado") no dice qué pasó.
- **Tests:** 7 nuevos en `sale-branch-locks.test.ts`, `create-batch-locks.test.ts` 8 → 10, `stock-writers-branch-lock.test.ts` 3 → 4. Los 13 de la lista de arriba siguen pasando.
- **Manual:** sección SL de `pos-manual-test-plan.md`. Las trabas no se reproducen a mano: es una prueba de humo.

---

## Stock inicial (hallazgo del 2026-11-09, cerrado el mismo día)

**Estado: implementado (2026-11-09).** Decisión 5. Auditoría: `sales-full-audit-2026-10-28.md`, sección Lotes, el hallazgo "crear un producto con stock o lote inicial…".

### Auditoría contra el código

| Lo que dice el hallazgo | Lo que había (2026-11-09, antes del cambio) | ¿Seguía? |
|---|---|---|
| Crear producto, lote inicial: lee las sucursales sin candado | `create-full-product.data.ts:45-49`: `tx.branch.count` con `deletedAt: null`, adentro de la transacción, sin candado | Sí |
| Crear producto, stock inicial en la principal | `create-full-product.data.ts:152`: `tx.branch.findFirst({ isMain: true, deletedAt: null })` por variante, sin candado | Sí |
| Duplicar | `duplicate-full-product.data.ts:101`: `tx.branch.findMany({ deletedAt: null })`, sin candado, después de crear el producto | Sí |
| Lanzatito | `create-product-from-ai.data.ts:63`: `tx.branch.findFirst` (principal o la más vieja), sin candado, después de crear producto y variante | Sí |
| Stock inicial del formulario de edición | `update-full-product.data.ts:70-72`: con `input.variants` toma **todas** las sucursales de la tienda con `lockStoreBranchesForStockData` antes de todo; la principal (`:328`) y las filas a restaurar (`:215`, `branch: { deletedAt: null }`) se leen después, en consultas nuevas (READ COMMITTED: ven el cierre que confirmó antes del candado, y ninguno puede confirmar después) | **No: ya estaba cubierto.** Sin cambio |

### Todos los caminos revisados

- **`createVariantInitialBatchData`** (lote inicial): crea el lote y la fila de stock en la sucursal ya validada; no toma candados propios. Con las sucursales tomadas al principio, cumple el orden sucursal → producto → variante → stock → lotes.
- **Crear y Lanzatito** crean filas nuevas de un producto nuevo: nadie más las tiene; la sucursal es lo único compartido, y va primero.
- **Duplicar** lee el original afuera de la transacción (sin cambio); solo toma las sucursales si el original tiene filas de stock que copiar.
- **Cerrar sucursal** (`deleteBranchService`, `transferMainAndDeleteBranchService`) toma las sucursales `FOR UPDATE`: espera a la creación, o confirma antes y su sucursal se lee cerrada. **Cerrar tienda** archiva las sucursales con `FOR NO KEY UPDATE`, que no choca con `FOR KEY SHARE`: no cambia lo de antes.
- **El `inventory` explícito de `createFullProductData`** (filas por `branchId` que manda el llamador; el formulario no lo usa, `map-form-state-to-action-input.ts` no lo arma) y el `set-explicit` de `update-full-product.data.ts`: no se validan contra sucursales abiertas ni contra la tienda, antes ni ahora. No es la carrera de este hallazgo; anotado aparte en el reporte.

### Cambio

1. **`features/stores/data/lock-branches-for-stock.data.ts`:** función nueva `lockOpenStoreBranchesForStockData(tx, storeId)`: `SELECT id, is_main, created_at, deleted_at FROM branches WHERE store_id = … ORDER BY id FOR KEY SHARE`; devuelve las abiertas (`{ id, isMain, createdAt }`).
2. **`features/products/data/create-full-product.data.ts`:** paso 0, si hay lote inicial o stock inicial: el candado nuevo; un lote inicial a una sucursal que no está entre las abiertas → `BRANCH_NOT_FOUND`; la principal abierta sale de ahí y el `findFirst` por variante desaparece. Sin stock inicial no toma nada.
3. **`features/products/data/duplicate-full-product.data.ts`:** el candado nuevo como paso 0 (antes de crear el producto), solo si alguna variante del original tiene filas de stock; reemplaza al `findMany` del paso 3.
4. **`features/ai-assistant/data/create-product-from-ai.data.ts`:** el candado nuevo como paso 0; la sucursal es la principal abierta o, si no hay, la abierta más vieja (el mismo orden que el `findFirst` de antes, en memoria).
5. **`update-full-product.data.ts`:** sin cambio (ver la tabla).

Sin migración, sin mensajes nuevos.

### Tests

- **Nuevo `__tests__/features/products/initial-stock-branch-locks.test.ts`** (11), transacción falsa: crear con stock inicial → la primera consulta es el candado de las sucursales de la tienda y el stock va a la principal abierta; principal cerrada bajo el candado → sin fila; lote inicial → lote y stock en su sucursal; sucursal del lote cerrada o de otra tienda → `BRANCH_NOT_FOUND` sin nada escrito; sin stock inicial → sin candado; duplicar → candado primero y filas solo en las abiertas; original sin filas → sin candado; Lanzatito → principal abierta, la más vieja si la principal está cerrada, sin fila si no hay ninguna abierta.
- **Siguen pasando:** `variant-store-id.test.ts`, `update-full-product-lock-order.test.ts`, `stock-writers-branch-lock.test.ts`, `sale-branch-locks.test.ts`, `create-batch-locks.test.ts`, `stock-lock-order.test.ts`, `archive-or-delete-product.test.ts`, `ai-tools.service.test.ts`, `create-product-form.test.ts`. No se corren los que escriben en la base de `.env` (`create-product-initial-batch.integration.test.ts`, `unlimited-stock-per-variant.integration.test.ts`) ni los `*.dbtest.ts`.

### Lo que cambió al implementar

- **Helper nuevo en vez de `lockOpenBranchForStockData`** (lo que sugería el hallazgo): ese toma una sucursal pedida; acá el camino elige entre todas las de la tienda, así que el candado es sobre todas y la lectura de las abiertas va en la misma consulta.
- **El formulario de edición no se tocó:** ya tomaba todas las sucursales antes de leerlas (`lockStoreBranchesForStockData`, del orden de candados del stock).
- **Manual:** SL.9-SL.12 en `pos-manual-test-plan.md`, también de humo.
