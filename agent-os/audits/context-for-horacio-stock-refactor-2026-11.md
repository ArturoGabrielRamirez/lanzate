# Contexto para Horacio (y su IA): qué se tocó entre v0.105.53 y v0.105.64, y por qué hay un barrido de integridad

Escrito el 2026-11-01 por Arturo y Claude. Está pensado para que lo lean Horacio y su asistente **antes de mergear o de tocar** flujos de compra, caja, stock o la tienda pública, y así evitar choques y dar el contexto que su IA quizás no encontró en el código. Si algo de acá contradice lo que ves en `dev`, manda `dev`: avisar.

> **Lo que vas a notar sin buscarlo:** en la **lista de productos** de tus tiendas (`lo-de-mauri`, `lo-de-mauri-x-…`), las variantes que estaban guardadas como "controladas" pero sin filas de stock ahora dicen **"Sin stock"** donde antes la lista decía **"Ilimitado"**. No es un error nuevo: la lista *adivinaba* "ilimitado" cuando no había filas, mientras el detalle, la tabla de variantes y la caja ya decían "Sin stock" y no dejaban vender. Desde v0.105.57 las cinco pantallas dicen lo mismo. Si esos productos deberían ser ilimitados, hay que corregir el dato (§4), no la pantalla.

## 1. Lo más importante, en cinco líneas
1. **La tienda pública no se tocó**: cero archivos en `features/storefront`, `app/[locale]/s`, `product-card`, `product-image-gallery` ni `features/marketplace`.
2. **Hay una sola regla de "este stock se cuenta"**: se cuenta si el producto **y** la variante lo controlan (`trackInventory`). Vive en `features/products/utils/is-stock-tracked.ts` (`isStockTracked`). Si no se cuenta, el producto es **ilimitado**: no tiene cantidad, no se agota y no se descuenta al vender.
3. **El stock de una variante que ya tiene stock ya no se cambia al guardar el formulario de producto**; se cambia sumando o restando unidades (`adjustInventoryAction`), que deja un movimiento de inventario y una línea en el historial.
4. **Tus tiendas de prueba** (`lo-de-mauri` y `lo-de-mauri-x-…`) tienen productos en un estado ambiguo que **no corregimos** (ver §4): hoy salen como "Sin stock" y la caja no deja venderlos.
5. Si tu flujo de compras necesita mover stock, usá las rutas que ya dejan movimiento (§3); **no uses `updateInventoryAction`**.

## 2. Qué versiones, y qué cambió en cada una
| Versión | Rama | Qué hizo (en una línea) |
|---|---|---|
| v0.105.53 | `refactor/product-detail-quick-fixes` | Lápices del detalle abren el paso correcto; se ocultan pestañas "Próximamente". |
| v0.105.54 | `refactor/view-details-button`, `fix/settings-header-scroll-and-skeletons` | El ícono ↗ de "ver detalles" pasa a un ojo compartido (`ViewDetailsButton`); el header de la tienda deja de parpadear en páginas con poco scroll; los skeletons miden lo mismo que la pantalla real. |
| v0.105.55 | `fix/list-pagination-skeletons` | El paginador en carga usa la misma estructura que el real; skeletons de Reportes de lotes, Empleados y Mis pedidos. |
| v0.105.56 | `fix/button-as-child` | **`Button` ahora respeta `asChild`** (antes generaba un `<a>` dentro de un `<button>`). |
| v0.105.57 | `fix/stock-unlimited-single-source` | Una sola regla de stock ilimitado (`isStockTracked`) en las pantallas y en la caja; datos de la tienda `test` corregidos. |
| v0.105.58 | `feature/product-edit-single-section` | Cada lápiz del detalle abre solo su sección del formulario, con permiso (`can_update_products`). |
| v0.105.59 | `feature/inline-edit-variant-price` | Editar el precio de una variante desde la tabla (`InlineEditField`, `updateVariantPriceAction`). |
| v0.105.60 | `fix/details-item-stuck-tooltip` | Tooltip del lápiz, lápices visibles en táctil, alineados en una columna. |
| v0.105.61 | `feature/inventory-adjust-by-quantity` | **Sumar/restar stock** desde la tabla de variantes (`adjustInventoryAction`); tabla de lotes como tarjetas en celular. |
| v0.105.62 | `refactor/product-form-stock-by-adjustment` | **Guardar el formulario de producto ya no puede mover el stock** de una variante que ya tiene. |
| v0.105.63 | `audit/data-integrity-sweep` | Solo documentos: este y el barrido de integridad. |
| (próxima) | `refactor/product-form-sends-only-changes` | **El formulario de producto manda solo lo que cambió** (`diffUpdateInput`, `keptVariantIds` en `UpdateFullProductInput`). Si llamás `updateProductAction` desde otro lado, las variantes que no mandes **se archivan** salvo que las nombres en `keptVariantIds`. Toca `edit-product-form-content`, `update-full-product.data` y `product.types`. |
| v0.105.64 | `fix/simple-product-variant-id` | **Editar el SKU de un producto simple ya no crea otra variante**: el formulario manda el `id` de la variante (antes solo el SKU, y el servidor lo tomaba por una variante nueva, archivaba la vieja y ponía todo el stock en la sucursal principal). Toca `map-product-to-form-state`, `map-form-state-to-update-input` y `update-full-product.data` (nuevo `findExistingVariant`). |

Detalle de cada una en `agent-os/refactor-log.md` (la columna de versión coincide con esta tabla).

## 3. Lo que toca tus áreas (compras, caja, stock)
### 3.1 Archivos de `features/sales` que cambiaron (sin cambio de comportamiento)
- `data/deduct-order-stock.data.ts`, `data/get-stock-availability-batch.data.ts`, `data/restock-order-inventory.data.ts`: la expresión `product.trackInventory && variant.trackInventory` pasó a `isStockTracked({ productTrackInventory, variantTrackInventory })`. **Misma regla, mismo resultado.**
- `components/pos-search-results.tsx`: una variante sin control de stock muestra "Stock ilimitado" en vez de "0 unidades".
- `components/order-card-default.tsx`, `order-card-row.tsx`: el ícono ↗ pasó al ojo (`ViewDetailsButton`).
- `features/products/actions/get-variant-by-barcode.action.ts` (lo usa la caja): usa `isStockTracked`.

### 3.2 Qué rutas escriben stock y cuáles dejan movimiento
Dejan `InventoryMovement`: venta (`deduct-order-stock`), devolución/cancelación (`restock-order-inventory`), transferencia entre sucursales, descarte y traslado al archivar sucursal, y el ajuste nuevo (`adjustInventoryAction`, tipo `MANUAL_ADJUSTMENT`).
**No** dejan movimiento: `updateInventoryAction` (pisa la cantidad; la usa Navi), el alta/aprobación de lotes (tienen su propia historia en lotes) y las cargas iniciales. **Si tu flujo de compras mueve stock, usá las que sí dejan movimiento.**

### 3.3 Cómo guarda ahora el formulario de producto
`updateFullProductData` decide el stock de cada variante con `resolveVariantStockWrite` (`features/products/utils/`): una variante que **ya tiene filas de stock las conserva**; un número tipeado solo cuenta como primera carga (variante nueva o sin filas). Antes, guardar el formulario de un producto simple juntaba todo el stock en la sucursal principal.

## 4. Datos tuyos que NO tocamos, y que probablemente quieras mirar
Variantes con `track_inventory = true`, **sin ninguna fila de stock** y sin control de vencimientos. Con la regla única se muestran "Sin stock" y la caja no las vende. Es un estado que dejó el formulario viejo (se creó "ilimitado" y quedó guardado como "controlado, 0").
- `lo-de-mauri` (5 variantes): Pelo, Platos (2 variantes), Producto fisico fase 1, Producto variantes lote fase 2c.
- `lo-de-mauri-x-cmudgtr0q000130j6bnqh2tbz` (13 variantes): Coca cola (7), Escarbadientes, Pelo, Puflito de 200 gramos, Puflito de 500 gramo, Sour Cream & Onion 2.5oz, test.
La corrección que hicimos en la tienda `test` (pasar esas variantes a "no controla inventario") está documentada, con ids y cómo revertirla, en `agent-os/audits/stock-unlimited-data-fix.md`. **Es tu decisión** si querés lo mismo en tus tiendas: si esos productos deberían llevar stock real, hay que cargarles stock en vez de marcarlos ilimitados.

## 5. Cambios en componentes globales que pueden afectar tu interfaz
- **`Button` (global)**: con `asChild` ahora el botón *es* el link (clases, `onClick`, `aria-label` sobre el `<a>`). **Trampa:** un `Button` con la propiedad `tooltip` no sirve como hijo de un disparador `asChild` (`DialogTrigger`, `PopoverTrigger`...): su raíz es el envoltorio del tooltip y el clic no abre nada. Usar `aria-label` + `title`.
- **`ListPagination` / `ListSkeleton`**: el estado de carga del paginador tiene la misma estructura que el real; el skeleton de listas crece con `grow` en vez de `min-h-[calc(100vh-280px)]`.
- **`DetailsItem`**: una fila sin `editTrigger` ya no dibuja un lápiz ni un ojo deshabilitados; el lápiz va en una casilla fija a la derecha; el tooltip del lápiz es controlado (no queda abierto sobre el diálogo).
- **Componentes nuevos globales**: `ViewDetailsButton`, `InlineEditField`. Catálogo en `agent-os/refactor-log.md` §2.
- **`__tests__/setup.ts`** expone más clases del DOM (`NodeFilter`, `SVGElement`, `InputEvent`, ...) para poder probar popovers y campos de react-aria. Si agregás tests que dependan de otra, sumala ahí.

## 6. Por qué surgió el barrido de integridad (`data-integrity-sweep-2026-11.md`)
Durante la rama del formulario descubrimos que guardar un producto simple con stock repartido en dos sucursales lo juntaba todo en la principal, sin movimiento ni historial. Una auditoría anterior (`docs/inventory-stock-write.md`) describía el servidor pero no lo que el formulario realmente manda (precargaba el total). El barrido repite la búsqueda con otro método (mirar la costura entre la interfaz y el servidor) y encontró más casos. Hay dos con impacto en cómo se arman los flujos: un formulario abierto puede pisar valores más nuevos (no había control de versión al guardar productos; **resuelto** en `refactor/product-form-sends-only-changes`: el formulario manda solo lo que cambió) y cambiar el SKU de un producto simple duplicaba la variante (**ya resuelto** en `fix/simple-product-variant-id`). Las áreas que **no** se auditaron todavía (caja, creación de pedidos en la tienda online, sucursales) son justo las tuyas: cualquier hallazgo tuyo ahí encaja en ese informe.

## 7. Para no chocar
- `agent-os/refactor-log.md`: cada rama suma una fila en el mismo lugar; ante conflicto, conservar **ambas** filas.
- `messages/es.json` y `messages/en.json`: claves nuevas en `products.stockAdjust`, `global.inlineEdit`, `store.settings.general.access`; se quitó `global.detailsItem.viewDetailTooltip`.
- Si vas a tocar stock, permisos de producto o el formulario de producto, mirá antes `agent-os/audits/data-integrity-sweep-2026-11.md` §2.
- Preguntas de producto abiertas que te afectan: si `InventoryMovement` es el libro completo de stock (§3.2) y si cargar stock inicial exige `can_manage_stock`.
