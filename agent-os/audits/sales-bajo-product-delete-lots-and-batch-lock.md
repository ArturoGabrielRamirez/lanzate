# Bajos (lotes) — Borrar un producto sin ventas se lleva sus lotes con unidades, y cargar un lote no espera a que se archive la variante

**Estado: implementado (2026-11-09).**

Auditoría: `sales-full-audit-2026-10-28.md`, sección **Lotes** de los bajos: "borrar un producto entero sin ventas borra sus lotes en cascada" y "`create-batch.service.ts` comprueba `deletedAt` de la variante sin candado" (los dos anotados el 2026-11-07 al cerrar [`sales-bajo-variant-delete-orphan-lots.md`](sales-bajo-variant-delete-orphan-lots.md), "Fuera de alcance"). Relacionados: [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md) (decisiones 4-6: `archiveOrDeleteProductData`, `Product.deletedAt`, el candado `FOR KEY SHARE` de ajustar y transferir) y [`sales-bajo-batch-approval-deadlock.md`](sales-bajo-batch-approval-deadlock.md) (orden de candados de las operaciones de lotes; su "Hallazgo nuevo" de la sucursal es el bajo que sigue a este).

> Antes de implementar, volvé a leer los archivos citados: otras sesiones trabajan sobre este mismo checkout y pueden haber movido líneas.

La solución la aprobó el usuario al pedir el arreglo (2026-11-09); no hay decisiones de producto abiertas.

## Auditoría contra el código

| Hallazgo | Código hoy | ¿Sigue? |
|---|---|---|
| Borrar un producto sin ventas borra sus lotes en cascada, con unidades y reclamos incluidos | `archive-or-delete-product.data.ts:68-75`: si no hay `OrderItem`, `tx.product.delete` y `return 'deleted'`. El chequeo de lotes (`blockingBatch`, `:85-98`) está **después**, solo en el camino de archivar. `ProductBatch.product` es `onDelete: Cascade` | Sí |
| Ídem en el borrado masivo (`bulkDeleteProductsData`) | `bulkDeleteProductsData` ya no existe: `bulkDeleteProductsService` (`delete-product.service.ts`) llama a `archiveOrDeleteProductData` por producto, así que el arreglo de la función lo cubre. Los rechazos `PRODUCT_DELETE_HAS_*` se saltean y cuentan en `skipped` | Sí (mismo arreglo) |
| `create-batch.service.ts` lee la variante sin candado | `:64-68` (con `variantId`) y `:70-75` (sin `variantId`, la más vieja activa) son `findFirst` sin candado; recién después se bloquea el stock (`:80-82`). Un archivado (`FOR UPDATE` sobre la variante) puede confirmar entre la lectura y el `INSERT` del lote: el lote y su stock quedan en una variante archivada | Sí |
| (nuevo) El producto se valida afuera de la transacción y no mira `deletedAt` | `:26-29`: `findUnique({ id, storeId })`, sin `deletedAt` | Sí |
| (nuevo) Sin `variantId` y sin variante activa, se crea un lote sin variante | `:75`: `resolvedVariantId = defaultVariant?.id ?? null`, después `createBatchData` con `variantId: null` y sin tocar stock (`:86`). Pasa con un producto eliminado (todas sus variantes archivadas). Las alertas (`classify-store-batch-alerts.service.ts`) no filtran producto eliminado y lo mostrarían | Sí |

### Todos los caminos revisados

**Quién borra un producto:** solo `archiveOrDeleteProductData`, desde `deleteProductService` (las dos acciones de "Eliminar producto") y `bulkDeleteProductsService` (`bulkUpdateProductsAction`, que hoy no llama ninguna pantalla). `deleteProductData` (`features/products/data/delete-product.data.ts`) sigue exportado pero nadie lo usa. Borrar la tienda se lleva todo en cascada, a propósito.

**Lotes que se borran con el producto (en 0, sin reclamo ni reporte pendiente):**
- `BatchAdjustment.batch` es `Cascade` (sus reportes cerrados se van); `newBatch` es `SetNull`.
- `BatchConsumption.batch` es `Restrict`, pero sin ventas no hay consumos: un consumo apunta a una `OrderItem` de esa variante, y esa línea tiene `productId` del producto (`OrderItem.product` es `Restrict`), lo que manda al camino de archivar. Mismo razonamiento que en la variante (`sales-bajo-variant-delete-orphan-lots.md`).
- Las alertas descartadas (`schema.prisma:2178`, `Cascade` sobre el lote) se van.

**Borrado masivo:** un producto sin ventas con lotes activos ahora rechaza con `PRODUCT_DELETE_HAS_ACTIVE_BATCHES`, que ya está en `BLOCKING_DELETE_ERRORS`: se saltea y cuenta en `skipped`. El texto `products.success.bulkDeletePartial` ("… no se pudieron eliminar: tienen un pedido en curso o lotes con unidades o en revisión.") sigue siendo correcto. El texto de `productDeleteHasActiveBatches` no habla de ventas: sirve igual para los dos caminos.

**Quién crea lotes** (`createBatchData`):

| Camino | ¿Puede caer en una variante archivada o un producto eliminado? | Con este cambio |
|---|---|---|
| `createBatchService` (Vencimientos y "Agregar lote" en Editar producto, que manda `variantId: null`) | **Sí** (los tres hallazgos de arriba) | Candados y rechazos (abajo) |
| `declareUntrackedStockService` ("Cargar como lote") | Solo con stock sin lote; archivar pone el stock en 0, así que después rechaza con `STOCK_LOT_GAP_CHANGED`. Bloquea el stock primero sin tomar la variante: ver "Fuera de alcance" | Sin cambios |
| `approveBatchAdjustmentService` (renovar) | No: un reporte `PENDING` bloquea archivar y borrar | Sin cambios |
| `createVariantInitialBatchData` (crear producto) | No: variante nueva, misma transacción | Sin cambios |
| Transferir con lotes (`transfer-inventory.data.ts:328`) | No: `lockLiveVariant` (`FOR KEY SHARE`, `deleted_at IS NULL`) antes | Sin cambios |

**Orden de candados de crear lote**, hoy y después:
- Hoy: (nada) → stock (`lockBatchStockRowData`) → `INSERT` del lote, que pide `FOR KEY SHARE` sobre producto, variante y sucursal por las claves foráneas.
- Después: **producto `FOR KEY SHARE` → variante `FOR KEY SHARE` → stock → lote.**
- Contra eliminar un producto (`archiveOrDeleteProductData`: producto `FOR UPDATE` → variantes `FOR UPDATE` → stock): mismo orden, sin ciclo. Hoy sí hay ciclo posible: crear lote tiene la fila de stock (y la variante por la FK, si creó la fila) y pide el producto al insertar, mientras el borrado tiene el producto y pide la variante. Tomar el producto primero lo cierra. Si el borrado llega primero, crear lote espera y después ve `deleted_at` (archivado) o no encuentra el producto (borrado). Si crear lote llega primero, el borrado espera, y después ve el lote con unidades y rechaza.
- Contra archivar una variante (`archiveOrDeleteVariantData` / `updateFullProductData`: variante `FOR UPDATE` → stock): mismo orden. `updateFullProductData` toma el producto `FOR NO KEY UPDATE`, que no choca con `FOR KEY SHARE`.
- Contra una venta (variante `FOR KEY SHARE` por la FK de la línea → stock): `KEY SHARE` no choca con `KEY SHARE`.
- Contra transferir (sucursales `FOR UPDATE` → variante `FOR KEY SHARE` → stock): las variantes no chocan. El ciclo sucursal ↔ stock es el bajo siguiente (`sales-bajo-batch-approval-deadlock.md`, "Hallazgo nuevo"): ese arreglo toma la sucursal `FOR SHARE` en `lockBatchStockRowData`, o sea después de la variante. Este cambio no lo complica: el candado de la variante va antes y no choca con el de transferir. *Resuelto el 2026-11-09 en [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md): la sucursal va `FOR KEY SHARE` y **antes** del producto, para que haya una sola regla.*

**Efectos secundarios:** ninguno nuevo. Crear lote sigue moviendo el stock por diferencia (A10) con su movimiento; borrar un producto sin ventas sigue sin ajuste (el historial se va en cascada, que es otro bajo).

## Cambio

1. **`features/products/data/archive-or-delete-product.data.ts`:** mover el bloque `blockingBatch` (`:85-98`) a antes de `anyOrderItem` (`:68`), justo después del candado de las variantes. Igual que en `archive-or-delete-variant.data.ts:67-80`, donde el chequeo va antes de mirar si hubo ventas. JSDoc: la regla de lotes vale para los dos caminos; en el borrado real, los lotes que quedan (en 0, sin nada pendiente) se van con el producto. Se saca la frase "the batches part is its own bajo".
2. **`features/product-expiry/services/create-batch.service.ts`:**
   - la lectura de afuera suma `deletedAt: null` (falla rápido con `BATCH_NOT_FOUND`, como un producto de otra tienda);
   - dentro de la transacción, antes de todo: `SELECT deleted_at FROM products WHERE id = ? AND store_id = ? FOR KEY SHARE`. Sin fila → `BATCH_NOT_FOUND`; con `deleted_at` → `BATCH_TARGET_DELETED`;
   - la variante con candado: con `variantId`, `SELECT id, deleted_at FROM product_variants WHERE id = ? AND product_id = ? FOR KEY SHARE` (sin fila → `BATCH_NOT_FOUND`; archivada → `BATCH_TARGET_DELETED`). Se lee `deleted_at` en vez de filtrarlo para dar un mensaje que diga qué pasó; después de esperar un archivado, Postgres devuelve la versión nueva de la fila. Sin `variantId`, `SELECT id FROM product_variants WHERE product_id = ? AND deleted_at IS NULL ORDER BY created_at, id LIMIT 1 FOR KEY SHARE`; sin fila → `BATCH_TARGET_DELETED`. Mismo `FOR KEY SHARE` que `lockLiveVariant` (`transfer-inventory.data.ts:53-57`) y `adjust-inventory.data.ts:25`;
   - nunca se crea un lote sin variante: `resolvedVariantId` pasa a ser siempre un string, y se sacan los `? :` de `lockBatchStockRowData` y `applyBatchStockDeltaData`;
   - JSDoc del archivo: el orden de candados.
3. **`features/product-expiry/constants/messages.ts`:** `BATCH_TARGET_DELETED: 'errors.productExpiry.batchTargetDeleted'`, al lado de `BATCH_BRANCH_ARCHIVED`.
4. **`messages/es.json` y `messages/en.json`**, al lado de `batchBranchArchived`:
   - es: *"Este producto o variante fue eliminado: no se le pueden cargar lotes."*
   - en: *"This product or variant was deleted: batches can't be added to it."*

   El diálogo de Vencimientos muestra `tGlobal(result.message)`; "Agregar lote" en Editar producto muestra su genérico `batchCreateFailed`, como con cualquier error.

### Tests

- **Unitario existente, se amplía: `__tests__/features/products/archive-or-delete-product.test.ts`** (tx armado a mano):
  - sin ventas y con un lote activo: `PRODUCT_DELETE_HAS_ACTIVE_BATCHES`, nada escrito (sin `product.delete`);
  - sin ventas y sin lotes activos: borra (el caso "never sold" que ya existe; ahora el chequeo de lotes corre antes);
  - el chequeo de lotes corre antes de mirar las ventas.
- **Unitario existente, se amplía: `__tests__/features/products/services/bulk-delete-products.service.test.ts`**: si el caso de "salteado por lotes" no cubre ya un producto sin ventas, nada que sumar (el servicio no distingue; lo que cambia es la función de datos).
- **Unitario nuevo: `__tests__/features/product-expiry/create-batch-locks.test.ts`**, con `@/features/core` mockeado (`mockBarrelExports`) y un `tx` que anota cada llamada, al estilo de `approve-batch-adjustment-lock-order.test.ts`:
  - orden: producto `FOR KEY SHARE` (con `store_id`) → variante `FOR KEY SHARE` → `variantInventory.createMany` → stock `FOR UPDATE` → `productBatch.create`;
  - producto eliminado (dentro de la transacción): `BATCH_TARGET_DELETED`, sin escrituras;
  - variante archivada: `BATCH_TARGET_DELETED`, sin escrituras;
  - variante de otro producto o inexistente: `BATCH_NOT_FOUND`;
  - sin `variantId`: toma la variante activa más vieja con candado (`LIMIT 1 FOR KEY SHARE`) y crea el lote con ella;
  - sin `variantId` y sin variante activa: `BATCH_TARGET_DELETED`, no se crea lote;
  - la lectura de afuera filtra `deletedAt: null`.
- **Tests existentes que tienen que seguir pasando** (por ruta exacta, `bun test <ruta>`): `__tests__/features/products/archive-or-delete-product.test.ts`, `__tests__/features/products/services/bulk-delete-products.service.test.ts`, `__tests__/features/products/archive-or-delete-variant.test.ts`, `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`. Los que pasan por `createBatchService` contra la base (`variant-inventory-lock-order.service.test.ts`, `batch-stock-delta.integration.test.ts`) escriben en la base de `.env` (bajo de "Tests") y no se corren.

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (2026-11-09)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - las dos líneas de **Lotes** → `✅ **Hecho (2026-11-09)**` con link a este doc;
  - tablero (`⚪ Bajos`): +2 resueltos, −2 pendientes; "Qué queda: código": baja la cuenta, y "5 son hallazgos nuevos del 2026-11-07, al cerrar «borrar una variante deja lotes huérfanos»" pasa a 3;
  - "Orden sugerido", punto 8: sumar los dos a "Ya hechos".
- **`sales-bajo-variant-delete-orphan-lots.md`**, "Fuera de alcance": los dos puntos (borrar un producto con lotes; `create-batch` sin candado) → "resuelto en este doc (2026-11-09)". El de archivar un producto con lotes con unidades sigue abierto (resuelto después en [`sales-bajo-archived-product-lots.md`](sales-bajo-archived-product-lots.md)).
- **`sales-bajo-archived-variant-stock.md`**, fila "Crear lote" de la tabla de caminos: nota de que ahora lo re-chequea con candado.
- **`pos-manual-test-plan.md`:** sección nueva con prefijo **PB** (no usado en el archivo al 2026-11-09), después de la de variantes archivadas (VA).

## Fuera de alcance

- **Archivar un producto con lotes con unidades desde el estado** (siguen en Vencimientos y alertas): es el ⏳ de la línea siguiente de la auditoría. *Resuelto el 2026-11-09 en [`sales-bajo-archived-product-lots.md`](sales-bajo-archived-product-lots.md).*
- **El candado de la sucursal al cargar un lote** (ciclo con transferir o cerrar la sucursal): el bajo siguiente; ver arriba por qué este cambio no lo complica. *Resuelto el 2026-11-09 en [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md).*
- **`declareUntrackedStockService` bloquea el stock sin tomar antes la variante:** contra un archivado al mismo tiempo puede trabarse (el archivado tiene la variante y pide el stock; "Cargar como lote" tiene el stock y pide la variante al insertar el lote). Postgres cancela uno y el usuario repite; no deja datos mal. Se anota como hallazgo. *Resuelto el 2026-11-09 en [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md): `lockBatchStockRowData` toma la sucursal y la variante antes del stock.*
- **"Agregar lote" desde Editar producto en un producto con varias variantes** elige la variante activa más vieja: comportamiento previo, no es este bajo.
- **`deleteProductData`** está exportado sin usos. No se borra acá.

## Lo que cambió al implementar

- **Re-chequeo (2026-11-09):** la tabla seguía igual; nadie había tocado los dos archivos después del cierre del stock de variantes archivadas.
- **`archiveOrDeleteProductData`:** se movió también el chequeo de pedidos en curso, no solo el de lotes, para dejar el mismo orden que la variante: pedidos en curso → lotes → ¿hubo ventas? Un producto sin ventas no tiene líneas, así que el de pedidos nunca lo bloquea; con los dos problemas a la vez, el mensaje sigue siendo el de pedido en curso, como antes.
- **`createBatchService`, lectura de afuera:** en vez de filtrar `deletedAt: null` (que daba "Lote no encontrado"), lee `deletedAt` y rechaza un producto ya eliminado con `BATCH_TARGET_DELETED`, el mismo mensaje que dentro de la transacción. Así el caso sin carrera (un diálogo abierto antes de eliminar el producto, PB.5) dice qué pasó.
- **`createBatchService`:** si dentro de la transacción la fila del producto ya no está, rechaza con `BATCH_TARGET_DELETED` (no `BATCH_NOT_FOUND`): la lectura de afuera ya lo encontró en esta tienda, así que solo puede faltar porque se borró en el medio. Una variante que no está (con `variantId`) sigue siendo `BATCH_NOT_FOUND`, porque puede ser un id de otro producto. La variante se busca en una función privada del servicio (`lockBatchVariant`).
- **Tests:** `archive-or-delete-product.test.ts` pasó de 6 a 8 casos (sin ventas con lotes activos no se borra; el chequeo de lotes va antes de mirar las ventas). Nuevo `__tests__/features/product-expiry/create-batch-locks.test.ts` (8 casos, `@/features/core` mockeado, sin base). `bulk-delete-products.service.test.ts` no se tocó: ya cubre un producto salteado por `PRODUCT_DELETE_HAS_ACTIVE_BATCHES`, y el servicio no distingue si tuvo ventas. Siguen pasando `archive-or-delete-variant.test.ts` (11), `approve-batch-adjustment-lock-order.test.ts` (5), `bulk-delete-products.service.test.ts` (3) y `expiry-components.test.tsx` (5). Los que pasan por `createBatchService` contra la base no se corrieron.
- **Hallazgo anotado:** el de `declareUntrackedStockService` ("Fuera de alcance") quedó como bajo ⏳ en la sección Lotes de la auditoría.
- **Manual:** sección PB de `pos-manual-test-plan.md`.

