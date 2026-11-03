# Bajo "seña al cancelar" — Obligar a elegir qué pasa con la plata cobrada en el local

**Estado: implementado (2026-11-03).** Se siguió el plan tal cual, con una decisión tomada al implementar (sección 6: se eligió la opción (b)).

- `get-order-local-refundable-amount.data.ts`: tal cual el plan.
- `cancel-order.service.ts`: el reembolso o la nota de "se queda con la seña" quedan dentro de la misma transacción que cancela, bajo el mismo candado — nunca dos pasos sueltos.
- `cancel-order.action.ts`: chequea los dos permisos antes de llamar al servicio; si falta `can_process_refunds` y hay plata local, no llega a cancelar nada.
- Pantalla (`cancel-order-dialog.tsx`): el botón de confirmar queda deshabilitado (no un schema condicional) hasta que haya una decisión completa — la opción (b) del punto 6, por ser el mismo patrón que ya usa `pos-checkout-form-content.tsx` para "Pagar después".
- Tests: `cancel-order-deposit.integration.test.ts` (7 casos nuevos, incluido el del techo doble) + `later-payments.test.ts` y `order-cancel-refund.service.test.ts` para confirmar que no se rompió nada existente — los 2 fallos de este último archivo son preexistentes (una sucursal de prueba sin medios de pago configurados, nada que ver con este cambio).
- `tsc --noEmit` y `eslint` limpios.

Auditoría: `sales-full-audit-2026-10-28.md`, bajo "seña al cancelar" (nota "Decidido 2026-11-01... el diálogo de cancelar obliga a elegir...").

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Si alguna línea ya no coincide, ajustá el plan y anotalo al final.

---

## Decisión (2026-11-01, recordada y ampliada en esta conversación)

- El diálogo de cancelar muestra lo cobrado en el local (seña o pago parcial en efectivo, transferencia o tarjeta — **no** Mercado Pago, que ya tiene su propio aviso y su propio camino de devolución) y obliga a elegir, sin ninguna opción marcada:
  - **"Devolver $X"**: hace el reembolso en el mismo paso que cancela.
  - **"La tienda se queda con la seña"**: pide un motivo obligatorio, que queda en el historial del pedido.
- **Nuevo, decidido en esta conversación (2026-11-03):** cancelar un pedido con plata cobrada en el local exige que quien cancela tenga **los dos permisos**, `can_update_orders` **y** `can_process_refunds` — sea cual sea la opción que vaya a elegir. Si le falta el segundo, no puede cancelar ese pedido en particular; tiene que pedirle a alguien que lo tenga, o que le den el permiso. Esto evita que "cancelar" y "reembolsar" queden partidos en dos pasos con el pedido ya cancelado y la plata todavía sin resolver.

---

## Auditoría contra el código (revisado 2026-11-03)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| El diálogo solo avisa si hay pago de Mercado Pago | `cancel-order-dialog.tsx:67-74` (`hasMercadoPagoPayment`) y `:75-82` (`hasHandedOverGoods`, de D7) — nada sobre plata cobrada en el local | Sí |
| Reembolsar es un paso aparte, fácil de olvidar | El botón "Reembolsar" (`order-detail-actions-card.tsx:122-140`) es independiente del de "Cancelar"; nada los conecta | Sí |
| Reembolsar no depende del estado del pedido | `create-order-refund.service.ts:53-62`: decisión de producto ya tomada (`docs/inventory-cancel-refund.md`, hallazgo 6) — un pedido `CANCELLED` sigue siendo reembolsable a propósito | Confirma que "cancelar y después reembolsar" no choca con ninguna regla existente |

**Hallazgo nuevo de esta revisión (no estaba en la auditoría):** cancelar (`can_update_orders`) y reembolsar (`can_process_refunds`) son permisos independientes (`prisma.schema.prisma:1668,1673`, cada uno `@default(false)`, se prenden por separado por empleado). Pedirle a alguien que decida "devolver o quedarse con la plata" sin el permiso de reembolsos lo deja eligiendo algo que no le corresponde. Resuelto con la decisión de arriba: exigir los dos permisos.

**Todos los caminos revisados:**
- Solo `cancelOrderAction` → `cancelOrderService` cancela un pedido desde la pantalla. La tarea de vencimiento de reservas (`expire-reservations.service.ts`) también llama a `cancelOrderService`, pero solo cancela pedidos **online, `UNPAID`** (nunca se cobró nada): nunca tiene plata local para decidir, así que esta regla no le aplica — `depositDecision` queda sin uso en ese camino.
- `createOrderRefundService` ya es seguro de llamar bajo el mismo candado que cancelar (ver "Cambio" abajo): usa funciones de datos (`createOrderRefundData`, `recalculateOrderPaymentStatus`) que aceptan `tx`, pensadas para componerse con otras transacciones.
- Un refund no queda "atado" a un medio de pago salvo que sea de Mercado Pago (`OrderRefund.orderPaymentId` es opcional, M20): no hay forma de saber, si ya hubo una devolución manual antes, cuánto de esa plata "era" la seña. Por eso el monto a ofrecer se calcula con un techo doble (ver punto 1 de "Cambio"), nunca prometiendo más de lo que de verdad queda.

---

## Cambio

### 1. Dato nuevo — `get-order-local-refundable-amount.data.ts`

Cuánto de lo cobrado **localmente** (no Mercado Pago) sigue sin devolver, con techo en lo que el pedido todavía debe en total:

```ts
export async function getOrderLocalRefundableAmountData(tx: Tx, orderId: string): Promise<Prisma.Decimal> {
  const [order, localCaptured, refunded] = await Promise.all([
    tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { paidTotal: true } }),
    tx.orderPayment.aggregate({ where: { orderId, status: 'CAPTURED', method: { not: 'MERCADOPAGO' } }, _sum: { amount: true } }),
    sumSucceededOrderRefundsData(tx, orderId, { includePending: true }),
  ])
  const overallRemaining = Prisma.Decimal.max(0, order.paidTotal.sub(refunded))
  const local = localCaptured._sum.amount ?? new Prisma.Decimal(0)
  return Prisma.Decimal.min(local, overallRemaining)
}
```

Acepta `tx: PrismaTransactionClient | PrismaClient` (patrón ya usado en `get-checkout-settings.data.ts` y otros): la pantalla y la acción la llaman con `prisma` (para mostrar el monto y decidir si hace falta el segundo permiso), y el servicio la vuelve a llamar **dentro de su propio candado**, justo antes de reembolsar — ahí es donde de verdad importa que sea exacta.

### 2. Tipos y mensajes

- `CancelOrderActionInput` (`order-creation.types.ts`): sumar
  ```ts
  /** Solo si hay plata cobrada en el local sin resolver (bajo "seña al cancelar"). */
  depositDecision?: 'REFUND' | 'KEEP'
  /** Obligatorio si depositDecision === 'KEEP'. */
  depositKeptReason?: string
  ```
- `CancelOrderInput` (`order-management.types.ts`): sumar
  ```ts
  depositDecision?: { choice: 'REFUND' } | { choice: 'KEEP'; reason: string }
  ```
  (sin monto: el servicio lo vuelve a calcular bajo el candado, nunca confía en uno que venga de afuera).
- `ORDER_ERROR_MESSAGES` (`messages.ts`):
  - `DEPOSIT_DECISION_REQUIRED: 'errors.order.depositDecisionRequired'`
  - `DEPOSIT_KEPT_REASON_REQUIRED: 'errors.order.depositKeptReasonRequired'`
  - `CANCEL_NEEDS_REFUND_PERMISSION: 'errors.order.cancelNeedsRefundPermission'`
- `messages/es.json` / `messages/en.json`, bloque `errors.order`:
  - `depositDecisionRequired`: *"Este pedido tiene ${amount} cobrados en el local: elegí si se devuelven o la tienda se los queda."* / *"This order has ${amount} charged in person: choose whether to give it back or keep it."*
  - `depositKeptReasonRequired`: *"Contá por qué la tienda se queda con la seña."* / *"Say why the store is keeping the deposit."*
  - `cancelNeedsRefundPermission`: *"Para cancelar un pedido con plata cobrada en el local hace falta también el permiso de Procesar reembolsos."* / *"Cancelling an order with money charged in person also needs the Process refunds permission."*
- `messages/es.json` / `messages/en.json`, bloque `orders.detail.cancel`:
  - `depositAmountNotice`: *"Este pedido tiene ${amount} cobrados en el local."*
  - `depositChoiceLabel`: *"¿Qué hacemos con esa plata?"*
  - `depositRefund`: *"Devolver ${amount}"*
  - `depositKeep`: *"La tienda se queda con la seña"*
  - `depositKeptReasonLabel`: *"Motivo"*
  - `needsRefundPermissionNotice`: *"Este pedido tiene ${amount} cobrados en el local. Para cancelarlo hace falta también el permiso de Procesar reembolsos."*

### 3. Servidor — `cancel-order.service.ts`

Dentro de la misma transacción que ya bloquea el pedido (no una segunda transacción: cancelar y reembolsar quedan atómicos, nunca a medias):

- Sumar al `select`/`include` de la lectura del pedido lo necesario para `getOrderLocalRefundableAmountData` (ya cubierto, usa su propia consulta con el mismo `tx`).
- Después de `updateOrderCancelledData` (el pedido ya es `CANCELLED` en esta transacción) y antes de armar el `OrderEvent`:
  ```ts
  const localAmount = await getOrderLocalRefundableAmountData(tx, orderId)
  let depositMetadata: Record<string, unknown> = {}
  if (localAmount.greaterThan(0)) {
    if (!depositDecision) throw new PosOrderError(ORDER_ERROR_MESSAGES.DEPOSIT_DECISION_REQUIRED, { amount: localAmount.toNumber() })
    if (depositDecision.choice === 'REFUND') {
      const refund = await createOrderRefundData(tx, { orderId, amount: localAmount, currency: order.currency, reason: reasonText ?? null })
      await recalculateOrderPaymentStatus(tx, orderId)
      depositMetadata = { depositRefunded: { amount: localAmount.toNumber(), refundId: refund.id } }
    } else {
      depositMetadata = { depositKept: { amount: localAmount.toNumber(), reason: depositDecision.reason } }
    }
  }
  ```
  — el `throw` de "falta decidir" es una **segunda red de seguridad**: la acción ya lo exige antes de llegar aquí, pero el servicio no confía solo en eso (por si algún otro llamador futuro se olvida).
- El `OrderEvent` `CANCELLED` ya existente suma `...depositMetadata` a su `metadata`, junto a `handedOverNotRestocked` (D7).
- `CancelOrderInput` recibe `depositDecision` (ver punto 2); se desestructura al principio de la función.

### 4. Acción — `cancel-order.action.ts`

Antes de llamar a `cancelOrderService`:

```ts
const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')
const localAmount = await getOrderLocalRefundableAmountData(prisma, input.orderId)

if (localAmount.greaterThan(0)) {
  if (!accessContext.isOwner && !accessContext.permissions.can_process_refunds) {
    throw new Error(ORDER_ERROR_MESSAGES.CANCEL_NEEDS_REFUND_PERMISSION)
  }
  if (!input.depositDecision) throw new Error(ORDER_ERROR_MESSAGES.DEPOSIT_DECISION_REQUIRED)
  if (input.depositDecision === 'KEEP' && !input.depositKeptReason?.trim()) {
    throw new Error(ORDER_ERROR_MESSAGES.DEPOSIT_KEPT_REASON_REQUIRED)
  }
}

const order = await cancelOrderService({
  ...,
  depositDecision:
    localAmount.greaterThan(0) && input.depositDecision === 'REFUND' ? { choice: 'REFUND' }
    : localAmount.greaterThan(0) && input.depositDecision === 'KEEP' ? { choice: 'KEEP', reason: input.depositKeptReason!.trim() }
    : undefined,
})
```

- Si se reembolsó, sumar una segunda notificación (`fireNotification({ type: 'REFUND_PROCESSED', ... })`), igual que hace `create-order-refund.action.ts`, y el mismo registro de actividad (`ACTIVITY_ACTIONS.ORDER_REFUNDED`) que ese servicio deja — acá hay que agregarlo a mano porque estamos llamando a la función de datos directamente, no a `createOrderRefundService`.
- La respuesta puede sumar `depositRefunded: boolean` al payload, para que la pantalla elija el toast ("Pedido cancelado y $X devueltos" vs "Pedido cancelado").

### 5. Pantalla

- **`order-detail-actions-card.tsx`**: ya tiene `refundableEntries` y `currency`; calcular `localRefundableAmount` igual que el dato del servidor pero en JS, a partir de `refundableEntries.filter(e => e.method !== 'MERCADOPAGO')` con el mismo techo doble (sin Mercado Pago, con tope en `refundableAmount`) — es solo para mostrar el número antes de abrir el diálogo, el servidor es quien manda. Pasarlo a `CancelOrderDialog`, junto con `canProcessRefunds` (ya está en el componente) y `currency`.
- **`cancel-order-dialog.tsx`**:
  - Nuevos props: `localRefundableAmount: number`, `canProcessRefunds: boolean`, `currency: string`.
  - Si `localRefundableAmount > 0` y `!canProcessRefunds`: mostrar `needsRefundPermissionNotice` (igual al aviso ámbar de `handedOverWarning`) y **deshabilitar el botón de confirmar** (no tiene sentido dejar que intente y el servidor lo rechace).
  - Si `localRefundableAmount > 0` y `canProcessRefunds`: un `SelectField` nuevo (`depositDecision`), **sin `defaultValues`** (arranca sin elegir, como pide la decisión), opciones `REFUND` (`t('depositRefund', { amount: formatCurrency(localRefundableAmount, 'es-AR', currency) })`) y `KEEP` (`t('depositKeep')`), `isRequired`. Si el yup schema lo exige (ver punto 6), el botón de confirmar queda deshabilitado hasta elegir.
  - Si se elige `KEEP`: aparece un `InputField` (`depositKeptReason`, `as="textarea"`) **requerido** — a diferencia del `reasonText` general de la cancelación, que sigue opcional.
- No se tocan `fulfillment-action-buttons.tsx` ni ningún otro lugar: el único punto de entrada a cancelar desde la pantalla es este diálogo.

### 6. Esquema — `order-management.schema.ts`

`cancelOrderSchema` no puede validar "depositDecision es obligatorio" de forma estática porque depende de un dato del servidor (`localRefundableAmount`) que no vive en el formulario. Dos formas de resolverlo, elegir una al implementar:
- (a) un schema condicional armado en el componente con `.when` sobre una prop fija inyectada al formulario (yup soporta contexto vía `resolver`), o
- (b) más simple: dejar los campos opcionales en el yup schema y que el **botón de confirmar** se deshabilite a mano (`disabled`) cuando `localRefundableAmount > 0 && (!depositDecision || (depositDecision === 'KEEP' && !depositKeptReason?.trim()))`, como ya hace el `needsDeposit` de `pos-checkout-form-content.tsx` (mismo patrón, M17). **Recomendado: (b)**, consistente con el resto del código de checkout.

### 7. Tests

Archivo nuevo: `__tests__/features/sales/cancel-order-deposit.integration.test.ts`, contra la base real, mismo armado que `unpaid-handover.integration.test.ts` (email propio, `cleanup()` por tienda, `rejectionOf`, dos empleados con permisos distintos vía `storeEmployee.update`):

1. **Sin plata local:** cancelar una venta pagada solo con Mercado Pago no pide `depositDecision`.
2. **Devolver:** seña de $X en efectivo, `depositDecision: 'REFUND'` → el pedido queda `CANCELLED`, aparece un `OrderRefund` por $X, `paidTotal`/`paymentStatus` se recalculan, el evento `CANCELLED` tiene `depositRefunded`.
3. **Quedarse:** mismo caso con `depositDecision: 'KEEP', depositKeptReason: 'motivo'` → no hay `OrderRefund` nuevo, el evento `CANCELLED` tiene `depositKept: { amount, reason }`.
4. **Falta decidir:** con plata local y sin `depositDecision` → `DEPOSIT_DECISION_REQUIRED`, nada cambia.
5. **Falta motivo:** `depositDecision: 'KEEP'` sin `depositKeptReason` → `DEPOSIT_KEPT_REASON_REQUIRED`.
6. **Permiso:** un empleado con `can_update_orders: true, can_process_refunds: false` intenta cancelar un pedido con seña → `CANCEL_NEEDS_REFUND_PERMISSION`, el pedido sigue abierto. El mismo empleado cancela sin problema un pedido sin plata local.
7. **Techo doble:** un pedido con $100 locales + $200 de Mercado Pago, con una devolución manual previa de $250 (no atada a ningún pago) → `getOrderLocalRefundableAmountData` da como máximo $50 (lo que queda en total), no $100.
8. **No rompe lo existente:** `later-payments.test.ts` y `order-cancel-refund.service.test.ts` siguen pasando (cancelar sin seña, sin `depositDecision`, funciona exactamente igual que hoy).

### 8. Documentación (al terminar)

- `sales-full-audit-2026-10-28.md`: el bajo "seña al cancelar" pasa a ✅, con el link a este plan y la nota del permiso doble (hallazgo de esta revisión).
- `pos-manual-test-plan.md`: sección nueva con los casos de devolver, quedarse, falta de permiso y el aviso cuando hay Mercado Pago **y** plata local a la vez.
- Este archivo: estado a "implementado (fecha)".

---

## Límites que quedan (📌)

- El monto a "decidir" tiene un techo doble (local capturado vs. lo que el pedido debe en total) porque una devolución manual no queda atada a un medio de pago (M20): en un caso raro con devoluciones parciales previas, el monto ofrecido puede ser menor a la seña original. Es correcto (nunca promete devolver más de lo que realmente queda), solo puede sorprender si alguien no recuerda la devolución anterior.
- No se toca el camino de la tarea de vencimiento de reservas (`expire-reservations.service.ts`): nunca tiene plata local que decidir, así que `depositDecision` queda sin uso ahí.
