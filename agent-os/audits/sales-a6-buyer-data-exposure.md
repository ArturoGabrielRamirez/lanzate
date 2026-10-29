# A6 — Datos de compradores expuestos en la tienda online

Origen: `sales-full-audit-2026-10-28.md`, hallazgo A6 · Estado: **implementado (2026-10-29)**, falta la prueba manual.

## Resultado

- **"Mis pedidos"** (parte A): `getBuyerOrdersAction` pide sesión y usa `dbUser.id`; el esquema ya no acepta `userId`. `getBuyerOrdersData` y también `getBuyerStoreOrdersSummaryData` (el resumen del perfil, con la misma falla) filtran `channel: 'STOREFRONT'`.
- **Seguimiento** (parte B):
  - `getStorefrontOrderTrackingData(orderId, subdomain)` busca `{ id, channel: 'STOREFRONT', store: { subdomain } }`, en una sola consulta;
  - la acción recibe `subdomain`;
  - `canClaimAccount` reemplaza a `userId` y `customerEmail`;
  - los eventos se filtran con `BUYER_VISIBLE_EVENT_TYPES` y `pickBuyerEventState` (`features/storefront/utils/buyer-order-events.ts`); `getOrderEventContext` ya no lee `note`;
  - el banner lleva a `/signup?redirect=…`, con el texto nuevo en es/en.
- **Ficha** (parte C):
  - `toStorefrontVariant` (`features/storefront/utils/to-storefront-variant.ts`) y el tipo `StorefrontVariant`;
  - `getProductBySlugData` trae de `inventory` solo `quantity` y `lowStockThreshold`, y ya no trae `digitalProduct`.
- **Limpieza** (parte D): sin `'use server'` en los dos servicios.
- **Tests:**
  - 8 de integración contra la base (`buyer-data-exposure.integration.test.ts`);
  - 8 puros (`buyer-data-exposure.test.ts`);
  - 2 de sesión (`buyer-orders-action-session.test.ts`);
  - los 35 de `__tests__/features/storefront` pasan.
  - Los tests de `features/storefront/__tests__` están escritos para vitest y ningún runner del proyecto los corre. Se les actualizaron los tipos, no se corrieron.
- **`tsc`:** 0 errores. **eslint:** sin errores nuevos. Los de import y variables sin usar en `buyer-orders-integration.test.ts` y `buyer-orders-ui.test.ts` ya estaban.
- **Pruebas manuales:** `pos-manual-test-plan.md`, sección A6.

### Corrección a la decisión 3
El plan decía que la ficha no mostraba el número de unidades. **Sí lo muestra**: con varias variantes, "12 disponibles" o "Quedan 3 unidades" (`storefront.variantSelector`). Para que la pantalla quede igual, se manda **el total** (`stock: { quantity, lowStockThreshold }`), no las filas por sucursal. El costo, el código de barras y el stock por sucursal no viajan.

## Objetivo

Que la tienda online le mande al navegador **solo lo que la pantalla muestra**, y que cada dato quede dentro de su tienda y su comprador:
- "Mis pedidos" lista solo los pedidos online de quien tiene la sesión iniciada;
- el seguimiento muestra solo pedidos online de esa tienda, sin datos internos;
- la ficha de producto no manda el costo ni el stock por sucursal.

---

## Qué encontré

La auditoría marcó 4 puntos. Al revisar el código, aparecieron 3 más (los marcados **nuevo**).

### 1. "Mis pedidos" acepta cualquier `userId`
- `getBuyerOrdersAction` (`features/storefront/orders/actions/get-buyer-orders.action.ts`) **no** llama a `requireAuth`. Usa el `userId` y el `storeId` que manda el navegador.
- La usa un componente de cliente (`buyer-orders-list.tsx`, botón "Cargar más"), así que es un endpoint público.
- **En simple:** quien conozca el id de un usuario puede listar sus pedidos con montos, fechas y sucursal.

### 2. "Mis pedidos" incluye las ventas del POS (**nuevo**)
- `getBuyerOrdersData` filtra solo por `{ userId, storeId }`, sin canal.
- En una venta del POS, `userId` es **el cajero** (`create-order.data.ts:17`).
- **En simple:** si el dueño o un empleado entra a "Mis pedidos" de su propia tienda, ve todas las ventas que cobró en la caja como si fueran compras suyas. Combinado con el punto 1, cualquiera puede listar las ventas de un cajero.

### 3. El seguimiento no filtra por tienda ni canal
- `getStorefrontOrderTrackingData` busca solo por id.
- La página `s/[subdomain]/orders/[orderId]` no compara el pedido con la tienda del `subdomain`.
- **En simple:** un pedido de la tienda A se ve desde la tienda B, y también se ven las ventas del POS (no hay ningún link del POS a esta página, pero la página las muestra igual).
- El id es un cuid, difícil de adivinar. El riesgo real es que un link compartido abre más de lo que debería, no que alguien adivine ids.

### 4. El seguimiento manda `userId` y `customerEmail`
- `userId` solo se usa para saber si mostrar el banner "creá tu cuenta" (`order-tracking-client.tsx:141`).
- `customerEmail` se usa para prellenar el registro, y viaja en la URL: `/signup?email=...` (`post-checkout-banner.tsx:46`). Así, el email queda en el historial del navegador y en los logs.

### 5. El seguimiento le *muestra* al comprador las notas internas (**nuevo**, más grave que lo que decía la auditoría)
- La consulta trae todos los eventos con `message`, `from` y `to`.
- `getOrderEventContext` (`features/storefront/utils/get-order-event-context.ts:15`) muestra `note` **antes que nada**.
- Hoy se escriben estas notas en inglés en las órdenes, y el comprador las ve en su línea de tiempo:
  - "Stock notes recorded by the sale (expired units sold or lots short)." (`deduct-order-stock.data.ts:215`);
  - "Payment-method surcharge recalculated with the method actually used." (`refresh-order-surcharge.data.ts:63`);
  - "Payment captured via MercadoPago webhook after this order's store was already closed — needs manual review." (`process-mp-order-payment-webhook.service.ts:209`).
- Además viajan, aunque no se muestren:
  - los `reasonText` de cancelaciones y devoluciones que escribe el personal;
  - los montos de las devoluciones.
- **En simple:** el comprador lee mensajes técnicos en inglés pensados para el dueño. Y los textos que el personal escribe al cancelar llegan a su navegador.
- Esto importa también para lo que viene: C4 (parte F) y C3 van a sumar notas internas a las órdenes, como "pago recibido después de cancelar".

### 6. La ficha de producto manda el costo y el stock por sucursal
- `products/[slug]/page.tsx:131-160` pasa cada variante completa a `ProductAddToCartSection`, un componente de cliente. Así quedan en el HTML:
  - `cost`;
  - `barcode`;
  - todas las filas de `inventory`: sucursal, cantidad y umbral.
- Lo que la pantalla usa de verdad:
  - `id`, `productId`, `sku`, `price`, `activeEventPrice`, `activeEventName` y `attributeValues`;
  - del inventario, solo **la suma** y el umbral, para "Hay stock", "Últimas unidades" o "Sin stock" (`storefront-variant-selector.tsx:122-130`).

### 7. Detalles menores (**nuevo**)
- `getProductBySlugData` trae `digitalProduct` completo, con `downloadUrl`. Hoy no llega al navegador (nadie lo pasa a un componente de cliente), pero sobra.
- `create-storefront-order.service.ts` y `create-mercadopago-order-checkout.service.ts` tienen `'use server'`.
  - Hoy no son públicos: Next.js solo publica las acciones que importa un componente de cliente, y estos los llama solo el servidor.
  - Pero `createStorefrontOrderService(userId, input)` recibe el comprador como parámetro. Si algún día un componente de cliente lo importa, cualquiera podría crear pedidos a nombre de otro usuario.

### Lo que ya está bien
- `get-variant-availability`, `get-storefront-branches` y `get-storefront-payment-methods` son públicas a propósito: disponible de una variante, sucursales y datos para transferir.
- Las demás acciones que escriben (crear pedido, link de pago) sí piden sesión, o son la compra de invitado.
- La grilla de la tienda no manda costos: arma sus datos con `mapping.ts`.

---

## Decisiones (aprobadas 2026-10-29; ver la corrección de la 3 en "Resultado")

1. **Email del comprador en el seguimiento.** Propuesta: **no mandarlo más**. El banner diría "Creá una cuenta con el mismo email que usaste en la compra y vas a ver este pedido en Mis pedidos", sin prellenar el email.
   - Esto ya funciona: "Mis pedidos" ofrece reclamar los pedidos con el mismo email (`StorefrontClaimOrdersPanel`).
   - La alternativa es mandar el email solo cuando el pedido no tiene cuenta, y prellenarlo sin ponerlo en la URL. Es más trabajo, para ahorrarle al comprador escribir su email.
2. **Qué eventos ve el comprador.** Propuesta: solo los que ya tienen texto propio en la tienda:
   - `CREATED`, `STATUS_CHANGED`, `PAYMENT_UPDATED`, `PAYMENT_METHOD_CHANGED`, `FULFILLMENT_UPDATED`, `CANCELLED` y `REFUNDED`;
   - sin `NOTE_ADDED`;
   - sin ningún texto libre: la línea de tiempo arma su texto a partir del tipo y del cambio de estado.

   Si en el futuro hace falta un mensaje para el comprador, se agrega un tipo de nota pública aparte.
3. **Stock en la ficha.** Propuesta: el servidor manda solo el estado por variante (`available`, `low` u `out`), sin cantidades.
   - La alternativa es mandar el número total, si querés mostrar "Quedan 3".
   - Hoy la pantalla no muestra el número.

---

## Qué se hace

### A. "Mis pedidos"
- **`getBuyerOrdersAction`:**
  - llama a `requireAuth` y usa el `dbUser.id` de la sesión;
  - el esquema deja de aceptar `userId`.
- **`BuyerOrdersContainer` y `BuyerOrdersList`:** dejan de recibir y mandar `userId`. La página ya resuelve el usuario y solo lo usa para lo suyo.
- **`getBuyerOrdersData`:** filtra `channel: 'STOREFRONT'`.
- El reclamo de pedidos de invitado (`claim-anonymous-orders-by-email.data.ts`) escribe `userId` en los pedidos sin cuenta con el email de la sesión. Las ventas del POS nunca tienen `userId` vacío, así que el reclamo solo toca pedidos online. Con el filtro de canal sigue funcionando.

### B. Seguimiento
- **`getStorefrontOrderTrackingData(orderId, storeId)`:** busca `{ id, storeId, channel: 'STOREFRONT' }`. Si no coincide, devuelve "no encontrado", igual que un id inexistente.
- **`getStorefrontOrderTrackingAction({ orderId, subdomain })`:** resuelve la tienda por `subdomain`, del lado del servidor. La llaman la página y el sondeo cada 30 s de `order-tracking-client.tsx`, y los dos ya tienen el `subdomain`.
- **`OrderTrackingData`:**
  - sale `userId` y entra `canClaimAccount: boolean` (pedido sin cuenta y con email);
  - sale `customerEmail` (decisión 1).
- **Eventos (decisión 2):**
  - se filtran por tipo en la consulta (`where: { type: { in: [...] } }`);
  - se manda `{ id, eventType, createdAt, from, to }`, sin `message`;
  - de `from` y `to` se copian solo las claves que lee `getOrderEventContext`: `lifecycleStatus`, `paymentStatus`, `fulfillmentStatus`, `subStatus` y `method`.
  - `getOrderEventContext` deja de leer `note`.
- **`PostCheckoutBanner`:** recibe `canClaimAccount`, y el link al registro va sin `email` en la URL.
- El resumen del pedido (líneas, totales, pagos y datos para transferir) no cambia. Ya sale de `buildReceiptLines` y solo resuelve nombres de campaña.

### C. Ficha de producto
- **Nuevo `toStorefrontVariant`**, del lado del servidor, en la página. Arma por variante solo lo que usa la pantalla:
  - `id`, `productId`, `sku`, `price`, `activeEventPrice`, `activeEventName` y `attributeValues`;
  - `stockStatus: 'available' | 'low' | 'out'`, calculado con la misma regla que hoy está en `storefront-variant-selector.tsx`: suma de las sucursales y umbral de la primera fila.
- **El tipo que reciben** `ProductAddToCartSection` y `StorefrontVariantSelector` pasa a ser ese, más chico que `VariantWithRelations`. `StorefrontVariantSelector` lee `stockStatus` en vez de sumar `inventory`.
- **`getProductBySlugData`:** deja de traer `digitalProduct` (nadie lo usa en la ficha) y trae de `inventory` solo `quantity` y `lowStockThreshold`.
- **Fuera de este punto:** el estado de stock sigue saliendo del stock crudo, sin restar reservas ni lotes vencidos. Lo arregla C4, parte H5 (M25). Con este cambio queda un solo lugar del servidor donde enchufar ese cálculo.

### D. Limpieza
- **Sacar `'use server'** de `create-storefront-order.service.ts` y `create-mercadopago-order-checkout.service.ts`. Son servicios y solo los llaman acciones que ya piden sesión.

### Sobre la regla de "no tocar la tienda pública"
`agent-os/refactor-log.md` excluye `features/storefront` y `app/[locale]/s/` del refactor **de estilo**. Este punto no cambia ningún estilo, solo qué datos viajan, y en dos textos (banner y línea de tiempo). Ya hubo un antecedente: `fix/storefront-fake-reviews` sacó la exposición de emails de las reseñas.

---

## Tests

- **"Mis pedidos"** (`buyer-orders-actions.test.ts`, `buyer-orders-integration.test.ts`):
  - sin sesión da error;
  - con sesión, ignora un `userId` ajeno;
  - una venta del POS cobrada por ese usuario no aparece.
- **Seguimiento** (integración contra la base):
  - un pedido de otra tienda da "no encontrado";
  - una venta del POS da "no encontrado";
  - la respuesta no trae `userId`, `customerEmail` ni eventos `NOTE_ADDED`;
  - `from` y `to` solo traen las claves permitidas;
  - `canClaimAccount` es `true` para un pedido de invitado con email y `false` para uno con cuenta.
- **`getOrderEventContext`:** con un `note` presente, no lo muestra.
- **Ficha** (`toStorefrontVariant`, test puro):
  - no trae `cost`, `barcode` ni `inventory`;
  - `stockStatus` da lo mismo que la regla de hoy en los casos sin stock, últimas unidades y hay stock.
- **Pruebas manuales:** se suman a `agent-os/audits/pos-manual-test-plan.md` al terminar, con una revisión del HTML de la ficha para buscar "cost".
