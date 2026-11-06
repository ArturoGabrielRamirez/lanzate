# M4 (resto) — Anular un pago bloquea el pedido

**Estado: implementado (2026-11-04).** Se siguió el plan tal cual, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, M4 (nota "Hallazgo (2026-10-31), anular un pago"), la fila M4 de "Qué queda: código" y la nota "Relacionado (M4)" de D7. Relacionado: `sales-d7-unpaid-handover.md` (línea 34 y la nota ℹ️ del paso 1).

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Si alguna línea ya no coincide (otra sesión puede haber cambiado algo), ajustá el plan a lo que haya y anotalo al final de este archivo.

---

## Auditoría contra el código (revisado 2026-11-01)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| Cancelar bloquea el pedido (M4 original) | `cancel-order.service.ts:43` llama a `lockOrderForUpdateData` antes de leer | ✅ Resuelto |
| Anular un pago no bloquea el pedido | `void-order-payment.service.ts:37-40` abre la transacción y llama directo a `voidOrderPaymentData`, que lee el pago (`void-order-payment.data.ts:20`) y el estado del pedido (`:30-38`) sin candado | ⏳ Sí |
| Los demás sí bloquean | Cobrar (`add-order-payment.service.ts:80`), cambiar el medio (`change-order-payment-method.service.ts:60`), devoluciones (`create-order-refund.service.ts:45`, `process-mp-refund.service.ts`, `assign-order-refund-items.service.ts:39`), MP (`apply-mp-payment-to-order.service.ts:121`), extender reserva y entregar/D7 (`update-order-fulfillment.service.ts:57`) | ✅ Sí, anular es el único que no |

### Lo que rompe hoy (y por qué solo el candado no alcanza para todo)

1. **Anular + cobrar el saldo.** Pedido de $100 con $60 en efectivo, `OPEN`. B cobra $40: bloquea, ve saldo $40, graba, queda `PAID` → `COMPLETED`. A anula los $60 a la vez: leyó "`OPEN`, `CAPTURED`" antes de que B confirmara. Recién se frena en `refreshOrderSurchargeData`, que escribe la fila del pedido; cuando B confirma, A sigue y `recalculateOrderPaymentStatus` deja `PARTIALLY_PAID` sobre un pedido `COMPLETED`. **El candado lo arregla.**
2. **Anular + entregar (D7).** La entrega bloquea, ve `PAID` y completa el pedido. La anulación sin candado pasa igual: queda entregado sin cobrar y sin la confirmación de D7. **El candado lo arregla:** si anular va primero, la entrega ve "sin cobrar" y aplica D7 (rechaza o pide confirmar); si la entrega va primero, anular ve `COMPLETED` y se rechaza.
3. **Dos anulaciones del mismo pago** (doble clic, dos pestañas). Las dos leen `CAPTURED` y pasan; quedan dos eventos `PAYMENT_UPDATED`. **El candado lo arregla:** la segunda lee `CANCELLED` y se rechaza. Pero hoy el rechazo es un texto en inglés que el usuario vería tal cual (`translateMessageKey` en `payment-card-row.tsx:72` no lo traduce). **Falta pasar los errores a claves.**
4. **Devolución + anulación.** Las devoluciones son del pedido, no de un pago (M20, `create-order-refund.service.ts:78-80`), y se permiten en cualquier estado (`:53`), así que un pedido `OPEN` puede tener devoluciones. Pedido de $100, $60 en efectivo; se devuelven $60; después se anula ese pago de $60. Queda "cobrado $0, devuelto $60": la plata vuelve dos veces, y el "saldo a devolver" (`paidTotal − devuelto`) queda negativo. **El candado no lo arregla:** solo ordena las dos operaciones, y si la devolución va primero, igual se llega a ese estado. **Falta una regla nueva:** no se anula un pago si lo cobrado que queda no cubre lo devuelto. (Al revés, anular primero y devolver después, ya está bien: la devolución mira `paidTotal − devuelto` bajo el candado.)

### Todos los caminos revisados

- **Quién anula:** solo `voidOrderPaymentAction` (`void-order-payment.action.ts`, permiso `can_process_refunds`) → `voidOrderPaymentService` → `voidOrderPaymentData`. Desde la pantalla, solo `payment-card-row.tsx:70`. No hay procesos automáticos que anulen.
- **Stock:** anular no toca stock (`void-order-payment.data.ts:12`) y no cambia. Sin candados de `variant_inventory`, así que bloquear el pedido no puede trabarse con los candados de stock.
- **Mercado Pago:** los pagos MP no se anulan (`:28`), pero sus devoluciones (incluidas las `PENDING`, A1-MP) cuentan como "devuelto" en la regla nueva, igual que en las devoluciones.
- **Pedido cerrado:** `CANCELLED` y `COMPLETED` siguen rechazados (`:36-38`), ahora leídos bajo el candado. La pantalla ya no ofrece anular en esos estados (`payment-card-row.tsx:49-53`); no cambia.
- **Envío despachado y después anulado:** sigue permitido (el pedido está `OPEN`). Ya tiene test: `unpaid-handover.integration.test.ts:262` ("a payment voided after dispatching"). No debe romperse.

---

## Cambio

### 1. Servidor — `features/sales/data/void-order-payment.data.ts`

El candado va en la función de datos, no en el service, para que cualquier otro que la llame quede cubierto.

- **Primera línea de la función:** `await lockOrderForUpdateData(tx, orderId)` (import de `@/features/sales/data/lock-order-for-update.data`). Recién después se leen el pago y el pedido.
- **Errores con claves** (`PosOrderError` de `@/features/sales/utils/pos-order-error`, como `add-order-payment.service.ts:94`) en vez de `new Error('…')` en inglés:

  | Hoy | Nuevo |
  |---|---|
  | `Payment not found` / `does not belong to order` | `ORDER_ERROR_MESSAGES.NOT_FOUND` (ya existe) |
  | `Only CAPTURED payments can be voided…` | `ORDER_ERROR_MESSAGES.PAYMENT_ALREADY_VOIDED` (nuevo) |
  | `MercadoPago payments cannot be voided manually` | `ORDER_ERROR_MESSAGES.PAYMENT_NOT_VOIDABLE` (nuevo) |
  | `Cannot void payment on a CANCELLED/COMPLETED order` | `ORDER_ERROR_MESSAGES.PAYMENT_VOID_ORDER_CLOSED` (nuevo) |

  Revisá cómo arma el mensaje `PosOrderError` y cómo lo devuelve `actionWrapper`, para que `result.message` llegue como la clave (es lo que hace hoy "cobrar" con `ORDER_ALREADY_PAID`).

  ℹ️ Un pago `CANCELLED` siempre viene de anular o de cambiar el medio (`change-order-payment-method.service.ts:86-89` deja el viejo `CANCELLED` y crea otro). En los dos casos "ya fue anulado o reemplazado" es correcto para el que perdió la carrera; el texto lo dice así.

- **Regla nueva, después de los chequeos de arriba y antes de escribir:**

  ```ts
  // A refund already given back must stay covered by what's still charged:
  // refunds belong to the order, not to a payment (M20), so voiding the payment
  // they came out of would give the money back twice
  const otherCaptured = await tx.orderPayment.aggregate({
    where: { orderId, status: 'CAPTURED', id: { not: paymentId } },
    _sum: { amount: true },
  })
  const remainingPaid = otherCaptured._sum.amount ?? new Prisma.Decimal(0)
  const refunded = await sumSucceededOrderRefundsData(tx, orderId, { includePending: true })
  if (remainingPaid.lessThan(refunded)) {
    throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_VOID_REFUNDED, { amount: refunded.toNumber() })
  }
  ```

  - Se suma desde los pagos y no desde `order.paidTotal`, para no depender de que `paidTotal` esté al día.
  - `includePending: true`: una devolución MP en camino ya se está devolviendo (misma cuenta que `create-order-refund.service.ts:64`).
  - Igual que las devoluciones, se compara contra el monto de los pagos con recargo incluido (`paidTotal` es la suma de `amount` de los `CAPTURED`, `recalculate-order-payment-status.data.ts:37-40`).
  - Pedido sin devoluciones: `refunded = 0` y la regla nunca rechaza. No cambia nada para el caso común.

- **Comentario JSDoc de la función:** sumar que bloquea el pedido primero (como cobrar, cancelar, devolver y entregar), por qué, y la regla de las devoluciones.

### 2. Mensajes

- `features/sales/constants/messages.ts`, dentro de `ORDER_ERROR_MESSAGES`, cerca de `ORDER_ALREADY_PAID`:
  - `PAYMENT_ALREADY_VOIDED: 'errors.order.paymentAlreadyVoided'`
  - `PAYMENT_NOT_VOIDABLE: 'errors.order.paymentNotVoidable'`
  - `PAYMENT_VOID_ORDER_CLOSED: 'errors.order.paymentVoidOrderClosed'`
  - `PAYMENT_VOID_REFUNDED: 'errors.order.paymentVoidRefunded'`
- `messages/es.json` y `messages/en.json`, en el bloque `errors.order` (al lado de `alreadyPaid`, `es.json:892` / `en.json:888`). Textos sugeridos:
  - `paymentAlreadyVoided`: "Este pago ya fue anulado o reemplazado. Actualizá la página." / "This payment was already voided or replaced. Refresh the page."
  - `paymentNotVoidable`: "Los pagos de Mercado Pago no se anulan desde acá: hacé una devolución." / "Mercado Pago payments can't be voided here: make a refund instead."
  - `paymentVoidOrderClosed`: "El pedido ya está completado o cancelado: no se puede anular el pago." / "The order is already completed or cancelled: the payment can't be voided."
  - `paymentVoidRefunded`: "Este pedido tiene devoluciones por {amount}: si anulás el pago, la plata se devolvería dos veces." / "This order has {amount} in refunds: voiding the payment would give the money back twice."
  - Revisá cómo otros mensajes con `{amount}` formatean el monto (por ejemplo `unpaidHandoverNotAllowed`) y hacé lo mismo.
- No hace falta tocar `payment-card-row.tsx`: ya muestra `translateMessageKey(result.message, …)`. Verificá que pase los parámetros (`{amount}`); si `translateMessageKey` no los recibe, mirá cómo lo resuelven los errores de D7 en `fulfillment-action-buttons.tsx` y copiá eso.

### 3. Service — `features/sales/services/void-order-payment.service.ts`

- `ORDER_ERROR_MESSAGES.NOT_FOUND` ya se usa (`:33`). No cambia nada más; el candado vive en la capa de datos.
- Actualizar el JSDoc: "The order is locked first (in voidOrderPaymentData), like charging, cancelling, refunding and handing over" (M4).

---

## Tests

Contra la base de dev real: una carrera solo se prueba con candados de verdad. Archivo nuevo: `__tests__/features/sales/void-payment-concurrency.integration.test.ts`. Seguí el armado de `later-payments.test.ts` (dueño, tienda, sucursal con `CASH`/`CARD`, producto sin stock controlado, `createPosOrderService` para las ventas) y de `unpaid-handover.integration.test.ts` para los casos con entrega (`sell`, `move`, `setPayLater`).

Reglas (de memoria del proyecto, ya pasó que se colgaran los tests):
- Email de dueño propio (`void-payment-concurrency-test@example.com`) y `cleanup()` que borra todo por tienda de ese dueño, en `beforeAll` y `afterAll`. Incluir `orderRefund` y `orderRefundItem` en la limpieza.
- Toda escritura de test (`updateMany`/`deleteMany`) filtrada por tienda; correr `tsc` sobre el test antes de ejecutarlo (una clave `undefined` en un `where` borra todo).
- No esperar un servicio de base dentro de `expect().rejects`: usá un helper `rejectionOf(promise)` con try/catch (como `unpaid-handover.integration.test.ts:57`).
- Nada de consultas en un `afterEach` async; reseteo por test en `beforeEach` si hace falta.

**Cómo forzar la carrera de forma determinista** (no confiar en `Promise.all` solo): abrir una transacción que toma el candado y lo retiene hasta que el test la suelte.

```ts
/** Holds the order lock until release() — the void started meanwhile has to wait for it. */
function holdOrderLock(orderId: string, whileHeld: (tx: PrismaTransactionClient) => Promise<void>) {
  let release!: () => void
  const released = new Promise<void>((r) => (release = r))
  let locked!: () => void
  const isLocked = new Promise<void>((r) => (locked = r))
  const done = prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)
    locked()
    await released
    await whileHeld(tx)
  }, { timeout: 30000 })
  return { isLocked, release, done }
}
```

Uso: `await hold.isLocked` → arrancar la anulación (sin `await`) → esperar ~300 ms → comprobar que la anulación sigue pendiente → `hold.release()` → `await hold.done` → `await` la anulación y mirar el resultado. Con el código de hoy la anulación no espera y el test falla; con el arreglo, espera y lee lo que dejó la otra transacción. Si para la operación que compite no podés pasar `tx` (los services abren su propia transacción), hacé la escritura equivalente dentro de `whileHeld` con la función de datos (`addOrderPaymentData`, `updateOrderFulfillmentData` + `maybeCompleteOrderLifecycle`, `createOrderRefundData` + `recalculateOrderPaymentStatus`). También vale un test con `Promise.all` de los dos services reales como complemento, siempre que el resultado esperado valga en cualquier orden.

### Casos

1. **Anular mientras se cobra el saldo** (pedido $1000, seña $600 en efectivo, `RESERVED`):
   - el cobro de $400 va primero y completa el pedido → la anulación se rechaza con `PAYMENT_VOID_ORDER_CLOSED`; el pedido queda `COMPLETED` y `PAID` con los dos pagos `CAPTURED`.
   - la anulación va primero → el pago de $600 queda `CANCELLED`, y el cobro posterior ve saldo $1000 (no $400).
   - nunca: `COMPLETED` con `paymentStatus` distinto de `PAID`/`PARTIALLY_REFUNDED`/`REFUNDED`.
2. **Anular mientras se entrega (D7)**, retiro pagado entero y todavía no retirado:
   - la entrega va primero → pedido `COMPLETED`; la anulación se rechaza con `PAYMENT_VOID_ORDER_CLOSED`.
   - la anulación va primero, con "Envíos/retiros sin pago" apagado → marcar retirado se rechaza con `UNPAID_HANDOVER_NOT_ALLOWED`.
   - la anulación va primero, con el ajuste prendido → sin confirmar, `UNPAID_HANDOVER_CONFIRMATION_REQUIRED`; confirmado, se entrega, queda la nota `unpaidHandover` y **el stock no se descuenta dos veces** (ya se descontó al cobrar; `hasSaleDeductionData`).
3. **Dos anulaciones del mismo pago** (`Promise.all` de dos `voidOrderPaymentService`): una sale bien, la otra se rechaza con `PAYMENT_ALREADY_VOIDED`; hay un solo `OrderEvent` `PAYMENT_UPDATED` de anulación.
4. **Devolución primero, anulación después** (pedido $1000 `OPEN`, seña $600 en efectivo, devolución de $600 con `createOrderRefundService`): anular el pago se rechaza con `PAYMENT_VOID_REFUNDED`; el pago sigue `CAPTURED`.
   - variante: devolución de $200 y dos pagos de $300 → anular uno pasa (quedan $300 ≥ $200); anular el segundo se rechaza ($0 < $200).
   - variante MP: una devolución `PENDING` (creada directo en la base, como en `mp-partial-refunds.integration.test.ts`) cuenta igual que una `SUCCEEDED`.
5. **Anulación primero, devolución después**: tras anular la seña de $600, una devolución de $600 se rechaza con `REFUND_EXCEEDS_REFUNDABLE_BALANCE` (ya funciona; el test lo deja fijo).
6. **Sin devoluciones, como antes**: anular una seña deja `UNPAID` y no hay rechazo nuevo.

### Tests existentes que tienen que seguir pasando

- `__tests__/features/sales/later-payments.test.ts` (anular desde un empleado, `:138-146`).
- `__tests__/features/sales/payment-surcharges.test.ts` (`:224`, anular saca el recargo).
- `__tests__/features/sales/unpaid-handover.integration.test.ts` (`:262`, anulado después de despachar).
- `__tests__/features/sales/refund-concurrency.integration.test.ts`.
- Buscá con grep otros tests que esperen los textos viejos en inglés ("can be voided", "Cannot void") y pasalos a las claves. Al 2026-11-01 no había ninguno.

### Verificación final

- `bun test` de los archivos de arriba más el nuevo.
- `bunx tsc --noEmit` (los errores previos de `__tests__/` de auth, stores y billing se ignoran; ninguno nuevo).
- `bun lint` sobre los archivos tocados.

---

## Documentación (al terminar)

- `sales-full-audit-2026-10-28.md`:
  - M4: la nota "⏳ Hallazgo (2026-10-31), anular un pago" pasa a "✅ Hecho (fecha)", con una línea de qué se hizo (candado, errores con claves, regla de devoluciones) y el link a este archivo.
  - "Qué queda: código": sacar la fila M4 (línea ~104).
  - D7: la nota "⏳ Relacionado (M4)" (línea ~1150) pasa a ✅.
  - Si la regla de devoluciones necesita un punto propio, anotarla dentro de M4 (es parte del mismo arreglo), no como hallazgo nuevo.
- `sales-d7-unpaid-handover.md`: la nota ℹ️ del paso 1 ("Anular un pago todavía no bloquea el pedido…") pasa a resuelta, con referencia a este archivo.
- `pos-manual-test-plan.md`, sección "Auditoría 2026-10-28 · Bloque 3": agregar filas (seguir la numeración, V.14 en adelante):
  - **V.14 Anular mientras se cobra:** en dos pestañas abrí la misma seña; en una tocá "Anular pago" y en la otra cobrá el saldo, lo más juntos posible → una de las dos avisa ("ya está completado" o se cobra el total); nunca queda completado con el pago anulado.
  - **V.15 Doble anulación:** en dos pestañas anulá el mismo pago → la segunda dice "Este pago ya fue anulado o reemplazado".
  - **V.16 Anular con devolución:** en una seña de $600, devolvé $600 y después tocá "Anular pago" → avisa que la plata se devolvería dos veces y no anula.
- Este archivo: cambiar el estado a "implementado (fecha)", con lo que haya cambiado respecto del plan.
- Commit: ver la memoria `shared_checkout_commits` (índice de git propio + `update-ref`; el checkout se comparte con otras sesiones).

---

## Fuera de alcance

- La pantalla no cambia qué botones muestra: "Anular" sigue apareciendo en pedidos abiertos aunque tengan devoluciones; el servidor decide y el mensaje explica. Si se quiere ocultarlo de antemano, es un cambio aparte en `payment-card-row.tsx` (la tarjeta tendría que recibir el total devuelto del pedido).

---

## Lo que cambió al implementar (2026-11-04)

- **`payment-card-row.tsx`:** sí hubo que tocarlo, un poco más de lo previsto en "No hace falta tocar": `translateMessageKey(result.message, tGlobal, unexpectedError)` no pasaba el 4.º argumento (`values`), así que `{amount}` de `paymentVoidRefunded` no interpolaba. Se agregó `result.messageValues`, siguiendo el mismo patrón que `fulfillment-action-buttons.tsx`.
- **Tests — no se usó el helper `holdOrderLock`/`whileHeld` de este plan.** Replicar `addOrderPaymentData` o `updateOrderFulfillmentData` a mano dentro de `whileHeld` (con su cálculo de balance, `validatePosPayments`, `refreshOrderSurchargeData`, etc.) duplicaba de forma riesgosa la lógica real de los services. En cambio, `void-payment-concurrency.integration.test.ts` prueba cada carrera con **tres** casos: dos secuenciales y deterministas (que ganó cada uno, ida y vuelta) más uno con `Promise.allSettled` de los services reales que solo verifica el invariante ("nunca completado con el pago anulado" / "nunca entregado sin la nota de D7") sin importar quién ganó el candado — el mismo patrón que ya usan `refund-concurrency.integration.test.ts` y `later-payments.test.ts` ("dos pagos con tarjeta a la vez").
- **El caso 1 del plan (pedido $1000, seña $600, RESERVED) no completa solo con pagar el saldo:** `resolveFulfillmentState` crea una entrega `PENDING` para cualquier `checkoutMode` que no sea `PAID` (ver `features/sales/utils/resolve-fulfillment-state.ts`), y `maybeCompleteOrderLifecycle` exige que *todas* las entregas estén `COMPLETED` además de cobrado. El test de ese caso primero entrega temprano sin cobrar del todo (D7, `confirmUnpaidHandover: true`) para dejar solo el pago pendiente, y ahí sí corre la carrera del plan.
- **El caso 2 (D7) con `sale()` por defecto (`checkoutMode: 'PAID'`, `fulfillmentType: 'PICKUP'`) completa la entrega en el momento de crear el pedido** (`resolveFulfillmentState`: "PAID + PICKUP + sin `scheduledFor` → COMPLETED / PICKED_UP", venta instantánea). El test usa `checkoutMode: 'UNPAID'` al crear y cobra después con `addOrderPaymentService`, como hace `unpaid-handover.integration.test.ts`.
- Todo lo demás (candado en `voidOrderPaymentData`, los 4 mensajes nuevos, la regla de devoluciones, el JSDoc) se implementó igual que en el plan.
