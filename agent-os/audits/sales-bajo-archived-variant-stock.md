# Bajo (Órdenes y stock): archivar una variante con ventas deja su stock sin lotes inmóvil

**Estado: implementado (2026-11-09).** El producto archivado por "Eliminar producto" se hizo el mismo día con la opción (a) de la decisión 4, y después las decisiones 5 (un producto eliminado archiva sus variantes y se oculta) y 6 (archivar libera el SKU). Decisiones confirmadas (2026-11-09): poner el stock en 0 al archivar con el texto nuevo del diálogo (1a); no reponer y avisar (2a); migración de datos (3a); y sumar al arreglo los tres casos de "Fuera de alcance" (4).

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock", línea `:1027`: *"⏳ Hallazgo (2026-11-07, al cerrar el bajo de lotes huérfanos): archivar una variante con ventas que todavía tiene stock sin lotes (`VariantInventory` con unidades) lo deja inmóvil: la variante archivada no aparece en el POS ni en la tienda. Mismo síntoma que los lotes, sin lotes de por medio."*

Sale de [`sales-bajo-variant-delete-orphan-lots.md`](sales-bajo-variant-delete-orphan-lots.md) ("Fuera de alcance", 4.º punto), que resolvió lo mismo para los lotes: hoy no se archiva una variante con lotes con unidades o en revisión. El patrón de poner stock en 0 dejando un ajuste viene de [`sales-bajo-restock-untracked.md`](sales-bajo-restock-untracked.md) (`clearVariantStockRows`, motivo `UNLIMITED_STOCK`). No hay otro doc dedicado. El bajo hermano de la línea `:1028` (borrar de verdad se lleva el historial de stock y saca la variante de los combos) **no** es este.

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio" y de la tabla. Otra sesión puede haberlos cambiado desde el 2026-11-08 (`update-full-product.data.ts` y `restock-order-inventory.data.ts` los tocaron varias sesiones en la última semana).

---

## El problema, en simple

Una variante que se vendió alguna vez no se borra: se archiva (`deletedAt`). Desde ahí no aparece en el producto, ni en el POS, ni en la tienda. Pero sus filas de stock (`VariantInventory`) quedan con las unidades que tenían. Esas unidades:

- **no se pueden vender** nunca (el POS y la tienda no la muestran, y el servidor rechaza una línea de una variante archivada: `resolve-order-lines.data.ts:34`);
- **se siguen contando** en el resumen de stock de la sucursal y en sus "productos con más stock" (`get-branch-stock-summary.data.ts:15`, `get-branch-top-products.data.ts:12` filtran solo por sucursal);
- en un producto con vencimiento, como los lotes ya están en 0 (si no, no deja archivar), **aparecen como desfase** "stock sin lote" en el panel de desfases (`get-stock-lot-gaps.data.ts:25-30` no filtra `deletedAt`), que nadie puede corregir desde la pantalla del producto porque la variante ya no está;
- al cerrar la sucursal, **se transfieren** a otra (`transfer-branch-inventory.data.ts:34-62`) y siguen igual de inmóviles allá.

El diálogo de "Eliminar variante" promete otra cosa: *"La variante y todo su inventario serán eliminados permanentemente"*.

**Segundo camino, el mismo síntoma:** cancelar o devolver una venta vieja de una variante ya archivada **repone stock en ella** (`restock-order-inventory.data.ts` solo mira si la sucursal está cerrada, no la variante). En un producto con vencimiento, además, devuelve las unidades **a sus lotes** (`restockBatchInventory`), así que vuelve a crear justo lo que el bajo de lotes huérfanos bloquea al archivar: lotes con unidades de una variante archivada.

## Decisiones

### 1. Qué hacer al archivar una variante con stock

| Opción | Qué pasa | A favor | En contra |
|---|---|---|---|
| **(a) Poner el stock en 0 al archivar** | Cada fila con unidades deja un `MANUAL_ADJUSTMENT` (motivo nuevo `VARIANT_ARCHIVED`) que la lleva a 0, y las filas se borran. Lo mismo que hace "Stock ilimitado" | Coincide con lo que promete el diálogo; un paso, cero fricción; el ajuste deja dicho en el historial adónde fueron las unidades; funciona igual desde el botón y desde el formulario de edición | Las unidades físicas, si existían, dejan de figurar sin que nadie decida nada (el aviso del diálogo es lo único) |
| **(b) Bloquear como con los lotes** | Error: "esta variante tiene stock; ajustalo a 0 en cada sucursal antes de eliminarla" | Explícito; nadie pierde unidades sin enterarse | Más pasos (ajustar sucursal por sucursal); desde "Editar producto" falla **todo** el guardado; un producto con vencimiento ni siquiera tiene "Ajustar stock" (`adjust-inventory.service.ts:28` lo rechaza), así que el desfase de stock sin lote no tendría salida directa |

**Confirmado: (a).** Es lo que el comerciante ya espera del diálogo, y el "stock sin lote" de un producto con vencimiento (que (b) dejaría trabado) se resuelve solo. El texto del diálogo se ajusta para que avise que el stock pasa a 0 (ver "Cambio", punto 5).

Con lotes la regla sigue siendo bloquear (bajo de lotes huérfanos): un lote tiene vencimientos, reclamos y reportes que alguien tiene que cerrar; una fila de stock suelta no.

### 2. Cancelar o devolver una venta de una variante ya archivada

Llegan acá: la **devolución del panel** (`create-order-refund.service.ts:94`), la **devolución por Mercado Pago** (`process-mp-refund.service.ts:262`, con la plata ya devuelta: **no puede fallar**), las **líneas asignadas después** a una devolución hecha en el panel de MP (`assign-order-refund-items.service.ts:65`) y la **cancelación** (`cancel-order.service.ts:109`). La cancelación con una variante archivada es rara pero existe: un pedido completado que se reabre con "Deshacer retiro/entrega" (`undo-order-handover.service.ts:61-63`, vuelve a `OPEN`) y después se cancela.

| Opción | Qué pasa | A favor | En contra |
|---|---|---|---|
| **(a) No reponer, y anotarlo en el pedido** | Esas líneas no vuelven al stock (ni a los lotes). El pedido muestra un aviso en "Avisos de stock de esta venta": "*{producto}: N unidades no volvieron al stock porque la variante fue eliminada*" | Coherente con la decisión 1 (la variante no tiene stock); no rompe la devolución de MP; queda registrado | Si el cliente devuelve la mercadería física, el sistema no la cuenta (pero tampoco se podría vender) |
| **(b) Reponer como hoy** | Las unidades vuelven a la variante archivada | Cero cambio | Vuelve a crear el stock inmóvil de este bajo; en vencimiento, vuelve a crear lotes con unidades de una variante archivada (lo que el bajo de lotes bloquea) |
| **(c) Reponer y dar de baja en el acto** | `RETURN_RESTOCK` +N y `MANUAL_ADJUSTMENT` −N (`VARIANT_ARCHIVED`) en la misma transacción | El historial muestra que volvieron y se dieron de baja | Mismo resultado que (a) con el doble de movimientos; en vencimiento habría que reponer y dar de baja lotes también: mucho más código por el mismo número final |
| **(d) Des-archivar la variante** | `deletedAt = null` | Las unidades se pueden volver a vender | Revive algo que el comerciante sacó, sin preguntarle; si después creó otra variante con la misma combinación de atributos, el producto queda con dos iguales; no hay pantalla para volver a archivarla sin repetir todo |
| **(e) Bloquear** la devolución con stock en el panel | Error: "devolvé sin volver al stock" | Explícito | No sirve para Mercado Pago (la plata ya volvió, no puede fallar): igual haría falta (a) ahí, y quedarían dos reglas distintas |

**Confirmado: (a)**, la misma regla en los cuatro caminos. El diálogo de devolución no cambia (no sabe hoy si una línea es de una variante archivada y agregarlo es más UI de la que vale); el aviso aparece en el detalle del pedido apenas se guarda.

### 3. Variantes archivadas que ya tienen stock en la base

**Base de desarrollo (2026-11-08, consulta de solo lectura):** 1 variante archivada, **0 filas con unidades**. **Producción: no se corrió.**

| Opción | Qué pasa |
|---|---|
| **(a) Migración de datos** (sin cambio de schema), igual que `20261107195347_unlimited_stock_per_variant` | Para cada fila con unidades de una variante archivada: un `MANUAL_ADJUSTMENT` con motivo `VARIANT_ARCHIVED` (sin usuario), y después se borran las filas. Idempotente: la segunda corrida no encuentra nada |
| **(b) Solo la consulta** | Se corre a mano en producción y, si devuelve filas, se decide ahí |

**Confirmado: (a).** Es corta, idempotente, deja el ajuste en el historial y no depende de que alguien se acuerde de correr la consulta. En dev no cambia nada (0 filas). Si preferís no sumar una migración, (b) con esta consulta:

```sql
-- SOLO LECTURA. Stock de variantes archivadas.
SELECT s.subdomain, p.name AS producto, pv.sku, br.name AS sucursal, vi.quantity, pv.deleted_at
FROM variant_inventory vi
JOIN product_variants pv ON pv.id = vi.variant_id
JOIN products p ON p.id = pv.product_id
JOIN stores s ON s.id = p.store_id
JOIN branches br ON br.id = vi.branch_id
WHERE pv.deleted_at IS NOT NULL AND vi.quantity <> 0
ORDER BY s.subdomain, p.name, pv.sku;
```

### 4. Alcance ampliado (confirmado 2026-11-09)

El usuario sumó los tres casos que el plan dejaba fuera:

- **"Ajustar stock" y "Transferir" rechazan una variante archivada**, también del lado del servidor.
- **Reabrir un pedido cancelado** con una línea de una variante archivada da un mensaje claro en lugar de "sin stock".
- **Archivar un producto entero con stock**: el mismo tratamiento. **Queda sin implementar, a la espera de una decisión**, por lo que apareció al revisarlo en el código (2026-11-09):
  - "Archivar" un producto **no es definitivo** como archivar una variante: es un estado (`status = 'ARCHIVED'`) que se pone y se saca. Se elige en el selector de estado del formulario (`update-full-product.data.ts:150`), en las acciones masivas "Archivar" / "Activar" / "Borrador" (`bulk-update-products.action.ts:82-95`, que el propio código llama "reversibles") y, sin que el comerciante lo sepa, cuando "Eliminar producto" no puede borrar porque hay ventas (`delete-product.service.ts:58-63`, `bulkDeleteProductsData` en `product-queries.data.ts:87-106`). Un producto archivado se puede volver a activar desde el filtro de estado de la lista. Si archivar pusiera el stock en 0, **activarlo de nuevo lo dejaría en 0**: se perdería stock real en un cambio que hoy es reversible.
  - "Eliminar producto" con ventas **no mira pedidos en curso ni lotes** (a diferencia de la variante). Poner en 0 el stock de un producto con un pedido abierto con reserva rompe ese pedido: al cobrarlo, el stock no alcanzaría. En un producto con vencimiento, poner en 0 el stock con lotes con unidades rompe "stock = suma de lotes".
  - Opciones:
    - **(a)** Solo en "Eliminar producto" cuando termina archivando (lo que el diálogo promete como "eliminado permanentemente"), con los mismos bloqueos que la variante (pedido en curso, lotes con unidades o en revisión). Las acciones masivas de estado y el selector no tocan el stock. Para la eliminación masiva hay que decidir qué pasa si uno de los productos bloquea (rechazar todo o saltear ese).
    - **(b)** En todo archivado, aceptando que activar de nuevo un producto lo deja en 0.
    - **(c)** No poner en 0; en cambio, que el resumen y "más stock" de la sucursal no cuenten productos archivados (el stock vuelve si se activa).
  - Recomendación: **(a)**, con la eliminación masiva salteando el producto que bloquea y diciendo cuántos no se pudieron eliminar.
  - **Confirmado (2026-11-09): (a).** Implementado en `archive-or-delete-product.data.ts` (ver "Lo que cambió al implementar").
  - **Pendiente (2026-11-09): cancelar o devolver una venta de un producto eliminado (archivado).** Sus variantes siguen vivas (solo el producto queda `ARCHIVED`), así que la regla de la variante archivada no aplica: la devolución repone stock en el producto archivado. Un producto eliminado y uno archivado desde el selector tienen el mismo estado y no hay cómo distinguirlos. Opciones:
    - **(A)** Dejarlo así: esas unidades vuelven al producto archivado; si se reactiva desde el filtro "Archivados", aparecen. Mientras tanto suman en el stock de la sucursal. Sin código.
    - **(B)** No reponer (y avisar) en **todo** producto `ARCHIVED`: también uno archivado desde el selector perdería esas unidades si después se reactiva.
    - **(C)** Al eliminar, archivar también sus variantes (`deletedAt`): todas las reglas de la variante (no reponer, ajustar, transferir, reactivar) aplican solas. Pero el producto queda en el filtro "Archivados" sin variantes, y reactivarlo daría un producto sin variantes: habría que esconder esos productos del filtro o impedir reactivarlos.
    - Ajustar, transferir y reactivar un pedido de un producto eliminado siguen permitidos hoy (sus variantes no están archivadas), igual que con un producto archivado desde el selector; con (C) quedarían rechazados.
  - **Confirmado (2026-11-09): (C)**, con el producto eliminado oculto (decisión 5).

### 5. El producto eliminado: archiva sus variantes y se oculta (confirmado 2026-11-09)

- Al eliminar un producto con ventas, además de poner el stock en 0, se archivan **todas** sus variantes. Así las reglas de la variante archivada aplican solas: cancelar o devolver no repone y deja el aviso; ajustar, transferir y reactivar un pedido se rechazan.
- El producto se marca con **`Product.deletedAt`** (columna nueva, el mismo patrón que `ProductVariant.deletedAt` y `Branch.deletedAt`), además de `status = ARCHIVED`. No aparece en ningún listado ni filtro del panel (tampoco en "Archivados"), no se puede abrir por su dirección, ni editar, ni reactivar, ni duplicar. El POS y la tienda ya lo excluían (solo muestran `ACTIVE`). Sus ventas lo siguen mostrando por los snapshots de la línea.
- **Productos eliminados antes de este cambio** quedan como están: `ARCHIVED` sin `deletedAt`, indistinguibles de uno archivado a propósito, visibles en "Archivados" y reactivables. No hay forma segura de saber cuáles fueron "eliminados".

### 6. Archivar libera el SKU (confirmado 2026-11-09: "liberarlo siempre")

- `ProductVariant.sku` es único en toda la base *(desde el 2026-11-09 es único por tienda, [`sales-bajo-sku-per-store.md`](sales-bajo-sku-per-store.md); liberarlo sigue haciendo falta dentro de la tienda)*. Al archivar una variante (eliminar una variante con ventas, sacarla del formulario, o eliminar su producto), el SKU se reescribe a **`<sku>~del~<id de la variante>`** y el original queda en la columna nueva **`ProductVariant.deletedSku`** (lo más simple de consultar: una columna, no un JSON). El comerciante puede volver a usar ese SKU enseguida.
- Ninguna pantalla muestra el `~del~`: las que pueden mostrar una variante archivada (lotes y reportes de Vencimientos, el detalle de la variante, el detalle y la devolución de pedidos viejos sin snapshot de SKU, el registro de actividad, las promos) usan `variantDisplaySku` (`deletedSku ?? sku`). Las ventas guardan su propio `variantSkuSnapshot` desde el 2026-11-05.
- Nada busca por SKU entre variantes archivadas: el formulario de edición empareja solo variantes vivas (`deletedAt: null`), la búsqueda del panel y del POS filtra `deletedAt: null`, el escáner busca por código de barras (y ahora también descarta variantes archivadas). No hay importaciones por SKU. No hay límite de largo: la columna es `text` y el esquema no pone máximo.

## Auditoría contra el código

| Lo que dice la auditoría / el pedido | Lo que hay hoy (2026-11-08) | ¿Sigue? |
|---|---|---|
| Archivar solo pone `deletedAt` | `archive-or-delete-variant.data.ts:68-78`: `productVariant.update({ deletedAt })`, sin tocar `VariantInventory` | Sí |
| Bloquea antes por órdenes en curso y por lotes | `:45-51` (`VARIANT_HAS_PENDING_ORDERS`, `QUOTE`/`OPEN`) y `:53-66` (`VARIANT_HAS_ACTIVE_BATCHES`); candado `FOR UPDATE` de la variante en `:43` | Sin cambios; no es este bajo |
| Llamadores | `delete-variant.service.ts:33-36` (botón "Eliminar variante": `variant-detail-actions-card.tsx`, `variant-card-row.tsx`, `store-header-toolbar.tsx`) y `update-full-product.data.ts:380-383` (variante sacada del formulario) | Sí. Es el **único** lugar del código que pone `deletedAt` en una variante |
| El stock se sigue contando | `get-branch-stock-summary.data.ts:15` y `get-branch-top-products.data.ts:12`: `where: { branchId }`, sin `variant.deletedAt` | Sí |
| `clearVariantStockRows` ya hace lo que hace falta | `update-full-product.data.ts:56-85`: bloquea las filas en orden `(variant_id, branch_id)`, escribe un `MANUAL_ADJUSTMENT` por fila con unidades (motivo fijo `UNLIMITED_STOCK_MOVEMENT_REASON`) y borra las filas. Privada del archivo; la usan `:322` y `:392` | Sí; hay que sacarla a un archivo propio y recibir el motivo |
| Diálogo dice "todo su inventario será eliminado" | Dos claves con el mismo texto: `store.toolbar.deleteVariantDescription` (`es.json:1591`, `en.json:1587`; `store-header-toolbar.tsx:396`) y `products.variantDetail.deleteConfirmDescription` (`es.json:5128`, `en.json:5118`; `variant-detail-actions-card.tsx:206`, `variant-card-row.tsx:120`) | Sí |
| Cancelar/devolver repone en la variante archivada | `restock-order-inventory.data.ts:94-117` lee las variantes (solo `trackInventory`/`tracksExpiry`), `:121-136` mira la sucursal archivada (M12), nunca `deletedAt`; `:142-158` recrea la fila en 0, suma, y en vencimiento repone a los lotes | Sí. Los cuatro llamadores (arriba, decisión 2) |

### Todos los caminos revisados

**Quién escribe stock de una variante archivada** (después de archivar):

| Camino | ¿Puede? | Con este cambio |
|---|---|---|
| Venta POS / tienda / offline | No: `resolve-order-lines.data.ts:34` rechaza la línea | Igual |
| Cobro de un pedido abierto (`add-order-payment` → `deductOrderStockData`) | No llega: un pedido `OPEN` impide archivar | Igual |
| Cancelar / devolver (4 llamadores) | **Sí, repone** | No repone y lo anota (decisión 2) |
| Reabrir un pedido cancelado (`reopen-cancelled-order.service.ts:62`) | Vuelve a reservar si hay stock disponible | Rechaza con `REOPEN_VARIANT_ARCHIVED` ("… ya no existe (la variante fue eliminada)…"), antes de tocar reservas (decisión 4) |
| "Deshacer retiro/entrega" (`undo-order-handover.service.ts`) | No toca stock | Igual |
| Crear lote (`create-batch.service.ts:65`) | No: exige `deletedAt: null` | Igual. *(2026-11-09: ahora lo re-chequea con candado `FOR KEY SHARE` sobre producto y variante, [`sales-bajo-product-delete-lots-and-batch-lock.md`](sales-bajo-product-delete-lots-and-batch-lock.md))* |
| "Ajustar stock" (`adjust-inventory.service.ts`) | **Corrección (2026-11-09):** ya rechazaba una variante archivada, pero como "Variante no encontrada" (`get-inventory-adjust-context.data.ts:18` filtraba `deletedAt: null`), y sin re-chequear dentro de la transacción | Rechaza con `VARIANT_ARCHIVED` ("Esta variante fue eliminada…") y lo re-chequea en la transacción (decisión 4) |
| "Transferir" (`transfer-inventory.service.ts`, `transfer-inventory.data.ts`) | **Sí**: `getVariantWithStoreData` no mira `deletedAt`. Con el stock en 0 fallaría por "stock insuficiente", con un mensaje que no explica nada | Rechaza con `VARIANT_ARCHIVED` y lo re-chequea en la transacción (decisión 4) |
| `updateInventoryAction` (`update-inventory.service.ts`) | **Sí**: no mira `deletedAt`. Ninguna pantalla la usa hoy, pero es una acción del servidor | Rechaza con `VARIANT_ARCHIVED` |
| Detalle de una variante archivada (`get-variant-admin-detail.data.ts:13` no filtra) | Se abre, por ejemplo desde el link de un lote en Vencimientos, con "Ajustar stock" y "Transferir" | Se sigue abriendo; esos dos botones no se muestran (`isArchived`) |
| Cerrar sucursal: transferir / descartar (`transfer-branch-inventory.data.ts`, `discard-branch-inventory.data.ts`) | Mueve o descarta todas las filas de la sucursal | Ya no hay filas de variantes archivadas que mover |
| "Stock ilimitado" del producto entero (`update-full-product.data.ts:388-393`) | Limpia las filas de **todas** las variantes, archivadas incluidas | Igual (ya no tienen filas) |
| Asistente IA (`update-product-from-ai.data.ts:84,123`) | Filtra `deletedAt: null` | Igual |

**Quién lee esas filas:** las listas y el detalle del producto (`get-products.data.ts:83`, `get-product-admin-detail.data.ts:29`, `get-product-admin-variants.data.ts:13`) ya filtran `deletedAt: null`. La disponibilidad del POS y de la tienda no las ofrece (la variante no aparece). Las que **no** filtran: resumen y "más stock" de la sucursal, panel de desfases (`get-stock-lot-gaps.data.ts`), cierre de sucursal. Con las filas borradas al archivar no hace falta tocar ninguno.

**Reservas:** `VariantInventory` no tiene columna de reservado; lo reservado son las `InventoryReservation` `ACTIVE`, que solo existen en pedidos `QUOTE`/`OPEN` (bloquean archivar) y se consumen o liberan al cerrar o cancelar. Consulta en dev (2026-11-08): 0 reservas `ACTIVE` de pedidos que no estén `QUOTE`/`OPEN`. No hay otra fuente de reservas que pueda quedar colgando.

**Lotes:** al llegar al archivado, los lotes de la variante están todos en 0 sin nada pendiente (si no, `VARIANT_HAS_ACTIVE_BATCHES`). En un producto con vencimiento, toda unidad en `VariantInventory` es "stock sin lote"; ponerla en 0 deja stock = suma de lotes = 0. Al no reponer (decisión 2a) tampoco se repone a lotes, así que sigue valiendo la regla del bajo de lotes huérfanos.

**Borrado real (sin ventas):** `VariantInventory.variant` es `Cascade` (`schema.prisma:977`): las filas se van con la variante. No queda stock suelto. No se agrega ajuste porque `InventoryMovement.variant` también es `Cascade`: se borraría en la misma transacción. Que se pierda el historial es el bajo de la línea `:1028`, no este. **Sin cambios en ese camino.**

**Último camino de "Eliminar":** si es la única variante activa, `deleteVariantService` no archiva: convierte el producto en simple (`delete-variant.service.ts:28-31`) y la variante conserva su stock. Correcto, no es este bajo.

**Carreras:**

- *Venta en el mismo instante.* El archivado toma `FOR UPDATE` sobre la variante (`:43`) y después, al poner en 0, las filas de stock en orden. La venta crea las líneas (`FOR KEY SHARE` sobre la variante por la FK) **antes** de bloquear stock (`create-order-transaction.service.ts`, pasos 7 → 8): mismo orden (variante → stock) en los dos, sin deadlock. Si la venta entró primero, el archivado espera, ve el pedido (`OPEN` → bloquea) o, si ya se completó, pone en 0 lo que quedó. Si el archivado entró primero, la venta espera en la línea y después descuenta de una fila en 0 → "sin stock" (el offline anota faltante, como cualquier faltante offline). Ese rechazo es nuevo y es lo correcto; la ventana (leer la variante sin candado en `resolve-order-lines`) ya existía.
- *Devolución en el mismo instante.* Hoy `restock-order-inventory` lee la variante sin candado: podría leerla activa, el archivado confirmar y borrar las filas, y la devolución recrear la fila y sumar. Se cierra tomando `FOR KEY SHARE` sobre las variantes antes de leer `deletedAt` (no choca con ediciones ni ventas, solo con el `FOR UPDATE` del archivado/borrado). Orden en la devolución: pedido → variantes → stock; en el archivado: variante → stock. Sin ciclo.

**Efectos secundarios:** ningún pago ni aviso. Stock: un ajuste por fila con unidades, igual que "Stock ilimitado". Pedidos: un evento `NOTE_ADDED` con `stockWarnings` cuando una devolución o cancelación salta una variante archivada (mismo mecanismo que `deduct-order-stock.data.ts:293-300`); el timeline ya lo trata como nota de stock (`order-status-timeline.tsx:59`). `OrderRefundItem.returnToStock` queda en `true` como se pidió; lo que volvió de verdad está en los movimientos, como ya dice su comentario (`schema.prisma:1539-1540`).

## Cambio

1. **Nuevo `features/products/data/clear-variant-stock-rows.data.ts`:** `clearVariantStockRowsData(tx, variantIds, actorUserId, reason)`, el cuerpo de `clearVariantStockRows` (`update-full-product.data.ts:56-85`) tal cual, con el motivo como parámetro. JSDoc: los dos motivos y el orden de candados.
2. **`features/products/data/update-full-product.data.ts`:** borrar la función privada e importar la nueva; las dos llamadas (`:322`, `:392`) pasan `UNLIMITED_STOCK_MOVEMENT_REASON`. Nada más en ese archivo.
3. **`features/products/constants/stock-adjustment.constants.ts`:** `VARIANT_ARCHIVED_MOVEMENT_REASON = 'VARIANT_ARCHIVED'`, debajo del de ilimitado. Ninguna pantalla muestra el motivo de un ajuste hoy, así que no lleva traducción.
4. **`features/products/data/archive-or-delete-variant.data.ts`:** en el camino de archivar (`:72-78`), antes del `update`: `await clearVariantStockRowsData(tx, [variantId], actorUserId, VARIANT_ARCHIVED_MOVEMENT_REASON)`. Para eso la función recibe `actorUserId: string | null` (tercer parámetro):
   - `delete-variant.service.ts`: suma el parámetro `actorUserId` y lo pasa; `features/products/actions/delete-variant.action.ts:25` le pasa `dbUser.id` (ya lo tiene, lo usa en el `fireLog`);
   - `update-full-product.data.ts:382`: pasa el `actorUserId` que ya recibe.
   - JSDoc: "al archivar, el stock pasa a 0 con un ajuste `VARIANT_ARCHIVED`; al borrar, las filas se van en cascada".
5. **Textos del diálogo** (`messages/es.json` y `messages/en.json`, las dos claves de la tabla):
   - es: *"Esta acción no se puede deshacer. Si la variante nunca se vendió, se elimina con todo su inventario. Si tiene ventas, se archiva: deja de aparecer en el producto, el POS y la tienda, y su stock pasa a 0. Sus ventas la siguen mostrando."*
   - en: *"This action cannot be undone. If the variant was never sold, it's deleted with all its inventory. If it has sales, it's archived: it no longer shows in the product, the POS or the store, and its stock goes to 0. Its sales still show it."*
6. **`features/sales/types/order-stock.types.ts`:** nuevo caso de `StockWarning`: `{ code: 'ARCHIVED_VARIANT_NOT_RESTOCKED'; productName: string; quantity: number }`.
7. **`features/sales/data/restock-order-inventory.data.ts`:**
   - antes de leer las variantes (`:95`): `SELECT 1 FROM product_variants WHERE id IN (...) ORDER BY id FOR KEY SHARE` (ids ya ordenados);
   - la lectura (`:95-98`) suma `deletedAt`; en el `flatMap` (`:104-117`), una línea con `deducted` y `remaining > 0` de una variante archivada **no** entra en `restocks`: se junta en una lista de saltadas (`{ orderItemId, remaining }`);
   - si hay saltadas: leer `productNameSnapshot` y `variantNameSnapshot` de esas líneas y escribir un `NOTE_ADDED` con `metadata: { stockWarnings }` (mismo armado que `deduct-order-stock.data.ts:293-300`, `createOrderEventData`), con `createdByUserId`;
   - actualizar el JSDoc ("una variante archivada no recibe unidades: sale como aviso del pedido").
   - Los cuatro llamadores no cambian.
8. **`features/sales/components/order-detail/order-stock-alert.tsx`:** una rama más en el ternario para `ARCHIVED_VARIANT_NOT_RESTOCKED` (hoy un código desconocido cae en `stockShort` y diría otra cosa). Sin componentes nuevos (refactor-log: es una línea de lista dentro de una alerta que ya existe).
9. **`messages/es.json` / `messages/en.json`**, al lado de `store.sales.stock.warnings.batchesShort` (`es.json:2790`, `en.json:2781`), clave `archivedVariantNotRestocked`:
   - es: *"{product}: {count, plural, one {# unidad no volvió} other {# unidades no volvieron}} al stock porque la variante fue eliminada."*
   - en: *"{product}: {count, plural, one {# unit was} other {# units were}} not returned to stock because the variant was deleted."*
10. **Migración de datos** (si se confirma la decisión 3a): `prisma/migrations/<timestamp>_zero_archived_variant_stock/migration.sql`, con el formato de `20261107195347_unlimited_stock_per_variant`: `INSERT INTO inventory_movements ... jsonb_build_object('reason', 'VARIANT_ARCHIVED', 'previousQuantity', vi.quantity, 'newQuantity', 0)` para cada fila con `quantity <> 0` de una variante con `deleted_at IS NOT NULL`, y después `DELETE FROM variant_inventory` de esas variantes. Sin tabla temporal (repetir la subconsulta). Se aplica con `prisma migrate dev`; **si da error o muestra drift, se para y se pregunta** (la base de dev es compartida).

### Tests

- **Unitario existente, se amplía: `__tests__/features/products/archive-or-delete-variant.test.ts`** (tx armado a mano):
  - con ventas: bloquea las filas de stock (`$queryRaw` con `FOR UPDATE`), escribe un `MANUAL_ADJUSTMENT` con `reason: 'VARIANT_ARCHIVED'`, `previousQuantity`, `newQuantity: 0` y `createdByUserId` por cada fila con unidades, borra las filas, **y después** pone `deletedAt`;
  - con ventas y filas en 0: no escribe ajustes, borra las filas;
  - sin ventas: no llama al limpiado (las filas se van en cascada);
  - los casos que bloquean (órdenes en curso, lotes) no tocan el stock.
- **Unitario existente, se amplía: `features/sales/__tests__/restock-order-inventory.test.ts`** (fake de tx; sumarle `deletedAt` a las variantes, el `$executeRaw` del `FOR KEY SHARE` y `orderEvent.create`):
  - devolución de una variante archivada: no suma stock, no escribe `RETURN_RESTOCK`, escribe un `NOTE_ADDED` con `ARCHIVED_VARIANT_NOT_RESTOCKED` y la cantidad;
  - pedido con dos líneas (una archivada, otra no): la activa se repone igual, la archivada sale en el aviso;
  - vencimiento con variante archivada: no repone a lotes;
  - cancelación (`CANCEL_RESTOCK`): la misma regla;
  - nada que reponer de la archivada (ya devuelta antes): sin aviso.
- **Unitario nuevo: `__tests__/features/sales/order-stock-alert.test.tsx`** (o el archivo de tests de componentes del detalle del pedido que ya exista; con `render-with-intl`): el aviso nuevo muestra su texto, no el de `stockShort`.
- **Contra base, se amplía: `__tests__/features/products/archive-or-delete-variant.dbtest.ts`** (solo con `bun run test:db` y `TEST_DATABASE_URL`; nunca contra `.env`): variante con una venta completada y 4 unidades en dos sucursales → "Eliminar" archiva, quedan 0 filas y 2 ajustes `VARIANT_ARCHIVED`; lo mismo sacándola desde `updateFullProductData`; devolver esa venta con "volver al stock" no recrea filas y deja el aviso.
- **Tests existentes que tienen que seguir pasando** (por ruta exacta, `bun test <ruta>`): `__tests__/features/products/archive-or-delete-variant.test.ts`, `features/sales/__tests__/restock-order-inventory.test.ts`, `features/sales/__tests__/refund-cancelled-order.test.ts` y `features/sales/__tests__/cancel-order-concurrency.test.ts` (los dos mockean `@/lib/prisma`, no tocan la base), `__tests__/features/products/components/admin-detail/variant-card-row.test.tsx`. Los que pasan por `updateFullProductData` contra la base (`unlimited-stock-per-variant.integration.test.ts`, `product-stock-edit.integration.test.ts`) **no se corren contra `.env`** (ver el "Hallazgo aparte" de `sales-bajo-variant-delete-orphan-lots.md`); quedan para cuando haya `TEST_DATABASE_URL`.

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - línea `:1027` → `✅ **Hecho (fecha)**` con la regla en una línea (archivar pone el stock en 0 con un ajuste; cancelar o devolver no repone en una variante archivada y lo anota en el pedido) y link a este doc;
  - tablero de Bajos (`:92`): +1 resueltos, −1 pendientes; "Qué queda: código" (`:102`): baja la cuenta y el detalle de "6 hallazgos nuevos del 2026-11-07" pasa a 5 (contar al momento: otra sesión puede haber cerrado otro);
  - "Orden sugerido", punto 8 (`:1224`): sumar este bajo a "Ya hechos";
  - si se aceptan los hallazgos de "Fuera de alcance" como bajos nuevos, sumarlos con ⏳ en "Órdenes y stock".
- **`sales-bajo-variant-delete-orphan-lots.md`:** en "Fuera de alcance", el punto "Archivar una variante con stock sin lotes" → nota "resuelto en `sales-bajo-archived-variant-stock.md` (fecha)". En "Caso relacionado" (`:144`), la frase "su `VariantInventory` no se borra al archivar" ya no vale: agregar "(hasta el fecha; ahora pasa a 0 al archivar)".
- **`sales-bajo-restock-untracked.md`:** una línea donde nombra `clearVariantStockRows`: ahora vive en `clear-variant-stock-rows.data.ts` y la usa también el archivado.
- **`docs/product-edit-variants.md`**, decisión 2: nota corta (al archivar, el stock pasa a 0 con ajuste).
- **`pos-manual-test-plan.md`:** sección nueva con prefijo **VA** (no usado en el archivo al 2026-11-08), después de la de lotes huérfanos (VL):
  - VA.1: variante B con una venta completada y stock 3 en la principal y 2 en otra sucursal → "Eliminar variante" → el diálogo dice que el stock pasa a 0; desaparece del producto y del POS; el resumen de stock de las dos sucursales bajó 3 y 2;
  - VA.2: lo mismo sacándola desde "Editar producto";
  - VA.3: devolver con "volver al stock" la venta de B → la devolución se hace, el stock de la sucursal no cambia, y el pedido muestra "N unidades no volvieron al stock porque la variante fue eliminada";
  - VA.4: pedido con B (archivada) y C (activa), devolver las dos líneas → C vuelve al stock, B sale en el aviso;
  - VA.5: producto con vencimiento: B con venta, lotes en 0 pero stock sin lote (desfase visible) → archivar → el desfase desaparece;
  - VA.6: variante **sin** ventas → "Eliminar" la borra como antes.
- **`flujo-de-compra.html`:** buscar si nombra este hallazgo; si sí, pasarlo a ✅ con el formato del archivo (al 2026-11-08 no aparece).

## Fuera de alcance

- ~~"Ajustar stock" y "Transferir" sobre una variante archivada~~ y ~~reabrir un pedido cancelado de una variante archivada~~: sumados al arreglo (decisión 4).
- **Archivar un producto entero con stock**: sumado al arreglo; hecho solo para "Eliminar producto" con ventas (decisión 4, opción a). Cambiar el estado a "Archivado" no toca el stock, a propósito. Queda pendiente qué pasa al devolver una venta de un producto eliminado (decisión 4, "Pendiente").
- **El detalle de una variante archivada se sigue abriendo** (`get-variant-admin-detail.data.ts:13`). Solo se esconden "Ajustar stock" y "Transferir"; no muestra que la variante está eliminada.
- **Filtrar `deletedAt` en el resumen de sucursal, "más stock" y desfases.** Con las filas borradas al archivar no hace falta; filtrar escondería en vez de resolver.
- **Avisar en el diálogo de devolución** qué líneas no van a volver al stock. El aviso queda en el pedido.
- **El borrado real se lleva el historial de stock y saca la variante de los combos** (línea `:1028`): otro bajo. *Resuelto el 2026-11-09 en [`sales-bajo-variant-hard-delete-history.md`](sales-bajo-variant-hard-delete-history.md): con ventas o movimientos de stock se archiva; eliminar saca además de las promos.*

## Lo que cambió al implementar

- **Re-chequeo (2026-11-09):** la tabla seguía igual, salvo una corrección: "Ajustar stock" ya rechazaba una variante archivada, como "Variante no encontrada" (ver la tabla). `updateInventoryAction` (sin pantalla) tampoco miraba `deletedAt`: se sumó.
- **Código, como el plan**, más la decisión 4:
  - `clearVariantStockRowsData` (`features/products/data/clear-variant-stock-rows.data.ts`) es la función de `update-full-product.data.ts` con el motivo como parámetro. `archiveOrDeleteVariantData` la llama antes de poner `deletedAt` y recibe `actorUserId` (la acción de "Eliminar" pasa `dbUser.id`; el formulario, el suyo). Se sacó el `import { Prisma }` que quedó sin uso en `update-full-product.data.ts`.
  - `restockOrderInventoryData`: `FOR KEY SHARE` sobre las variantes (ordenadas); la lectura suma `deletedAt`; las líneas de una variante archivada se saltean y dejan un `NOTE_ADDED` con `ARCHIVED_VARIANT_NOT_RESTOCKED`. El nombre del aviso es `producto (variante)`, con `variantNameSnapshot` cuando existe.
  - "Ajustar stock": el contexto lee `deletedAt` y el servicio rechaza con `VARIANT_ARCHIVED` (`products.errors.variantArchived`); `adjustInventoryData` lo re-chequea dentro de la transacción con `FOR KEY SHARE` antes de la fila de stock (si no, una fila recreada justo después del archivado le volvía a cargar unidades).
  - "Transferir": el servicio rechaza con `VARIANT_ARCHIVED`, y `transferInventoryData` / `transferInventoryWithBatchesData` re-chequean con `lockLiveVariant` (mismo `FOR KEY SHARE`, después de las sucursales y antes de las filas de stock). Así el orden de candados es variante → stock, como en el archivado, y la fila de destino que crea una transferencia no se escapa del ajuste del archivado.
  - Reabrir: `assertNoArchivedVariants` en `reopen-cancelled-order.service.ts`, después de los bloqueos de siempre y antes de las reservas: `FOR KEY SHARE` sobre las variantes del pedido y `PosOrderError(REOPEN_VARIANT_ARCHIVED, { product })` (`errors.order.reopenVariantArchived`). Un archivado al mismo tiempo espera y después ve el pedido `OPEN` (y se bloquea).
  - Detalle de la variante: `AdminVariantDetail.isArchived`; `variant-detail-actions-card.tsx` no muestra "Transferir" ni "Ajustar stock" si está archivada.
- **Migración** `20261109022033_zero_archived_variant_stock`: se aplicó en dev sin errores ni drift (`prisma migrate status` limpio antes). Antes y después: 0 filas de stock de variantes archivadas y 0 ajustes `VARIANT_ARCHIVED`; no cambió nada, como se esperaba.
- **Tests:**
  - `__tests__/features/products/archive-or-delete-variant.test.ts`: 11 casos (4 nuevos: ajuste y borrado de filas antes de archivar, filas en 0 sin ajuste, el borrado real no toca el stock, bloqueado no toca el stock).
  - Nuevo `__tests__/features/sales/restock-archived-variant.test.ts` (6 casos, tx armado a mano). **No** se amplió `features/sales/__tests__/restock-order-inventory.test.ts`: ya fallaba antes de este cambio (6 de 7, confirmado contra `HEAD`); su tx falso es de una versión vieja de la función (no tiene `branch`, `createMany` ni `$queryRaw`). Anotado como hallazgo en la auditoría; arreglado el 2026-11-09 (se actualizó su tx falso, 7/7).
  - Nuevo `__tests__/features/sales/reopen-archived-variant.test.ts` (3 casos; `@/lib/prisma` y tres data mockeados).
  - Nuevo `__tests__/features/products/services/transfer-inventory-archived.test.ts` (2 casos) y un caso más en `adjust-inventory.service.test.ts` (sus fixtures ahora llevan `deletedAt`).
  - Nuevo `__tests__/features/sales/components/order-stock-alert.test.tsx` (2 casos, textos reales en español).
  - El `.dbtest.ts` **no** se amplió: sin `TEST_DATABASE_URL` no se puede correr, y los unitarios cubren la forma de cada escritura.
  - `refund-cancelled-order.test.ts` y `cancel-order-concurrency.test.ts` no cargan con bun (`vi.mock`), igual que antes de este cambio; ya anotado en la auditoría.
- **Manual:** sección VA de `pos-manual-test-plan.md`, con casos para ajustar, transferir y reabrir además de los del plan.
- **Decisión 4, producto (2026-11-09, opción (a)):**
  - Nuevo `features/products/data/archive-or-delete-product.data.ts` (`archiveOrDeleteProductData`), espejo del de la variante: bloquea las variantes del producto (`FOR UPDATE`, por id); sin ventas, borra el producto como antes (cascada); con ventas, rechaza con `PRODUCT_DELETE_HAS_PENDING_ORDERS` (pedido `QUOTE`/`OPEN`) o `PRODUCT_DELETE_HAS_ACTIVE_BATCHES` (lotes con unidades, reclamo o reporte pendiente), y si no, pone en 0 el stock de todas las variantes con un ajuste por fila con motivo **`PRODUCT_DELETED`** (constante `PRODUCT_DELETED_MOVEMENT_REASON`; se eligió un motivo propio para que el historial diga "se eliminó el producto" y no "se eliminó la variante") y archiva.
  - `deleteProductService` ya no intenta el `delete` y atrapa el `P2003`: mira si hay ventas dentro de la transacción. Recibe `actorUserId` (las dos acciones pasan `dbUser.id`).
  - `bulkDeleteProductsService`: cada producto en su transacción; los bloqueados se saltean y se cuentan (`{ count, skipped }`). La acción masiva devuelve `products.success.bulkDeletePartial` ("Se eliminaron N productos. M no se pudieron eliminar: tienen un pedido en curso o lotes con unidades o en revisión.") cuando hubo salteados. Hoy **ninguna pantalla** llama a `bulkUpdateProductsAction`: el cambio es del servidor. Se borró `bulkDeleteProductsData` (archivaba sin mirar nada y quedó sin uso).
  - El selector de estado y "Archivar" masivo (`bulkUpdateProductStatusData`) no cambiaron: no tocan el stock.
  - Tests: nuevo `__tests__/features/products/archive-or-delete-product.test.ts` (5 casos) y `__tests__/features/products/services/bulk-delete-products.service.test.ts` (3 casos). Siguen pasando `product-card-row.test.tsx` y `variant-card-row.test.tsx`.
  - Manual: VA.9 a VA.12.
- **Decisiones 5 y 6 (2026-11-09):**
  - Migración `20261109125501_product_deleted_at_variant_deleted_sku` (columnas `products.deleted_at` con índice `(store_id, deleted_at)` y `product_variants.deleted_sku`): se aplicó en dev sin errores ni drift (`migrate status` limpio antes). No toca datos.
  - Nuevo `archiveVariantsData` (`features/products/data/archive-variants.data.ts`): un `UPDATE` que pone `deleted_at` (si no tenía), copia el SKU a `deleted_sku` y lo reescribe con `~del~` (`ARCHIVED_SKU_SEPARATOR`). Solo toca filas con `deleted_sku IS NULL`, así nunca reescribe dos veces. Lo usan `archiveOrDeleteVariantData` (en lugar del `update` de `deletedAt`) y `archiveOrDeleteProductData` (todas las variantes del producto, incluidas las archivadas antes de este cambio, que así también liberan su SKU). El producto: un solo ajuste de stock (`PRODUCT_DELETED`) y después `archiveVariantsData`, sin pasar por la lógica de la variante (no hay ajustes dobles ni chequeos repetidos).
  - `archiveOrDeleteProductData` bloquea primero la fila del producto (`FOR UPDATE`) y da `NOT_FOUND` si ya estaba eliminado; `updateFullProductData` toma `FOR NO KEY UPDATE` sobre el producto al empezar y rechaza un producto eliminado (no frena las ventas, que solo toman `KEY SHARE`).
  - Lectores con `deletedAt: null` sobre el producto: `buildBaseProductWhere` (lista, filtros, facetas, búsqueda del panel y del POS), el cupo de la lista (`get-products.data.ts`), `getProductCountByUserId` y `countStoreProductsData` (un producto eliminado no cuenta para el plan), detalle/info/imágenes/variantes/edición/por id/`getProductStoreIdData` (el producto da 404 y no se puede actualizar), `checkProductOwnershipData` (borrar, duplicar, obtener para editar), `bulkUpdateProductStatusData` (no se reactiva), duplicar, combos (crear y editar), objetivos de promos, Vencimientos (con y sin control, el conteo), activar/desactivar vencimientos, días de alerta, actualizar por IA, y el detalle de una variante de un producto eliminado.
  - Variantes: `checkVariantOwnershipData` exige variante y producto vivos (no se edita ni cambia el precio de una variante archivada: se podía pisar el SKU liberado), `deleteVariantService` también; el detalle de la variante archivada no muestra "Editar variante" ni "Eliminar". El escáner (`getVariantByBarcodeData`) descarta variantes archivadas (antes podía devolverlas).
  - SKU original en pantalla (`variantDisplaySku`): detalle de la variante, `getVariantDisplayLabel`, tabla y tarjetas de lotes, reportes de Vencimientos, sección de productos con vencimiento, detalle del pedido y líneas de devolución (`get-order-detail.data.ts` trae `deletedSku`), registro de actividad (`get-entity-labels.data.ts`), promos (`sale-event-admin-include.ts`). En el detalle del pedido, la línea de un producto eliminado ya no tiene link.
  - Sin tocar, a propósito: las estadísticas de ventas (productos más vendidos, analytics) siguen mostrando los productos eliminados, porque son historia. Las promos que ya apuntaban al producto conservan la relación; la tienda no lo muestra porque no está `ACTIVE`. *Cambiado el 2026-11-09 ([`sales-bajo-variant-hard-delete-history.md`](sales-bajo-variant-hard-delete-history.md), decisión 2): eliminar ahora saca al producto y a sus variantes de las promos, porque con la relación la promo ya no se podía editar.*
  - Tests: `archive-or-delete-variant.test.ts` (el archivado ahora es el `UPDATE` que libera el SKU), `archive-or-delete-product.test.ts` (6 casos: candado del producto, ya eliminado, variantes archivadas con SKU liberado y un solo ajuste, `deletedAt`), nuevo `deleted-product-and-sku.test.ts` (6 casos: SKU original, etiqueta, línea de devolución, lista y filtro "Archivados"). Siguen pasando `batch-table.test.tsx`, `expiry-components.test.tsx`, `expiry-reports-ui.test.tsx`, `product-card-row.test.tsx` y `variant-card-row.test.tsx`.
  - Manual: VA.13 a VA.19.
