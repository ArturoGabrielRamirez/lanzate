# M17 — "Pagar después" se controla también en el servidor

**Estado: implementado 2026-10-31.** Tests en verde (`pos-order-rules.test.ts`, `later-payments.test.ts`); falta QA manual (sección M17 de `pos-manual-test-plan.md`).

Auditoría: `sales-full-audit-2026-10-28.md`, M17.

---

## Estado en código (2026-10-31)

- `StoreCheckoutSettings.payLaterEnabled` (Ajustes → Pagos, "Envíos/retiros sin pago", por defecto `true`) solo se lee en la pantalla del POS: `checkout-single-step.tsx` saca "Pagar después" del menú y `pos-checkout-form-content.tsx` apaga la tecla `2`.
- `createOrderTransaction` ya tiene `context.settings`, pero nunca mira `payLaterEnabled`: una llamada directa con `checkoutMode: 'UNPAID'` crea la orden.
- **Reservar con $0 de seña** hace lo mismo que "pagar después", y encima aparta mercadería: la reserva del POS se crea con `expiresAt: null` y el job de vencimiento solo mira pedidos online. La pantalla deja confirmar una reserva sin cobrar nada aunque el ajuste esté apagado.
- **PREORDER** está oculto en la pantalla (`checkout-form.ts`: no hay forma de resolverlo cuando llega stock), pero el servidor lo acepta, también con $0.
- La tienda online no está afectada: siempre crea `RESERVED` con su propio vencimiento.
- Hueco en la pantalla: mientras cargan los ajustes se asume "prendido"; si el cajero elige "Pagar después" y después llega "apagado", el modo queda en `UNPAID` aunque ya no figure en el menú.

---

## Cambio

### 1. Servidor (`createOrderTransaction`, paso 4)

Una función pura, `checkPayLaterAllowed({ checkoutMode, payments, payLaterEnabled })`, devuelve qué regla se rompe:

| Caso | Online | Offline |
|---|---|---|
| `PREORDER` (siempre, sin importar el ajuste) | Se rechaza (`PREORDER_NOT_AVAILABLE`) | Se rechaza igual: la pantalla no puede generarlo, así que solo llega de una llamada armada a mano |
| `UNPAID` con el ajuste apagado | Se rechaza (`PAY_LATER_NOT_ENABLED`) | Se registra con la advertencia `PAY_LATER_NOT_ENABLED` |
| `RESERVED` sin seña (ningún pago que quede > $0) con el ajuste apagado | Se rechaza (`RESERVATION_DEPOSIT_REQUIRED`) | Se registra con la advertencia `RESERVATION_WITHOUT_DEPOSIT` |

La seña se mira sobre los pagos ya validados (`paymentResult.payments`), así que un pago en efectivo que no cubre nada no cuenta.

Offline sigue la regla del resto (M6-M8): la venta ya pasó en el mostrador, se registra y el dueño recibe `ORDER_OFFLINE_WARNINGS`.

### 2. Pantalla del POS

- Si los ajustes llegan con "pagar después" apagado y el modo es `UNPAID`, vuelve a "Pagado".
- Con el ajuste apagado, "Reservar" exige una seña mayor a $0: el botón Confirmar se apaga y aparece un aviso en el pie.
- Si el servidor rechaza por `PAY_LATER_NOT_ENABLED` o `RESERVATION_DEPOSIT_REQUIRED`, la pantalla vuelve a leer los ajustes (los que tenía estaban viejos).

### 3. Mensajes

- `errors.order.payLaterNotEnabled`, `errors.order.reservationDepositRequired`, `errors.order.preorderNotAvailable`.
- Advertencias offline: `store.sales.offline.warnings.payLaterNotEnabled`, `reservationWithoutDeposit`.
- Aviso del pie: `store.sales.pos.checkout.depositRequired`.

### 4. Tests

- `pos-order-rules.test.ts`: la función pura, todos los casos.
- `later-payments.test.ts` (contra la base): `UNPAID` y reserva sin seña con el ajuste apagado se rechazan; con seña pasa; `PREORDER` se rechaza; offline se registra con advertencia.

### Fuera de alcance

- Un interruptor propio para "Reservar" (campo nuevo + migración).
- Vencimiento de las reservas del POS.

---

## Pruebas manuales

Ver `pos-manual-test-plan.md`, sección M17.
