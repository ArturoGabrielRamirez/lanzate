# Punto 5 — Pantalla del POS

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-26), falta la prueba manual**.

## Resultado

- **Tests nuevos:**
  - `__tests__/features/sales/pos-screen-pricing.test.ts`: 13 tests puros (aplicar la vista previa al carrito, estimación local, qué hacer con cada error, re-sincronizar la fila de pago, expectativas del mapper);
  - `features/sales/__tests__/pos-pricing-actions-auth.test.ts`: 2 tests (la vista previa y los precios de búsqueda sin sesión dan error);
  - 3 tests de integración de la vista previa en `pos-order-server-pricing.test.ts`: misma cuenta que la venta con campaña + impuesto, no crea órdenes, rechaza variantes ajenas.
- **Corridos solos:**
  - `pos-order-server-pricing` da 17 pass: los 14 del punto 4 siguen pasando con la transacción ya usando el servicio compartido;
  - schema 2/2, pantalla 13/13, auth 2/2.
- **Suite completa:** **1072 pass / 419 fail / 125 errors**.
  - **Ningún test que antes pasaba ahora falla.**
  - Las únicas fallas nuevas son los 3 de la vista previa, en el mismo archivo de integración: fallan solo en la suite completa por el `mock.module` de `order-activity-log-wiring.test.ts` (ver punto 4).
- **`tsc --noEmit`:** 0 errores.
- **eslint:** sin errores nuevos. Siguen los que ya estaban: orden de imports en `pos-checkout-form-content.tsx` y `reset` sin usar en `pos-checkout-form-dialog.tsx`.
- **Ajustes respecto del plan:**
  - **"Esperar la vista previa al confirmar":** en vez de esperar hasta 2 s dentro del envío, el botón Confirmar queda deshabilitado mientras la vista previa del carrito actual está pendiente. Si la vista previa falló (sin conexión), se habilita con la estimación local. Lo que se manda como expectativa es exactamente lo que el cajero ve en pantalla.
  - **La configuración de checkout** se sigue pidiendo en dos lugares: la página y el cobro, que también trae los métodos de pago con la regla "por sucursal o principal". Unificarlo no cambia ningún monto; queda como mejora menor.
  - **Envío en el resumen:** con entrega y envío $0 se muestra "Envío gratis", tanto si aplicó el umbral como si no hay tarifa configurada. La pantalla ya no conoce las tarifas: solo el monto que devuelve el servidor.
  - `resolveEffectivePrice` (el atajo individual del punto 2) queda exportado aunque el POS ya no lo use.
- **Borrados:** `features/sales/utils/calculate-shipping-cost.ts`, `features/sale-events/actions/resolve-effective-price.action.ts` y su test.
- **Sin tocar, para la limpieza del compañero:** `features/sales/components/pos-checkout-dialog.tsx`.
- **Los puntos 4 y 5 ya se pueden publicar juntos**, después de la prueba manual de abajo.
Depende del punto 4 (`1889c6d5f`). **Los dos salen juntos a producción.**

## Objetivo

Que **todos** los números que ve el cajero salgan del servidor, con la misma regla de precio, la misma calculadora y la misma configuración que usa el servidor al grabar. Se refiere a:
- el precio de cada producto en el carrito;
- el resumen de abajo;
- el monto que se precarga en el cobro;
- el "¿alcanza?" del cobro;
- el QR de Mercado Pago;
- la confirmación.

Cuando el servidor rechaza una venta porque cambió el precio, la pantalla se actualiza sola y le avisa al cajero.

---

## Qué encontré

### El precio de cada producto en el carrito
- **Al agregar desde la búsqueda** (`use-pos-cart.ts:69`): pide el precio de campaña una vez, por variante, sin esperar la respuesta. Si el cajero cobra antes de que llegue, no hay descuento; si falla, se ignora. Nunca se vuelve a consultar: ni al cambiar la cantidad, ni la sucursal, ni al abrir el cobro.
- **Al agregar con el lector de códigos** (`use-pos-barcode-handler.ts:75-90`): **no consulta el precio de campaña nunca.** Un producto escaneado siempre muestra el precio normal.
- El carrito guarda `price` (normal), `eventPrice` y `activeEventName`, pero **no qué campaña es**. Por eso no puede decirle al servidor qué promo vio el cajero (`expectedSaleEventId`).

### Los totales: 7 cálculos distintos en la pantalla
| Lugar | Fórmula hoy | Qué le falta |
|---|---|---|
| Resumen de abajo — `pos-checkout-footer.tsx:33-35` | Σ precio normal + impuesto + envío | **sin campaña** |
| Envío del resumen — `pos-page-content.tsx:425` | tarifa de la tienda sobre Σ precio normal | sin sucursal, sin campaña |
| Precarga del cobro al abrir — `pos-page-content.tsx:174-185` | Σ precio normal + envío | **sin impuesto ni campaña** |
| Cobro — `pos-checkout-form-content.tsx:147-190` | `cartTotal` = Σ precio normal; balance y mínimo sobre `cartTotal + envío` | **sin impuesto ni campaña**. Calcula `taxTotal` pero no lo usa |
| Paso único — `checkout-single-step.tsx:120` (`orderTotal`) | `cartTotal + envío` | sin impuesto. **De acá sale el monto del QR de MP** (`:449`) |
| Barra de balance — `balance-bar.tsx:10` / filas de pago — `payment-item.tsx:68,157,209,278` | `cartTotal` (a veces + envío, a veces no) | sin impuesto, y el envío según el caso |
| Confirmación — `checkout-confirm-view.tsx:86` | `cartTotal` | sin impuesto ni envío |

Además:
- `pos-page-content.tsx` y `pos-checkout-form-content.tsx` traen cada uno la configuración de checkout por su lado (2 pedidos iguales).
- La pantalla no conoce la tarifa de envío de la sucursal: `PosBranch` no la tiene.

### Otros
- **`clientReferenceId`** se genera de nuevo en cada confirmación (`pos-checkout-form-content.tsx:211`). Un reintento o un doble Enter crean dos ventas.
- **Errores:** hoy cualquier error del servidor muestra un toast y vuelve del paso de confirmación al formulario. Los errores nuevos del punto 4 (`PROMO_ENDED`, `PRICES_CHANGED`, `PAYMENT_INSUFFICIENT`, `BELOW_MINIMUM`, `PAYMENT_METHOD_NOT_ENABLED`) ya llegan con sus valores (producto, monto), pero la pantalla no actualiza nada.
- **Sin conexión:** la venta se encola con lo que hay en pantalla. Con el punto 4, el servidor la evalúa a la hora de la venta.
- `features/sales/utils/calculate-shipping-cost.ts` lo reemplaza la calculadora del punto 3.
- `resolveEffectivePriceAction` (`features/sale-events`) queda sin uso cuando el carrito pasa a la vista previa.
- `pos-checkout-dialog.tsx` es código muerto (nadie lo importa). Por la decisión del punto 1 no se borra: se anota para la limpieza del compañero.

---

## Qué se hace

### A. Una sola forma de calcular, compartida con el servidor
Nuevo servicio `features/sales/services/price-pos-cart.service.ts` con la parte de "precio + totales" que hoy está dentro de la transacción del punto 4:
1. precio por línea (`resolveEffectivePricesBatch`, filtrado por tienda, en un momento dado);
2. totales (`computeOrderTotals`) con el impuesto, el envío de la sucursal o la tienda y el mínimo.

La **transacción del POS lo usa** (refactor sin cambio de comportamiento; los 14 tests de integración del punto 4 lo cubren) y la **vista previa también**. Así la pantalla y el servidor no se pueden separar.

### B. Vista previa del carrito (servidor)
Nueva action `previewPosCartAction({ storeId, branchId, items: [{ variantId, productId, quantity }], fulfillmentType, checkoutMode })`:
- **pide** sesión y `can_create_orders`;
- **devuelve:**
  - por línea: `listPrice`, `effectivePrice`, `saleEventId` y `eventName`;
  - los totales completos: `subtotal`, `discountTotal`, `netSubtotal`, `taxTotal`, `shippingTotal` y `total`;
  - el mínimo: `belowMinimum` y `minimumOrderAmount`;
- **no graba nada.**

### C. Hook `usePosCartPricing` (pantalla)
`features/sales/hooks/use-pos-cart-pricing.ts`:
- **Cuándo pide la vista previa:**
  - cuando cambia el carrito (productos o cantidades), la sucursal, la modalidad o el modo, con 300 ms de espera para no pedirla en cada tecla;
  - **siempre al abrir el cobro**, sin espera.
- **Con la respuesta:** actualiza en el carrito `price` (normal), `eventPrice`, `activeEventName` y el nuevo `saleEventId` de cada línea, así el carrito muestra exactamente lo que se va a cobrar.
- **Mientras espera:** muestra una estimación local con la misma calculadora, usando el último precio conocido de cada línea, el impuesto de la tienda (ya está en `selectedStore.taxRate`) y el último envío que devolvió el servidor. Marca `isStale = true`.
- **Si falla** (sin conexión, error): se queda con la estimación local. El cobro sigue funcionando (ver la pregunta 2).
- **Respuestas viejas:** si llega la respuesta de un pedido anterior al último, se descarta (contador de pedidos).

Reemplaza la consulta por variante de `use-pos-cart.ts` y se aplica también a lo agregado con el lector de códigos, que hoy nunca muestra la promo.

### D. Todos los totales salen del hook
Un solo objeto `totals` llega por props a:
- **Resumen de abajo** (`pos-checkout-footer.tsx`): Subtotal (precios normales), **Descuento** (línea nueva, si es mayor a 0), Impuesto, Envío y Total, más el aviso de mínimo con `belowMinimum`.
- **Precarga del cobro** (`pos-page-content.tsx` `handleCheckout`): el monto es `totals.total`.
- **Cobro** (`pos-checkout-form-content.tsx`, `checkout-single-step.tsx`, `balance-bar.tsx`, `payment-item.tsx`, `payment-collection-card.tsx`): `cartTotal` / `orderTotal` pasan a ser `totals.total`, impuesto y envío incluidos, en el balance, el restante, el vuelto, el "¿alcanza?" y el mínimo.
- **QR de Mercado Pago:** se genera por `totals.total`.
- **Confirmación** (`checkout-confirm-view.tsx`): muestra `totals.total`.
- Se borra `calculate-shipping-cost.ts`. La configuración de checkout se pide una sola vez (en `pos-page-content`) y baja por props.

### E. Lo que se manda al confirmar
En `map-checkout-form-to-order-input.ts`:
- **por ítem:** `expectedUnitPrice` (el `effectivePrice` que vio) y `expectedSaleEventId`;
- **de la orden:** `expectedTotal` (el `totals.total` que vio).

Si `isStale` es true al confirmar, primero se espera la vista previa (máximo 2 s) y recién después se manda. Así lo que se compara es lo último que vio el cajero.

### F. Una venta = un `clientReferenceId`
Se genera **al abrir el cobro**, se guarda en un ref y se reusa en cada intento de confirmar. Se renueva solo después de una venta exitosa o al cerrar el cobro. Además, el botón Confirmar y el Enter se bloquean con un ref síncrono mientras se envía, y no solo con el estado.

### G. Qué pasa cuando el servidor rechaza
| Error | Qué hace la pantalla |
|---|---|
| `PROMO_ENDED` | Toast: *"Lamentablemente la promoción de {producto} ya terminó…"*. Pide la vista previa, que actualiza el carrito y los totales. Vuelve de la confirmación al formulario del cobro. Si hay **una sola fila de pago** y su monto era el total viejo, la actualiza al total nuevo. Si hay varias, las deja y la barra de balance muestra cuánto falta |
| `PRICES_CHANGED` | Igual que el anterior, con el mensaje de precios cambiados |
| `PAYMENT_INSUFFICIENT` / `PAYMENT_OVERPAID_NON_CASH` | Toast con el monto. Vuelve al formulario. No debería pasar si la pantalla está bien, pero queda cubierto |
| `BELOW_MINIMUM` | Toast con el mínimo. Vuelve al formulario |
| `PAYMENT_METHOD_NOT_ENABLED` / `MULTIPLE_PAYMENTS_NOT_ENABLED` | Toast. Vuelve al formulario y recarga los métodos de la sucursal |
| Otros | Como hoy |

### H. Limpieza
- `use-pos-cart.ts`: sin la consulta de precio por variante.
- `resolveEffectivePriceAction` y su test se borran: los creamos o tocamos nosotros en el punto 2 y quedan sin uso.
- `calculate-shipping-cost.ts`: se borra.
- `pos-checkout-dialog.tsx`: se anota para la limpieza del compañero, no se toca.

---

## Tests (antes que el código)

- **`price-pos-cart.service`** (contra la DB de desarrollo, en el archivo de integración del punto 4):
  - la vista previa y la venta dan el mismo total para el mismo carrito: con campaña, impuesto y envío;
  - la vista previa no crea ninguna orden.
- **`previewPosCartAction`:** sin sesión da error.
- **`usePosCartPricing`** (lógica pura extraída, sin React): estimación local mientras espera; descarta respuestas viejas; actualiza las líneas del carrito con la respuesta.
- **Mapper:** manda `expectedUnitPrice`, `expectedSaleEventId` y `expectedTotal`, y no manda `eventPrice` / `taxRate` / `shippingTotal`.
- **Manejo de errores:** la función que decide qué hacer con cada error (pura) devuelve la acción correcta para cada código. Por ejemplo, una sola fila de pago se actualiza y varias no.
- Los 14 tests de integración del punto 4 siguen pasando después de mover el cálculo al servicio compartido.

**Prueba manual imprescindible** (la hacés vos):
1. Tienda **con IVA 21%**: producto de $1.000.
   - El resumen dice $1.210.
   - El cobro precarga $1.210.
   - El QR de MP sale por $1.210.
   - La venta queda **Pagada** y el ticket muestra el IVA.
2. Campaña del 20%, agregando el producto **desde la búsqueda y con el lector**:
   - el carrito muestra $800 tachando $1.000;
   - el resumen muestra la línea Descuento;
   - se cobra $800.
3. Con el carrito armado y la campaña aplicada, **pausá la campaña desde otra pestaña** y confirmá:
   - aparece *"Lamentablemente la promoción de… ya terminó"*;
   - el carrito pasa a $1.000;
   - el cobro se actualiza.
4. Pago en efectivo de $1.500 sobre una venta de $1.000: la barra muestra "Vuelto: $500" y el ticket también.
5. Envío con tarifa de sucursal: el resumen muestra la de la sucursal.
6. Doble Enter rápido en la confirmación: se crea una sola venta.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/services/price-pos-cart.service.ts` | **nuevo**: precio + totales compartido |
| `features/sales/services/pos-order-transaction.service.ts` | usa el servicio compartido |
| `features/sales/actions/preview-pos-cart.action.ts` + `schemas` | **nuevos** |
| `features/sales/hooks/use-pos-cart-pricing.ts` + `utils/pos-cart-pricing.utils.ts` | **nuevos** (hook + lógica pura) |
| `features/sales/utils/resolve-pos-order-error.ts` | **nuevo**: qué hacer con cada error (puro) |
| `features/sales/hooks/use-pos-cart.ts`, `use-pos-barcode-handler.ts` | sin consulta de precio propia |
| `features/sales/types/pos.types.ts` | `CartItem.saleEventId`; tipos de la vista previa |
| `features/sales/components/pos-page-content.tsx` | hook de precios, configuración una sola vez, precarga con `totals.total` |
| `features/sales/components/pos-checkout-footer.tsx` | totales desde el hook, línea Descuento |
| `features/sales/components/checkout-form/*` (form-content, single-step, balance-bar, payment-item, payment-collection-card, confirm-view, dialog) | `totals.total` en todos lados, `clientReferenceId` estable, manejo de errores |
| `features/sales/utils/map-checkout-form-to-order-input.ts` | expectativas |
| `features/sales/utils/calculate-shipping-cost.ts` | **borrar** |
| `features/sale-events/actions/resolve-effective-price.action.ts` + test + export | **borrar** |
| `messages/es.json`, `messages/en.json` | "Descuento" en el resumen si no existe la clave |

No se toca la DB.

---

## Decisiones (2026-10-26)

1. **Precio de campaña en la búsqueda: sí.**
   - Nueva action `getPosVariantPricesAction({ storeId, items: [{ variantId, productId }] })` (sesión + `can_create_orders`) que usa `resolveEffectivePricesBatch`, la misma regla de siempre, en una sola consulta por búsqueda.
   - `usePosProductSearch` la llama cuando llegan los resultados y le pasa a cada resultado `eventPrice` y `activeEventName`.
   - `pos-search-results.tsx` muestra el precio de campaña con el normal tachado y el nombre de la promo. Usa el `Badge` global del catálogo de `refactor-log.md`, no un span a mano.
   - Si la consulta falla, se ven los precios normales como hoy. Es solo visual: lo que se cobra sale de la vista previa del carrito.
   - Archivos que se suman: `features/sales/actions/get-pos-variant-prices.action.ts`, `hooks/use-pos-product-search.ts`, `components/pos-search-results.tsx`, `types/pos.types.ts` (`PosVariantResult.eventPrice` / `activeEventName`).
   - Test: la action sin sesión da error.
2. **Sin respuesta del servidor:** se cobra con la estimación local.
   - El resumen muestra un indicador chico de "precio estimado" (clave i18n nueva) mientras `isStale` está prendido y la última vista previa falló.
   - Con conexión, el servidor compara y avisa (punto 4). Sin conexión, la venta se encola y se evalúa a la hora en que se hizo.

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Mostramos el precio de campaña en los resultados de búsqueda?**
- **Contexto:** hoy la búsqueda muestra el precio normal. La campaña recién aparece cuando el producto entra al carrito, y un cajero que busca "remera" puede creer que sale $1.000 cuando en realidad sale $800.
- **Propuesta:** que la búsqueda también muestre el precio de campaña, tachando el normal y con el nombre de la promo, igual que la grilla de la tienda online. Es una consulta más por búsqueda (en lote, una sola) con la misma regla.
- ¿Lo incluyo, o la dejamos solo en el carrito?

**2. ¿Qué pasa si no se puede consultar el precio al servidor?**
- **Contexto:** sin conexión, o si la vista previa falla, la pantalla muestra la estimación local con el último precio conocido.
- **Propuesta:** dejar cobrar igual con esa estimación. Si hay conexión, el servidor compara y avisa si algo cambió (punto 4). Si no hay, la venta se encola y se evalúa a la hora en que se hizo. Mientras se usa la estimación, el resumen muestra un indicador chico de "precio estimado".
- **Alternativa:** bloquear el cobro hasta que el servidor responda. Pero eso impide vender sin conexión, que hoy sí se puede.
- ¿Ok la propuesta?
