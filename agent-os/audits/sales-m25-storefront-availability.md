# M25 — Un solo "disponible" en la tienda online (grilla, ficha y checkout)

**Estado: implementado 2026-10-30.** QA manual pendiente. Falta instalar el pg_cron `revalidate-campaigns` (`docs/webhooks-and-crons.md` §3).

Auditoría: `sales-full-audit-2026-10-28.md`, M25. Ya estaba planeado como parte 5 de `pos-pending-reservation-expiry.md` (`withSellableStock`) y diferido en el bloque 3 (decisión 7) y en A6. **No se implementó:** `withSellableStock` no existe. Este plan también cubre M28 (caché de 1 h), por decisión del 2026-10-30.

---

## Estado en código (2026-10-30)

Hoy la tienda calcula el stock de **cuatro** maneras distintas:

| Lugar | Archivo | Qué calcula | Problema |
|---|---|---|---|
| Grilla (inicio y `/products`): cartel "Sin stock" | `features/storefront/utils/mapping.ts:22-56` (`computeIsOutOfStock`, `computeIsVariantOutOfStock`) | Stock crudo sumado de las sucursales **activas** | No resta reservas, lotes en reclamo ni vencidos |
| Ficha: línea "En stock (N unidades) / Solo quedan N / Sin stock" | `features/storefront/utils/to-storefront-variant.ts:18-24` → `storefront-variant-selector.tsx:121-185` | Stock crudo sumado de **todas** las sucursales, **incluidas las archivadas** (`get-product-by-slug.data.ts:72` no filtra) | Igual que la grilla, y además cuenta sucursales archivadas |
| Ficha: botón "Agregar al carrito" | `add-to-cart-button.tsx:39-63` → `getVariantAvailabilityAction` con el `branchId` de `getStoreMainBranchData` | Vendible (`computeSellableStock`) **solo en la sucursal principal** | Si la principal no tiene y otra sí, no deja comprar |
| Checkout: selector de sucursal | `get-storefront-branches.data.ts:31-37` | Vendible **por sucursal**, cada una | Es la regla correcta |

**De paso:** `getVariantAvailabilityAction` es pública y acepta cualquier `branchId` sin verificar que sea de la tienda del producto. Se puede consultar el stock de cualquier sucursal de cualquier tienda.

**Caché:** las tres páginas de la tienda (`/s/[subdomain]`, `/products`, `/products/[slug]`) tienen `revalidate = 3600`. Ninguna acción que mueve stock o cambia campañas le avisa a la tienda: solo lo hacen el cambio de tema (`activate-store-theme.action.ts`) y el borrado de tienda.

**Un pedido sale de una sola sucursal.** `create-order-transaction.service.ts:205` elige un `stockBranchId` para todo el pedido y ahí valida, aparta y descuenta. `Order` tiene un único `branchId`. Repartir un pedido entre sucursales no existe hoy (sería un proyecto aparte: reservas y descuento repartidos, transferencia o doble envío, devoluciones por sucursal, checkout y vista del pedido).

---

## Decisiones tomadas (2026-10-30)

1. **Lo que se muestra es la suma; el carrito tiene tope en el máximo de una sucursal.**
   - **Total visible** = suma del vendible de las sucursales activas que ofrecen retiro o envío.
   - **Tope por pedido** = el mayor vendible de una de esas sucursales. Es lo que el checkout después acepta, porque el pedido sale de una sola.
   - Para "hay / sin stock" las dos dan lo mismo (total > 0 ⇔ tope > 0).
2. **Se sigue mostrando el número** ("Solo quedan 3 unidades"), con el total. Cuando el total es mayor que el tope, se aclara cuánto se puede llevar en un pedido (ver C).
3. **Caché:** el stock se pide en vivo desde el navegador (grilla y ficha), la página sigue cacheada. Los cambios de campaña le avisan a la tienda que se regenere (ver F).
4. **Toda sucursal ofrece al menos retiro o envío** (decidido 2026-10-30), y el interruptor de retiro deja de afectar la venta de mostrador del POS (ver G). Con eso no existen sucursales "sin nada"; igual, A y el checkout ignoran por las dudas una sucursal que llegue así.
   - Revisado 2026-10-30: hoy **se puede** tener una sucursal así. En la base, `supportsPickup` es `true` y `supportsDelivery` es `false` por defecto; en los formularios de alta de tienda y de sucursal los dos arrancan en `true`. Pero `branchFulfillmentSchema` (`features/stores/schemas/branch.schema.ts:46`) no exige ninguno, así que se pueden apagar los dos al crear o editar. En la base de dev ninguna sucursal activa está así (4 con solo retiro, 4 con los dos).
   - Además, una sucursal sin retiro **no puede vender en el mostrador del POS**: la venta de mostrador es `PICKUP` (`create-order-transaction.service.ts:130`) y se rechaza si la sucursal no admite retiro (línea 182). Es un hallazgo aparte.

Vendible = `computeSellableStock` (stock − reservas vigentes − lotes en reclamo/revisión − vencidos). Variante o producto sin control de stock → ilimitado (no se muestra número ni tope).

---

## Cambios

### A. Un dato de servidor, en lote
**Nuevo `getStorefrontAvailabilityData(variantIds, storeId)`** en `features/storefront/orders/data/`:
- Sucursales activas de la tienda (`deletedAt: null`, con `supportsPickup || supportsDelivery`).
- En pocas consultas, para todas las variantes y sucursales a la vez:
  - `variantInventory` por `variantId IN … AND branchId IN …`;
  - reservas vigentes `GROUP BY variant_id, branch_id` con `LIVE_RESERVATION_SQL` (igual que `getStockAvailabilityBatchData`);
  - lotes: generalizar `getUnsellableBatchQuantitiesData` para aceptar varias sucursales y devolver por `variantId:branchId`, solo para productos con `tracksExpiry`.
- Descarta los `variantIds` que no sean de esa tienda.
- Devuelve por variante:
  ```ts
  { tracked: false } | { tracked: true; total: number; maxPerOrder: number; lowStockThreshold: number }
  ```
  - `total` = suma del vendible por sucursal; `maxPerOrder` = el mayor.
  - `lowStockThreshold`: el mayor de las sucursales contadas (criterio conservador; hoy se toma "la primera fila", que es arbitrario).

Reutiliza `computeSellableStock` y `LIVE_RESERVATION_SQL`. No toca `computeAvailableQuantity` (la validación con lock del pedido queda igual).

### B. Una acción pública, en vivo
**`getStorefrontAvailabilityAction({ subdomain, variantIds })`** reemplaza a `getVariantAvailabilityAction`:
- Resuelve la tienda por `subdomain` en el servidor; nunca recibe `branchId`. Cierra el agujero de consultar cualquier sucursal.
- Límite de `variantIds` por llamada (el tamaño de página de la grilla, `STOREFRONT_PAGE_SIZE` × variantes; fijar un máximo razonable en el esquema Yup).
- Devuelve el mapa de A, sin datos por sucursal.

### C. Ficha
- **En el servidor** (render cacheado): la página llama a A y `toStorefrontVariant` recibe `{ total, maxPerOrder, lowStockThreshold }` (o ilimitado) en vez de `inventory`. Es el valor inicial, para que no parpadee.
- **En el navegador:** `ProductAddToCartSection` llama a B **una vez** con todas las variantes del producto al montar, y reemplaza el valor inicial. La línea de stock y el botón leen de ese mismo dato.
- **Línea de stock** (`storefront-variant-selector.tsx`): usa `total`.
  - `total <= lowStockThreshold` → "Solo quedan {total} unidades"; si no → "En stock ({total} unidades disponibles)"; `0` → "Sin stock".
  - Si `maxPerOrder < total`: segunda línea chica, por ejemplo "Podés llevar hasta {maxPerOrder} por pedido". Texto nuevo en `messages/*.json`.
- **Botón "Agregar al carrito"** (`add-to-cart-button.tsx`): tope = `maxPerOrder`.
  - Deshabilitado con "máximo en el carrito" cuando `cantidad en carrito + 1 > maxPerOrder`.
  - Deja de recibir `branchId`. La página deja de llamar a `getStoreMainBranchData` (borrar si no tiene otros usos).
- `getProductBySlugData` deja de traer `inventory` si no tiene otros usos.

### D. Grilla
- **En el servidor:** `withSellableStock(products, storeId)`, al lado de `withEventPrices`, llama a A y completa `isOutOfStock` por variante y por producto. Callers: `app/[locale]/s/[subdomain]/products/page.tsx:111` y `featured-products-section.tsx:57`.
- `computeIsOutOfStock` / `computeIsVariantOutOfStock` reciben el mapa de A en vez de leer `inventory`. Las reglas de `trackInventory` se mantienen.
- **En el navegador:** un hook `useLiveStorefrontStock(variantIds)` en el contenedor de la grilla llama a B **una vez por página** y actualiza el cartel "Sin stock" de las tarjetas. La grilla no muestra número, solo el cartel.

### E. Carrito y checkout
- **Carrito:** al cambiar la cantidad de un ítem, el tope es `maxPerOrder` (si hoy el carrito no consulta stock, alcanza con el tope del botón; revisar `cart-context` y el cajón del carrito al implementar).
- **Checkout:** misma regla por sucursal que hoy. Solo filtra las sucursales sin retiro ni envío (decisión 4).

### F. Caché de precios y campañas (M28)
**Antes de escribir, leer la guía de caché de Next 16** en `node_modules/next/dist/docs/` (`revalidatePath` / `revalidateTag` / `updateTag` pueden haber cambiado).
- **Cambios hechos a mano:** `create-`, `update-`, `pause-`, `resume-` y `archive-sale-event.action.ts` regeneran las páginas de la tienda (`/s/[subdomain]` como layout, que cubre inicio, `/products` y fichas). Igual para lo que cambia precios o productos visibles: `update-product`, `update-variant`, `bulk-update-products`, `create-product`, `delete-product`.
- **Campañas que empiezan o terminan solas por fecha:** nueva ruta `/api/storefront/revalidate-campaigns`, protegida con `isAuthorizedCronRequest`, que busca campañas cuyo inicio o fin cayó desde la última corrida y regenera esas tiendas. Se programa con pg_cron cada 10 min, igual que `expire-reservations` (`docs/webhooks-and-crons.md` §3). Agregarla a ese documento.
- **Respaldo:** bajar `revalidate` de las tres páginas de 3600 a 600, por si pg_cron no está instalado (hoy no lo está en el proyecto conectado).
- El stock ya no depende de la caché (C y D).

### G. Sucursal con al menos una opción, y el mostrador del POS aparte
**Qué significa cada interruptor después del cambio:**
- **Retiro:** el comprador online (o el POS, para otra sucursal) puede elegir retirar ahí.
- **Envío:** se pueden despachar pedidos desde ahí.
- **Vender en el mostrador del POS** de la propia sucursal funciona siempre, con cualquiera de los dos.

**Validación:**
- `branchFulfillmentSchema` (`features/stores/schemas/branch.schema.ts:46`): `.test()` que exija `supportsPickup || supportsDelivery`, con clave de mensaje nueva en `BRANCH_VALIDATION_KEYS` y texto en `messages/*.json`.
- Lo valida el servidor también: `update-branch` y `create-branch` (y la sucursal de `create-store`) pasan por el esquema; verificar que la acción de editar sucursal lo use y no solo el formulario.
- Formularios (`inventory-step.tsx`, `store-fulfillment-step.tsx`): al apagar uno, el otro no se puede apagar (interruptor deshabilitado con una línea de ayuda), además del error del esquema.
- Datos existentes: en dev no hay sucursales con los dos apagados. Antes de desplegar, correr la misma consulta en producción (`select … where not supports_pickup and not supports_delivery and deleted_at is null`); si aparece alguna, prender retiro.

**Mostrador del POS:**
- **Servidor** (`create-order-transaction.service.ts:182`): el chequeo de `supportsPickup` aplica solo a pedidos online. En el POS, un `PICKUP` en la propia sucursal es la venta de mostrador y se acepta siempre. El retiro en **otra** sucursal ya exige `supportsPickup` por `findPickupBranchData`.
- **Pantalla** (`resolve-branch-fulfillment-options.ts`): en el POS, `PICKUP` en la sucursal actual queda siempre permitido; `isBlocked` deja de poder ser `true`. Lo usan `pos-page-content.tsx`, `pos-checkout-footer.tsx`, `pos-checkout-form-content.tsx` y `modality-item.tsx`. La lista de sucursales para "retirar en otra" (`branch-item.tsx:38`) sigue filtrando por `supportsPickup`.
- **Textos:** el interruptor del formulario pasa a decir algo como "Retiro de pedidos en esta sucursal", para que no se lea como "vender en el local".

---

## Tests

- **`getStorefrontAvailabilityData`** (integración, DB real — usar el helper try/catch, no `expect().rejects`):
  - stock solo en sucursal no principal → `total` y `maxPerOrder` > 0;
  - Local 1 con 2 y Local 2 con 1 → `total` 3, `maxPerOrder` 2;
  - reserva vigente resta, vencida no;
  - lote vencido y lote en reclamo restan (producto con `tracksExpiry`);
  - sucursal archivada y sucursal sin retiro ni envío no cuentan;
  - variante sin control de stock → `tracked: false`;
  - un `variantId` de otra tienda no aparece.
- **`mapping.test.ts`:** reescribir los casos de `computeIsOutOfStock` sobre el mapa; mantener los de `trackInventory`.
- **`buyer-data-exposure.test.ts`:** `toStorefrontVariant` con el nuevo input; sigue sin exponer costo, código de barras ni stock por sucursal.
- **`server-actions.test.ts`:** la acción nueva resuelve por `subdomain` y no acepta `branchId`.
- **Botón y línea** (componentes): con `total` 3 y `maxPerOrder` 2, muestra "Solo quedan 3", la aclaración de "hasta 2 por pedido", y no deja agregar un tercero.
- **Ruta de campañas:** sin secreto → 401; con una campaña que empezó en la ventana → regenera esa tienda y no otras.
- **`branchFulfillmentSchema`:** los dos en `false` → error; cualquiera en `true` → válido.
- **`resolveBranchFulfillmentOptions`:** sucursal con retiro apagado y envío prendido → `PICKUP` sigue permitido en el POS; nunca `isBlocked`.
- **Venta POS** (`create-order-transaction`): mostrador en sucursal sin retiro → se crea; pedido online con retiro en esa sucursal → `FULFILLMENT_TYPE_INVALID`.

## QA manual

1. Producto con stock solo en el Local 2 → grilla sin cartel, ficha con el número, botón habilitado, checkout ofrece solo el Local 2.
2. Local 1 con 2, Local 2 con 1 → ficha "Solo quedan 3 unidades" + "Podés llevar hasta 2 por pedido"; se pueden agregar 2, no 3; el checkout acepta el pedido de 2.
3. Con la ficha abierta, vender desde el POS hasta dejar 0 → al recargar (sin esperar la hora) la ficha y la grilla dicen "Sin stock".
4. Reservar todo el stock con un pedido online sin pagar → "Sin stock" en grilla, ficha y botón.
5. Producto con vencimiento y todo el stock vencido → igual que 4.
6. Archivar la única sucursal con stock → "Sin stock" en todos lados.
7. Pausar una campaña desde el panel → la tienda deja de mostrar el precio de campaña al recargar.
8. Editar una sucursal e intentar apagar retiro y envío → no deja. Dejar solo envío → se guarda.
9. En esa sucursal (solo envío), vender en el mostrador del POS → la venta sale. En la tienda online, esa sucursal no aparece para retirar.
10. Campaña que empieza en 10 minutos → con pg_cron instalado, se ve sola en ≤ 10 min; sin pg_cron, en ≤ 10 min por el respaldo de `revalidate`.

## Fuera de este punto
- Pedidos repartidos entre sucursales (lo que permitiría usar la suma también como tope).
- ✅ El "disponible" del panel del comerciante (`totalStock` sumaba sucursales archivadas): resuelto el 2026-11-04 en `sales-m25-admin-stock-closed-branches.md`.
