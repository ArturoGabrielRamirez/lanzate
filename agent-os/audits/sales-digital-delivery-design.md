# Entrega de productos digitales — el servidor decide, no el comprador

**Estado: diseño decidido (2026-11-08), sin plan técnico ni implementación.**

Origen: la conversación al cerrar el bajo "el esquema de compra con sesión es más flojo que el de invitado" (`sales-full-audit-2026-10-28.md`, sección de bajos; plan en [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md)). Ese bajo sacó `DIGITAL` de lo que el comprador puede mandar (implementado el 2026-11-08). Este documento es lo que viene después: que la entrega digital exista de verdad, decidida por el servidor.

> Antes de planificar, volvé a leer los archivos citados: otras sesiones trabajan en este mismo checkout y los números de línea se mueven.

## El problema hoy (verificado 2026-11-08)

- **Los productos digitales se venden en la tienda y en el POS.** No hay ningún filtro por `Product.isDigital` (`prisma/schema.prisma`, modelo `Product`): ni el catálogo, ni el carrito, ni la búsqueda del POS lo miran. Solo se usa para guardar `OrderItem.isDigitalSnapshot` (`features/sales/data/create-order-items.data.ts`) y en `get-order-refund-lines.ts`.
- **La forma de entrega es una sola por pedido y la elige la pantalla.** El checkout de la tienda solo ofrece retiro o envío (`features/storefront/components/checkout-branch-section.tsx`, `checkout-form.tsx`). El POS también: `posOrderSchema` solo acepta `PICKUP`/`DELIVERY`.
- **Resultado:** un e-book comprado en la tienda o en el POS queda en una entrega de retiro o de envío, como si fuera físico. Nunca entra en el flujo digital.
- **Lo único que creaba una entrega `DIGITAL`** era el esquema de compra con sesión (`create-storefront-order.schema.ts`), que la aceptaba si el comprador la mandaba a mano. El bajo de arriba la sacó (2026-11-08).
- **El link de descarga no se muestra en ningún lado.** `getDownloadUrlService` (`features/products/services/get-download-url.service.ts`, con su acción `get-download-url.action.ts`) existe y desde D9 exige `digitalStatus` `AVAILABLE`/`DELIVERED`, pero no la llama ninguna pantalla. Tampoco hay email con el link.

## Decisión (2026-11-08)

**El comprador nunca elige "digital". El servidor mira qué productos del carrito son digitales (`Product.isDigital`) y arma las entregas solo.**

| Carrito | ¿La pantalla pregunta retiro/envío? | Qué arma el servidor |
|---|---|---|
| Solo físicos | Sí | Una entrega de retiro o envío, como hoy |
| Solo digitales | **No.** Se saltea el paso de entrega (sin sucursal de retiro, sin dirección) | Todo el pedido en una entrega `DIGITAL` |
| Físicos + uno o más digitales | Sí, y aplica **solo a los físicos** | Dos entregas: retiro/envío con los físicos, y una `DIGITAL` con los digitales |

- Vale para **la tienda (con sesión e invitado) y el POS**.
- **El link de cada producto digital** queda disponible en el **perfil del comprador** (sus pedidos, en `app/[locale]/s/[subdomain]/my-orders/` o `profile/`) y además **se manda por email**.
- La entrega digital sigue los pasos que ya tiene en el panel: "Hacer disponible" (`PENDING → AVAILABLE`, terminal, con la regla de D9 sobre cobrar antes) y "Revocar acceso" (`revoke-digital-access.service.ts`). El link solo funciona con `digitalStatus` `AVAILABLE`/`DELIVERED` (ya lo exige `getDownloadUrlService`).

## Lo que ya existe y sirve de base

- **Partir un pedido en varias entregas:** `createOrderFulfillmentsData` (`features/sales/data/create-order-fulfillments.data.ts`) con `useMixedFulfillment` + `fulfillmentGroup` por línea (`order-creation.schema.ts`, `order-creation.types.ts`), y `createOrderItemsData` asigna cada línea a su entrega.
  - ⚠️ **Hoy todas las entregas de un pedido mixto se crean con el mismo `type`** (el `baseData` usa el `fulfillmentType` del pedido para cada grupo). Para el caso mixto hay que poder crear un grupo `DIGITAL` (con `digitalStatus: 'PENDING'`, sin dirección ni sucursal de retiro) junto a uno de retiro/envío.
- **Estado inicial de la entrega digital:** `resolve-fulfillment-state.ts` ya tiene la rama `DIGITAL` (pagado → `PENDING`, no se entrega al cobrar).
- **Cierre del pedido:** `maybe-complete-order-lifecycle.data.ts` ya sabe que un digital revocado/vencido no bloquea un pedido mixto (M29).
- **Datos del archivo:** modelo `DigitalProduct` (`downloadUrl`, `fileName`, `downloadLimit`, `expirationDate`, `downloadCount`) y los campos `downloadUrl`/`downloadLimit`/`downloadCount`/`expiresAt` en `OrderFulfillment`.
- **Emails de pedido:** las acciones de la tienda ya mandan `ORDER_RECEIVED` (`create-storefront-order.action.ts`, `create-guest-storefront-order.action.ts`).

## Preguntas abiertas (para el plan técnico)

1. **Invitado:** no tiene perfil. ¿El link le llega solo por email? ¿Con un link firmado o con el número de pedido + email?
2. **Cuándo se manda el email del link:** ¿al pasar a `AVAILABLE` ("Hacer disponible")? ¿O se libera solo al cobrarse un pedido 100 % digital, sin que nadie toque el panel?
3. **Sucursal y stock de los digitales:** ¿la entrega `DIGITAL` usa `Order.branchId`? ¿Los digitales controlan stock o siempre son ilimitados? Revisar el chequeo de sucursal en `create-order-transaction.service.ts` (`supportsDelivery`/`supportsPickup`): un pedido solo digital no debería exigir ninguno.
4. **Envío:** en un pedido mixto con envío, el costo de envío sale solo de los físicos. En un pedido solo digital, envío 0 (`create-storefront-order.data.ts` ya devuelve 0 para lo que no es `DELIVERY`).
5. **Promos o reglas por forma de entrega** (si las hay): revisar que no se rompan con un pedido sin retiro/envío.
6. **Pedidos viejos:** los digitales ya vendidos quedaron en entregas de retiro/envío. ¿Se dejan así o se migran?

## Fuera de alcance de este documento

- Cerrar el bajo del esquema con sesión: lo hace [`sales-bajo-signed-in-checkout-schema.md`](sales-bajo-signed-in-checkout-schema.md).
- El bajo de la sesión vencida en el checkout (pasar a invitado): es aparte.
