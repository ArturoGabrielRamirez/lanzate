# Bajo (lotes) — Los lotes de un producto archivado siguen en Vencimientos y en las alertas sin decir que no se venden

**Estado: implementado (2026-11-09).**

Auditoría: `sales-full-audit-2026-10-28.md`, sección **Lotes** de los bajos: "archivar un producto (con ventas) deja sus lotes con unidades en Vencimientos y en las alertas (`get-products-with-expiry-tracking.data.ts` y `classify-store-batch-alerts.service.ts` no miran el estado del producto), sin poder venderse" (anotado el 2026-11-07 al cerrar [`sales-bajo-variant-delete-orphan-lots.md`](sales-bajo-variant-delete-orphan-lots.md), "Todos los caminos revisados" y "Fuera de alcance"). Relacionados: [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md) (decisiones 4-6: "Eliminar producto" pone `deletedAt` y el stock en 0; "Archivar" desde el estado no toca el stock) y [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md) ("Eliminar producto" se bloquea con lotes con unidades).

> Antes de implementar, volvé a leer los archivos citados: otras sesiones trabajan sobre este mismo checkout y pueden haber movido líneas.

## Decisiones

1. **(Del usuario, 2026-11-09) Opción (a): se siguen mostrando, con una etiqueta.** Los lotes de un producto archivado siguen en Vencimientos y en las alertas, con la etiqueta "Archivado" (y un tooltip que dice por qué no se venden y qué hacer: reactivar el producto o dar de baja el lote). No se ocultan y no se bloquea archivar: archivar desde el estado es una pausa reversible, y las unidades existen y se vencen igual.
2. **Los contadores los siguen contando.** La tarjeta "Vencimientos" del resumen de la tienda y la campanita cuentan los lotes de un producto archivado: son unidades reales que se vencen y alguien tiene que resolverlas (reactivar o dar de baja). Ocultarlas del contador es lo mismo que ocultarlas.
3. **La etiqueta vale para cualquier estado que no vende, no solo "Archivado".** Un producto en "Borrador" (`DRAFT`) tampoco aparece en el POS (`use-pos-product-search.ts:40`, `status: 'ACTIVE'`) ni en la tienda, y tiene el mismo síntoma. El componente muestra la etiqueta del estado (Archivado / Borrador) con el mismo `Badge` que el listado de productos; un producto activo no muestra nada. No cambia la solución, solo no deja afuera un caso idéntico.
4. **Las alertas excluyen productos eliminados** (`deletedAt`), como ya hace Vencimientos. Con el bloqueo de "Eliminar producto" no puede haber lotes con unidades de un producto eliminado; esto es para datos viejos o una carrera. El crédito pendiente con el proveedor (campanita, `PENDING_CREDIT`) **no** se filtra: también es imposible con `deletedAt`, y si apareciera es plata a cobrar, no se esconde.

## Auditoría contra el código

| Hallazgo | Código hoy | ¿Sigue? |
|---|---|---|
| Vencimientos no mira el estado del producto | `get-products-with-expiry-tracking.data.ts:12`: `where: { storeId, tracksExpiry: true, deletedAt: null }` — ya excluye eliminados (decisión 6 de `sales-bajo-archived-variant-stock.md`), no mira `status` ni lo devuelve. `TrackedProductRow` (`product-expiry.types.ts:726`) no tiene estado | Sí (a medias: los eliminados ya no salen; los archivados sí, sin etiqueta) |
| Las alertas no miran el estado del producto | `classify-store-batch-alerts.service.ts:21-29`: `where: { storeId, quantity: { gt: 0 } }`, sin `status` ni `deletedAt`; `ClassifiedBatchAlert` (`product-expiry.types.ts:55`) solo lleva `productName` | Sí (y tampoco filtra eliminados) |
| "Sin poder venderse" | POS: `use-pos-product-search.ts:40` busca `status: 'ACTIVE'`; la tienda pública muestra solo `ACTIVE` (`PRODUCT_STATUS_ACTIVE`, `product-status.constants.ts`) | Sí |
| (contexto) Un producto eliminado con lotes con unidades | Imposible desde el 2026-11-09: `archiveOrDeleteProductData` rechaza con `PRODUCT_DELETE_HAS_ACTIVE_BATCHES`. Los eliminados antes del cambio quedaron `ARCHIVED` sin `deletedAt` | Queda el caso del archivado a mano (y esos viejos) |

### Todos los caminos revisados

**Dónde se ven lotes o alertas de vencimiento:**

| Lugar | Datos | ¿Lleva el estado hoy? | Con este cambio |
|---|---|---|---|
| Vencimientos, productos seguidos (`expiry-tracked-section.tsx`) | `getProductsWithExpiryTrackingData` | No | `status` en `TrackedProductRow`; etiqueta al lado del nombre (fila del producto) |
| Vencimientos, productos sin seguir (`expiry-untracked-row.tsx`) | `getProductsWithoutExpiryTrackingData` (`deletedAt: null`) | No | `status` en `UntrackedProductRow`; etiqueta al lado del nombre. No tiene lotes, pero es el mismo listado y "Activar" sobre un archivado tiene que verse como tal |
| Contador "N sin seguir" (`countProductsWithoutExpiryTrackingData`) | cuenta productos | — | Sin cambios: sigue contando los archivados (están en la lista) |
| Tarjeta "Vencimientos" del resumen (`get-store-detail.action.ts:75` → `getExpiryAlertCountData`) | `classifyStoreBatchAlertsService` | — | Sigue contando archivados (decisión 2); deja de contar eliminados (decisión 4). Es un número, no lleva etiqueta |
| Campanita de la tienda (`store-notifier-button.tsx`, `getStoreAlertItemsData` vía `getStoreNotificationsData`) | `classifyStoreBatchAlertsService` + `PENDING_CREDIT` propio | No | `productStatus` en `ClassifiedBatchAlert` y `StoreAlertItem`; etiqueta en la fila del aviso |
| Reportes de lotes (`expiry-report-card-row.tsx`, `recent-reports-dialog.tsx`) | `getBatchAdjustmentsByStoreData` (`product` con `include`, ya trae `status`) | Sí (en el dato, no en pantalla) | Etiqueta al lado del nombre. Sin cambio de datos |
| Pestaña "Lotes" del producto y detalle de la variante (`BatchProductListFetcher`) | `getBatchesByProductData` | — | Sin cambios: la página del producto ya muestra su estado (`product-details-card.tsx`) |
| `BatchListFetcher` (`getBatchesByStoreData`) | — | — | Sin cambios: no lo usa ninguna pantalla (solo `components/index.ts`) |
| Aviso de vencimiento en el POS (`get-nearest-expiry-batch.data.ts`) | — | — | Sin cambios: un producto no activo no llega al carrito |
| Cierre de tienda / sucursal (`get-unresolved-batch-items-by-store.data.ts`, `discard-branch-product-batches.data.ts`) | — | — | Sin cambios: registran o descartan lotes, no muestran |

**Acciones de Vencimientos sobre un producto archivado:** no hay ninguna de "vender" ni enlaces al POS (`batch-row-actions.tsx`, `stock-lot-gaps-panel.tsx`). Las que hay siguen funcionando igual:
- reportar / dar de baja un lote, aprobar, rechazar, reclamo al proveedor: no miran el estado del producto (correcto: es como se resuelven esas unidades);
- "Agregar lote" (`createBatchService`): rechaza solo un producto eliminado o una variante archivada; un producto archivado acepta lotes. Se deja: reponer antes de reactivar es válido;
- desactivar el seguimiento: sigue bloqueado con lotes activos;
- corregir desfases (declarar stock sin lote, igualar stock a lotes): no miran el estado.

**Efectos secundarios:** ninguno sobre stock, pagos ni notificaciones persistidas. Solo lectura y presentación, más el filtro de eliminados en las alertas.

## Cambio

1. **Componente nuevo `features/product-expiry/components/product-not-sellable-badge.tsx`** (mismo patrón que `lot-under-review-badge.tsx`): recibe `status: ProductStatus`; si es `ACTIVE` no muestra nada; si no, `Badge` con `PRODUCT_STATUS_BADGE_VARIANTS[status]` (`features/products/constants/product-status.constants.ts`, el mismo del listado de productos), texto `PRODUCT_STATUS_MESSAGES[status]` (`products.status.*`, ya traducido) y tooltip `store.productExpiry.productNotSellable.<STATUS>`. Props en `product-expiry.types.ts` (`ProductNotSellableBadgeProps`), exportado en `components/index.ts`.
2. **`get-products-with-expiry-tracking.data.ts`:** `select` suma `status`; la fila devuelve `status`. **`TrackedProductRow`** suma `status: ProductStatus`.
3. **`get-products-without-expiry-tracking.data.ts`:** `select` suma `status`. **`UntrackedProductRow`** suma `status: ProductStatus`.
4. **`classify-store-batch-alerts.service.ts`:** `where` suma `product: { deletedAt: null }`; `select` del producto suma `status`; cada item lleva `productStatus`. **`ClassifiedBatchAlert`** suma `productStatus: ProductStatus`. JSDoc: los archivados se cuentan a propósito (decisión 2), los eliminados no (decisión 4).
5. **`features/stores/data/get-store-alert-items.data.ts`:** `toItem` pasa `productStatus`; la consulta de `PENDING_CREDIT` suma `status` al `select` del producto. **`StoreAlertItem`** (`features/stores/types/notifications.types.ts`) suma `productStatus: ProductStatus`.
6. **UI:**
   - `expiry-tracked-section.tsx`: la etiqueta al lado del nombre del producto en `TrackedProductCardRow` (título, se ve en mobile y desktop);
   - `expiry-untracked-row.tsx`: al lado del nombre;
   - `store-notifier-button.tsx` (`AlertItemRow`): después del texto del aviso, `shrink-0`;
   - `expiry-report-card-row.tsx` y `recent-reports-dialog.tsx`: al lado del nombre del producto.
7. **`messages/es.json` y `messages/en.json`**, en `store.productExpiry`, al lado de `underReview`:
   - `productNotSellable.ARCHIVED` — es: *"El producto está archivado: no se vende en el POS ni en la tienda. Reactivalo o dale de baja a sus lotes."* / en: *"This product is archived: it isn't sold at the POS or in the store. Reactivate it or write off its batches."*
   - `productNotSellable.DRAFT` — es: *"El producto está en borrador: no se vende en el POS ni en la tienda. Activalo o dale de baja a sus lotes."* / en: *"This product is a draft: it isn't sold at the POS or in the store. Activate it or write off its batches."*

### Tests

Los tests viejos de estas funciones (`features/product-expiry/__tests__/classify-store-batch-alerts.service.test.ts`, `get-expiry-alert-count.data.test.ts`, `features/stores/__tests__/get-store-alert-items.data.test.ts`) usan `vi.mock` y no corren en Bun (ya anotado en `sales-bajo-batch-tiebreak.md`). Se escriben nuevos, sin base:

- **Nuevo `__tests__/features/product-expiry/archived-product-lots.test.ts`** (`@/features/core` mockeado con `mockBarrelExports`, al estilo de `create-batch-locks.test.ts`):
  - `classifyStoreBatchAlertsService` filtra `product.deletedAt: null` y pide `status`;
  - un lote vencido de un producto archivado sale en `expired` con `productStatus: 'ARCHIVED'` (se sigue contando);
  - `getExpiryAlertCountData` cuenta el lote del producto archivado;
  - `getStoreAlertItemsData` lleva `productStatus` en los avisos de vencido / por vencer y de crédito pendiente;
  - `getProductsWithExpiryTrackingData` devuelve `status` del producto; `getProductsWithoutExpiryTrackingData` pide `status`.
- **Existente, se amplía: `__tests__/features/product-expiry/components/expiry-components.test.tsx`**: el fixture suma `status: 'ACTIVE'`; un producto archivado muestra la etiqueta; uno activo no.
- **Tests existentes que tienen que seguir pasando** (`bun test <ruta>`): `__tests__/features/product-expiry/components/expiry-components.test.tsx`, `__tests__/features/product-expiry/create-batch-locks.test.ts`, `__tests__/features/product-expiry/expiry-reports-ui.test.tsx`, `__tests__/features/product-expiry/batch-row-actions.test.tsx`.

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (2026-11-09)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:** la línea ⏳ de **Lotes** → `✅ **Hecho (2026-11-09)**` con link a este doc; tablero de Bajos (+1 resuelto, −1 pendiente); "Qué queda: código" (baja la cuenta); "Orden sugerido" si lista los bajos de lotes.
- **`sales-bajo-variant-delete-orphan-lots.md`**, "Fuera de alcance": "Archivar con lotes con unidades sigue abierto" → resuelto en este doc. Y la línea de "Todos los caminos revisados" sobre archivar un producto.
- **`sales-bajo-product-delete-lots-and-batch-lock.md`**, "Fuera de alcance": el primer punto → resuelto en este doc.
- **`pos-manual-test-plan.md`:** sección nueva con prefijo **AP** (no usado en el archivo al 2026-11-09), después de PB.

## Fuera de alcance

- **Bloquear archivar un producto con lotes, o ponerle el stock en 0:** decidido que no (decisión 1). Archivar es reversible.
- **Ocultar o descontar del contador los lotes de productos archivados:** decidido que no (decisión 2).
- **Filtrar `PENDING_CREDIT` de productos eliminados** (decisión 4).
- **Distinguir los productos eliminados antes del 2026-11-09** (archivados sin `deletedAt`) de los archivados a mano: no hay forma; salen como archivados, con la etiqueta.
- **Los tests `vi.mock` de alertas que no corren en Bun:** no se arreglan acá.

## Lo que cambió al implementar

- **Re-chequeo (2026-11-09):** la tabla seguía igual. Vencimientos ya filtraba `deletedAt: null` (decisión 6 de `sales-bajo-archived-variant-stock.md`); las alertas no.
- **El componente** quedó como `ProductNotSellableBadge` (`features/product-expiry/components/product-not-sellable-badge.tsx`), también exportado en `components/index.ts`; lo usa la campanita (`features/stores`) importándolo por ruta directa.
- **Campanita:** la etiqueta va dentro del enlace del aviso, después del texto; el texto se sigue truncando y la etiqueta no (`shrink-0`).
- **Tests:**
  - nuevo `__tests__/features/product-expiry/archived-product-lots.test.ts` (6 casos, `@/features/core` y `get-stock-lot-gaps.data` mockeados, sin base);
  - `expiry-components.test.tsx`: el fixture suma `status: 'ACTIVE'` y un caso nuevo (archivado con etiqueta, activo sin ella): 6/6;
  - `expiry-data-functions.test.ts`: el fixture de "sin seguir" suma `status`. Su caso de `getProductsWithExpiryTrackingData` ya fallaba antes de este cambio (el mock de prisma no tiene `variantInventory`, que pide `getStockLotGapsData`; comprobado con `git stash`); no se arregla acá;
  - siguen pasando `create-batch-locks.test.ts` (8), `expiry-reports-ui.test.tsx` (14) y `batch-row-actions.test.tsx` (19).
- **Manual:** sección AP de `pos-manual-test-plan.md`.
