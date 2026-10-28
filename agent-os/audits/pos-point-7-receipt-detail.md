# Punto 7 — Ticket y detalle de la orden

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-26), falta la prueba manual**.

## Resultado

- **Tests:**
  - `__tests__/features/sales/receipt-lines.test.ts`: 8 tests puros (`getLineCampaigns`, `buildReceiptLines` incluida la orden vieja que no cierra, `getCashTendered`).
  - En los tests de integración se sumó que las ventas del POS y de la tienda online con campaña guardan `lineCampaigns` con el nombre, y que **renombrar la campaña después no cambia lo guardado**. Corridos solos: POS 17/17, tienda 5/5.
- **Suite completa:** **1087 pass / 424 fail / 127 errors**. Antes daba 1079 / 424 / 127: **ninguna falla nueva**.
- **`tsc --noEmit`:** 0 errores.
- **eslint:** sin errores en los archivos tocados (se corrigió el orden de imports).
- **Hecho:**
  - el ticket muestra renglones brutos con "Descuento · Campaña" debajo, sin tachados, y "Recibido $X" en el efectivo;
  - el detalle del panel muestra "−$200 · Campaña" en cada producto y "Recibido · Vuelto" en el pago;
  - el seguimiento del comprador muestra los mismos renglones y el desglose Subtotal / Descuento / IVA / Envío / Total;
  - el evento `CREATED` guarda `lineCampaigns` en los dos canales (reemplaza el `saleEventIds` del punto 4).
- **Privacidad:** el seguimiento del comprador resuelve los nombres de campaña en el servidor y **no** le manda la `metadata` del historial, donde también están los avisos de ventas sin conexión.
- **Pruebas manuales:** sección "Punto 7" de `pos-manual-test-plan.md` (11 escenarios).

## Objetivo

Que **cada pantalla que muestra una orden ya grabada** cierre la cuenta a la vista con los datos que ahora se guardan bien (puntos 4 y 6):
- subtotal bruto, descuento, impuesto y envío;
- vuelto aparte;
- precio normal y precio final por renglón.

Aplica al ticket, al detalle del panel y al seguimiento que ve el comprador.

---

## Qué encontré

Pantallas que muestran montos de una orden ya grabada:

| Pantalla | Archivo | Estado |
|---|---|---|
| **Ticket** (imprimir) | `features/sales/components/print/order-receipt.tsx` | Bloque de totales ✅ (Subtotal − Descuento + Impuestos + Envío = TOTAL). Vuelto ✅ desde `metadata.change` (punto 4). **Renglones ❌** (abajo) |
| **Detalle del panel**, resumen financiero | `order-detail/order-details-card.tsx` | ✅ Subtotal, Descuento, Impuesto y Envío, más el Total en el encabezado |
| **Detalle del panel**, productos | `order-detail/order-item-card-row.tsx` | ✅ Total del renglón (neto) y "−descuento" debajo |
| **Detalle del panel**, pagos | `order-detail/payment-card-row.tsx` | **❌ El vuelto no se ve.** Un pago de $1.500 en efectivo con $500 de vuelto aparece solo como "Efectivo $1.000" |
| **Seguimiento del pedido** (comprador) | `features/storefront/components/order-summary-section.tsx` + `orders/data/get-storefront-order-tracking.data.ts` | **❌ Solo renglones y total.** Con IVA, el comprador ve "Remera × 1: $1.000" y "Total $1.210", sin saber de dónde salen los $210. Tampoco ve descuento ni envío |
| Mis pedidos / tarjetas de pedido (comprador) | `storefront-order-card.tsx`, `storefront-order-summary.tsx`, `storefront-claimable-order-card.tsx` | ✅ Solo el total, que es correcto |
| Éxito del POS, "Últimas ventas" | `checkout-success-overlay.tsx`, `pos-last-orders-drawer.tsx` | ✅ Solo el total |

### El problema de los renglones del ticket
Hoy cada renglón muestra **Cant. × P. Unit. = Total**, pero:
- `P. Unit.` es `unitPrice`, el **precio normal**;
- `Total` es `lineTotal`, el total **con descuento**.

**Ejemplo, con la campaña del 20%:**
- renglón: "Remera · 1 · **$1.000** · **$800**";
- bloque de totales: "Subtotal **$1.000** − Descuento $200 = $800".

1 × $1.000 no da $800, y la suma de los renglones ($800) no da el Subtotal ($1.000). La cuenta del bloque cierra, pero la de los renglones no.

### Ventas viejas
- Las que tienen el subtotal grabado ya descontado se corrigen en el **punto 9** (migración de datos).
- El vuelto de las ventas viejas, cuando el pago guardaba lo entregado, se sigue calculando como "efectivo − total". Esto ya funciona (`getCashChange`).

---

## Qué se hace

### A. Renglones del ticket (ver la pregunta 1)
**Propuesta:** el renglón se ve en precio normal y, si tuvo descuento, debajo va una línea del descuento:

```
Remera básica — SKU-1        1    $1.000,00    $1.000,00
   Descuento                                    −$200,00
```

Así la suma de los renglones da el Subtotal, y Subtotal − Descuento da el neto, como en los tickets de supermercado.
- `Total` del renglón = `unitPrice × cantidad` (bruto).
- Si `lineDiscount > 0`, sub-renglón "Descuento −$X".

### B. Ticket: efectivo recibido y vuelto
En el bloque "Pagado con", para el efectivo con vuelto guardado:

```
Efectivo                                       $1.000,00
   Recibido $1.500,00 · Vuelto $500,00
```

El "Vuelto" que ya se muestra abajo sigue igual. En las ventas viejas sin `metadata` solo se ve el vuelto calculado, como hoy.

### C. Detalle del panel: vuelto en el pago
`payment-card-row.tsx`: si el pago en efectivo tiene `metadata.change`, debajo del monto va "Recibido $1.500 · Vuelto $500", con el mismo estilo que los datos del alias. Se agrega `getMetaNumber` (ya existe en `payment-metadata.utils.ts`).

### D. Seguimiento del pedido (comprador)
- `get-storefront-order-tracking.data.ts` suma `subtotal`, `discountTotal`, `taxTotal` y `shippingTotal` a los datos.
- `order-summary-section.tsx` muestra, entre los renglones y el total, las líneas **Subtotal**, **Descuento** (si hay), **IVA** (si hay) y **Envío** (si hay), igual que el resumen del checkout.
- Los renglones muestran el precio normal y el descuento, igual que en el ticket (A).
- Tipos y traducciones (`storefront.orderTracking.orderSummary`).

### E. Una sola función para "la cuenta cierra"
Nueva función pura `buildReceiptLines(order)` en `features/sales/utils/receipt-lines.ts`. Arma los renglones (bruto, descuento, neto) y verifica la cuenta (`subtotal − descuento + impuesto + envío = total`). La usan el ticket y el seguimiento del comprador.

Si una orden **no cierra**, por ejemplo una vieja que todavía no pasó por el punto 9, la función **no inventa números**: muestra lo grabado y devuelve una marca `isConsistent: false`. En desarrollo esa marca escribe un `console.warn` con la orden. Así detectamos datos raros sin romper el ticket.

### F. Tests (antes que el código)
- `buildReceiptLines`:
  - renglón sin descuento;
  - renglón con descuento (bruto, descuento, neto);
  - varios renglones: la suma da el subtotal;
  - con impuesto y envío: la cuenta cierra;
  - orden vieja con el subtotal neto: `isConsistent: false`, sin cambiar números.
- `getCashChange` / recibido: el efectivo con `metadata` devuelve lo recibido y el vuelto.
- Datos del seguimiento: devuelve las cuatro líneas nuevas (unitario, sobre el mapeo).

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/utils/receipt-lines.ts` + tipos | **nuevo**: renglones (bruto, descuento con nombre de campaña, neto) y verificación de la cuenta |
| `features/sales/utils/line-campaigns.ts` | **nuevo**: lee del evento `CREATED` qué campaña se aplicó a cada renglón |
| `features/sales/services/pos-order-transaction.service.ts` | el evento `CREATED` guarda `lineCampaigns` en lugar de `saleEventIds` |
| `features/storefront/orders/data/create-storefront-order.data.ts` | el evento `CREATED` también guarda `lineCampaigns` |
| `features/sales/types/order-event-payloads.types.ts` | tipo de `lineCampaigns` |
| `features/sales/components/print/order-receipt.tsx` | renglones brutos + "Descuento · Campaña"; recibido/vuelto |
| `features/sales/components/order-detail/order-detail-items-fetcher.tsx`, `order-detail-items-list.tsx`, `order-item-card-row.tsx` | nombre de la campaña junto al "−descuento" de cada producto |
| `features/sales/components/order-detail/payment-card-row.tsx` | recibido/vuelto |
| `features/sales/utils/payment-metadata.utils.ts` | `getCashTendered` (lo recibido) |
| `features/storefront/orders/data/get-storefront-order-tracking.data.ts` + `types/tracking.types.ts` | 4 montos nuevos + nombre de campaña por renglón |
| `features/storefront/components/order-summary-section.tsx` | líneas de la cuenta y renglones como el ticket |
| `messages/es.json`, `messages/en.json` | "Recibido", "Vuelto", "Descuento", "IVA", "Envío" donde falten |

No se toca la DB.

## Pruebas manuales (se suman a `pos-manual-test-plan.md`)
1. **Venta con campaña 20%:** el ticket muestra el renglón a $1.000 con "Descuento −$200" debajo. La suma de los renglones da el Subtotal.
2. **Venta con 2 productos, uno con campaña y otro sin:** los renglones suman el subtotal y el total cierra.
3. **Efectivo de más:** en el ticket y en el detalle del panel se ve "Recibido $1.500 · Vuelto $500".
4. **Seguimiento de un pedido online con IVA y envío:** muestra Subtotal, IVA, Envío y Total, y la cuenta cierra.
5. **Orden vieja** (antes del punto 9): el ticket se ve como antes y no se rompe.

---

## Decisiones (2026-10-26)

1. **Renglones del ticket: opción (a).** Cada renglón va a precio normal y, si tuvo descuento, lleva una línea "Descuento" debajo. **No se tacha nada.** El seguimiento del comprador usa el mismo formato.
2. **Se muestra el nombre de la campaña, guardado en el historial de la orden (opción b, sin tocar la DB).** Diseño:
   - **Qué se guarda:** al crear la orden, el evento `CREATED` guarda `lineCampaigns`, un mapa del **id de cada renglón de la orden** a `{ saleEventId, name }` con el nombre de la campaña **en ese momento**. Se usa el id del renglón y no el orden de la lista, porque la lista de renglones no siempre vuelve en el mismo orden. Si después se renombra o se borra la campaña, el ticket sigue mostrando el nombre original.
   - **Dónde:**
     - en el POS (reemplaza el `saleEventIds` del punto 4, que todavía no se publicó);
     - en la tienda online (hoy su evento `CREATED` no guarda ninguna campaña).
   - **Cómo se lee:** una función pura `getLineCampaigns(events)` devuelve "renglón → nombre de la campaña". La usan:
     - **el ticket:** "Descuento · Finde 20%";
     - **el detalle del panel:** el nombre junto al "−$200" de cada producto;
     - **el seguimiento del comprador:** igual que el ticket. Para eso, `get-storefront-order-tracking.data.ts` suma la `metadata` del evento `CREATED`.
   - **Ventas viejas** (sin `lineCampaigns`): se ve "Descuento" sin nombre.
   - **Tests extra:**
     - `getLineCampaigns`: con mapa, sin mapa (venta vieja), sin evento `CREATED`;
     - integración: una venta del POS y una de la tienda online con campaña guardan `lineCampaigns` con el nombre;
     - renombrar la campaña después no cambia lo guardado.
   - **Pruebas manuales extra:**
     - venta con campaña: el ticket, el detalle y el seguimiento muestran "Descuento · Finde 20%";
     - renombrar la campaña: el ticket sigue diciendo "Finde 20%";
     - venta vieja: "Descuento" sin nombre.

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Cómo mostramos los renglones con descuento en el ticket?**
- **(a) Precio normal en el renglón y "Descuento" debajo** (la propuesta):
  ```
  Remera   1   $1.000   $1.000
     Descuento          −$200
  ```
  La suma de los renglones da el Subtotal, y el bloque de abajo resta el descuento total. Es el formato de los tickets de supermercado.
- **(b) Precio final en el renglón**, con el normal tachado:
  ```
  Remera   1   ~~$1.000~~ $800   $800
  ```
  Es más corto, pero entonces el bloque de abajo debería arrancar del neto, sin restar otra vez el descuento. Eso cambia el formato de "Subtotal − Descuento" que ya usan el panel y el resumen.
- **Recomiendo (a)**, para que el ticket, el detalle del panel y el resumen del checkout hablen el mismo idioma.

**2. ¿Mostramos el nombre de la campaña en el renglón?**
- **Contexto:** hoy el renglón grabado no guarda qué campaña se aplicó; se guarda aparte, en el historial de la orden (desde el punto 4). Mostrar "Descuento · Finde 20%" implica leer ese historial en el ticket, o guardar el nombre en el renglón (eso toca la DB).
- **Propuesta:** por ahora solo "Descuento", sin nombre. Guardar la campaña en cada renglón queda en el pendiente "reportes por campaña".
- ¿Ok?
