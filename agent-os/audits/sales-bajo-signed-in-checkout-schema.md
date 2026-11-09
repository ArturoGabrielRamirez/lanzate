# Bajo (Tienda): comprar con sesión valida menos que comprar como invitado

**Estado: implementado (2026-11-08).** Decisiones confirmadas por el usuario el 2026-11-08: las dos (a) — sacar `DIGITAL` de lo que manda el comprador, y nombre y email obligatorios con un solo esquema para las dos puertas. Lo que sigue es el plan (revisado contra el código en `a7879345a`); al final, "Lo que cambió al implementar".

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Tienda". La línea dice: *"El esquema de compra con sesión es más flojo que el de invitado: acepta "digital" para productos físicos."* Verificado el 2026-10-31 (`create-storefront-order.schema.ts:16` acepta `DIGITAL` y la dirección como objeto libre). También aparece como "⏳ Bajo" en `flujo-de-compra.html` (nodo `s_session`, línea ~544).

Relacionados (no se cambian sus decisiones):
- `sales-bajo-order-limits.md` (✅): puso los mismos topes (99 por línea, 50 líneas) en los dos esquemas de la tienda. Este plan los conserva.
- `sales-bajo-client-reference-uuid.md` (✅): los dos esquemas exigen `clientReferenceId` UUID. Se conserva.
- `sales-d9-digital-unpaid-handover.md` (✅): cita que `create-storefront-order.schema.ts` acepta `DIGITAL` "en el checkout real" como prueba de que la venta de digitales existe. Después de este bajo esa frase deja de ser cierta: ver "Documentación".
- `sales-bajo-checkout-unused-settings.md` (plan de otra sesión, sin implementar): conecta `allowGuestCheckout` en la acción de invitado y en el servicio. No toca los esquemas; este bajo no toca la acción ni el servicio. Lo lista en "Fuera de alcance".
- Bajo siguiente, "Una sesión vencida en el checkout no pasa al modo invitado" (misma sección, se hace después de este): ver "Cruce con el bajo siguiente".

> **Para quien implemente:** antes de tocar nada, volvé a leer los dos esquemas, las dos acciones, `create-storefront-order.types.ts`, `map-storefront-order-input.ts` y `checkout-form.tsx`. Otra sesión puede haberlos cambiado desde el 2026-11-08 (en particular la del bajo "monto máximo y compra de invitado", que trabaja sobre la acción de invitado).

---

## El problema, en simple

La tienda tiene dos puertas para crear un pedido, y la pantalla manda exactamente lo mismo a las dos (`checkout-form.tsx:75`, `submitOrder`):

| Campo | Invitado (`checkout-guest-order.schema.ts`) | Con sesión (`create-storefront-order.schema.ts`) |
|---|---|---|
| Tipo de entrega | `PICKUP` o `DELIVERY` (`:51-54`) | `PICKUP`, `DELIVERY` **o `DIGITAL`** (`:20`) |
| Dirección de envío | objeto validado: calle, número, ciudad, provincia y código postal obligatorios, todos con largo máximo (`:34-44`, `:55-59`) | `yup.mixed<Record<string, unknown>>()` (`:21`): cualquier cosa que no sea `null`. `{}` pasa |
| Campos desconocidos dentro de la dirección | se descartan (`stripUnknown` entra en el objeto) | se guardan tal cual en `OrderFulfillment.address` (JSON) |
| Nombre y email | obligatorios (`:68-69`) | opcionales (`:37-38`) |

La pantalla nunca manda `DIGITAL` (`buildFulfillmentInput`, `checkout-form.tsx:49-67`, solo arma `PICKUP` o `DELIVERY`) y siempre manda la dirección completa (la valida `checkout-ui.schema.ts`). Así que un comprador real no ve diferencia. La diferencia está en una llamada armada a mano a `createStorefrontOrderAction` por alguien con cuenta:

1. **`DIGITAL` con productos físicos.** El servidor crea un pedido con una entrega `DIGITAL` (`create-order-fulfillments.data.ts:67`) para productos que hay que retirar o mandar. Además se saltea los controles de la sucursal: `create-order-transaction.service.ts:183` y `:190` solo miran `supportsDelivery` y `supportsPickup` para `DELIVERY` y `PICKUP`, así que una sucursal que no hace ni retiro ni envío recibe el pedido igual. El stock queda reservado como cualquier pedido online. En el panel, el pedido muestra "Hacer disponible" (`fulfillment-action-buttons.tsx`), que lo cierra como entregado sin que nadie haya retirado nada.
2. **Envío sin dirección real.** `{ type: 'DELIVERY', address: {} }` pasa. El pedido queda como envío con una dirección vacía (`fulfillment-card.tsx:171` muestra el renglón en blanco). También pasan valores de cualquier tipo y campos extra, que se guardan en la base.

No hay daño de plata (el precio y el envío los calcula el servidor; `DIGITAL` y `PICKUP` cobran envío 0 igual, `compute-order-totals.ts:87`), pero el pedido queda mal armado y el control de la sucursal se saltea.

## Decisiones (confirmadas el 2026-11-08: 1(a) y 2(a))

> **Ojo con la palabra "digital":** los productos digitales **sí se venden**, en la tienda y en el POS (no hay ningún filtro por `Product.isDigital`). Lo que no existe es una entrega `DIGITAL` armada por una pantalla: un producto digital comprado hoy termina en una entrega de retiro o de envío. Lo que se decidió para después (el servidor arma la entrega digital solo, el comprador nunca la elige) está en [`sales-digital-delivery-design.md`](sales-digital-delivery-design.md).

**1. ¿Qué pasa con `DIGITAL` en la compra con sesión?**
- **(a) Sacarlo, igual que en invitado (recomendado).** Ninguna pantalla crea una entrega `DIGITAL`: la tienda solo ofrece retiro o envío, y el POS tampoco la acepta (`PosFulfillmentType = 'PICKUP' | 'DELIVERY'`, `order-creation.types.ts:27`). Los productos digitales se venden igual y caen en retiro o envío. La entrega digital de verdad la decide el servidor, no el comprador ([`sales-digital-delivery-design.md`](sales-digital-delivery-design.md)).
- **(b) Aceptarlo solo si todos los productos del pedido son digitales.** Es un control nuevo en el servidor (leer `isDigital` de cada producto en `resolveOrderLinesData` o en el servicio) para un camino que ninguna pantalla usa hoy. Agrega código sin uso.

**2. ¿Nombre y email pasan a ser obligatorios también con sesión?**
- **(a) Sí, el mismo esquema para los dos (recomendado).** La pantalla siempre los manda (`checkout-ui.schema.ts:4-5` los exige), así que ningún comprador real ve un cambio, y con sesión el pedido nunca queda sin nombre. Las dos puertas quedan con exactamente las mismas reglas, que es lo que pide el bajo, y el bajo siguiente se vuelve más simple (ver abajo).
- **(b) No, dejarlos opcionales.** El bajo solo habla de la entrega y la dirección; la cuenta ya identifica al comprador (`Order.customerId`). Las dos puertas comparten todo menos esos dos campos.

## Auditoría contra el código

| La auditoría dice | El código hoy | ¿Sigue? |
|---|---|---|
| `create-storefront-order.schema.ts:16` acepta `DIGITAL` | Ahora en `:20` (`oneOf(['DELIVERY', 'PICKUP', 'DIGITAL'])`); se movió por el tope de líneas | Sí |
| ... y la dirección como objeto libre | `:21`, `yup.mixed<Record<string, unknown>>().optional()`; el `.test` de `:25-29` solo pide que no sea `null` en `DELIVERY` | Sí |
| El de invitado exige retiro o envío | `checkout-guest-order.schema.ts:51-54` | Sí |
| ... con la dirección validada | `checkoutDeliveryAddressSchema`, `:34-44`, exigido en `DELIVERY` (`:55-59`) | Sí |

### Todos los caminos revisados

- **Quién usa `createStorefrontOrderSchema`:** solo `create-storefront-order.action.ts:24` (con `stripUnknown`) y dos tests de esquema (`storefront-order-schema.test.ts`, `storefront-order-limits.test.ts`). `storefrontOrderItemSchema` y `storefrontFulfillmentSchema` se exportan pero nadie más los importa.
- **Quién usa `checkoutGuestOrderSchema`:** `create-guest-storefront-order.action.ts:40`, y los tests `features/storefront/__tests__/checkout-schema.test.ts`, `storefront-order-schema.test.ts` y `storefront-order-limits.test.ts`.
- **La pantalla:** `checkout-form.tsx` manda el mismo objeto a las dos acciones (`:304-336`). `buildFulfillmentInput` arma la dirección con las mismas claves que valida el esquema de invitado (calle, número, piso, barrio, entre calles, ciudad, provincia, código postal, notas). Si la sesión tiene la dirección validada igual que invitado, la pantalla no cambia.
- **El tipo `StorefrontFulfillmentInput`** (`create-storefront-order.types.ts:13-25`) tiene la variante `{ type: 'DIGITAL' }`. La usan `mapStorefrontOrderInput` (pasa `fulfillment.type` a `fulfillmentType`), el servicio y los dbtests de la tienda. Ningún test arma un pedido de tienda con `DIGITAL` (`grep "'DIGITAL'"` en `__tests__`: solo tests que crean la entrega directo en la base, sin pasar por la tienda). Se puede sacar la variante sin romper nada.
- **`OrderCreationInput.fulfillmentType`** es `OrderFulfillmentType` (incluye `DIGITAL`, `order-creation.types.ts:259-260`) justamente para la tienda. Después de este bajo ninguna puerta manda `DIGITAL`; las ramas `DIGITAL` de `create-order-fulfillments.data.ts:67` y `resolve-fulfillment-state.ts:45` quedan sin uso desde la creación. No se tocan (las usan los tests de digitales y son la base de la entrega digital que arma el servidor, `sales-digital-delivery-design.md`).
- **Stock y reservas:** no cambian. Los pedidos rechazados por el esquema no llegan a la transacción.
- **Pagos y Mercado Pago:** el flujo de Mercado Pago de la tienda crea el pedido con la misma acción (`checkout-form.tsx:329`) y después pide el link; nada cambia.
- **Mensajes:** el error del esquema lo devuelve `actionWrapper` (primer mensaje de `ValidationError`, `action-wrapper.ts:60-63`). Hoy el esquema de invitado usa textos en inglés sin traducir (`'Fulfillment type must be PICKUP or DELIVERY'`). Como la pantalla nunca llega a esos casos, no hace falta traducirlos; se aprovechan las claves que ya existen y están traducidas: `ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID` (`errors.order.fulfillmentTypeInvalid`, "La sucursal elegida no admite esta forma de entrega.") para el tipo. `DELIVERY_ADDRESS_REQUIRED` (`errors.order.deliveryAddressRequired`) no tiene traducción en `es.json`/`en.json` (es uno de los faltantes ya anotados por `sales-bajo-order-limits.md`), así que la dirección se queda con el mensaje por defecto de yup, como hoy.
- **Pedidos ya creados con `DIGITAL` o dirección rara:** no se migran; el panel los sigue mostrando como hoy.

### Cruce con el bajo siguiente ("una sesión vencida no pasa al modo invitado")

Ese bajo va a hacer que, si la sesión venció entre que se abrió la página y se confirmó, el checkout reintente como invitado (o pida volver a iniciar sesión, según `allowGuestCheckout`). Para reintentar hace falta que lo que pasó un esquema pase el otro. Con este plan:
- con la decisión 2(a), los dos esquemas son **el mismo objeto** (`checkoutGuestOrderSchema` es un alias de `createStorefrontOrderSchema`): lo que valida uno valida el otro, y ese bajo no tiene que pensar en diferencias;
- con la decisión 2(b), solo difieren en nombre y email, que la pantalla siempre manda.

Este bajo no toca `checkout-form.tsx` ni las acciones, así que no se pisa con ese.

> ✅ Hecho el 2026-11-08: [`sales-bajo-checkout-session-expired.md`](sales-bajo-checkout-session-expired.md). El reintento como invitado manda el mismo objeto, que pasa el mismo esquema.

## Cambio (con las dos opciones recomendadas)

1. **`features/storefront/orders/schemas/create-storefront-order.schema.ts`** pasa a ser el único lugar de las reglas:
   - `storefrontOrderItemSchema`: igual que hoy.
   - `storefrontDeliveryAddressSchema`: se mueve acá `checkoutDeliveryAddressSchema` del esquema de invitado, sin cambios.
   - `storefrontFulfillmentSchema`: el de invitado (`PICKUP` | `DELIVERY`, dirección validada en `DELIVERY`), con `ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID` como mensaje del `oneOf`.
   - `createStorefrontOrderSchema`: como hoy, con ese `fulfillment` y `customerName`/`customerEmail` `.required()`.
2. **`features/storefront/orders/schemas/checkout-guest-order.schema.ts`** queda como reexportación: `export const checkoutGuestOrderSchema = createStorefrontOrderSchema` y su tipo, con un comentario que diga que las dos puertas validan lo mismo a propósito. Así no cambia ningún import (acción de invitado y tests).
3. **`features/storefront/orders/types/create-storefront-order.types.ts`:** sacar la variante `{ type: 'DIGITAL' }` de `StorefrontFulfillmentInput`. `customerName`/`customerEmail` pasan a obligatorios en `CreateStorefrontOrderInput` solo si eso no rompe los dbtests que arman pedidos sin nombre (`unified-order-creation`, `payment-surcharges`, `storefront-order-pricing`, `reservation-expiry`): se revisa al implementar; si rompe, el tipo queda opcional (el servicio también lo llama la acción de invitado con valores ya validados) y solo el esquema los exige.
4. **`features/storefront/orders/data/create-storefront-order.data.ts:10`:** el comentario "Returns 0 for PICKUP and DIGITAL" pasa a "for PICKUP". Es solo comentario; se toca porque deja de ser cierto para la tienda.

Las acciones, el servicio, la transacción y la pantalla no cambian. No hay migración ni traducciones nuevas.

### Tests

- **Archivo nuevo `__tests__/features/storefront/storefront-checkout-schema-parity.test.ts`** (unitario, sin base, mismo estilo que `storefront-order-limits.test.ts`), con `describe.each` sobre los dos esquemas:
  1. `DIGITAL` se rechaza con `errors.order.fulfillmentTypeInvalid`.
  2. `DELIVERY` con `address: {}` se rechaza.
  3. `DELIVERY` con una dirección completa pasa, y un campo extra dentro de la dirección se descarta con `stripUnknown`.
  4. `PICKUP` sin dirección pasa.
  5. Sin `customerName` o sin `customerEmail` se rechaza (solo con la decisión 2(a)).
  6. Los dos esquemas son el mismo objeto (`expect(checkoutGuestOrderSchema).toBe(createStorefrontOrderSchema)`, solo con 2(a)).
- **Tests existentes que tienen que seguir pasando:**
  - `features/storefront/__tests__/checkout-schema.test.ts` (importa `vitest`; se corre igual con `bun test`);
  - `__tests__/features/storefront/storefront-order-schema.test.ts`;
  - `__tests__/features/storefront/storefront-order-limits.test.ts` (su `signedIn` no manda nombre ni email: con 2(a) hay que agregarlos al armado; es un cambio de fixture, no de lo que prueba).
  - Los dbtests que usan `CreateStorefrontOrderInput` (`unified-order-creation`, `payment-surcharges`, `storefront-order-pricing`) llaman al servicio sin pasar por el esquema; se revisa que compilen (`tsc`), no se corren (necesitan `TEST_DATABASE_URL`). `reservation-expiry.integration.test.ts` tampoco pasa por el esquema; se revisa que compile.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo (sección "Tienda", ~1070) pasa a `✅ **Hecho (fecha):**` con un resumen y el link a este doc;
  - la fila "Bajos" de "Qué queda: código" (~102) resta uno a los pendientes;
  - el punto 8 de "Orden sugerido" (~1210) suma este bajo a "Ya hechos".
- **`flujo-de-compra.html`** (~544, nodo `s_session`): sacar el "⏳ Bajo: el esquema con sesión es más flojo...". No se toca el resto de esa lista (los otros dos bajos son de otras sesiones).
- **`sales-d9-digital-unpaid-handover.md:61`:** la frase "y `create-storefront-order.schema.ts` acepta `fulfillmentType: 'DIGITAL'` en el checkout real" queda vieja: agregar al final de la celda "(ya no desde 2026-11-08, `sales-bajo-signed-in-checkout-schema.md`: ninguna puerta de venta acepta `DIGITAL`)". No se cambia su conclusión.
- **`sales-bajo-checkout-unused-settings.md:368`** (de otra sesión, sin commitear): **no se toca** (no es un archivo de esta sesión). Su "Fuera de alcance" nombra este bajo y sigue siendo correcto.
- **`pos-manual-test-plan.md`:** sección nueva al final de las de bajos, antes de "Cruce POS ↔ tienda online", con prefijo `SC` (revisar que no esté usado): compra con sesión con retiro y con envío sin cambios, y compra como invitado sin cambios. El rechazo de `DIGITAL` y de la dirección vacía no se puede hacer desde la pantalla: lo cubre el test.

## Fuera de alcance

- La entrega digital de verdad: que el servidor mire `Product.isDigital` y arme una entrega `DIGITAL` (sola o junto a la física), con el link en el perfil y por email. Diseño decidido en [`sales-digital-delivery-design.md`](sales-digital-delivery-design.md); es el trabajo que sigue.
- Sacar `DIGITAL` de `OrderCreationInput.fulfillmentType` o de las ramas de `create-order-fulfillments.data.ts` y `resolve-fulfillment-state.ts`.
- Traducir los mensajes de yup del esquema de la tienda o `DELIVERY_ADDRESS_REQUIRED` (faltante ya anotado en el bajo de traducciones de `ORDER_VALIDATION_MESSAGES`; traducido el 2026-11-09).
- El bajo "una sesión vencida en el checkout no pasa al modo invitado" (se hace después).
- `allowGuestCheckout` y `maximumOrderAmount` (`sales-bajo-checkout-unused-settings.md`).

---

## Lo que cambió al implementar

- **Código:** como el plan, con 1(a) y 2(a).
  - `create-storefront-order.schema.ts` tiene todas las reglas: ítems, `storefrontDeliveryAddressSchema` (movido del de invitado sin cambios), `storefrontFulfillmentSchema` (`PICKUP` | `DELIVERY`, mensaje `errors.order.fulfillmentTypeInvalid`) y nombre y email `.required()`.
  - `checkout-guest-order.schema.ts` quedó como `checkoutGuestOrderSchema = createStorefrontOrderSchema` (y su tipo). Las acciones no cambiaron.
  - `StorefrontFulfillmentInput` ya no tiene la variante `DIGITAL`.
  - **Cambio respecto del plan:** `customerName`/`customerEmail` siguen opcionales en `CreateStorefrontOrderInput`. Hacerlos obligatorios rompía `tsc` en dos dbtests que llaman al servicio directo sin nombre (`order-cancel-refund.service.dbtest.ts:167`, `create-storefront-order.data.dbtest.ts:127,159`). Los exige el esquema, que es lo que ve el comprador, como estaba previsto en el plan.
- **Tests:**
  - Nuevo `__tests__/features/storefront/storefront-checkout-schema-parity.test.ts`, 11 casos: los dos esquemas son el mismo objeto y, para cada uno, `DIGITAL` rechazado, envío con dirección vacía rechazado, dirección completa aceptada (se descartan los campos de más), retiro sin dirección aceptado, y nombre y email obligatorios.
  - `storefront-order-limits.test.ts`: el armado con sesión ahora manda nombre y email.
  - Pasan también `storefront-order-schema.test.ts` y `features/storefront/__tests__/checkout-schema.test.ts`. Los dbtests de la tienda compilan; no se corrieron (necesitan `TEST_DATABASE_URL`).
- **Lint y tipos:** limpios.
- **Digitales:** los productos digitales se siguen vendiendo y caen en retiro o envío. Lo que sigue, la entrega `DIGITAL` armada por el servidor, está decidido en [`sales-digital-delivery-design.md`](sales-digital-delivery-design.md).
- **Prueba manual:** sección SC de `pos-manual-test-plan.md`.
