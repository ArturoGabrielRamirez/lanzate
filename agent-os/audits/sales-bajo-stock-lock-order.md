# Bajo (Lotes): un solo orden de candados para todo lo que escribe stock

**Estado: implementado (2026-11-09).** Ver "Lo que cambió al implementar".

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Lotes". Cierra juntos tres ⏳:
- **Deadlock con transferir o cerrar sucursal (2026-11-07):** aprobar un reporte, cargar un lote, resolver un reclamo, declarar stock sin lote o igualar stock a lotes, y fuera de lotes cancelar, devolver, cobrar después, entregar sin cobrar y el ajuste manual, a la vez que se transfiere stock entre sucursales o se cierra la sucursal. Detalle en [`sales-bajo-batch-approval-deadlock.md`](sales-bajo-batch-approval-deadlock.md), "Hallazgo nuevo".
- **Lote leído afuera de la transacción (2026-11-07):** aprobar (`approve-batch-adjustment.service.ts`) y resolver un reclamo (`resolve-batch-hold.service.ts`) toman la variante y la sucursal del lote, y si la sucursal está cerrada, de una lectura de afuera. Mismo doc, "Otro hallazgo".
- **"Cargar como lote" contra un archivado (2026-11-09):** `declare-untracked-stock.service.ts` bloquea el stock sin tomar antes la variante. Detalle en [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md), "Fuera de alcance".

Relacionados: [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md) (el candado de la variante en archivar, ajustar y transferir, bajo 1027) y [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md) (producto → variante → stock en `createBatchService`, bajo 1050).

> **Para quien lo retome:** antes de tocar algo, volvé a leer los archivos citados. Varias sesiones tocaron estos archivos entre el 2026-11-07 y el 2026-11-09 (bajos 1027, 1048, 1049, 1050); los números de línea de abajo son del 2026-11-09.

---

## El problema, en simple

Un deadlock es cuando dos operaciones se esperan una a la otra; Postgres cancela una al segundo y la otra sigue. No se pierden datos, pero quien hizo la cancelada ve un error y tiene que repetir.

Transferir stock y cerrar una sucursal toman primero la **sucursal** (`FOR UPDATE`) y después el **stock**. Archivar una variante y eliminar un producto toman primero la **variante** y después el stock. Varias operaciones hacían al revés: tomaban el stock y recién al escribir el movimiento o el lote Postgres pedía la sucursal o la variante (por la clave foránea). Esa es la receta del deadlock. Además, el archivado mismo hacía "variante → stock → sucursal", al revés que transferir (sucursal → variante): otro ciclo, que entró con el bajo 1027.

**La regla:** todo lo que escribe stock toma, en este orden, **sucursal → (producto) → variante → stock → lotes**. Así nadie tiene algo que el otro necesita antes.

## Decisiones

**1. Modo del candado de la sucursal: `FOR KEY SHARE` y no `FOR SHARE`.** La solución aprobada decía `FOR SHARE` "como la venta". Al re-verificar apareció un ciclo nuevo que `FOR SHARE` introduciría: "Cambiar sucursal principal" (`set-main-branch.service.ts:33`) toma la **tienda** `FOR UPDATE` y después actualiza las sucursales (un `UPDATE` que no toca claves: `FOR NO KEY UPDATE`, que choca con `FOR SHARE`); cargar un lote (o la renovación de una aprobación, o "Cargar como lote") con la sucursal en `FOR SHARE` inserta un lote, cuya clave foránea pide la tienda `FOR KEY SHARE`, que choca con el `FOR UPDATE` de la tienda. `FOR KEY SHARE` choca **solo** con `FOR UPDATE`, que es justo lo que toman transferir y cerrar: hace exactamente lo pedido ("solo esperan si alguien la está cerrando o transfiriendo"), sin esperar ediciones de la sucursal ni el cambio de principal. Y alcanza para el 1054: mientras se tiene, el cierre (que pide `FOR UPDATE`) no puede empezar, así que el lote no se mueve. La venta sigue con su `FOR SHARE` (no se tocó); su ciclo con "Cambiar sucursal principal" quedó anotado como hallazgo (ver "Fuera de alcance"). *Resuelto el 2026-11-09 en [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md): la venta también toma su sucursal `FOR KEY SHARE`, y antes la tienda.*

**2. Archivar una variante, eliminar un producto y guardar el formulario toman todas las sucursales de la tienda**, no solo "las que tienen filas de stock de la variante". Leer esa lista antes del candado de la variante deja una ventana: una fila nueva en otra sucursal (un "Cargar lote" que ya tenía la variante en `FOR KEY SHARE` y crea la fila en 0) aparece después de leer la lista, y el archivado escribiría un movimiento en una sucursal sin candado, otra vez con un ciclo posible contra una transferencia. Las sucursales por tienda son pocas, y `FOR KEY SHARE` no frena ventas ni otras operaciones de stock.

## Auditoría contra el código

| Lo que dicen los hallazgos | Lo que hay hoy (2026-11-09, antes del cambio) | ¿Sigue? |
|---|---|---|
| Las operaciones de lotes bloquean el stock sin tomar antes la sucursal | `lock-batch-stock-row.data.ts:13-21`: `createMany` + `lockVariantInventoriesData`, sin sucursal. Lo llaman aprobar (`approve-batch-adjustment.service.ts:96`), resolver (`resolve-batch-hold.service.ts:50`), cargar (`create-batch.service.ts:85`), "Cargar como lote" (`declare-untracked-stock.service.ts:32`), igualar (`reconcile-stock-to-lots.service.ts:33`) y reportar/editar/rechazar (`guard-lot-under-review.data.ts:24`) | Sí |
| Transferir y cerrar toman la sucursal `FOR UPDATE` primero | `transfer-inventory.data.ts:33` (`lockBranchesForUpdate`) → variante `FOR KEY SHARE` (`:55`) → stock (`:83-86`) → lotes. `delete-branch.service.ts:70` y `transfer-main-and-delete-branch.service.ts:57`: sucursales `FOR UPDATE` → stock (`transfer-branch-inventory.data.ts`) → lotes (`transfer-branch-product-batches.data.ts`, mueve los lotes con unidades). No toman tiendas, productos, variantes `FOR UPDATE`, órdenes ni reservas | Sí |
| Cancelar y devolver | `restock-order-inventory.data.ts`: orden `FOR UPDATE` (`:64`) → variantes `FOR KEY SHARE` (`:107`) → stock (`:171`) → lotes → movimientos (`:183`, pide la sucursal) | Sí |
| Cobrar después, entregar sin cobrar, webhook de MP, reactivar | Todos pasan por `deductOrderStockData`: stock (`deduct-order-stock.data.ts:124`) → lotes → movimientos (`:274`). La venta nueva ya tiene su sucursal (`create-order-transaction.service.ts:174-178`, `FOR SHARE`); los demás no. Reactivar (`reopen-cancelled-order.service.ts`) además bloquea el stock antes, en `validateVariantAvailabilityData` | Sí |
| Ajuste manual | `adjust-inventory.data.ts:25-54`: variante `FOR KEY SHARE` → stock → movimiento | Sí |
| (nuevo) Archivar una variante / eliminar un producto | `archive-or-delete-variant.data.ts:57` variante `FOR UPDATE` → `clearVariantStockRowsData` (stock `FOR UPDATE` → movimientos, piden la sucursal). `archive-or-delete-product.data.ts:63-70` producto → variantes `FOR UPDATE` → igual. Contra transferir (sucursal → variante `FOR KEY SHARE`, que choca con `FOR UPDATE`): ciclo | Sí (entró con el bajo 1027) |
| (nuevo) Guardar el formulario de edición | `update-full-product.data.ts:69` producto `FOR NO KEY UPDATE` → variantes (`update`) → stock (`upsert` de stock inicial, `clearVariantStockRowsData` al pasar a ilimitado) → `archiveOrDeleteVariantData` para las que se sacaron. Mismo ciclo contra transferir | Sí |
| `createBatchService` toma producto → variante → stock | `create-batch.service.ts:77-85` (bajo 1050). La sucursal llegaría después de la variante si solo se cambiaba `lockBatchStockRowData` | Ver "Cambio" |
| 1054: aprobar y resolver leen el lote afuera | `approve-batch-adjustment.service.ts:65` (`getBatchAdjustmentData`) y `:89` (`branch.deletedAt`), y dentro solo relee cantidad y `holdStatus` (`:101`). `resolve-batch-hold.service.ts:41-44` afuera, dentro relee `holdStatus` y cantidad (`:51`) | Sí |
| "Cargar como lote" sin variante | `declare-untracked-stock.service.ts:32`: `lockBatchStockRowData` → `createBatchData` (el `INSERT` pide la variante). Contra archivar: ciclo | Sí |

### Todos los caminos revisados

Todo `inventoryMovement.create/createMany` y todo escritor de `variant_inventory` (grep del 2026-11-09), con su orden antes → después:

| Camino | Antes | Después |
|---|---|---|
| Aprobar un reporte (`approveBatchAdjustmentService`) | stock → lote/reporte → movimiento (pide sucursal y variante) | **sucursal → relee el lote (1054) → variante → stock** → lote → movimiento |
| Resolver un reclamo (`resolveBatchHoldService`) | stock → lote → movimiento | **sucursal → relee el lote (1054) → variante → stock** → lote → movimiento |
| Cargar un lote (`createBatchService`) | producto → variante → stock → lote | **sucursal → producto → variante → stock** → lote |
| "Cargar como lote" (`declareUntrackedStockService`) | stock → lote (pide variante y sucursal) | **sucursal → variante → stock** → lote |
| Igualar stock a lotes (`reconcileStockToLotsService`) | stock → movimiento | **sucursal → variante → stock** → movimiento |
| Reportar, editar, rechazar un reporte (`guardLotUnderReviewData`) | stock → reporte | **sucursal → variante → stock** → reporte |
| Cancelar, devolver, reembolso de MP (`restockOrderInventoryData`) | orden → variantes → stock → lotes → movimientos | orden → **sucursales (todas en las que se descontó y la de devolución, por id)** → variantes → stock → … |
| Venta nueva POS / tienda (`createPosOrderTransaction` → `deductOrderStockData`) | sucursal `FOR SHARE` → … → stock | sin cambio: la sucursal del descuento ya está tomada (la propia `FOR SHARE`, la de retiro `FOR KEY SHARE` por la entrega); el candado nuevo no espera. *Desde [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md): tienda → las dos sucursales `FOR KEY SHARE`, ordenadas, al empezar* |
| Cobrar después, entregar sin cobrar, webhook de MP (`deductOrderStockData`) | orden → stock → lotes → movimientos | orden → **sucursales → stock** → … |
| Reactivar un pedido (`reopenCancelledOrderService`) | orden → variantes → stock (validación) → reservas → descuento | orden → lee reservas → **sucursales de las reservas** → variantes → stock → … |
| Ajuste manual (`adjustInventoryData`) | variante → stock → movimiento | **sucursal → variante → stock** → movimiento |
| Eliminar variante (`archiveOrDeleteVariantData`, botón y formulario) | variante `FOR UPDATE` → stock → movimientos | **todas las sucursales de la tienda → variante** → stock → movimientos |
| Eliminar producto (`archiveOrDeleteProductData`, uno y masivo) | producto → variantes → stock → movimientos | **todas las sucursales de la tienda → producto** → variantes → … |
| Guardar el formulario (`updateFullProductData`) con variantes o "ilimitado" | producto → variantes → stock → movimientos | **todas las sucursales de la tienda → producto** → …; un guardado sin variantes no las toma |
| `clearVariantStockRowsData` | — | solo lo llaman los tres de arriba, que ya tienen las sucursales (JSDoc) |
| Transferir (`transferInventoryData`, `…WithBatchesData`) | sucursales `FOR UPDATE` → variante → stock → lotes | sin cambio (ya cumple la regla) |
| Cerrar sucursal (`deleteBranchService`, `transferMainAndDeleteBranchService`) | sucursales `FOR UPDATE` → stock → lotes | sin cambio (ya cumple) |
| Crear producto, duplicar, crear con IA, lote inicial (`create-full-product`, `duplicate-full-product`, `create-product-from-ai`, `create-variant-initial-batch`) | filas nuevas de una variante nueva | sin cambio: nadie más tiene esas filas ni esa variante, no puede haber ciclo. *Desde [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md), "Stock inicial" (2026-11-09): crear, duplicar y crear con IA toman las sucursales de la tienda `FOR KEY SHARE` al empezar y eligen entre las abiertas leídas bajo ese candado* |
| `updateInventoryData` | una sola sentencia, sin transacción | sin cambio: una sentencia sola no forma ciclo; además `updateInventoryService` no tiene llamadores |
| Extender una reserva (`extendOrderReservationService`) | stock → reservas → evento | sin cambio: no escribe stock ni nada que apunte a la sucursal |

**Por qué un candado `FOR KEY SHARE` tomado antes de la sucursal no forma ciclo** (la variante en cancelar/devolver y reactivar, la orden en todos los de ventas): para esperar en la sucursal, otro tiene que tenerla `FOR UPDATE` (transferir, cerrar) o `FOR NO KEY UPDATE` (editar, cambiar principal). Ninguno de esos toma la variante `FOR UPDATE`, ni órdenes ni reservas: nunca esperan algo que este camino tenga. Por eso no hizo falta mover el candado de variante de cancelar/devolver ni el de orden.

**Contra la venta del POS y la tienda** (sucursal `FOR SHARE` → tienda → variantes): `FOR KEY SHARE` no choca con `FOR SHARE`, así que nada de esto espera a una venta por la sucursal; las dos se siguen ordenando sobre las filas de stock, como desde A10.

**Contra el cierre de sucursal:** el cierre toma la sucursal `FOR UPDATE` y espera a todos los que tienen `FOR KEY SHARE`; ellos la tomaron antes de todo, así que no le tienen nada que él necesite después.

**`createBatchService` (bajo 1050):** con el cambio solo en `lockBatchStockRowData`, el orden quedaba producto → variante → sucursal → stock. Era seguro (producto y variante en `FOR KEY SHARE`; transferir y cerrar no toman ninguno de los dos `FOR UPDATE`; archivar ahora toma las sucursales en `FOR KEY SHARE`, compatible), pero se movió la sucursal adelante para que haya una sola regla sin excepciones que explicar.

**Efectos secundarios:** ninguno de negocio. Una operación de stock espera si en ese momento se transfiere o se cierra esa sucursal (antes también esperaba, al escribir el movimiento, pero con stock tomado). Archivar, eliminar un producto o guardar el formulario con variantes esperan a una transferencia o un cierre de cualquier sucursal de la tienda.

## Cambio

1. **`features/stores/data/lock-branches-for-stock.data.ts` (nuevo):** el JSDoc central con la regla de orden.
   - `lockBranchesForStockData(tx, branchIds)`: `SELECT id FROM branches WHERE id IN (…) ORDER BY id FOR KEY SHARE`, una consulta, sin repetidos; nada con la lista vacía.
   - `lockStoreBranchesForStockData(tx, { productId } | { variantId })`: todas las sucursales de la tienda del producto o de la variante, `… ORDER BY b.id FOR KEY SHARE OF b`.
2. **`lock-batch-stock-row.data.ts`:** sucursal (`lockBranchesForStockData`) → variante `FOR KEY SHARE` → `createMany` → stock. Cubre aprobar, resolver, cargar, "Cargar como lote", igualar y reportar/editar/rechazar.
3. **1054 — `features/product-expiry/data/lock-batch-location.data.ts` (nuevo):** `lockBatchLocationData(tx, batchId, { variantId, branchId })` toma la sucursal leída afuera y relee el lote; si ya no está en esa sucursal y variante, `BATCH_MOVED_MEANWHILE`. Devuelve si la sucursal está cerrada.
   - `approveBatchAdjustmentService`: lo primero dentro de la transacción (también para un lote sin variante); con la sucursal cerrada, `BATCH_BRANCH_ARCHIVED` (el mismo del chequeo de afuera).
   - `resolveBatchHoldService`: lo primero dentro de la transacción. No rechaza una sucursal cerrada (hoy tampoco): un reclamo de un lote en 0 de una sucursal cerrada con "descartar" tiene que poder resolverse, si no traba eliminar la variante.
   - Clave nueva `BATCH_MOVED_MEANWHILE` en `features/product-expiry/constants/messages.ts`, al lado de `BATCH_TARGET_DELETED`; en `messages/*.json`:
     - es: *"El lote cambió mientras lo procesabas (se cerró su sucursal o se movió a otra). Volvé a intentar."*
     - en: *"The batch changed while you were working on it (its branch was closed or it moved to another one). Try again."*
4. **`create-batch.service.ts`:** `lockBranchesForStockData` antes del producto.
5. **`deduct-order-stock.data.ts`:** `lockBranchesForStockData` con las sucursales de los pares justo antes de `lockVariantInventoriesData`.
6. **`restock-order-inventory.data.ts`:** antes del candado de variantes, las sucursales de todos los descuentos de la orden más `returnBranchId`.
7. **`reopen-cancelled-order.service.ts`:** la lectura de reservas liberadas pasa antes de `assertNoArchivedVariants`, y entre las dos, `lockBranchesForStockData` con sus sucursales.
8. **`adjust-inventory.data.ts`:** `lockBranchesForStockData` primero.
9. **`archive-or-delete-variant.data.ts`, `archive-or-delete-product.data.ts`:** `lockStoreBranchesForStockData` primero. **`update-full-product.data.ts`:** lo mismo antes del candado del producto, solo si el guardado trae `variants` o `trackInventory: false`. JSDoc en `clear-variant-stock-rows.data.ts` (el llamador tiene que haber tomado las sucursales) y en `lock-variant-inventories.data.ts` (remite a la regla).

Sin migración.

### Tests

Unitarios con transacción falsa que anota cada consulta (estilo `approve-batch-adjustment-lock-order.test.ts`), sin base:
- **Nuevo `__tests__/features/product-expiry/stock-lock-order.test.ts`:** `lockBatchStockRowData` (sucursal → variante → `createMany` → stock); "Cargar como lote" (ese orden antes de leer lotes y crear el lote; con el stock en 0 después de un archivado, `STOCK_LOT_GAP_CHANGED` y sin lote); igualar; resolver un reclamo (sucursal → relee el lote → variante → stock; lote movido → `BATCH_MOVED_MEANWHILE` sin tocar stock).
- **Nuevo `__tests__/features/sales/stock-writers-branch-lock.test.ts`:** `deductOrderStockData`, `restockOrderInventoryData` (sucursales ordenadas, con la de devolución) y `adjustInventoryData`.
- **Nuevo `__tests__/features/products/update-full-product-lock-order.test.ts`:** con variantes o "ilimitado" toma las sucursales antes del producto; un guardado solo de nombre, no.
- **Se amplían:** `approve-batch-adjustment-lock-order.test.ts` (el orden nuevo en los cinco tipos, más lote movido, variante cambiada, sucursal cerrada y lote sin variante), `create-batch-locks.test.ts`, `archive-or-delete-variant.test.ts`, `archive-or-delete-product.test.ts`, `reopen-archived-variant.test.ts`.

**Tests existentes que tienen que seguir pasando:** `bulk-delete-products.service.test.ts`, `adjust-inventory.service.test.ts`, `restock-archived-variant.test.ts`, `expiry-view-actions.test.ts`, `archived-product-lots.test.ts`. Los que escriben en la base de `.env` (`*.integration.test.ts`, `variant-inventory-lock-order.service.test.ts`, `resolve-batch-hold.service.test.ts`) no se corren.

## Documentación (al terminar)

- **Este doc:** "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`**, sección Lotes: los tres ⏳ → ✅ **Hecho (2026-11-09)** con link acá; hallazgos nuevos (ver "Fuera de alcance"); tablero de Bajos (+3 resueltos, −3 pendientes + los nuevos); "Qué queda: código" (la cuenta y el detalle); "Orden sugerido", punto 8.
- **`sales-bajo-batch-approval-deadlock.md`** ("Hallazgo nuevo", "Otro hallazgo", decisión 1) y **`sales-bajo-product-delete-lots-and-batch-lock.md`** (la nota de transferir en "Todos los caminos" y "Fuera de alcance"): nota de "resuelto en este doc".
- **`pos-manual-test-plan.md`:** sección con prefijo **CS** (no usado), después de LA.

## Fuera de alcance

- **La venta nueva sigue con su sucursal en `FOR SHARE`.** Anotado como hallazgo: contra "Cambiar sucursal principal" (tienda `FOR UPDATE` → `UPDATE` de sucursales) puede trabarse, porque la venta tiene la sucursal en `FOR SHARE` y pide la tienda al insertar la orden. Arreglo posible: `FOR KEY SHARE` también en la venta (el cierre de sucursal la sigue frenando igual). *Resuelto el 2026-11-09 en [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md).*
- **Venta del POS con retiro en otra sucursal contra una transferencia entre esas dos sucursales:** la venta toma su sucursal y después la de retiro (al crear la entrega), sin ordenarlas por id; la transferencia las toma ordenadas. Si la de retiro va primero en el orden, pueden esperarse una a la otra. Anotado como hallazgo; arreglo posible: tomar las dos al principio, ordenadas. *Resuelto el 2026-11-09 en [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md).*
- **Cargar un lote o ajustar stock en una sucursal que se cierra en ese mismo instante:** las dos miran que la sucursal esté abierta afuera de la transacción; si el cierre termina entre esa lectura y la transacción, el lote (o la fila de stock) queda en la sucursal cerrada. Con el candado nuevo, volver a mirar `deleted_at` adentro es una línea, pero es otro bajo. Anotado como hallazgo. *Resuelto el 2026-11-09 en [`sales-bajo-sale-branch-locks.md`](sales-bajo-sale-branch-locks.md) (`lockOpenBranchForStockData`).* "Cargar como lote" e igualar no tienen el problema: después del cierre la fila de stock está en 0 y rechazan.
- **Reportar, editar o rechazar un reporte** no releen dónde está el lote bajo el candado (solo aprobar y resolver, que mueven stock). Reportar relee el lote adentro de la transacción antes del candado; no mueve stock.
- **Un `*.dbtest.ts` con la carrera real** (aprobar ↔ transferir contra Postgres): no se escribió; no hay `TEST_DATABASE_URL` y el orden lo fijan los unitarios. `batch-approval-sale-locks.dbtest.ts` sigue igual.

## Lo que cambió al implementar

- **Modo `FOR KEY SHARE`** en vez de `FOR SHARE` (decisión 1), por el ciclo con "Cambiar sucursal principal" que apareció al re-verificar.
- **`lockBatchStockRowData` toma también la variante** (`FOR KEY SHARE`), no solo la sucursal: así "Cargar como lote" queda arreglado sin tocar su servicio, e igualar (que tenía el mismo ciclo contra un archivado cuando los lotes suman 0) también. En `createBatchService`, aprobar y resolver la sucursal y la variante se toman dos veces; volver a pedir un candado que la transacción ya tiene no espera.
- **Sumados a la lista pedida:** reactivar un pedido (bloqueaba el stock en la validación y pedía la sucursal al descontar) y guardar el formulario de edición (archiva variantes y vacía filas de stock).
- **El chequeo de dónde está el lote va justo después del candado de la sucursal**, antes del de stock: desde ese candado el lote ya no se puede mover, y así un lote movido se rechaza sin crear filas de stock en la sucursal vieja.
- **Archivar, eliminar y el formulario toman todas las sucursales de la tienda** (decisión 2).
- **Tests:** 9 en `approve-batch-adjustment-lock-order.test.ts` (5 → 9), 8 en `create-batch-locks.test.ts`, 6 nuevos en `stock-lock-order.test.ts`, 3 en `stock-writers-branch-lock.test.ts`, 3 en `update-full-product-lock-order.test.ts`, 11 en `archive-or-delete-variant.test.ts`, 8 en `archive-or-delete-product.test.ts`, 4 en `reopen-archived-variant.test.ts` (3 → 4). Siguen pasando `bulk-delete-products.service.test.ts` (3), `adjust-inventory.service.test.ts` (6), `restock-archived-variant.test.ts` (6), `expiry-view-actions.test.ts` (5) y `archived-product-lots.test.ts` (6).
- **Fallaban antes y siguen igual (no son de este bajo):** `features/sales/__tests__/restock-order-inventory.test.ts` (6 de 7, es el "test de reposición desactualizado" ya anotado; arreglado el 2026-11-09, 7/7) y `features/sales/__tests__/refund-cancelled-order.test.ts` (usa `vi.mock`, no corre en bun).
- **Manual:** sección CS de `pos-manual-test-plan.md`. Los deadlocks no se reproducen a mano: es una prueba de humo de que todo sigue andando, más que aprobar un reporte de un lote cuya sucursal se cerró actúa sobre la sucursal nueva (el rechazo `BATCH_MOVED_MEANWHILE` solo sale si las dos caen a la vez; lo cubren los unitarios).
