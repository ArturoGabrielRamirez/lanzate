# Punto 14 — Recargos por medio de pago

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-28), falta la prueba manual**.

## Resultado

- **Migración** `20261028134424_add_payment_surcharges`, aditiva: `orders.surcharge_total`, `orders.selected_payment_method` y `order_payments.surcharge_amount`. Se aplicó sin drift.
- **La regla:** `features/sales/utils/payment-surcharge.ts`, en centavos.
  - `surchargeForBase` y `netOfAmount` son la ida y la vuelta, y coinciden.
  - `buildSurchargeConfigs` arma el recargo de cada medio.
  - `allocatePaymentSurcharges` reparte entre los renglones lo que muestra la pantalla.
- **`validatePosPayments`** cubre la venta con lo que cubre cada pago sin su recargo. Los pagos que no son efectivo van primero; el efectivo cubre lo que queda y lo demás es vuelto. Cada pago lleva su `surchargeAmount` (solo si es > 0) y el total devuelve `surchargeTotal`. Sin recargos, el resultado es idéntico al de antes: las 32 reglas viejas siguen pasando.
- **Servidor:**
  - `getPosOrderContextData` trae los recargos de la sucursal.
  - `createOrderTransaction`:
    - graba `surchargeTotal` y suma el recargo al total;
    - en la tienda, valida el medio elegido (`findStorefrontPaymentMethodData`) y guarda la foto del medio;
    - sin conexión, si el recargo cambió, deja el aviso `SURCHARGE_DIFFERENCE`.
  - `refreshOrderSurchargeData` recalcula el recargo con los pagos vigentes:
    - al registrar un pago, antes de crearlo;
    - al anular, después de cancelarlo;
    - si cambia en un pedido online, deja una nota en la línea de tiempo.
  - "Cambiar método" copia `surchargeAmount`.
  - Mercado Pago (checkout y Bricks) guarda el recargo en el pago pendiente; el monto ya era `order.total`.
- **Pantalla del POS:** `useSurchargedPaymentRows` lo comparten el cobro y el selector compacto.
  - Propone montos con recargo y, al cambiar el medio, cambia el recargo.
  - El total a cobrar es la venta más los recargos de los renglones.
  - Debajo de cada renglón: "+ $X de recargo".
  - En el total: "Incluye $X de recargo".
  - La confirmación lo muestra y se manda `expectedSurchargeTotal`.
  - Al cambiar los precios, el pago único se reajusta con su recargo.
- **Tienda:**
  - el checkout manda `paymentMethodId` (obligatorio en los dos schemas);
  - el resumen muestra "Recargo por medio de pago" y el total con recargo;
  - el seguimiento muestra "Recargo".
  - Sobre la tienda pública solo se agregaron esas líneas, con el estilo existente.
- **Detalle y ticket:**
  - detalle: línea "Recargo" en los totales y "Incluye $X de recargo" en cada pago;
  - ticket: línea "Recargo" y "Incluye recargo" en cada pago;
  - `buildReceiptLines` suma el recargo para decidir si la cuenta cierra.
- **Tests:**
  - `__tests__/features/sales/payment-surcharge.test.ts`: la regla y `validatePosPayments`, 12/12;
  - `__tests__/features/sales/payment-surcharges.test.ts`: integración, 11/11 (POS, mixto, monto sin recargo, sin conexión, tienda con tarjeta y con transferencia, pago en el local con otro medio en las dos direcciones, seña más el resto, anular, cambiar método).
  - **Red de seguridad:** ver abajo.
- **Suite completa:** **1151 pass / 535 fail / 137 errors**. Comparé los nombres con la corrida del punto 13. Las únicas fallas nuevas son las de `payment-surcharges.test.ts`, que en la suite completa caen por la contaminación de mocks de siempre y corridas solas pasan. Los tests de schemas de la tienda (`storefront-order-schema` y `checkout-schema`) fallaron porque `paymentMethodId` pasó a ser obligatorio: se les agregó al fixture y pasan (8/8). Red de seguridad, corridos solos: puntos 4 a 13 sin fallas (POS 17, tienda 5, orden de la tienda 2, envíos 3, pantalla 13, ticket 8, reglas 32, sin conexión 16, campañas por variante 16, stock y lotes 16, unificación 13, pagos posteriores 10, create-pos-order 9, snapshot 3).
- **`tsc --noEmit`:** 0 errores. **eslint:** sin errores nuevos. Siguen dos avisos que ya estaban: `setIsMpQrPaid` y "Compilation Skipped" en el checkout de la tienda.
- **Desvíos del plan:**
  - **"Cambiar método" conserva el `surchargeAmount` del pago original.** El plan decía 0, pero con 0 lo pagado superaría el total; está anotado en la decisión 4.
  - **La pantalla calcula el recargo con un hook compartido** (`useSurchargedPaymentRows`), en vez de tocar `computeOrderTotals`. La calculadora sigue dando el total sin recargo, y el recargo sale de los pagos.
  - **El pedido online guarda el recargo esperado del medio elegido** en `surchargeTotal` mientras no se paga. Cuando entra un pago real, se recalcula (decisión 3).
- **Pruebas manuales:** sección "Punto 14" de `pos-manual-test-plan.md` (15 escenarios).

## Objetivo

Que el recargo que se configura en cada medio de pago (por ejemplo, "+10% con tarjeta") **se cobre de verdad**, igual en el POS y en la tienda online. Tiene que ser el mismo número en la pantalla, en el cobro, en Mercado Pago, en el ticket y en el detalle de la orden.

---

## Qué encontré

### Cómo funciona hoy
- **Configuración:** cada `BranchPaymentMethod` tiene `surchargeType` (`PERCENTAGE` o `FIXED`) y `surchargeValue`. Se carga desde los medios de pago de la sucursal (`surcharge-field.tsx`). Si la tienda no configura por sucursal, se usan los de la sucursal principal, la misma regla del POS.
- **No se cobra en ningún canal:**
  - **POS:** el cobro, la vista previa y el servidor no lo miran.
  - **Tienda online:** desde el punto 6 no se muestra, porque el resumen lo sumaba y el servidor no lo cobraba. El servidor ni siquiera sabe qué medio eligió el comprador: la orden no lo guarda.
- **No hay dónde guardarlo:**
  - `Order` no tiene un campo de recargo;
  - `OrderPayment` no dice cuánto de su monto fue recargo;
  - la orden de la tienda no guarda el medio elegido.
- **Medios propios ("Otro" con nombre):** la tienda los distingue (`customKey`), pero el POS no. Ahí todos son `OTHER` y no se sabe cuál fue (está en la auditoría). *Resuelto aparte el 2026-11-08 en [`sales-bajo-custom-method-surcharge.md`](sales-bajo-custom-method-surcharge.md): el POS los distingue, cobra el recargo de cada uno y cada pago guarda cuál fue.*

### Lo que hay que respetar de los puntos anteriores
- **Calculadora única** (`computeOrderTotals`, punto 3): la usan la pantalla, el servidor y la tienda.
- **Validación de pagos** (`validatePosPayments`, puntos 4 y 13): lo pagado cubre el total, solo el efectivo da vuelto, y `paidTotal` nunca supera el total.
- **El servidor nunca confía en montos del cliente.**

---

## Qué se hace

### A. Base de datos (migración aditiva)
- **`Order.surchargeTotal`** `Decimal @default(0)`: suma de los recargos de la venta. Total = productos − descuento + impuesto + envío + recargo.
- **`OrderPayment.surchargeAmount`** `Decimal @default(0)`: cuánto del `amount` de ese pago fue recargo. El `amount` sigue siendo lo que se cobró.
- **`Order.selectedPaymentMethod`** `Json?`: solo para la tienda. Guarda una foto del medio elegido: `{ branchPaymentMethodId, method, customKey, label, surchargeType, surchargeValue }`. Así se sabe qué se le prometió al comprador aunque después cambie la configuración.
- **Ventas viejas:** quedan en 0. No hace falta tocarlas.

### B. La regla del recargo (pura, en `features/sales/utils/`)
**`computePaymentSurcharge({ amount, surcharge })`:** del monto que se cobró con un medio, cuánto es recargo. Trabaja en centavos.
- **Porcentaje r:** el recargo es `amount − amount / (1 + r)`. Ejemplo: $1.100 con tarjeta al 10% → $100 de recargo y $1.000 de productos.
- **Fijo f:** el recargo es f, si el monto lo cubre.

**`computeSurchargeForBase({ base, surcharge })`:** el camino inverso, lo que muestra la pantalla. Ejemplo: quedan $1.000 por cubrir con tarjeta al 10% → cobrar $1.100.

**En la calculadora** (`computeOrderTotals`):
- recibe `surchargeTotal` y lo suma al final;
- no lo usa para el impuesto, el envío gratis ni el mínimo de compra (pregunta 2).

### C. POS
1. **Pantalla de cobro:**
   - cada renglón de pago muestra "+ recargo $X" cuando su medio tiene recargo;
   - el "falta cobrar" se calcula sobre la venta sin recargo, y a cada renglón se le suma el suyo;
   - con un solo pago, el monto propuesto ya lo incluye: tarjeta al 10% en una venta de $1.000 propone $1.100;
   - el resumen y la confirmación muestran la línea **"Recargo"** y el total con recargo;
   - el QR de Mercado Pago se genera por el monto con recargo.
2. **Servidor** (`createOrderTransaction` → `validatePosPayments`):
   - cada pago trae lo que se cobró;
   - el servidor busca el recargo del medio en la sucursal y calcula `surchargeAmount` con la regla del punto B;
   - lo pagado sin recargos tiene que cubrir el total de la venta, con las mismas reglas de siempre (vuelto solo en efectivo);
   - graba `surchargeTotal` en la orden.
3. **Ventas sin conexión:** usan el recargo configurado en ese momento. Si al subir no coincide, queda el aviso `SURCHARGE_DIFFERENCE` en la orden, igual que una diferencia de precio.

### D. Tienda online
1. **El pedido manda el medio elegido** (`branchPaymentMethodId`). El servidor:
   - verifica que el medio esté habilitado y se muestre en la tienda;
   - calcula el recargo con la base de la orden;
   - lo suma al total;
   - guarda la foto en `selectedPaymentMethod`.
2. **El resumen del checkout vuelve a mostrar "Recargo"** con la misma regla. Solo se agrega esa línea con el estilo que ya tiene, sin rediseñar nada de la tienda pública.
3. **Mercado Pago cobra el total con recargo,** tanto en el checkout como en Bricks.
4. **Si se paga en el local con otro medio:** según la pregunta 3.

### E. Pagos posteriores (punto 13)
- **"Registrar pago"** aplica la misma regla. El saldo se calcula sin recargos, y a cada pago se le suma el suyo; `surchargeTotal` se actualiza.
- **"Cambiar método"** no cambia montos (pregunta 4).

### F. Ticket, detalle y seguimiento
- **Ticket del POS:** línea "Recargo" en los totales, y en cada pago con recargo, "incluye $X de recargo (10%)".
- **Detalle de la orden:** línea "Recargo" en los totales y el detalle en cada pago.
- **Seguimiento del comprador:** línea "Recargo".
- **Reembolsos:** el reembolso total devuelve también el recargo, porque es parte del total.

### G. Tests (antes que el código)
- **Unitarios:**
  - `computePaymentSurcharge` y `computeSurchargeForBase`: porcentaje, fijo, centavos, 0;
  - la calculadora con recargo: no entra en el impuesto, el envío gratis ni el mínimo.
- **Integración:**
  - POS con tarjeta al 10%: total, `surchargeTotal` y `surchargeAmount`;
  - pago mixto: efectivo sin recargo + tarjeta con recargo;
  - el servidor rechaza un monto que no cubre la venta más el recargo;
  - tienda con tarjeta: orden con recargo y el monto de MP;
  - tienda con transferencia: sin recargo;
  - registrar después con recargo;
  - "Cambiar método" no cambia montos;
  - sin conexión con el recargo cambiado: aviso.
- **Red de seguridad:** los de los puntos 4 a 13.

---

## Archivos (principales)

| Archivo | Cambio |
|---|---|
| `prisma/schema.prisma` + migración | `Order.surchargeTotal`, `Order.selectedPaymentMethod`, `OrderPayment.surchargeAmount` |
| `features/sales/utils/compute-payment-surcharge.ts` (nuevo), `compute-order-totals.ts` | la regla y la calculadora |
| `features/sales/utils/validate-pos-payments.ts` | cubrir sin recargos; `surchargeAmount` por pago |
| `features/sales/services/create-order-transaction.service.ts`, `add-order-payment.service.ts` | recargo de la sucursal, grabarlo |
| `features/sales/components/checkout-form/*`, `pos-checkout-footer.tsx`, ticket | renglones, resumen, QR, ticket |
| `features/storefront/orders/*` (servidor), `checkout-order-summary.tsx`, `checkout-form.tsx` | medio elegido, recargo, MP |
| detalle de la orden, seguimiento | línea "Recargo" |
| `messages/*.json` | textos |

## Fuera de este punto (se anota, no se hace)
- **Medios propios en el POS:** el POS no distingue entre los "Otro" con nombre. Para el recargo usa la configuración del "Otro" estándar. Distinguirlos (que cada pago guarde qué medio propio fue) es aparte. *Hecho el 2026-11-08: [`sales-bajo-custom-method-surcharge.md`](sales-bajo-custom-method-surcharge.md).*
- **Cuotas y marcas de tarjeta:** las marcas se configuran pero no se usan, y las cuotas no existen. Un recargo distinto por cantidad de cuotas sería una feature nueva.
- **Reportes:** cuánto se cobró de recargo por día o por medio.

---

## Decisiones (2026-10-28)

1. **Pagos mixtos:** cada medio cobra su recargo sobre lo que cubre.
2. **Impuesto:** el recargo no lleva impuesto. Se calcula sobre lo que paga ese medio, impuesto incluido.
3. **Pedido online pagado en el local con otro medio:** el recargo se recalcula con el medio real y queda en la línea de tiempo.
4. **"Cambiar método":** no cambia montos. El pago nuevo conserva el monto y la parte de recargo del pago original, que es lo que de verdad se cobró. Si quedara con 0 de recargo, lo pagado superaría el total de la orden.

## Preguntas (respondidas, se dejan como referencia)

**1. Pagos mixtos: ¿cómo se aplica el recargo?**
Ejemplo: venta de $1.000, tarjeta con 10% de recargo. El cliente paga $400 en efectivo y el resto con tarjeta.
- **(a) Cada medio cobra su recargo sobre lo que cubre.** Efectivo $400. La tarjeta cubre $600, con recargo $660. Total $1.060. Es lo justo: el recargo es por usar ese medio.
- **(b) Con pagos mixtos no hay recargo.** Total $1.000. Es más simple, pero alcanza con cobrar $1 en efectivo para esquivar el recargo de la tarjeta.
- **(c) Se aplica el recargo más alto sobre toda la venta.** Total $1.100, aunque la mitad se pague en efectivo.
- **Recomiendo (a).**

**2. ¿El recargo lleva impuesto?**
El recargo se calcula sobre lo que paga ese medio, que ya incluye el impuesto y el envío. La pregunta es si además se le suma impuesto al recargo.
Ejemplo: impuesto del 21% sobre productos, venta de $1.000 pagada toda con tarjeta al 10%.
- **(a) No.** $1.000 + $210 de impuesto = $1.210. Recargo: 10% de $1.210 = $121. **Total $1.331.**
- **(b) Sí.** Igual que (a), y al recargo se le suma el 21%: $121 + $25,41. **Total $1.356,41.**
- **Recomiendo (a).** Es la regla de hoy para el envío: el impuesto va solo sobre los productos. Si el comercio tiene que facturar el recargo con impuesto, conviene verlo con su contador antes de cambiarlo.

**3. Un pedido online elegido con un medio y pagado en el local con otro.**
Ejemplo: el comprador eligió tarjeta (10%) y su pedido de $1.000 quedó en $1.100. Al retirarlo paga en efectivo.
- **(a) Se recalcula con el medio real.** El cajero registra el pago en efectivo, el recargo pasa a 0 y el pedido queda en $1.000. Al revés también: si eligió transferencia y paga con tarjeta, se le suma el 10%. El cambio queda en la línea de tiempo.
- **(b) Se respeta lo que eligió online.** Paga $1.100 aunque sea en efectivo, o $1.000 aunque sea con tarjeta.
- **Recomiendo (a).** El recargo es por cómo se paga de verdad. Mercado Pago no tiene este problema: el pago se hace online con el medio elegido.

**4. "Cambiar método" (punto 13) sobre un pago que ya se cobró.**
Ejemplo: se cobró $1.000 "en efectivo", pero en realidad fue con tarjeta (10%).
- **(a) No cambia montos.** Es una corrección de cómo se registró: lo que entró fueron $1.000. El pago nuevo queda con 0 de recargo, porque así se cobró. El aviso al cambiar lo explica.
- **(b) Recalcula y deja un saldo.** El recargo de la tarjeta haría que falten $100, y la orden quedaría parcialmente pagada.
- **Recomiendo (a).** "Cambiar método" corrige un registro y no le cobra nada nuevo al cliente.
