# Bajo (Lotes): aprobar un lote y vender a la vez podía trabarse (deadlock)

**Estado: implementado (2026-11-07). Cerrado sin cambio de código (decisión 1 a), con los dos tests (decisión 2 a). Ver "Lo que cambió al implementar".**

> **Resuelto en [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md) (2026-11-09):** los dos hallazgos de este doc ("Hallazgo nuevo": el ciclo con transferir o cerrar sucursal; "Otro hallazgo": el lote leído afuera de la transacción). Todo lo que escribe stock toma la sucursal primero (`FOR KEY SHARE`, no `FOR SHARE` como proponía la decisión 1 b: ver la decisión 1 de ese doc), y aprobar y resolver un reclamo releen el lote bajo ese candado.

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Lotes". La línea dice: *"Puede haber un deadlock entre aprobar un lote y vender (se reintenta, no corrompe datos). No se volvió a revisar el 2026-10-31."*

Docs relacionados (ninguno dedicado a este bajo):
- A10 y M13 en la misma auditoría (`lockBatchStockRowData`, commits `5b87138f5` y `6ecc34cff`, 2026-10-30): son los que cambiaron el orden de bloqueo de la aprobación.
- `sales-bajo-variant-delete-orphan-lots.md`: su nota de "Carreras" habla del candado `FOR UPDATE` sobre la variante; acá se revisa si forma ciclo con aprobar o vender (no lo forma, ver abajo).
- `flujo-de-compra.html:739`: tiene este bajo como ⏳ en el paso "Descuenta stock y lotes".

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Otra sesión puede haberlos cambiado desde el 2026-11-07 (al escribir esto había cambios sin commitear de otra sesión en `validate-variant-availability.data.ts` y `get-available-quantity.data.ts`; no afectan el análisis, pero revisalos).

---

## El problema, en simple

Un deadlock es cuando dos operaciones se esperan una a la otra: la A tiene algo que necesita la B, y la B tiene algo que necesita la A. Postgres lo detecta al segundo, cancela una de las dos y la otra sigue. No se pierden datos (la cancelada se deshace entera), pero quien la hizo ve un error y tiene que volver a intentarlo.

Antes de A10 (hasta el 2026-10-30) pasaba esto: la aprobación de un reporte primero cambiaba el lote y después bloqueaba la fila de stock para recalcularla; la venta hacía al revés (primero la fila de stock, después los lotes). Si las dos tocaban la misma variante en la misma sucursal al mismo tiempo, se cruzaban. **A10 dio vuelta el orden de la aprobación y eso cerró el ciclo con la venta.** Nadie lo volvió a revisar; este plan lo revisa, encuentra un ciclo parecido con **otra** operación (transferir entre sucursales o cerrar una sucursal) y deja la decisión de qué hacer con él.

## Veredicto

1. **Aprobar y vender ya no se traban.** La aprobación toma primero la fila de stock (variante × sucursal) y recién después lee y escribe el lote y el reporte; la venta toma esa misma fila antes de tocar cualquier lote. Lo que cada una toma antes de esa fila no lo necesita la otra (detalle en las tablas). No hay ciclo posible.
2. **"Se reintenta" no es cierto.** No hay reintento automático ni en la aprobación ni en la venta del POS. Si hubiera un deadlock, el usuario vería un error y tendría que repetir a mano. Solo el aviso de Mercado Pago se reintenta (devuelve 500 y MP lo vuelve a mandar, `is-transient-error.ts:4` incluye `P2034`), y la cola sin conexión del POS reintenta con espera.
3. **Hallazgo nuevo: aprobar (o cargar un lote, o resolver un reclamo) a la vez que se transfiere stock de esa variante entre sucursales, o que se cierra la sucursal, sí puede trabarse.** El ciclo pasa por la fila de la sucursal, no por la venta. Ver "Hallazgo nuevo" y la decisión 1.

## Decisiones

**1. Qué hacer con el ciclo nuevo (aprobar/cargar lote ↔ transferir o cerrar sucursal).**

- **(a) Recomendada: cerrar este bajo como está y anotar el ciclo nuevo como hallazgo aparte.** Es otra pareja de operaciones (no "aprobar y vender"), y el mismo patrón también lo tienen la cancelación, la devolución, los pagos posteriores y el ajuste manual de stock contra una transferencia: arreglarlo bien es un cambio de orden de bloqueo en varios caminos, no un parche en la aprobación.
- **(b) Arreglar ahora solo el lado de los lotes:** `lockBatchStockRowData` toma primero la fila de la sucursal `FOR SHARE` (igual que la venta, `create-order-transaction.service.ts:174`) y después la fila de stock. Cubre aprobar, cargar lote, resolver reclamo, declarar stock sin lote, igualar stock a lotes y reportar/editar/rechazar. Es un cambio de 3 líneas en un solo archivo, pero toca seis operaciones; cancelación, devolución, pagos posteriores y ajuste manual siguen con el mismo riesgo.

**2. Qué tests sumar, sabiendo que `TEST_DATABASE_URL` no está configurada (los `*.dbtest.ts` no se pueden correr hoy).**

- **(a) Recomendada: los dos de "Tests".** Un test unitario que corre hoy (orden de llamadas de la aprobación con una transacción falsa) y un `*.dbtest.ts` con la prueba determinística del orden contra Postgres real y una carrera aprobación + venta de varias variantes, que queda listo para cuando haya base de pruebas.
- **(b) Solo el unitario.** Fija el orden que cerró el ciclo; la carrera ya la cubre en parte `features/product-expiry/__tests__/variant-inventory-lock-order.service.test.ts`.

## Auditoría contra el código

| Lo que dice la auditoría / la hipótesis | Lo que hay hoy (2026-11-07) | ¿Sigue? |
|---|---|---|
| Aprobar y vender pueden trabarse | Antes de A10 sí: `git show 5b87138f5^:features/product-expiry/services/approve-batch-adjustment.service.ts`, el `updateBatchQuantityData` (lote) iba antes de `resyncVariantInventoryFromBatches`, que recién ahí hacía `SELECT … FROM variant_inventory … FOR UPDATE`. La venta hace al revés. Ciclo real. | **Ya no** (A10) |
| La aprobación bloquea primero el stock | `approve-batch-adjustment.service.ts:95-97`: lo primero dentro de la transacción es `lockBatchStockRowData(tx, variantId, branchId)`. Después relee el reporte y el lote (`:101`), lee reservas (`:140`), escribe el lote (`:147/152/159/187/197`), el lote nuevo de una renovación (`:163`), el stock y su movimiento (`:115`) y el reporte (`:202`) | Sí |
| `lockBatchStockRowData` | `lock-batch-stock-row.data.ts:18-19`: `createMany … skipDuplicates` (crea la fila en 0 si falta) y `lockVariantInventoriesData` con una sola fila | Sí |
| La venta bloquea todo el stock ordenado y después los lotes | `deduct-order-stock.data.ts:124` (`lockVariantInventoriesData`, `ORDER BY variant_id, branch_id FOR UPDATE`, `lock-variant-inventories.data.ts:23-29`), stock `:221`, lotes `:251` (`deductBatchInventoryFifo` → `update` del lote `deduct-batch-inventory-fifo.ts:61`, `batchConsumption.create` `:64`), movimientos `:274` | Sí |
| Restock usa el mismo candado | `restock-order-inventory.data.ts:55` (orden `FOR UPDATE`), `:143` (crea filas en 0), `:147` (bloquea ordenado), `:156` (lotes, solo de esa sucursal), `:160` (movimientos) | Sí |
| Transferencias, reclamos, carga de lote, stock sin lote, igualar, reportes usan el mismo candado | `resolve-batch-hold.service.ts:50`, `create-batch.service.ts:80-82`, `declare-untracked-stock.service.ts:32`, `reconcile-stock-to-lots.service.ts:33`, `guard-lot-under-review.data.ts:24` (reportar, editar y rechazar). La transferencia usa su propio candado de dos filas ordenadas por sucursal (`transfer-inventory.data.ts:59-71`), **después** de bloquear las sucursales `FOR UPDATE` (`:263-264`) | Sí, con el matiz de la transferencia (hallazgo nuevo) |
| "Se reintenta" | Ningún reintento ante `P2034`/`40P01` en `STOCK_TRANSACTION_OPTIONS` (`transaction.constants.ts`, solo `timeout`/`maxWait`), ni en `actionWrapper`, ni en la acción de aprobar. `isTransientError` lo usan solo el aviso de MP (`route.ts:111`, `handle-mp-order-payment-webhook.service.ts:87`) y la verificación de MP (`verify-order-mp-payment.action.ts:40`) | **No es cierto** para aprobar ni para vender en el POS |
| "No corrompe datos" | Cierto: Postgres cancela una transacción entera y la otra sigue | Sí |
| Test existente | `variant-inventory-lock-order.service.test.ts`: tres carreras con `Promise.all` (crear lote + vender, pérdida total + vender, corrección + vender) con una sola variante, y comprueba stock = suma de lotes. No prueba renovación, ni una venta de varias variantes, ni el orden de bloqueo de forma determinística (una carrera casi nunca cae en la ventana de un deadlock). Además es un `.test.ts` que escribe en la base de `.env` (ver el bajo de Tests de la auditoría) | Cubre los invariantes, no el orden |

### Todos los caminos revisados

**Qué toma la aprobación, en orden** (con una variante; un lote sin variante no bloquea nada, pero la venta nunca toca lotes sin variante: `deductBatchInventoryFifo` filtra por `variantId`):

| Paso | Candado | ¿Lo necesita una venta? |
|---|---|---|
| `getBatchAdjustmentData` (`:65`), fuera de la transacción | ninguno (lectura) | — |
| `variantInventory.createMany skipDuplicates` (`lock-batch-stock-row.data.ts:18`) | si la fila existe, ninguno. Si una venta ya cambió esa fila y no terminó, el `ON CONFLICT` espera a que termine; la aprobación todavía no tiene nada tomado, así que esperar acá es como esperar en el paso siguiente. Si la fila no existía, la inserta y toma `FOR KEY SHARE` sobre la variante y la sucursal (compatibles con todo lo que toma la venta) | — |
| Fila de stock `FOR UPDATE` (`:19`) | la fila (V, S) | Sí: la venta la toma antes de tocar lotes. **Es el punto de serialización** |
| Releer reporte y lote (`:101`) | ninguno (lectura) | — |
| Leer reservas (`assert-reservations-covered.data.ts:38`) y lotes retenidos | ninguno (lectura simple, sin `FOR UPDATE`). La venta puede haber actualizado sus propias reservas (`deduct-order-stock.data.ts:87`) antes de pedir el stock; una lectura simple no espera | No |
| `UPDATE product_batches` (cantidad o `holdStatus`) | `FOR NO KEY UPDATE` del lote | La venta solo toca lotes de (V, S) después de tener la fila (V, S) |
| `INSERT product_batches` (renovación) | `FOR KEY SHARE` sobre tienda, producto, variante, sucursal | La venta tiene la sucursal `FOR SHARE` (compatible) y no bloquea `FOR UPDATE` ni tienda, ni producto, ni variante |
| `UPDATE variant_inventory` + `INSERT inventory_movements` | `FOR KEY SHARE` sobre variante, sucursal y usuario | Ídem: compatible |
| `UPDATE batch_adjustments` | la fila del reporte; `FOR KEY SHARE` sobre el usuario y el lote nuevo | La venta solo lee reportes (`PENDING_BLOCKING_REPORT_WHERE`, lectura simple) |

**Qué toma la venta antes de la fila de stock** (`create-order-transaction.service.ts`): la sucursal `FOR SHARE` (`:174`), el candado de número de venta (`pg_advisory_xact_lock`, `get-next-sale-number.data.ts:27`), las filas nuevas de la orden, entregas e ítems (`:382-411`, con `FOR KEY SHARE` sobre tienda, sucursal de la entrega, variante y producto), y en un pago posterior la orden `FOR UPDATE` (`add-order-payment.service.ts:80`). La aprobación no pide ninguna de esas cosas en un modo que choque: no toca órdenes, no toma el candado de número, y sus `FOR KEY SHARE` son compatibles con `FOR SHARE`. En una seña (`RESERVED`), `validateVariantAvailabilityData` bloquea una fila por vez en orden (`:458`), sin lotes.

**Venta de varias variantes contra aprobación de una:** la aprobación tiene como mucho una fila de stock y nada que la venta necesite antes de esa fila, así que no puede cerrar un ciclo con las otras filas de la venta. El orden en que la venta ordena sus variantes (`.sort()` en JS, `ORDER BY` en Postgres) importa entre dos ventas, no acá.

**Variante bloqueada para borrar o archivar (`archive-or-delete-variant.data.ts:43`):** toma la variante `FOR UPDATE`, que choca con el `FOR KEY SHARE` que piden la venta (al insertar ítems) y la aprobación (al insertar el movimiento o el lote nuevo).
- Contra la aprobación: si el borrado llega primero, la aprobación espera con su fila de stock tomada; el borrado lee los lotes, ve el reporte `PENDING` (la aprobación todavía no terminó) y rechaza con `VARIANT_HAS_ACTIVE_BATCHES`, liberando la variante. Nunca llega a borrar en cascada la fila de stock que tiene la aprobación. Sin ciclo.
- Contra la venta: la venta pide la variante al insertar ítems, antes de cualquier fila de stock; mientras espera no tiene nada que el borrado necesite. Sin ciclo.

**Otras operaciones de lotes** (`report-batch-for-review`, `update-batch-adjustment-report`, `reject-batch-adjustment`, `resolve-batch-hold`, `create-batch`, `declare-untracked-stock`, `reconcile-stock-to-lots`): todas leen sin bloquear antes y escriben lotes o reportes solo después de `lockBatchStockRowData`. El lote inicial de una variante nueva (`create-variant-initial-batch.data.ts`) se crea en la misma transacción que la variante, que nadie puede vender antes de que termine.

**Lo que no se vuelve a revisar acá:** dos ventas entre sí (cubierto por M31 y el orden de `lockVariantInventoriesData`), dos aprobaciones del mismo reporte (A10/M13: la segunda ve el reporte cerrado).

### Hallazgo nuevo: aprobar ↔ transferir o cerrar sucursal

La transferencia entre sucursales (`transfer-inventory.data.ts:263-264`) y el cierre de una sucursal (`delete-branch.service.ts:69`, `transfer-main-and-delete-branch.service.ts:57`) bloquean primero las sucursales `FOR UPDATE` y después las filas de stock (o las actualizan con `transferBranchInventoryData`). La aprobación hace al revés: bloquea la fila de stock y después, al escribir el movimiento (`apply-batch-stock-delta.data.ts:41`) o el lote nuevo de una renovación, Postgres comprueba la clave foránea a la sucursal con `FOR KEY SHARE`, que choca con `FOR UPDATE`:

1. La aprobación toma la fila de stock (V, S).
2. La transferencia de V entre S y otra sucursal toma S `FOR UPDATE` y espera la fila (V, S).
3. La aprobación inserta el movimiento → pide S `FOR KEY SHARE` → espera a la transferencia. Ciclo: Postgres cancela una.

Pasa con todo lo que bloquea la fila de stock sin haber tomado antes la sucursal y después inserta algo que apunta a ella: aprobar (salvo un reclamo al proveedor, que no mueve stock), cargar un lote, resolver un reclamo con crédito parcial, declarar stock sin lote, igualar stock a lotes; y fuera de lotes, cancelar y devolver (`restock-order-inventory.data.ts:147` → `:160`), cobrar después o entregar sin cobrar (pagos posteriores no toman la sucursal) y el ajuste manual (`adjust-inventory.data.ts:25`). La venta nueva del POS y de la tienda **no**: toma su sucursal `FOR SHARE` al empezar, y la de retiro en otra sucursal queda tomada `FOR KEY SHARE` al crear la entrega, antes del stock.

Es raro (dos personas, misma variante y misma sucursal, la transferencia tiene que caer en los pocos milisegundos entre el candado de stock y el movimiento) y no corrompe nada. Por eso la decisión 1 recomienda anotarlo y no arreglarlo acá.

*Resuelto el 2026-11-09 en [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md): la sucursal `FOR KEY SHARE` antes del stock en todos esos caminos, más archivar una variante, eliminar un producto y guardar el formulario.*

**Otro hallazgo, de corrección y no de deadlock:** la aprobación toma la variante y la sucursal del lote de la lectura de afuera de la transacción (`approve-batch-adjustment.service.ts:65` y `:96`) y comprueba que la sucursal no esté cerrada también afuera (`:89`). Si la sucursal se cierra con transferencia justo en ese momento, el lote ya está en la sucursal de destino, pero la aprobación bloquea y mueve el stock de la vieja: el lote queda en 0 y el stock del destino no baja (queda "stock sin lote"). `resolve-batch-hold.service.ts:40-50` tiene lo mismo. Muy raro; se anota.

*Resuelto el 2026-11-09 en [`sales-bajo-stock-lock-order.md`](sales-bajo-stock-lock-order.md): `lockBatchLocationData` toma la sucursal y relee el lote; si se movió, `BATCH_MOVED_MEANWHILE`.*

## Cambio

**Con la decisión 1 (a): ningún cambio de código.** El bajo se cierra con el análisis y los tests.

**Solo si se elige la decisión 1 (b):**

- `features/product-expiry/data/lock-batch-stock-row.data.ts`: antes del `createMany`, `await tx.$executeRaw(Prisma.sql\`SELECT 1 FROM branches WHERE id = ${branchId} FOR SHARE\`)` (mismo modo que la venta, `create-order-transaction.service.ts:170-175`). Actualizar el JSDoc: el orden pasa a ser sucursal → stock → lote, el mismo que la venta, la transferencia y el cierre de sucursal.
- Efecto lateral: mientras dura una operación de lotes, editar esa sucursal (un `UPDATE` de `branches`) espera, igual que ya espera mientras se hace una venta. Dos operaciones de lotes a la vez no se esperan entre sí por la sucursal (`FOR SHARE` es compatible consigo mismo).
- Llamadores (todos empiezan la transacción con esto, sin otros candados antes): `approve-batch-adjustment.service.ts:97`, `resolve-batch-hold.service.ts:50`, `create-batch.service.ts:81`, `declare-untracked-stock.service.ts:32`, `reconcile-stock-to-lots.service.ts:33`, `guard-lot-under-review.data.ts:24` (reportar llama dos veces en la misma transacción: el segundo candado es el mismo).

No hay migración, ni claves de error, ni traducciones.

### Tests

1. **Unitario, corre hoy sin base:** `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`.
   - `mock.module('@/features/core', () => mockBarrelExports('features/core/index.ts', { prisma: { $transaction: (fn) => fn(fakeTx) } }))` y `mock.module` de `@/features/product-expiry/data/get-batch-adjustment.data` (devuelve un reporte `PENDING` con su lote y la sucursal sin cerrar).
   - `fakeTx`: un `Proxy` que anota cada llamada como `modelo.método` (y `$queryRaw`/`$executeRaw` con el texto de la consulta) y devuelve datos mínimos (`findUniqueOrThrow` del reporte, `$queryRaw` del stock con `quantity`, `inventoryReservation.findMany` vacío, `productBatch.create` con `id`).
   - Un caso por tipo (`PERDIDA_TOTAL`, `RECLAMO_PROVEEDOR`, `RENOVADO`, `CARGA_ERRONEA`, `CORRECCION_CANTIDAD`): la primera consulta que bloquea es el `SELECT … FROM variant_inventory … FOR UPDATE`, y ninguna escritura de `productBatch`, `batchAdjustment`, `inventoryMovement` ni `variantInventory` (salvo el `createMany` del propio candado) aparece antes. Con el orden de antes de A10, este test falla.
   - Con la decisión 1 (b), el mismo test exige además que el `FOR SHARE` de `branches` vaya antes del de `variant_inventory`.
2. **Contra la base, `*.dbtest.ts` (decisión 2 a):** `__tests__/features/product-expiry/batch-approval-sale-locks.dbtest.ts`. No se puede correr sin `TEST_DATABASE_URL`; queda listo para `bun run test:db`.
   - Estilo de la casa: dueño propio (`batch-approval-sale-locks-test@example.com`), `cleanup()` por dueño en `beforeAll`/`afterAll`, `rejectionOf()`, nada de consultas en un `afterEach` async, todo `deleteMany`/`updateMany` filtrado por tienda o variante.
   - **Orden determinístico (el que importa):** una transacción auxiliar toma la fila de stock `FOR UPDATE`; se lanza la aprobación sin esperarla; se espera a que quede bloqueada (`pg_locks` con `granted = false` sobre `variant_inventory`); desde la auxiliar, `SELECT … FROM product_batches WHERE id = lote FOR UPDATE NOWAIT` y lo mismo sobre `batch_adjustments` tienen que funcionar (la aprobación todavía no tiene nada de eso); la auxiliar hace rollback y la aprobación termina bien. Para pérdida total y renovación. Antes de A10 el `NOWAIT` sobre el lote fallaba.
   - **Carrera:** `Promise.allSettled` de una aprobación (pérdida total, renovación, corrección) y una venta POS de dos variantes (una es la del lote, la otra va antes y después en el orden de ids), diez vueltas. Las dos `fulfilled`, ninguna con `40P01`/`P2034`, y stock = suma de lotes en las dos variantes.
   - Valor sin correrlo: el determinístico es la única forma de probar el orden de bloqueo contra Postgres real (la carrera casi nunca cae en la ventana); la carrera suma renovación y varias variantes a lo que ya prueba el test existente. Hasta que haya base de pruebas, el que protege es el unitario.

**Tests existentes que tienen que seguir pasando:** el unitario nuevo es el único que se corre (`bun test __tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`). `variant-inventory-lock-order.service.test.ts`, `batch-stock-delta.integration.test.ts`, `lot-under-review.integration.test.ts` y `reserved-units.integration.test.ts` escriben en la base de `.env`: **no correrlos**. Con la decisión 1 (b), los mismos quedan para cuando haya base de pruebas, y la prueba manual cubre el resto.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`** (tiene cambios sin commitear de otra sesión: editar solo estas líneas):
  - la línea del bajo en "Lotes" (`:1051` hoy) pasa a ✅ **Hecho (fecha)**: "Ya no: desde A10 la aprobación bloquea el stock antes de tocar el lote, como la venta. Tampoco se reintentaba: el usuario veía un error." con link a este doc;
  - dos líneas nuevas ⏳ **Hallazgo (2026-11-07)** en "Lotes": el ciclo con transferir o cerrar sucursal (o ✅ si se eligió 1 b, aclarando que cancelar, devolver, cobrar después y el ajuste manual siguen con el riesgo), y la sucursal leída afuera de la transacción al aprobar o resolver un reclamo;
  - el tablero (`:92`): Bajos, uno más resuelto; pendientes −1 + los hallazgos nuevos. "Qué queda: código" (`:102`): la cuenta de bajos pendientes (contar al momento, otra sesión está cerrando bajos);
  - el punto 8 de "Orden sugerido" (`:1207`): sumar "el deadlock entre aprobar un lote y vender" a "Ya hechos".
- **`flujo-de-compra.html:739`:** sacar el `⏳ Bajo: puede haber un deadlock…` de `p` y sumarlo a `a` como `✅ Bajo: aprobar un lote y vender ya no se traban (desde A10, revisado 2026-11-07)`.
- **`pos-manual-test-plan.md`:** sección corta con prefijo **LA** (no usado): con dos pestañas, aprobar un reporte de pérdida total de un lote mientras se cobra en el POS una venta de ese producto; las dos terminan y en Vencimientos el stock coincide con la suma de lotes. Otra fila con una renovación. Aclarar que es una prueba de humo: la ventana de un deadlock no se reproduce a mano.
- **`sales-bajo-variant-delete-orphan-lots.md`:** no hace falta tocarlo (su nota de "Carreras" sigue siendo correcta); opcional, una línea que diga que el candado de la variante no forma ciclo con aprobar ni vender, con link acá.

## Fuera de alcance

- **El ciclo con transferir o cerrar sucursal en cancelar, devolver, cobrar después, entregar sin cobrar y el ajuste manual.** Mismo patrón, otros caminos; queda como hallazgo.
- **Reintento automático ante deadlock.** No existe y no se agrega: con el orden correcto no debería hacer falta, y reintentar una venta tiene sus propios riesgos (pagos de MP, avisos).
- **La sucursal leída afuera de la transacción al aprobar y al resolver un reclamo.** Hallazgo aparte, de corrección.
- **Que `bun run test` corra tests que escriben en la base de `.env`.** Ya es un bajo propio (sección "Tests" de la auditoría).
- ~~**El comentario de `variant-inventory-lock-order.service.test.ts:162`**~~ (quedó viejo desde M13). Al final se corrigió, ver abajo.

## Lo que cambió al implementar

- **Decisiones confirmadas:** 1 (a), cerrar sin tocar código de producción y anotar los dos hallazgos nuevos como ⏳ en "Lotes" de la auditoría; 2 (a), los dos tests.
- **Plan re-verificado contra el código el 2026-11-07** antes de escribir los tests: `approve-batch-adjustment.service.ts:95-97` (primero `lockBatchStockRowData`), `lock-batch-stock-row.data.ts:18-19` y `lock-variant-inventories.data.ts:23-29` siguen como dice la tabla.
- **Unitario (`__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`):** se mockea solo `@/features/core` con `mockBarrelExports` (`prisma.batchAdjustment.findUnique` para la lectura de afuera y `$transaction` que llama a la función con la transacción falsa). No hizo falta mockear `get-batch-adjustment.data` aparte: lee de ese mismo `prisma`. Para cada uno de los cinco tipos comprueba que lo único antes del `SELECT … FROM variant_inventory … FOR UPDATE` es el `variantInventory.createMany`, que la relectura del reporte va después, que toda escritura de lote, reporte, stock o movimiento va después, y que esas escrituras efectivamente ocurren (para que no pase sin probar nada).
- **Se comprobó que falla con el orden de antes de A10:** con una copia temporal del servicio (fuera del commit, borrada al terminar) que movía el candado de stock al final, justo antes de cerrar el reporte, los cinco casos fallan. Con el código actual pasan los cinco.
- **`*.dbtest.ts` (`__tests__/features/product-expiry/batch-approval-sale-locks.dbtest.ts`):** no se corrió (no hay `TEST_DATABASE_URL`); tipa y pasa eslint. Dos ajustes respecto del plan: para saber que la aprobación quedó esperando se mira `pg_stat_activity` (`wait_event_type = 'Lock'` y una consulta sobre `variant_inventory`) en lugar de `pg_locks`, porque una espera por fila aparece como candado de `transactionid`, no de la tabla; y cada `NOWAIT` va dentro de un `SAVEPOINT` para que, si falla, la transacción auxiliar siga usable. La carrera usa tres variantes ordenadas por id: la del lote es la del medio y la venta la combina con la de menor id en las vueltas pares y con la de mayor id en las impares.
- **Comentario viejo corregido** en `features/product-expiry/__tests__/variant-inventory-lock-order.service.test.ts` (el caso de pérdida total + venta): desde M13 el lote con pérdida total pendiente no se vende, así que en cualquier orden quedan 3. Solo texto; la aserción (`[3, 5]`) no se tocó.
- **Tablero de la auditoría:** se ajustó en relativo (bajos resueltos 16 → 17; pendientes 17 − 1 + 2 = 18). La cuenta del tablero no coincide con las líneas ⏳ de la sección de bajos (esa sección tiene menos líneas que la cifra del tablero); no se reconcilió acá.
