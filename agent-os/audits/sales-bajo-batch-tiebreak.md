# Bajo (Lotes): dos lotes con el mismo vencimiento salen en cualquier orden

**Estado: implementado (2026-11-07).**

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Lotes". La línea dice: *"No hay desempate entre lotes con el mismo vencimiento."* Verificado el 2026-10-31; sigue ⏳ al 2026-11-07.

No hay otro doc dedicado a este bajo. Las reglas de consumo de lotes son las del punto 11 (`pos-point-11-stock-batches.md`); la devolución "al lote del que salió" y el 📌 de la devolución parcial entre un lote bueno y uno vencido están en la misma sección de Lotes de la auditoría y **no cambian** con esto.

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-07.

---

## El problema, en simple

Cuando hay dos lotes de la misma variante, en la misma sucursal y con **la misma fecha de vencimiento** (por ejemplo, dos entregas del proveedor con el mismo vencimiento impreso), el sistema no tiene una regla para decidir de cuál sale primero. Ordena solo por vencimiento, y a igualdad queda el orden en que la base devolvió las filas, que no está garantizado (puede cambiar después de una actualización de la fila o de un `VACUUM`).

No rompe el stock ni la suma de lotes: las unidades salen igual de algún lote con ese vencimiento. Lo que se pierde es:

- **Previsibilidad:** el comerciante no puede saber de qué lote (código de lote, entrega) salió la venta, y dos ventas iguales pueden comportarse distinto.
- **FIFO real:** a igualdad de vencimiento, lo razonable es que salga primero la mercadería que entró antes.
- **Devoluciones:** una devolución parcial de una línea que salió de dos lotes con el mismo vencimiento vuelve a uno u otro según el orden de las filas de `BatchConsumption`.

## Decisión

**Criterio de desempate (propuesto):** a igual vencimiento, sale primero el lote **recibido antes** (`receivedAt`); a igual recepción, el **cargado antes** en el sistema (`createdAt`); y como último recurso, el `id`, solo para que el orden sea siempre el mismo.

- `receivedAt` va antes que `createdAt` porque una transferencia entre sucursales crea un lote nuevo en el destino con el `receivedAt` del original pero un `createdAt` nuevo (`transfer-inventory.data.ts:306-318`): con `receivedAt` primero, el destino respeta el orden real de entrada de la mercadería.
- El `id` es un cuid: no es una fecha confiable, solo un desempate estable.
- **Devolución:** usa el mismo comparador. A igual vencimiento, la unidad vuelve primero al lote recibido antes, es decir, al que la próxima venta va a tomar primero. Como las dos unidades son indistinguibles (mismo vencimiento), no hay razón de producto para preferir el otro, y así venta y devolución siguen la misma regla. El orden entre vencimientos distintos no cambia (el que vence antes primero, incluido el 📌 del lote vencido).

La alternativa sería desempatar solo por `createdAt` (o solo por `id`). Es más simple pero no respeta el orden de entrada real después de una transferencia ni cuando alguien carga un lote viejo tarde. No la recomiendo.

## Auditoría contra el código

| Lo que dice la auditoría / el pedido | Lo que hay hoy (2026-11-07) | ¿Sigue? |
|---|---|---|
| `byExpiry` compara solo la fecha | `plan-batch-movements.ts:37`, `a.expiryDate.getTime() - b.expiryDate.getTime()` | Sí |
| Lo usa la venta | `planBatchDeduction` (`:49-82`), `.sort(byExpiry)` en buenos (`:51`) y vencidos (`:52`) | Sí |
| Lo usa la devolución | `planBatchRestock` (`:84-97`), `.sort(byExpiry)` (`:85`) | Sí |
| La venta lee los lotes sin orden | `deductBatchInventoryFifo` (`deduct-batch-inventory-fifo.ts:39-48`): `findMany` sin `orderBy`, y el `select` no trae `receivedAt` ni `createdAt` | Sí |
| La devolución lee los consumos sin orden | `restockBatchInventory` (`:83-93`): `batchConsumption.findMany` sin `orderBy`; el `select` del lote trae solo `quantity` y `expiryDate`; el `Map` conserva el orden de llegada | Sí |
| La transferencia ordena solo por vencimiento | `transfer-inventory.data.ts:264-274`: `orderBy: { expiryDate: 'asc' }` | Sí |
| `ProductBatch` tiene con qué desempatar | `prisma/schema.prisma:1870-1892`: `receivedAt` (obligatorio), `createdAt` (`@default(now())`), `id` (cuid) | Sí |

### Todos los caminos revisados

Caminos que **consumen o reponen lotes en un orden** (los que importan acá):

- **Venta** (POS, tienda, entrega con D7): todos pasan por `deductOrderStockData` (`features/sales/data/deduct-order-stock.data.ts:251`) → `deductBatchInventoryFifo` → `planBatchDeduction`. Arreglar el planificador cubre a todos.
- **Cancelación y devolución:** `restockOrderInventoryData` (`features/sales/data/restock-order-inventory.data.ts:156`) → `restockBatchInventory` → `planBatchRestock`. Mismo arreglo. Una devolución completa no depende del orden (vuelve todo a cada lote); solo una parcial de una línea que salió de varios lotes.
- **Transferencia entre sucursales con lotes:** `transferInventoryWithBatchesData` (`transfer-inventory.data.ts:247`) recorre los lotes en orden y mueve los primeros. Es el único otro camino que toma una parte de los lotes. Toma también los vencidos (no filtra por vencimiento), con el que vence antes primero; eso no cambia.

Caminos que **leen lotes pero no consumen en orden** (no se tocan):

- `transferBranchProductBatchesData` y `discardBranchProductBatchesData` (`features/stores/data/`, usados al archivar o borrar una sucursal y en `transfer-main-and-delete-branch.service.ts`): mueven o ponen en 0 **todos** los lotes con un `updateMany`. El orden no importa.
- `getNearestExpiryBatchData` (`get-nearest-expiry-batch.data.ts:30`, `orderBy: { expiryDate: 'asc' }`): devuelve un lote para calcular el aviso de vencimiento. Con dos lotes de la misma fecha, el aviso es el mismo. Además, `getNearestExpiryBatchAction` no tiene ningún llamador en componentes hoy.
- Listados y alertas (`get-batches-by-product.data.ts:43`, `get-batches-by-store.data.ts:51`, `get-products-with-expiry-tracking.data.ts:48`, `classify-store-batch-alerts.service.ts:30`): solo muestran o clasifican. Ver "Fuera de alcance".
- Ajustes, reclamos y aprobaciones (`approve-batch-adjustment.service.ts`, `resolve-batch-hold`, `declare-untracked-stock`): actúan sobre **un lote elegido** o crean uno nuevo; no eligen entre lotes.
- Disponibilidad (`get-unsellable-batch-quantities*.data.ts`, `computeSellableStock`): suman cantidades; el orden no importa.

Efectos secundarios: ninguno sobre stock (`VariantInventory` se mueve igual), pagos ni avisos. Solo cambia **qué lote** pierde o recupera las unidades cuando hay empate de vencimiento, y por lo tanto qué filas de `BatchConsumption` se escriben. No hay migración ni datos viejos que corregir: los consumos ya grabados quedan como están, y la devolución sigue volviendo solo a los lotes que la línea consumió.

## Cambio

1. **`features/product-expiry/utils/plan-batch-movements.ts`:**
   - Reemplazar `byExpiry` por una función exportada `compareBatchesForConsumption(a, b)` con el orden `expiryDate` → `receivedAt` → `createdAt` → `id` (todo ascendente; el `id` con `localeCompare` no, con `<`/`>` para no depender del idioma). Tipo de entrada: `{ expiryDate: Date; receivedAt: Date; createdAt: Date }` más el id (`id` en los lotes, `batchId` en los consumos). Lo más simple es que el comparador reciba `{ id, expiryDate, receivedAt, createdAt }` y el planificador de devolución le pase el `batchId` como `id`; se decide al escribirlo, sin cambiar la regla.
   - `planBatchDeduction` y `planBatchRestock` lo usan en lugar de `byExpiry`. Actualizar el comentario de cabecera ("a igual vencimiento, el recibido antes").
   - Exportarlo también desde `features/product-expiry/utils/index.ts`, junto a `planBatchDeduction`.
2. **`features/product-expiry/types/product-expiry.types.ts`:**
   - `BatchForDeduction` suma `receivedAt: Date` y `createdAt: Date` (obligatorios, para que ningún llamador se los olvide).
   - `PlanBatchRestockInput.consumed` suma los mismos dos campos.
3. **`features/product-expiry/utils/deduct-batch-inventory-fifo.ts`:**
   - `deductBatchInventoryFifo`: sumar `receivedAt` y `createdAt` al `select`.
   - `restockBatchInventory`: sumar `receivedAt` y `createdAt` al `select` del lote, guardarlos en el `Map` y pasarlos a `planBatchRestock`.
4. **`features/products/data/transfer-inventory.data.ts:264-274`:** ordenar los lotes con el mismo comparador (`activeBatches.sort(compareBatchesForConsumption)` después del `findMany`; el `findMany` ya trae todas las columnas) en vez del `orderBy` de Prisma, para que la regla viva en un solo lugar. Actualizar el comentario de la función ("same FIFO rule as POS deduction").

No hay migración, ni claves de error, ni traducciones.

### Tests

- **`features/product-expiry/__tests__/plan-batch-movements.test.ts`** (el existente, puro, sin base):
  - Los lotes de prueba suman `receivedAt` y `createdAt` (un ayudante para no repetir).
  - Nuevos casos en `planBatchDeduction`:
    - dos lotes buenos con el mismo vencimiento: sale primero el recibido antes, aunque venga segundo en la lista (y aunque su `createdAt` sea posterior);
    - mismo vencimiento y misma recepción: sale primero el cargado antes;
    - todo igual: desempata por `id`, y el resultado no depende del orden de entrada (probar la lista en los dos órdenes);
    - dos lotes vencidos con la misma fecha: mismo criterio.
  - Nuevo caso en `planBatchRestock`: devolución parcial de una línea que salió de dos lotes con el mismo vencimiento vuelve primero al recibido antes, en los dos órdenes de entrada.
  - Un caso para `compareBatchesForConsumption` directo: el vencimiento manda sobre la recepción (un lote recibido antes pero que vence después va segundo).
- No hace falta un test contra la base: el cambio en los `data` es sumar dos columnas al `select` y llamar al mismo comparador; tsc cubre que los tipos coincidan.

**Tests existentes que tienen que seguir pasando:** `plan-batch-movements` (`bun run test plan-batch-movements`), el único test unitario que llama a estas funciones. Los que pasan por `deductBatchInventoryFifo`/`restockBatchInventory` contra la base (`__tests__/features/product-expiry/batch-stock-delta.integration.test.ts`, `lot-under-review.integration.test.ts`, `reserved-units.integration.test.ts`) escriben filas reales: no se corren contra la base de `.env`. Solo si hay `TEST_DATABASE_URL` configurada y el runner de `test:db` los toma; si no, quedan para la pasada manual.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo en "Lotes" pasa a ✅ **Hecho (fecha)** con el criterio en una línea y link a este doc;
  - el tablero de Bajos suma uno a resueltos y resta uno a pendientes, y "Qué queda: código" baja la cuenta de bajos pendientes (contar al momento: otra sesión está con el bajo de "cancelar no repone si se apagó el control de stock");
  - el punto 8 de "Orden sugerido" suma este bajo a "Ya hechos".
- **`flujo-de-compra.html:739`:** el "⏳ Bajo: sin desempate entre lotes con la misma fecha" pasa a ✅, con el mismo formato que los demás puntos hechos de ese archivo.
- **`pos-manual-test-plan.md`:** una sección corta con prefijo **LD** (no usado): dos lotes de la misma variante y sucursal con el mismo vencimiento y distinta fecha de recepción; vender una unidad en el POS y ver que baja el recibido antes; vender de más para que tome de los dos y devolver una unidad, y ver que vuelve al recibido antes; transferir una unidad a otra sucursal y ver que sale del recibido antes.

## Fuera de alcance

- **El orden de los listados** (Vencimientos, alertas, lotes de un producto). Siguen ordenando solo por vencimiento; con empate, el orden en pantalla puede variar. Es cosmético y no mueve unidades. Se puede sumar el mismo desempate al `orderBy` si lo pedís.
- **Que la transferencia con lotes tome vencidos antes que buenos.** Hoy recorre todos los lotes no retenidos por vencimiento, incluidos los vencidos. Es comportamiento previo, no es este bajo.
- **Elegir a mano el lote** en la venta o en la transferencia. No existe hoy y no se agrega.
- **El 📌 de la devolución parcial entre un lote bueno y uno vencido.** Decidido el 2026-10-30; no cambia.

## Lo que cambió al implementar

- **Tipo del comparador:** `compareBatchesForConsumption(a, b)` recibe un `BatchConsumptionOrderKey` nuevo (`{ id, expiryDate, receivedAt, createdAt }`, en `product-expiry.types.ts`, exportado desde `types/index.ts`). `BatchForDeduction` lo extiende, así que la venta no puede olvidarse de los dos campos. La devolución le pasa el `batchId` como `id` (`{ ...a, id: a.batchId }`), sin un tipo aparte.
- **Desempate por `id`:** compara con `<`/`>`, no con `localeCompare`, como estaba previsto.
- **Transferencia:** se sacó el `orderBy: { expiryDate: 'asc' }` y se ordena en memoria con `activeBatches.sort(compareBatchesForConsumption)`. El `findMany` ya traía todas las columnas.
- **Tests:** los lotes de prueba usan dos ayudantes (`lot()` y `consumedFrom()`) que fijan `receivedAt`/`createdAt` por defecto. Los seis casos nuevos están en un `describe` aparte ("same expiry: tie-break"). Los ids de los lotes que deben salir primero empiezan con `zz-`, así un desempate solo por `id` haría fallar el test. 22 tests en total, todos pasan.
- **Tests que ya fallaban y no son de este bajo** (en `bun run test product-expiry`, 4 de 30 archivos): `classify-store-batch-alerts.service.test.ts`, `get-expiry-alert-count.data.test.ts` y `update-batch-adjustment-report.service.test.ts` (`vi.mock is not a function` en Bun), y `__tests__/features/product-expiry/data/expiry-data-functions.test.ts` (el mock de prisma no tiene `variantInventory`). Ninguno llama al planificador ni a la transferencia.
- No se corrieron los tests contra la base (`batch-stock-delta`, `lot-under-review`, `reserved-units`): escriben filas reales y no hay `TEST_DATABASE_URL`. Quedan para la prueba manual (sección **LD** de `pos-manual-test-plan.md`).
