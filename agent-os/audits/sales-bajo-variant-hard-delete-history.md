# Bajo (Órdenes y stock): borrar de verdad una variante sin ventas se lleva su historial de stock y la saca de promos y combos sin aviso

**Estado: implementado (2026-11-09).** Opción A elegida por el usuario antes de este plan.

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock", línea *"borrar de verdad una variante (sin ventas) se lleva su historial de stock (`InventoryMovement.variant` es `Cascade`) y la saca de los combos (`BundleItem` en cascada) sin aviso"* (`:1031`, hallazgo del 2026-11-07).

Antecedentes, todos sobre el mismo par de funciones: [`sales-bajo-variant-delete-orphan-lots.md`](sales-bajo-variant-delete-orphan-lots.md) (lotes al borrar; ya mencionaba este bajo en "Fuera de alcance"), [`sales-bajo-archived-variant-stock.md`](sales-bajo-archived-variant-stock.md) (stock a 0 al archivar, producto eliminado con `deletedAt`, SKU liberado; también lo nombra como "otro bajo") y [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md).

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio" y de la tabla. Varias sesiones tocan `archive-or-delete-*.data.ts` en paralelo.

---

## Decisiones

### 1. Qué cuenta como "historia" (decidido: opción A)

Una variante **tiene historia** si tiene alguna línea de pedido (`OrderItem`) **o** algún movimiento de stock (`InventoryMovement`). Con historia se archiva por el camino que ya existe para las ventas (stock a 0 con su ajuste `VARIANT_ARCHIVED`, `deletedAt`, SKU liberado). Sin historia se sigue borrando de verdad. Lo mismo para un producto: si alguna de sus variantes tiene un movimiento, el producto se archiva y se marca `deletedAt` (ajuste `PRODUCT_DELETED`), igual que con ventas.

Qué genera movimientos hoy: "Ajustar stock", "Transferir", ventas y devoluciones, pasar a "Stock ilimitado" con unidades, cargar / dar de baja / resolver lotes (`applyBatchStockDeltaData`), cerrar una sucursal con stock. El stock inicial al crear una variante **no** deja movimiento: una variante recién creada y nunca tocada se sigue borrando de verdad.

Consecuencia: una variante con vencimiento que tuvo un lote cargado por la pantalla (siempre deja un movimiento) ya no se borra de verdad; se archiva, y sus lotes en 0 se quedan apuntando a la variante archivada (como en el archivado por ventas).

### 2. Promos (decidido en este plan, dentro de lo que pidió el usuario)

Hoy, al **borrar**, la variante sale de sus promos en cascada (`SaleEventVariant.variant` es `Cascade`). Al **archivar**, en cambio, la fila queda y la promo la sigue mostrando: `SALE_EVENT_ADMIN_INCLUDE` (`sale-event-admin-include.ts:35`) no filtra variantes archivadas (y a propósito muestra su `deletedSku`), y un producto eliminado (`deletedAt`) sigue en su `SaleEventProduct`. Peor: el diálogo de editar la promo manda esos ids de vuelta y `validateSaleEventTargetsService` (`validate-sale-event-targets.service.ts:30-36`) rechaza variantes archivadas y productos eliminados → **la promo deja de poder editarse** ("destinos inválidos") hasta que alguien la arme de nuevo. Hallazgo nuevo de esta revisión.

Lo coherente: **eliminar saca de las promos en los dos caminos**.

- Archivar una variante borra sus `SaleEventVariant`.
- Eliminar un producto con historia borra sus `SaleEventProduct` y los `SaleEventVariant` de todas sus variantes.
- La lectura de promos del panel (lista, detalle, edición y flyer) deja de traer variantes archivadas y productos eliminados. Así las filas que ya quedaron colgadas de antes de este cambio no se ven ni rompen la edición, y se limpian solas la próxima vez que se guarde la promo (`updateSaleEventData` reemplaza la lista). **Sin migración.**
- El diálogo de eliminar avisa antes de confirmar: *"Esta variante está en la promo «X» y va a salir de ella."* (o "Este producto…"). Solo nombra promos no archivadas. Para una variante, solo cuentan las promos que la eligieron a ella (`SaleEventVariant`); si la promo es del producto entero, el producto sigue en la promo y no hay nada que avisar.

Una promo de "productos seleccionados" que se queda sin ningún destino no aplica a nada (el resolver compara contra listas vacías). No se pausa ni se archiva sola.

### 3. Combos (`BundleItem`)

Los combos no tienen pantalla en el panel (solo acciones de servidor; el alcance `BUNDLE` de promos está desactivado desde el punto 2). No se avisa en el diálogo. Qué pasa: al **borrar** de verdad, la fila del combo se va en cascada (como hoy); al **archivar**, la fila queda apuntando a la variante archivada (como hoy). Se documenta y no se toca.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hace el código hoy (2026-11-09) | ¿Sigue? |
|---|---|---|
| Borrar de verdad se lleva el historial de stock | `InventoryMovement.variant` es `onDelete: Cascade` (`schema.prisma:1642`). `archiveOrDeleteVariantData` decide solo por `OrderItem` (`archive-or-delete-variant.data.ts:91-99`): una variante con ajustes o transferencias pero sin ventas se borra con todos sus movimientos (`:101-102`) | Sí |
| (no lo dice, mismo patrón) Producto | `archiveOrDeleteProductData` decide solo por `OrderItem` (`archive-or-delete-product.data.ts:110-117`): `product.delete` arrastra variantes y sus movimientos | Sí |
| La saca de los combos sin aviso | `BundleItem.variant` es `Cascade` (`schema.prisma:1119`). Los combos no tienen UI | Sí, pero sin pantalla donde se note |
| (no lo dice) La saca de las promos | `SaleEventVariant.variant` es `Cascade` (`schema.prisma:1899`), y las promos sí tienen pantalla (`features/sale-events`). Ningún diálogo de eliminar lo avisa | Sí |
| (hallazgo nuevo) Promo con variante archivada no se puede editar | Ver decisión 2 | Sí |

### Todos los caminos revisados

Todo lo que borra una variante o un producto pasa por las dos funciones de datos:

- `archiveOrDeleteVariantData` ← `deleteVariantService` ("Eliminar variante" desde la tarjeta de la variante, el detalle de la variante y la barra de la página) y `updateFullProductData` (`update-full-product.data.ts:357-363`, variantes que se sacaron del formulario de edición).
- `archiveOrDeleteProductData` ← `deleteProductService` (detalle del producto, tarjeta de la lista, barra de la página, producto simple desde la variante) y `bulkDeleteProductsService` (borrado masivo; hoy sin pantalla, solo `bulkUpdateProductsAction`).
- `convertToSimpleProductData` (eliminar la **última** variante) no borra la variante: borra los atributos. No entra.
- `deleteProductData` (`delete-product.data.ts`) hace `product.delete` directo, pero **nadie lo llama** (solo se exporta en `data/index.ts`). No se toca (fuera de alcance).
- Grep de `productVariant.delete`, `productVariant.deleteMany`, `product.delete`, `product.deleteMany` en `features/`, `app/`, `lib/`: solo las dos funciones y el `deleteProductData` muerto.

Qué arrastra cada camino:

| Relación con la variante | `onDelete` | Borrado real | Archivar (después de este cambio) |
|---|---|---|---|
| `InventoryMovement` | Cascade | Se va (por eso solo se borra sin movimientos: no hay nada que perder) | Queda, más el ajuste `VARIANT_ARCHIVED`/`PRODUCT_DELETED` |
| `VariantInventory` | Cascade | Se va | Se borra con su ajuste (`clearVariantStockRowsData`) |
| `SaleEventVariant` | Cascade | Se va | **Se borra** (nuevo) |
| `SaleEventProduct` (producto) | Cascade | Se va | **Se borra** (nuevo) |
| `BundleItem` | Cascade | Se va | Queda (sin UI) |
| `VariantAttributeValue` | Cascade | Se va | Queda |
| `InventoryReservation` | Cascade | Se va (sin pedidos no hay reservas) | Queda |
| `ProductBatch` | SetNull | Se borran antes (todos en 0, `VARIANT_HAS_ACTIVE_BATCHES` bloquea lo demás) | Quedan |
| `OrderItem` | Restrict | No hay (si hubiera, se archiva) | Quedan |

Interacciones:

- **Carreras:** la variante se bloquea `FOR UPDATE` antes de leer. Un ajuste o transferencia en curso que inserte un movimiento toma `FOR KEY SHARE` sobre la variante por la FK: o termina antes (y lo vemos → archivar) o espera y falla la FK (variante borrada) o ve la variante archivada y rechaza (`VARIANT_ARCHIVED`). Lo mismo una promo que se guarde a la vez: si inserta su `SaleEventVariant` después de que archivamos, la fila queda colgada pero el filtro de lectura la esconde y no rompe la edición.
- **Notificaciones / tienda:** sin cambios; las dos acciones ya revalidan la tienda.
- **Índice:** `inventory_movements` tiene `[branchId, variantId, createdAt]`, no uno que empiece por `variantId`. Un `findFirst` por variante sin sucursal puede recorrer la tabla de la tienda; es una consulta puntual en una acción poco frecuente. No se agrega índice (sin migración).

## Cambio

1. **`features/products/data/archive-or-delete-variant.data.ts`:** después de `anyOrderItem`, si no hay venta, `tx.inventoryMovement.findFirst({ where: { variantId }, select: { id: true } })`. Con venta o con movimiento → camino de archivar actual + `tx.saleEventVariant.deleteMany({ where: { variantId } })`. JSDoc actualizado.
2. **`features/products/data/archive-or-delete-product.data.ts`:** igual: sin `OrderItem`, buscar un `InventoryMovement` de alguna de sus variantes (`where: { variant: { productId } }`); con alguno → archivar. En el camino de archivar, borrar `SaleEventProduct` del producto y `SaleEventVariant` de sus variantes. JSDoc actualizado.
3. **`features/sale-events/data/sale-event-admin-include.ts`** y **`get-sale-event-for-flyer.data.ts`:** `saleEventProducts` con `where: { product: { deletedAt: null } }` y `saleEventVariants` con `where: { variant: { deletedAt: null } }`.
4. **Aviso en el diálogo:**
   - `features/products/data/get-delete-sale-event-names.data.ts` (nuevo): nombres de las promos no archivadas de la tienda que van a perder la variante (`SaleEventVariant`) o el producto (`SaleEventProduct` o `SaleEventVariant` de sus variantes).
   - `features/products/actions/get-delete-sale-event-names.action.ts` (nuevo): `requireAuth` + `requireStoreAccessForAction(storeId, …, 'can_update_products')`, mismo patrón que `delete-product.action.ts`.
   - `features/products/hooks/use-delete-sale-event-notice.ts` (nuevo): con el diálogo abierto, llama a la acción y devuelve el texto del aviso (o `null`).
   - Los diálogos de eliminar suman el aviso a su descripción: `variant-card-row.tsx`, `variant-detail-actions-card.tsx`, `product-card-row.tsx`, `store-header-toolbar.tsx` (eliminar variante y eliminar producto). El de "convertir en simple" (última variante) no, porque no borra la variante.
5. **Mensajes (`messages/es.json` y `en.json`):** `products.variantDetail.saleEventsNoticeVariant` / `saleEventsNoticeProduct` (con plural), y la descripción de eliminar variante (`products.variantDetail.deleteConfirmDescription`, `store.toolbar.deleteVariantDescription`) pasa a decir "nunca se vendió ni se le ajustó o transfirió stock".

### Tests

- `__tests__/features/products/archive-or-delete-variant.test.ts` (existente, tx falso): sin ventas con un movimiento → archiva (con el ajuste y el SKU liberado), no borra lotes; archivar borra sus `SaleEventVariant`; sin historia → borra y no busca filas de promos; el movimiento no se busca si ya hay venta.
- `__tests__/features/products/archive-or-delete-product.test.ts` (existente, tx falso): sin ventas con movimientos → archiva; archivar borra `SaleEventProduct` y `SaleEventVariant`; sin historia → `product.delete`.
- `__tests__/features/products/get-delete-sale-event-names.data.test.ts` (nuevo, `mock.module('@/lib/prisma')`): consulta por variante y por producto, sin promos archivadas, filtrada por tienda.

Tests que tienen que seguir pasando: `archive-or-delete-variant.test.ts`, `archive-or-delete-product.test.ts`, `services/bulk-delete-products.service.test.ts`, `features/sale-events/__tests__/*` (en especial `get-sale-events-data.test.ts`, `sale-event-actions.test.ts`). `archive-or-delete-variant.dbtest.ts` no se corre (base del proyecto); sus casos crean lotes directo con Prisma, sin movimientos, así que la regla nueva no los cambia.

## Documentación (al terminar)

- `sales-full-audit-2026-10-28.md:1031`: ⏳ → ✅ Hecho (2026-11-09) con link a este doc.
- `sales-bajo-variant-delete-orphan-lots.md` ("Fuera de alcance") y `sales-bajo-archived-variant-stock.md` (líneas que dicen "otro bajo" y "las promos que ya apuntaban al producto conservan la relación"): nota de que quedó resuelto acá.
- `pos-manual-test-plan.md`: sección nueva con prefijo `HD`.

## Fuera de alcance

- Aviso en el formulario de "Editar producto" al sacar una variante que está en una promo: el formulario no tiene diálogo de confirmación para eso (tampoco avisa hoy del archivado ni del stock a 0). La regla (archivar, salir de la promo) se aplica igual al guardar.
- Combos: sin aviso ni cambio (decisión 3).
- `deleteProductData` (sin uso): no se borra.
- Borrar una sucursal también arrastra movimientos (`InventoryMovement.branch` es `Cascade`); es otro camino, no este bajo.
- Pantalla de historial de stock: hoy ninguna lista `InventoryMovement`. Este cambio solo evita perderlos.
- Índice por `variant_id` en `inventory_movements`.

## Lo que cambió al implementar

- **Sin desvíos de la regla.** `archiveOrDeleteVariantData` y `archiveOrDeleteProductData` buscan el movimiento solo si no hay venta (con venta ya se archiva), y en el camino de archivar borran las filas de promos después de archivar las variantes.
- **Los dos filtros de lectura** quedaron como constantes (`LIVE_SALE_EVENT_PRODUCTS`, `LIVE_SALE_EVENT_VARIANTS`) en `sale-event-admin-include.ts`, y el flyer las usa también. El comentario de `deletedSku` en `SALE_EVENT_VARIANT_OPTION_SELECT` ("una variante archivada en una promo muestra su SKU original") quedó desactualizado y se corrigió: ya no se muestran.
- **Aviso:** `useDeleteSaleEventNotice` (`features/products/hooks/use-delete-sale-event-notice.ts`) + `withSaleEventNotice`, que suma el aviso al final de la descripción del `ConfirmDialog` (que solo acepta texto). Se cablearon siete diálogos en cuatro archivos: tarjeta de la variante (eliminar variante / producto simple), acciones del detalle de la variante (eliminar variante y eliminar producto), tarjeta del producto en la lista, y la barra de la página (eliminar producto y eliminar variante). El de "convertir en simple" (última variante) no pide el aviso.
- **Textos:** `products.variantDetail.deleteConfirmDescription` y `store.toolbar.deleteVariantDescription` dicen ahora "Si la variante nunca se vendió ni se le ajustó o transfirió stock… Si tiene ventas o movimientos de stock, se archiva". Las descripciones de "Eliminar producto" no se tocaron (siguen diciendo "eliminados permanentemente", como antes; el producto archivado tampoco aparece en ningún lado).
- **Tests:** 8 casos nuevos en los dos tests de tx falso (27 en total, pasan) y `get-delete-sale-event-names.data.test.ts` (3, Prisma mockeado). Pasan también `bulk-delete-products.service.test.ts`, `variant-card-row.test.tsx`, `product-card-row.test.tsx` y `sales-messages-i18n.test.ts`. `tsc` sin errores nuevos (solo los 5 de `.next/dev/types/validator.ts`). En `features/sale-events/__tests__/` fallan 9 archivos **de antes** y ajenos: 8 usan `vi.mock` (API de Vitest, no existe en bun) y `sale-event-targets.test.ts` falla en el esquema (`"2 errors occurred"`), que este cambio no toca. `eslint` marca `variantLabel` sin uso en `variant-detail-actions-card.tsx:56`, también de antes.
