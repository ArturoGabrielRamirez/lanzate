# Bajo (Lotes): borrar una variante sin ventas deja sus lotes sueltos, con unidades y sin variante

**Estado: implementado (2026-11-07).** Decisiones confirmadas: (b) bloquear con unidades o en revisión y borrar los lotes en 0 (1); el mismo bloqueo al archivar (2).

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Lotes". La línea dice: *"Borrar una variante sin ventas deja lotes huérfanos."* Verificado el 2026-10-31; sigue ⏳ al 2026-11-07. También lo nombra `flujo-de-compra.html:895` (nodo `a_restock`, "⏳ Bajo: borrar una variante sin ventas deja lotes huérfanos").

No hay otro doc dedicado. Antecedentes: `docs/product-edit-variants.md` (decisión 2, "archivar o bloquear"; hallazgos 2 y 6, que crearon `archive-or-delete-variant.data.ts`) y la migración `20261013000000_fix_null_variant_id_batches` (arregló lotes sin variante de **antes**, por otra causa). Otra sesión trabaja en paralelo en el bajo "cancelar no repone" (`sales-bajo-restock-untracked.md`) y tiene sin commitear `update-full-product.data.ts` y `variant-detail-actions-card.tsx`: este plan **no toca** esos dos archivos.

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio" y de la tabla. Otra sesión puede haberlos cambiado desde el 2026-11-07.

---

## El problema, en simple

Una variante que nunca se vendió se borra de verdad. Al borrarla, su stock (`VariantInventory`) y su historial de stock (`InventoryMovement`) se borran con ella, pero sus **lotes no**: quedan con sus unidades y sin variante (`variantId = null`). Esas unidades ya no existen en ningún stock, pero los lotes siguen:

- **apareciendo en Vencimientos** (la fila del producto, sin variante ni link) y **disparando alertas** de vencimiento (campanita y tarjeta del resumen);
- **sumando en "lotes activos" del producto**, lo que **impide apagar el control de vencimientos para siempre** (`PRODUCT_HAS_ACTIVE_BATCHES`) y hace que el aviso del formulario "el stock no coincide con la suma de lotes" salte en falso;
- **sin poder venderse ni descontarse** nunca (la venta busca lotes por variante);
- **invisibles para el panel de desfases** (`get-stock-lot-gaps` salta los lotes sin variante), así que nada avisa que están de más.

La única salida hoy es reportar cada lote ("Error de carga" o "Pérdida total") y aprobarlo: eso los pone en 0 sin mover stock, porque la aprobación ya contempla un lote sin variante.

## Decisiones

### 1. Qué hacer al eliminar una variante sin ventas que tiene lotes

| Opción | Qué pasa | A favor | En contra |
|---|---|---|---|
| **(a) Archivar en vez de borrar** si tiene lotes | La variante queda con `deletedAt`; los lotes siguen apuntando a ella | No se pierde nada | **No arregla el síntoma:** los lotes con unidades de una variante archivada siguen en Vencimientos, en las alertas y trabando el apagado del control de vencimientos (ver "Caso relacionado"). Además el SKU queda ocupado para siempre (`sku` es único global) |
| **(b) Bloquear** mientras tenga lotes con unidades o en revisión | Error con qué hacer: "dalos de baja desde Vencimientos o vendé esas unidades" | Explícito; las unidades reales no desaparecen sin que nadie decida; deja el registro de la baja | Un paso más para el comerciante (reportar y aprobar; el dueño puede aprobar su propio reporte) |
| **(c) Borrar los lotes con la variante** | `deleteMany` de los lotes antes de borrar la variante | Igual que borrar un producto entero (que ya borra sus lotes en cascada); cero pasos extra | Unidades físicas y **reclamos al proveedor pendientes** (`PENDING_CREDIT`) desaparecen sin aviso. Un "movimiento en el historial" no sirve: `InventoryMovement.variant` es `onDelete: Cascade`, se borraría con la variante en la misma transacción |

**Recomendación: (b) para lotes con unidades o en revisión, y (c) solo para los lotes ya en 0.**

- Lotes con unidades, con un reporte `PENDING` o con `holdStatus` (reclamo al proveedor esperando crédito) → **se bloquea** con un error nuevo, igual que hoy se bloquea por una orden en curso.
- Lotes que ya están todos en 0 y sin nada pendiente → **se borran junto con la variante** (sus reportes cerrados y las alertas descartadas se van en cascada). Sin ventas no puede haber `BatchConsumption` (necesita una línea de orden de esa variante, que mandaría al camino de archivar), así que el `deleteMany` no choca con el `Restrict` de consumos.
  - Alternativa para los lotes en 0: archivar la variante en vez de borrarla, para conservar el registro de esas bajas. Lo desaconsejo: el SKU queda tomado para siempre y el historial de stock de esa baja ya se pierde igual (cascada de `InventoryMovement`). Si preferís conservar los reportes cerrados, es un cambio de una línea (devolver `'archived'` en vez de borrar).

### 2. ¿La misma regla al archivar (variante con ventas)?

Hoy, archivar una variante con ventas deja sus lotes con unidades colgando de una variante archivada: siguen en Vencimientos y en las alertas, siguen trabando el apagado del control de vencimientos, y nadie los puede vender (la variante archivada no aparece en el POS ni en la tienda). Es el mismo síntoma con la variante todavía atada.

**Recomendación: sí, el mismo bloqueo en los dos caminos** ("no se elimina una variante con unidades en lotes o lotes en revisión, ni borrándola ni archivándola"). Con ventas, los lotes en 0 se quedan como están (la variante archivada los conserva, y los consumos los necesitan).

Si preferís no tocar el camino de archivar, el arreglo se limita al borrado real y el caso archivado queda anotado como bajo aparte.

### 3. Lotes sin variante que ya existen en la base

No se arreglan solos con este cambio.

**Resultado (2026-11-07):** la consulta de abajo se corrió (solo lectura) en la **base de desarrollo**: 0 lotes sin variante con unidades y 0 lotes con unidades de variantes archivadas. En desarrollo no hay nada que limpiar. **En producción no se corrió:** correr las tres consultas antes o después del deploy y, si devuelven filas, decidir con lo de abajo.

Si aparecen:

- **Recomendado:** ponerlos en 0 a mano desde Vencimientos ("Reportar lote" → "Error de carga" → aprobar). Deja registro y no mueve stock (la aprobación salta el stock si el lote no tiene variante, `approve-batch-adjustment.service.ts:114`). Sirve si son pocos.
- Si son muchos: un `UPDATE product_batches SET quantity = 0 WHERE variant_id IS NULL AND quantity > 0 AND hold_status IS NULL AND NOT EXISTS (reporte PENDING)`, revisado y corrido a mano. Su stock ya desapareció con la variante, así que ponerlos en 0 no cambia ningún número de stock. Los que tengan reporte pendiente o reclamo al proveedor se resuelven uno por uno.

```sql
-- SOLO LECTURA. Lotes sin variante que todavía tienen unidades.
SELECT s.subdomain,
       p.name                AS producto,
       p.id                  AS product_id,
       p.status              AS estado_producto,
       p.tracks_expiry,
       br.name               AS sucursal,
       pb.id                 AS lote_id,
       pb.batch_code,
       pb.quantity,
       pb.hold_status,
       pb.expiry_date,
       pb.created_at,
       (SELECT count(*) FROM batch_adjustments ba
         WHERE ba.batch_id = pb.id AND ba.status = 'PENDING') AS reportes_pendientes
FROM product_batches pb
JOIN products p  ON p.id  = pb.product_id
JOIN stores   s  ON s.id  = pb.store_id
JOIN branches br ON br.id = pb.branch_id
WHERE pb.variant_id IS NULL
  AND pb.quantity > 0
ORDER BY s.subdomain, p.name, pb.expiry_date;

-- Resumen por tienda
SELECT s.subdomain, count(*) AS lotes, sum(pb.quantity) AS unidades
FROM product_batches pb
JOIN stores s ON s.id = pb.store_id
WHERE pb.variant_id IS NULL AND pb.quantity > 0
GROUP BY s.subdomain
ORDER BY unidades DESC;

-- Caso relacionado (decisión 2): lotes con unidades de variantes archivadas
SELECT s.subdomain, p.name AS producto, pv.sku, count(*) AS lotes, sum(pb.quantity) AS unidades
FROM product_batches pb
JOIN product_variants pv ON pv.id = pb.variant_id
JOIN products p ON p.id = pb.product_id
JOIN stores   s ON s.id = pb.store_id
WHERE pv.deleted_at IS NOT NULL AND pb.quantity > 0
GROUP BY s.subdomain, p.name, pv.sku
ORDER BY unidades DESC;
```

## Auditoría contra el código

| Lo que dice la auditoría / el pedido | Lo que hay hoy (2026-11-07) | ¿Sigue? |
|---|---|---|
| Borra la variante sin mirar sus lotes | `archive-or-delete-variant.data.ts:41`, `tx.productVariant.delete` sin ninguna consulta a `productBatch` | Sí |
| Antes: orden en curso → bloquea | `:21-27`, `VARIANT_HAS_PENDING_ORDERS` (correcto, no es este punto) | Sin cambios |
| Antes: con ventas → archiva | `:29-39`, `deletedAt = now()`, sin mirar lotes | Sí (decisión 2) |
| `ProductBatch.variant` es `SetNull` | `prisma/schema.prisma:1897` | Sí |
| El stock se va con la variante | `VariantInventory.variant` `onDelete: Cascade` (`schema.prisma:977`) | Sí |
| Llamadores | `delete-variant.service.ts:34` (botón "Eliminar variante", usado desde `variant-detail-actions-card.tsx:69`, `variant-card-row.tsx:96` y `store-header-toolbar.tsx:127`) y `update-full-product.data.ts:382` (variante sacada del formulario de edición) | Sí |
| Sin candado | `archiveOrDeleteVariantData` no bloquea nada antes de leer; la orden en curso y los lotes se leen sin candado | Sí (ver "Carreras") |

### Todos los caminos revisados

**Qué le pasa a cada cosa que apunta a la variante cuando se borra de verdad** (`schema.prisma`):

| Relación | `onDelete` | Efecto hoy |
|---|---|---|
| `VariantInventory` (`:977`) | Cascade | El stock desaparece, **sin movimiento** |
| `InventoryMovement` (`:1597`) | Cascade | El historial de stock de la variante desaparece, incluidos los movimientos de "lote creado" |
| `ProductBatch` (`:1897`) | **SetNull** | **El lote queda con unidades y sin variante (este bajo)** |
| `BatchAdjustment` → lote (`:1946`) | Cascade desde el lote | Como el lote no se borra, sus reportes (incluidos los `PENDING`) quedan colgando del lote sin variante |
| `StoreAlertDismissal` → lote | Cascade desde el lote | Quedan; el lote sigue alertando a quien no la descartó |
| `BatchConsumption` → lote (`:1985`) | Restrict | Sin ventas no hay consumos; no aplica. `variantId` es un texto suelto, sin FK |
| `InventoryReservation` (`:1631`) | Cascade | Solo existen con una orden, y una orden tiene líneas → camino de archivar. No aplica |
| `OrderItem` (`:1328`) | Restrict | Por eso se archiva si hubo ventas |
| `BundleItem` (`:1106`) | Cascade | La variante sale de los combos sin aviso. **No es este bajo** (ver "Fuera de alcance") |
| `SaleEventVariant` (`:1854`) | Cascade | Sale de las promos. Correcto |
| `VariantAttributeValue` | Cascade | Correcto |

**Quién lee lotes y qué ve de un lote sin variante** (el síntoma real):

- `classify-store-batch-alerts.service.ts:21-31`: todos los lotes de la tienda con unidades, sin mirar variante ni estado del producto → alerta de vencido / por vencer. Lo usan `get-expiry-alert-count.data.ts` (tarjeta del resumen) y `get-store-alert-items.data.ts` (campanita).
- `get-products-with-expiry-tracking.data.ts:28-49` (Vencimientos): trae los lotes con unidades del producto sin filtrar variante; el lote aparece sin variante ni link (`expiry-tracked-section.tsx:86,127`).
- `get-batches-by-store.data.ts:22-25` y `get-batches-by-product.data.ts:17-21` (sin `variantId`): lo listan; la tabla muestra "—" (`batch-table.tsx:45`). Desde el detalle de una variante (`variantId` puesto) no aparece.
- `report-batch-dialog.tsx:64` y `resolve-batch-hold-dialog.tsx:45`: sin variante, estiman el costo con la **primera variante activa del producto** (otro precio y otro costo).
- `get-active-batch-quantity-sum.data.ts:19-22`: suma todos los lotes del producto → `disable-expiry-tracking.service.ts:36` y `update-full-product.data.ts:124` rechazan apagar el control de vencimientos; `get-product-for-edit.data.ts:48` alimenta el aviso "el stock no coincide con los lotes" del formulario.
- `get-stock-lot-gaps.data.ts:37,54`: excluye los lotes sin variante → el panel de desfases no los muestra.
- Venta y devolución (`deduct-batch-inventory-fifo.ts`), unidades no vendibles (`get-unsellable-batch-quantities*.data.ts`), `sum-variant-branch-lots.data.ts`, transferencia con lotes (`transfer-inventory.data.ts`): filtran por `variantId` → nunca lo tocan.
- Cierre de sucursal (`transferBranchProductBatchesData` / `discardBranchProductBatchesData`): mueven o ponen en 0 todos los lotes de la sucursal, incluidos estos. Sin problema.
- Reportar (`report-batch-for-review.service.ts`), aprobar (`approve-batch-adjustment.service.ts:96-140`) y resolver el reclamo (`resolve-batch-hold.service.ts:51,69`): aceptan un lote sin variante y saltan el stock. Es la salida manual de hoy.

**Caso relacionado: variante con ventas, archivada, con lotes con unidades.** Los mismos lectores de arriba, salvo que el lote conserva la variante: aparece en Vencimientos con la variante y un link a su detalle (que se abre: `get-variant-admin-detail.data.ts:12` no filtra `deletedAt`), alerta, suma en `getActiveBatchQuantitySumData` (traba el apagado), y sí entra en desfases. No se vende (la variante archivada no está en el POS ni en la tienda), así que esas unidades quedan inmóviles hasta que alguien las reporte. La aprobación sí mueve el stock de la variante archivada (su `VariantInventory` no se borraba al archivar; desde el 2026-11-09 pasa a 0 y se borra, `sales-bajo-archived-variant-stock.md`), así que también hay salida manual.

**Producto entero:**

- **Borrar un producto sin ventas** (`delete-product.service.ts:54`, `bulkDeleteProductsData` en `product-queries.data.ts:87`): `ProductBatch.product` es `Cascade` (`schema.prisma:1896`), así que los lotes se borran con el producto, junto con su stock y sus reportes. **No deja lotes sueltos.** Sí borra sin aviso reclamos al proveedor pendientes y unidades con vencimiento (hallazgo, fuera de alcance).
- **Archivar un producto** (con ventas, `status = 'ARCHIVED'`): los lotes con unidades siguen en Vencimientos (`get-products-with-expiry-tracking.data.ts:12` no filtra `status`) y en las alertas (`classify-store-batch-alerts.service.ts:22` tampoco). Mismo síntoma que la variante archivada (hallazgo, fuera de alcance). *Resuelto el 2026-11-09 en [`sales-bajo-archived-product-lots.md`](sales-bajo-archived-product-lots.md): siguen, con la etiqueta "Archivado".*
- `convertToSimpleProductData` (última variante con atributos): no borra la variante, conserva sus lotes. Sin problema.

**Carreras:** `create-batch.service.ts:60-92` crea un lote bajo el candado de la fila de stock (variante × sucursal) y comprueba `deletedAt: null` sin candado. Si se crea un lote justo mientras se borra la variante, el chequeo nuevo podría no verlo y el lote quedaría suelto igual. El arreglo es bloquear la fila de la variante (`FOR UPDATE`) al empezar: el `INSERT` del lote toma `FOR KEY SHARE` sobre la variante (chequeo de FK), así que espera; si la variante se borró, el lote falla por FK en vez de quedar suelto; si el lote entró primero, el borrado lo ve y se bloquea. Riesgo de deadlock: el mismo que ya tiene hoy el `DELETE` (que toma ese candado y después borra en cascada las filas de stock); Postgres corta una de las dos y la otra sigue.

**Efectos secundarios del cambio:** ninguno sobre pagos ni avisos. Stock: el borrado real sigue llevándose `VariantInventory` sin movimiento, como hoy; lo único nuevo es que, si había lotes en 0, se borran en vez de quedar sueltos.

## Cambio

1. **`features/products/data/archive-or-delete-variant.data.ts`** (único archivo de lógica):
   - Al empezar, antes de cualquier lectura: `await tx.$executeRaw(Prisma.sql\`SELECT 1 FROM product_variants WHERE id = ${variantId} FOR UPDATE\`)` (mismo patrón que `lock-order-for-update.data.ts:16` / `add-order-payment.service.ts:80`).
   - Después del chequeo de órdenes en curso (que queda igual y primero), un chequeo nuevo para los dos caminos (decisión 2):
     ```ts
     const blockingBatch = await tx.productBatch.findFirst({
         where: {
             variantId,
             OR: [
                 { quantity: { gt: 0 } },
                 { holdStatus: { not: null } },
                 { adjustments: { some: { status: 'PENDING' } } },
             ],
         },
         select: { id: true },
     });
     if (blockingBatch) throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_HAS_ACTIVE_BATCHES);
     ```
   - Con ventas: archiva como hoy.
   - Sin ventas: `await tx.productBatch.deleteMany({ where: { variantId } })` y después el `delete` de la variante (decisión 1, lotes en 0).
   - Actualizar el JSDoc: el bloqueo por lotes, por qué se borran los lotes en 0 y por qué el candado.
2. **`features/products/constants/messages.ts`:** `VARIANT_HAS_ACTIVE_BATCHES: 'products.errors.variantHasActiveBatches'`, debajo de `VARIANT_HAS_PENDING_ORDERS` (`:123`).
3. **`messages/es.json`** (al lado de `variantHasPendingOrders`, `:4475`) y **`messages/en.json`** (`:4465`):
   - es: *"No se puede eliminar esta variante: tiene lotes con unidades o en revisión. Dalos de baja desde Vencimientos (\"Reportar lote\" → \"Error de carga\" o \"Pérdida total\") o vendé esas unidades, y después eliminala."*
   - en: *"Can't delete this variant: it has batches with units or under review. Write them off from Expiry (\"Report Batch\" → \"Entry Error\" or \"Total Loss\") or sell those units first, then delete it."* (textos de los botones tomados de `en.json:3238,3298,3301`).
   - Sin valores interpolados: el toast de "Eliminar variante" (`variant-detail-actions-card.tsx:71`) llama `t(result.message)` sin `messageValues`.

Nada más: los dos llamadores ya muestran el error traducido (el botón con `toast.error(t(result.message))`; el formulario de edición con `result.message` + `messageValues`, `edit-product-form-content.tsx:185`) y la transacción del formulario se deshace entera, igual que con una orden en curso. No hay migración.

### Tests

- **Unitario nuevo, sin base: `__tests__/features/products/archive-or-delete-variant.test.ts`.** La función recibe el `tx`, así que se le pasa un objeto armado a mano (sin `mock.module`) que registra las llamadas:
  - orden en curso → `VARIANT_HAS_PENDING_ORDERS`, y no consulta lotes ni escribe nada;
  - sin ventas y un lote con unidades → `VARIANT_HAS_ACTIVE_BATCHES`, sin `delete`;
  - con ventas y un lote con unidades → `VARIANT_HAS_ACTIVE_BATCHES`, sin `update` (decisión 2);
  - el `where` del chequeo cubre unidades, `holdStatus` y reporte `PENDING` (afirmar la forma del `where`);
  - sin ventas y sin lotes que bloqueen → `productBatch.deleteMany({ where: { variantId } })` **antes** de `productVariant.delete`, devuelve `'deleted'`;
  - con ventas y sin lotes que bloqueen → `update` con `deletedAt`, sin `deleteMany`, devuelve `'archived'`;
  - el candado (`$executeRaw`) se llama antes de cualquier lectura.
  - Correr: `bun run test archive-or-delete-variant` (**con ese filtro exacto**, ver hallazgo de abajo).
- **Contra base, nuevo: `__tests__/features/products/archive-or-delete-variant.dbtest.ts`** (se corre solo con `bun run test:db archive-or-delete-variant` y `TEST_DATABASE_URL`; nunca contra `.env`). Dueño propio por archivo, `cleanup()` por dueño, `rejectionOf` en vez de `expect().rejects`, escrituras de prueba filtradas por tienda:
  - producto con vencimiento, 2 variantes; la B sin ventas con un lote de 5 → `deleteVariantService(B)` rechaza; la variante, su stock y el lote siguen igual;
  - el lote de B pasa a 0 (reporte "Error de carga" aprobado) → borrar B funciona; no queda ningún `product_batches` con `variant_id IS NULL` del producto, ni sus reportes;
  - B con ventas `COMPLETED` y lote con unidades → rechaza; con el lote en 0 → archiva y el lote sigue apuntando a B;
  - B con un lote en `PENDING_CREDIT` (0 o más unidades) → rechaza;
  - el mismo bloqueo por el formulario: `updateFullProductData` sin B en las variantes → rechaza y no cambia nada del producto.
- **Tests existentes que tienen que seguir pasando:** `__tests__/features/products/components/admin-detail/variant-card-row.test.tsx` (unitario, `bun run test variant-card-row`). Los que pasan por `updateFullProductData` contra la base (`product-stock-edit.integration.test.ts`, `unlimited-stock-per-variant.integration.test.ts` — este último es de la otra sesión) **no se corren contra `.env`**: quedan para cuando haya `TEST_DATABASE_URL`.

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - línea `:1044` (Lotes) → ✅ **Hecho (fecha)** con la regla en una línea y link a este doc; si se decidió la regla también para archivar, decirlo ahí;
  - tablero de Bajos (`:92`) suma uno a resueltos y resta uno a pendientes; "Qué queda: código" (`:102`) baja la cuenta de bajos pendientes (contar al momento: la otra sesión puede haber cerrado "cancelar no repone");
  - "Orden sugerido", punto 8 (`:1199`): sumar este bajo a "Ya hechos".
  - si los hallazgos de "Fuera de alcance" se aceptan como bajos nuevos, sumarlos a la sección "Lotes" con ⏳.
- **`flujo-de-compra.html:895`:** el "⏳ Bajo: borrar una variante sin ventas deja lotes huérfanos" pasa a ✅, con el formato de los demás puntos hechos de ese archivo.
- **`docs/product-edit-variants.md`:** nota corta en la decisión 2 (`:48-51`): ahora también bloquea por lotes con unidades o en revisión, y el borrado real se lleva los lotes en 0.
- **`pos-manual-test-plan.md`:** sección nueva con prefijo **VL** (no usado en el archivo al 2026-11-07), después de la del bajo "cancelar sin control de stock":
  - VL.1: variante sin ventas con un lote de 5 → "Eliminar variante" muestra el error nuevo; Vencimientos sigue igual;
  - VL.2: reportar el lote como "Error de carga", aprobar, eliminar la variante → se elimina; el lote ya no aparece en Vencimientos ni en las alertas;
  - VL.3: lo mismo sacando la variante desde "Editar producto" → el guardado completo falla con el mismo mensaje y no cambia nada;
  - VL.4: variante con una venta completada y un lote con unidades → "Eliminar variante" da el error; con el lote en 0, se archiva;
  - VL.5: lote con "Reclamo al proveedor" aprobado (esperando crédito) → no deja eliminar.

## Fuera de alcance

- **Los lotes sin variante que ya existen.** Se miran con la consulta de la decisión 3 y se resuelven aparte, cuando lo pidas.
- **Borrar un producto entero con lotes** (se borran en cascada, con reclamos al proveedor pendientes incluidos) y **archivar un producto con lotes con unidades** (siguen en Vencimientos y alertas). Son el mismo problema a nivel producto; si querés, bajo aparte con la misma regla en `delete-product.service.ts` y `bulkDeleteProductsData`. *El borrado: resuelto en [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md) (2026-11-09). Archivar con lotes con unidades: resuelto en [`sales-bajo-archived-product-lots.md`](sales-bajo-archived-product-lots.md) (2026-11-09): se siguen mostrando, con la etiqueta "Archivado".*
- **Que Vencimientos y las alertas ignoren lotes de productos o variantes archivados.** Con el bloqueo no se generan nuevos; filtrar los viejos escondería unidades sin resolverlas.
- **Archivar una variante con stock sin lotes** (`VariantInventory` con unidades): queda stock inmóvil igual que con los lotes, pero no es de lotes. Hallazgo, no es este bajo. *Resuelto el 2026-11-09 en [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md): archivar pone el stock en 0 con un ajuste.*
- **El borrado se lleva el historial de stock** (`InventoryMovement` en cascada) y **saca la variante de los combos** (`BundleItem` en cascada) sin aviso. Comportamiento previo. *Resuelto el 2026-11-09 en [`sales-bajo-variant-hard-delete-history.md`](sales-bajo-variant-hard-delete-history.md): una variante con movimientos de stock se archiva en vez de borrarse. Una variante con vencimiento a la que se le cargó un lote por la pantalla siempre tiene un movimiento, así que ya no se borra de verdad: se archiva y sus lotes en 0 se quedan con ella.*
- **`create-batch.service.ts` comprueba `deletedAt` sin candado** (un lote puede entrar justo después de archivar). Raro; no es este bajo. *Resuelto en [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md) (2026-11-09).*
- **La estimación de costo del reporte usa otra variante cuando el lote no tiene variante.** Desaparece para los lotes nuevos con este cambio.

## Hallazgo aparte (no es de este bajo): `bun run test` corre tests que escriben en la base de `.env`

`scripts/run-unit-tests.ts` toma `**/*.test.{ts,tsx}`, así que también los 43 archivos `*.integration.test.ts` (38 importan `prisma` directo: `product-stock-edit`, `batch-stock-delta`, `lot-under-review`, `unlimited-stock-per-variant`…) y algunos `*.service.test.ts` de `features/product-expiry/__tests__/` que hacen `deleteMany` reales. `__tests__/setup.ts` no tiene ninguna guarda. Un `bun run test products` o `bun run test product-expiry` escribe en la base de desarrollo compartida. Por eso este plan corre siempre el filtro exacto del archivo nuevo.

## Lo que cambió al implementar

- **Re-chequeo antes de implementar (2026-11-07):** la tabla seguía igual. `update-full-product.data.ts` ya no tenía cambios sin commitear (la otra sesión los commiteó en `225cfbddc`); igual no hizo falta tocarlo. Se sumaron a "Llamadores" los otros dos botones que llaman a `deleteVariantAction` (`variant-card-row.tsx` y `store-header-toolbar.tsx`): los tres hacen `toast.error(t(result.message …))`, así que el mensaje nuevo llega traducido sin cambios.
- **Código:** como el plan. El chequeo de lotes va después del de órdenes en curso y **antes** de mirar si hubo ventas, así aplica a los dos caminos. El orden de los imports del archivo lo acomodó `eslint --fix`.
- **Tests:** el unitario (`archive-or-delete-variant.test.ts`, 7 casos) se corrió con la ruta exacta (`bun test __tests__/features/products/archive-or-delete-variant.test.ts`), no con `bun run test <filtro>`. El `.dbtest.ts` quedó escrito con 6 casos (los del plan más "reporte PENDING con el lote en 0"); para no depender del servicio de aprobación, el "lote dado de baja" se arma a mano (lote en 0 más un reporte `CARGA_ERRONEA` `APPROVED`). **No se corrió:** `TEST_DATABASE_URL` no está definido.
- **Manual:** la sección VL suma un sexto caso (VL.6, reporte sin aprobar).
- **Hallazgos:** los seis de "Fuera de alcance" y "Hallazgo aparte" quedaron anotados como bajos ⏳ en `sales-full-audit-2026-10-28.md` (dos en "Órdenes y stock", tres en "Lotes" y uno en una sección nueva "Tests").
