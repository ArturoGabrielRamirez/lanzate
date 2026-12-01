# Etapa 2a: revisión de código, vuelta 1

Resultado: LISTO (sin bloqueantes ni importantes; 3 hallazgos menores). Estado de la etapa: `en tests`.

Verificado: `bunx tsc --noEmit` sin errores en `product-expiry`; `bunx eslint` sin errores (un warning preexistente en `get-unresolved-batch-items-by-store.data.ts`, ajeno). No se corrió ningún test ni script contra la base.

## Lo que se comprobó leyendo el código

1. Orden de locks: sucursales (KEY SHARE, orden por id) -> producto (FOR NO KEY UPDATE, con `store_id` en el WHERE) -> variantes (KEY SHARE, ORDER BY id) -> filas de stock (FOR UPDATE, orden variante, sucursal, con la lista ya ordenada) -> lotes. Coincide con `lock-branches-for-stock.data.ts`, `updateFullProductData` (sucursales -> producto), `archiveOrDeleteVariantData` / `archiveOrDeleteProductData` (sucursales -> producto/variante FOR UPDATE), `lockBatchStockRowData`, `adjust-inventory`, `transfer-inventory`, `deductOrderStockData` y `restockOrderInventoryData` (sucursales -> variantes KS -> stock). Ninguna venta ni ajuste toma ni actualiza la fila de `products` (grep de `product.update` / `UPDATE products`: solo el servicio nuevo, `updateFullProductData`, archivar producto y `product-queries`), así que no hay ciclo con el FOR NO KEY UPDATE. Dos activaciones se serializan en el producto. Sin IDOR: producto de otra tienda da `BATCH_NOT_FOUND`, y el resto se acota por `productId` ya verificado.
2. Filas de stock: `listProductStockPairsData` lista todas las filas de `variant_inventory` del producto (cualquier cantidad, también variantes archivadas). Una fila inexistente no se puede bloquear: la cubre el paso 10 (READ COMMITTED), ya documentado en el spec y en el comentario del servicio.
3. Runner: igual que `run-cash-lifecycle-transaction.data.ts`. Un 55P03 llega a `actionWrapper`, que lo traduce a `errors.cashRegisters.busy` ("Hay otra operación en curso. Probá de nuevo en unos segundos."), mensaje claro. `createMany` de 1000 filas (unos 9000 parámetros) es razonable; con 1000 desfases son unas 10 consultas, muy por debajo de los 20 s.
4. Lotes: `expiryDate = new Date('YYYY-MM-DDT00:00:00.000Z')` es lo mismo que guarda el diálogo de "Cargar como lote" (`new Date('YYYY-MM-DD')`, medianoche UTC) y lo que lee `isBatchExpired`. `receivedAt` único, `batchCode` con trim o null, `storeId`/`productId` del servidor y `variantId`/`branchId` solo de combinaciones que existen en los desfases (el lote en otra combinación da `UNEXPECTED_LOT`). No toca `variantInventory` ni `inventoryMovement`.
5. Autoverificación y rollback: cualquier `throw` dentro del run revierte todo. No falla por casos legítimos: lotes existentes en 0 no cuentan (`quantity > 0`), los desfases en sentido contrario y la variante sin control de stock se rechazan antes (paso 7), y stock sin fila no es desfase. `BatchStockError` con `{expected, received}` llega con `messageValues` porque `actionWrapper` lo propaga. Los códigos del spec están todos mapeados (`INITIAL_LOT_ERROR_CODE_TO_MESSAGE`) y existen en es.json.
7. Comparación con `expectedGaps`: misma cantidad, mismas combinaciones (por clave), mismo `stock` y `lots`; el orden no importa; los lotes existentes en 0 no entran en `lots`. Doble clic: el segundo ve `tracksExpiry = true` (`PRODUCT_ALREADY_TRACKING_EXPIRY`) antes de crear nada. Venta concurrente: espera la fila y después `STOCK_LOT_GAP_CHANGED`. Sucursal cerrada y variante archivada: `BATCH_BRANCH_CLOSED` / `BATCH_TARGET_DELETED`. Variante sin control de stock: `INITIAL_LOTS_GAP_NOT_DECLARABLE`. Un desfase bloqueante que aparece después de la vista previa da `STOCK_LOT_GAP_CHANGED` (el paso 6 va antes que el 7, como dice el spec); la causa precisa solo sale si la persona ya lo había visto.
8. Convenciones: el servicio no importa `prisma` ni usa `$queryRaw`; los `tx` se tipan con `PrismaTransactionClient`; nombres kebab-case con sufijos; imports con `@/`. `GapRowVariant` se movió a `types/`: grep de todos los usos (util, su test y los barrels) actualizado, sin cambio de comportamiento. No se tocó `features/sales` (solo se reusa `lockVariantInventoriesData`, `variantBranchKey` y el tipo `VariantBranchKey`, como pide el spec), ni hay migraciones.

## Hallazgos

1. **menor**, `features/product-expiry/services/activate-expiry-with-lots.service.ts:104`: el tope de 50 lotes por combinación lanza `ACTION_FAILED` ("No se pudo realizar la accion sobre el lote"), sin decir qué corregir. Propuesta (para el implementador, etapa 3 o 4): una clave propia, por ejemplo `errors.productExpiry.initialLotsTooManyPerGap` con `{max}`, o mejor llevar la regla a `validateInitialLots` (código `TOO_MANY_LOTS`) para que el asistente la aplique con la misma función. Hoy el asistente de la etapa 4 tiene que poner el tope por su cuenta.
2. **menor**, `features/product-expiry/services/activate-expiry-with-lots.service.ts:93-99`: `INITIAL_LOTS_GAP_NOT_DECLARABLE` también se usa para `INVENTORY_NOT_TRACKED`, y el texto actual habla de "más lotes que unidades o stock no positivo". Para la variante sin control de stock con unidades el mensaje no coincide con la causa. Propuesta: ajustar el texto en es/en ("... o la variante no controla stock") en la etapa 4 al escribir `blockedCause.*`, o mapear esa causa a una clave propia.
3. **menor**, `features/product-expiry/data/run-expiry-activation-transaction.data.ts:16`: `lock_timeout` es de 10 s por sentencia pero la transacción corta a los 20 s (`STOCK_TRANSACTION_OPTIONS`). Con dos esperas largas seguidas (por ejemplo sucursales y stock) puede vencer el timeout de Prisma (`P2028`) antes que el 55P03, y `actionWrapper` no tiene mensaje para `P2028` (error genérico). Es el mismo patrón que cajas y poco probable; no cambiar ahora. Anotar en la etapa 3 que el test de la acción cubra solo el 55P03.

## Preguntas

Ninguna.

## Documentación

- `tasks.md`: casillas de la etapa 2a verificadas; `Estado: en tests`.
- `spec.md`: sección "Lo que cambió al implementar", subsección "Etapa 2a" (movimiento de `GapRowVariant`, tope por combinación con `ACTION_FAILED`, filas de stock inexistentes).
- `refactor-log.md`: no aplica (sin UI). Notas en `docs/` y `audits/`: se hacen en la etapa 6 según `tasks.md`.

## Archivos tocados (por el revisor)

- `agent-os/specs/2026-11-30-expiry-activation-with-lots/tasks.md`
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md`
- `agent-os/specs/2026-11-30-expiry-activation-with-lots/reviews/stage-2a-code-review-1.md`
