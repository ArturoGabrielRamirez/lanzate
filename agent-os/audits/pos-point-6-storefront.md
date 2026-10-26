# Punto 6 — Tienda online

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-26), falta la prueba manual**.

## Resultado

- **Tests nuevos:**
  - `__tests__/features/storefront/storefront-order-pricing.test.ts`: 5 tests de integración contra la DB de desarrollo (impuesto + totales que cierran, subtotal bruto + descuento, mínimo, `PROMO_ENDED`, `PRICES_CHANGED`);
  - `storefront-order-schema.test.ts`: 2 tests (las dos actions conservan las expectativas y descartan lo desconocido);
  - `storefront-checkout-totals.test.ts`: 5 tests (la cuenta del resumen: impuesto, descuento, envío de sucursal y umbral, mínimo).
- **Corridos solos:** pasan los 12 nuevos. También los tests existentes de la orden online que llaman a la capa de datos (`create-storefront-order.data.test.ts` 2/2, `delivery-shipping-db-integration.test.ts` 3/3), a los que se les sumó `taxRate: 0, minimumOrderAmount: null` (más `order-cancel-refund.service.test.ts`), y los 17 de integración del POS.
- **Suite completa:** **1079 pass / 424 fail / 127 errors**.
  - **Ningún test que antes pasaba ahora falla.**
  - Las únicas fallas nuevas son los 5 de integración de la tienda, que fallan solo en la suite completa por el `mock.module` de Prisma de otro archivo (la misma causa del punto 4).
- **`tsc --noEmit`:** 0 errores.
- **eslint:** se corrigió el orden de imports en los archivos tocados. Queda solo un warning previo de React Compiler por `watch()` en `checkout-form.tsx`.
- **Hecho además de lo planeado:**
  - el selector de medios de pago (`checkout-payment-section.tsx`) mostraba "Recargo 10%" junto a cada medio; se sacó junto con el del resumen (punto 14);
  - el texto "+ IVA" usa `useStorefrontTaxRate()` (contexto de la tienda), que no falla fuera del provider, por ejemplo en la vista previa del editor.
- **Sin cambios a propósito:**
  - el carrito lateral sigue mostrando "Subtotal" sin impuesto: el IVA aparece recién en el checkout;
  - la clave i18n `payment.surcharge` queda para el punto 14.

## Objetivo

Que la tienda online calcule y cobre igual que el POS:
- misma regla de precio (punto 2, ya aplicada);
- misma calculadora (punto 3), **con impuesto**;
- envío de la sucursal o la tienda;
- **mínimo de compra**.

Además, que lo que el comprador ve en el resumen sea lo que paga, también en Mercado Pago, y que la orden quede grabada con números que cierran.

---

## Qué encontré

### Cómo funciona hoy
1. **Carrito** (`use-cart-storage.ts`, en el navegador): cada ítem guarda `unitPrice` (precio de campaña o normal, al agregarlo) y `listPrice`. El carrito lateral suma `unitPrice × cantidad`.
2. **Checkout** (`checkout-form.tsx`):
   - al entrar, actualiza los precios del carrito con `resolveStorefrontCartPricesAction` (la regla del punto 2);
   - elige la sucursal y se queda con sus tarifas de envío.
3. **Resumen del checkout** (`checkout-order-summary.tsx:40-73`): calcula **en el navegador** subtotal + **recargo del medio de pago** + envío. Sin impuesto.
4. **Crear la orden:**
   - con sesión: `createStorefrontOrderAction`; sin sesión: `createGuestStorefrontOrderAction`;
   - de ahí `createStorefrontOrderService` y `createStorefrontOrderData`;
   - la pantalla manda solo ítems (variante y cantidad), entrega y datos del cliente. **No manda el medio de pago elegido.**
5. **Servidor** (`create-storefront-order.data.ts:65-160`):
   - precio con la regla del punto 2;
   - envío con la regla compartida del punto 3;
   - `total = subtotal + envío`, **sin impuesto**;
   - graba `subtotal` **ya descontado** y **no graba `taxTotal`**.
6. **Mercado Pago** (`create-mp-bricks-preference.action.ts:55`, `create-mercadopago-order-checkout.service.ts:41`): cobra `order.total`, el número que calculó el servidor. **Esto ya está bien:** cuando el servidor sume el impuesto, MP lo va a cobrar sin tocar nada más.

### Problemas
| # | Problema | Dónde |
|---|---|---|
| 1 | **Sin impuesto.** Con IVA 21% activado, el POS cobra $1.210 y la tienda online $1.000 por el mismo producto | `create-storefront-order.data.ts:146` |
| 2 | **`subtotal` grabado ya descontado:** el ticket y el detalle restan el descuento dos veces (las 3 ventas viejas del punto 9 son de acá) | `:105-110` |
| 3 | **Mínimo de compra:** no se valida ni se muestra en ningún lado de la tienda online | — |
| 4 | **Recargo del medio de pago:** el resumen lo **muestra y lo suma al total**, pero el servidor **nunca lo cobra**, porque ni sabe qué medio se eligió. El comprador ve $1.100 y MP le cobra $1.000. El POS no lo muestra nunca | `checkout-order-summary.tsx:42-47` (ver la pregunta 1) |
| 5 | **Cambio de precio entre el resumen y la confirmación:** el servidor recalcula y cobra el precio nuevo sin avisar. El comprador puede ver $800 en el resumen y que MP le muestre $1.000 | (ver la pregunta 2) |
| 6 | **La action con sesión valida pero usa el input crudo**, el mismo bug que tenía el POS | `create-storefront-order.action.ts:21-23` |
| 7 | **El resumen calcula el envío con su propia fórmula** (duplica la del punto 3, aunque hoy coincide) | `checkout-order-summary.tsx:50-73` |

### Lo que ya está bien y no se toca
- La regla de precio (punto 2), la grilla y la ficha con campañas.
- El envío del servidor (punto 3).
- MP cobra el total del servidor.
- La idempotencia por `clientReferenceId`: se genera una sola vez por checkout, en `useRef`.

---

## Qué se hace

### A. Servidor: misma cuenta que el POS
En `create-storefront-order.service.ts` / `create-storefront-order.data.ts`:
1. El servicio lee `store.taxRate` además de la configuración que ya lee: envío y mínimo.
2. El cálculo pasa a `computeOrderTotals`:
   - precio por línea de `resolveEffectivePricesBatch`, como hoy;
   - impuesto de la tienda;
   - envío de la sucursal o la tienda, como hoy;
   - mínimo.
3. **Graba:** `subtotal` bruto, `discountTotal`, **`taxTotal`**, `shippingTotal` y `total`, con la misma regla que el POS: `subtotal − descuento + impuesto + envío = total`.
4. **Mínimo:** si `belowMinimum`, da error `BELOW_MINIMUM` con el monto. Mismo mensaje que el POS.
5. **Cambio de precio** (si se aprueba la pregunta 2): recibe `expectedTotal` (y `expectedUnitPrice` por ítem). Si no coincide, da error `PRICES_CHANGED` / `PROMO_ENDED`, con la misma función `detectPriceChanges` del POS. No se graba nada.
6. **Ventas viejas:** el pedido de la tienda que ya está pendiente de pago no se toca. Solo cambian las nuevas.

### B. Las dos actions usan solo lo validado
- `createStorefrontOrderAction`, con sesión: `validate(..., { stripUnknown: true })` y pasa el resultado.
- `createGuestStorefrontOrderAction`, sin sesión: ya pasa lo validado; se le suman los campos nuevos (`expectedTotal`, expectativas por ítem).
- Si la orden falla por una regla de negocio (`PosOrderError`), las dos devuelven el mensaje con sus valores, igual que el POS.

### C. Resumen del checkout con la calculadora compartida
`checkout-order-summary.tsx` deja de calcular por su cuenta y usa `computeOrderTotals` con:
- los precios del carrito, ya actualizados con el servidor al entrar al checkout;
- el impuesto de la tienda, que la página del checkout pasa como prop nueva (`taxRate`);
- las tarifas de la sucursal elegida, o las de la tienda;
- el mínimo de compra (prop nueva `minimumOrderAmount`).

Muestra:
- Subtotal (precios normales);
- **Descuento**, si hay campaña (hoy se ve tachado por ítem, pero no como línea);
- **Impuesto** ("IVA (21%)"), si está activado;
- Envío;
- Total.

Si no se llega al mínimo, muestra el aviso *"El monto mínimo de compra es $X"* y deshabilita el botón de confirmar.

> Para no sumar un pedido más, el resumen calcula en el navegador con la **misma** función que el servidor y con los precios que el servidor ya devolvió al entrar. Si algo cambió en el medio (una campaña que terminó), lo detecta el servidor al confirmar (ver la pregunta 2).

### D. Al confirmar
- Se manda `expectedTotal` (el total del resumen) y, por ítem, `expectedUnitPrice` (el `unitPrice` del carrito) y `expectedSaleEventId`. El carrito no guarda la campaña: se agrega `saleEventId` al ítem del carrito y lo completa la sincronización del checkout.
- Si vuelve `PRICES_CHANGED` / `PROMO_ENDED`: muestra el mensaje y vuelve a sincronizar los precios del carrito con el servidor. El resumen se actualiza y el comprador confirma de nuevo.
- Si vuelve `BELOW_MINIMUM`: muestra el mensaje.

### E. Archivos

| Archivo | Cambio |
|---|---|
| `features/storefront/orders/services/create-storefront-order.service.ts` | lee impuesto y mínimo |
| `features/storefront/orders/data/create-storefront-order.data.ts` | `computeOrderTotals`, graba impuesto y subtotal bruto, mínimo, detección de cambio de precio |
| `features/storefront/orders/types/create-storefront-order.types.ts` | `taxRate`, `minimumOrderAmount` en el input de datos; `expectedTotal` / expectativas en el input |
| `features/storefront/orders/schemas/checkout-guest-order.schema.ts`, `create-storefront-order.schema.ts` | expectativas |
| `features/storefront/orders/actions/create-storefront-order.action.ts`, `create-guest-storefront-order.action.ts` | `stripUnknown`, errores con valores |
| `app/[locale]/s/[subdomain]/checkout/page.tsx` | pasa `taxRate` y `minimumOrderAmount` |
| `features/storefront/components/checkout-form.tsx` | expectativas al confirmar, resincroniza ante cambio de precio, bloquea si no llega al mínimo |
| `features/storefront/components/checkout-order-summary.tsx` | `computeOrderTotals`; líneas de Descuento e Impuesto; aviso de mínimo; recargo según la pregunta 1 |
| `features/storefront/types/checkout.types.ts`, `types/cart.types.ts`, `hooks/use-cart-storage.ts` | props nuevas; `saleEventId` en el ítem del carrito |
| `messages/es.json`, `messages/en.json` | "Descuento", "IVA ({rate})", aviso de mínimo (en `storefront.checkout`) |

No se toca la DB.

### F. Tests (antes que el código)
- **Integración**, contra la DB de desarrollo, en un archivo nuevo `__tests__/features/storefront/storefront-order-pricing.test.ts`:
  - con IVA 21%: la orden graba `taxTotal` y `total` con impuesto, y la cuenta cierra;
  - con campaña: `subtotal` bruto, `discountTotal` y `total` correctos (con un producto de $1.500 y $150 de descuento graba subtotal $1.500, ya no $1.350);
  - debajo del mínimo: error, sin orden creada;
  - `expectedTotal` distinto: `PRICES_CHANGED`, sin orden creada (si se aprueba la pregunta 2).
- **Unitario:** el resumen arma los números con `computeOrderTotals`: impuesto, envío de sucursal, mínimo.
- **Action con sesión:** se ignoran los campos que no están en el schema.

---

## Cómo lo probás
1. Tienda **con IVA 21%**, producto de $1.000, en la tienda online:
   - el resumen muestra IVA $210 y total $1.210;
   - pagando con MP, Bricks cobra $1.210;
   - en el panel, la orden muestra el IVA y el ticket cierra.
2. Con una campaña del 20%: el resumen muestra la línea Descuento y el ticket muestra Subtotal $1.000, Descuento −$200.
3. Con un mínimo de $5.000 y un carrito de $3.000: aparece el aviso y no se puede confirmar.
4. Con el resumen abierto, **pausá la campaña desde el panel** y confirmá: aparece el aviso y el resumen se actualiza (pregunta 2).

---

## Decisiones (2026-10-26)

1. **Recargo por medio de pago:** se saca del resumen de la tienda online (`checkout-order-summary.tsx` deja de sumarlo y de mostrarlo). Implementarlo bien en los dos canales queda como **punto 14** de la guía.
2. **Cambio de precio entre el resumen y la confirmación:** se bloquea como en el POS (`PRICES_CHANGED` / `PROMO_ENDED`), se vuelven a sincronizar los precios del carrito y el comprador confirma de nuevo.
3. **Impuesto:** además del IVA en el checkout, se muestra un texto chico **"+ IVA"** junto al precio en la ficha y en la tarjeta de la grilla, solo si la tienda tiene impuesto activado. Implica pasar `taxRate` a esos componentes. No cambia ningún monto.

## Preguntas (respondidas, se dejan como referencia)

**1. Recargo por medio de pago.**
- **Contexto:** en la configuración de medios de pago se puede poner un recargo, por ejemplo "+10% con tarjeta". Hoy:
  - **la tienda online lo muestra y lo suma al total del resumen, pero no lo cobra.** El servidor ni sabe qué medio eligió el comprador: el comprador ve $1.100 y paga $1.000;
  - **el POS no lo muestra ni lo cobra.**
- **Opciones:**
  - **(a) Sacarlo del resumen de la tienda** y anotarlo como pendiente para hacerlo bien en los dos canales. Para eso la orden tiene que guardar el medio elegido, el servidor tiene que calcular el recargo y el POS tiene que aplicarlo.
  - **(b) Implementarlo ya en los dos canales.** Es bastante más grande: cambia qué se manda al crear la orden, la calculadora, el POS (que tendría que recalcular al cambiar de medio) y la validación de pagos.
- **Recomiendo (a):** hoy el resumen promete algo que no se cobra, y sacarlo deja todo coherente enseguida.

**2. ¿Bloqueamos si el precio cambia entre el resumen y la confirmación, como en el POS?**
- **Contexto:** el comprador abre el checkout, ve la campaña aplicada ($800), tarda, y cuando confirma la campaña ya terminó. Hoy la orden se crea a $1.000 sin avisar y MP le muestra $1.000.
- **Propuesta:** igual que en el POS. El servidor compara con lo que vio el comprador. Si cambió, no crea la orden, muestra *"Lamentablemente la promoción de X ya terminó…"* y actualiza el resumen para que confirme de nuevo con el precio real.
- ¿Ok?

**3. ¿Cómo mostramos el impuesto al comprador?**
- **Contexto:** con el impuesto sumado al precio, el producto se ve a $1.000 en la grilla y en la ficha, y recién en el checkout aparece "IVA (21%): $210 / Total $1.210".
- **Opciones:**
  - **(a)** Como acabo de describir: el precio sin IVA en el catálogo y el IVA sumado en el checkout. Es lo que hace hoy el POS.
  - **(b)** Además, un texto chico en la ficha: "+ IVA" o "Precio sin IVA". No cambia ningún monto.
- **Recomiendo (b):** así el comprador no se sorprende en el checkout. Si preferís (a), no hay problema.
