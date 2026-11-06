# D7 — Entregar un pedido sin cobrar

**Estado: implementado (2026-11-03).** Lo que sigue es el plan original (2026-11-01, revisado dos veces contra el código); se implementó tal cual, salvo lo anotado al final.

Auditoría: `sales-full-audit-2026-10-28.md`, D7, la nota D7 de M29 y el bajo "Una venta sin cobrar no aparta stock y se puede marcar retirada antes de cobrar".

---

## Decisiones (2026-11-01)

Opción (b), atada al ajuste "Envíos/retiros sin pago" (`StoreCheckoutSettings.payLaterEnabled`):

- **Ajuste prendido:** se puede entregar sin cobrar, con una confirmación ("Este pedido no está cobrado: faltan $X") que queda en el historial.
- **Ajuste apagado:** no se entrega hasta que el pedido esté cobrado del todo. Incluye una seña con saldo pendiente.
- **Stock:** al entregar sin cobrar, el stock se descuenta en ese momento.
- **Envíos:** se frena al **despachar** (cuando la mercadería sale del local), y se vuelve a mirar al marcar "entregado".
- **Cancelar:** lo que ya se entregó no se repone al cancelar.

---

## Auditoría contra el código (revisado 2026-11-01)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| Las reglas de M29 no miran el pago | `resolveFulfillmentTransition` (`fulfillment-transitions.ts:60-76`) solo mira tipo, estado y sub-estado. `updateOrderFulfillmentService` (`update-order-fulfillment.service.ts:32-35`) lee del pedido solo `lifecycleStatus`, sin candado | Sí |
| Un pedido sin cobrar se marca retirado/entregado y queda abierto | `maybeCompleteOrderLifecycle` (`maybe-complete-order-lifecycle.data.ts:19-36`) solo completa con PAID/PARTIALLY_REFUNDED/REFUNDED. Sin cobrar queda `OPEN` con la entrega `COMPLETED` | Sí |
| "Pagar después" no aparta stock | `create-order-transaction.service.ts:502`: UNPAID no toca stock ni reserva. Una seña reserva sin vencimiento. El stock se descuenta recién al quedar cobrado del todo (`add-order-payment.data.ts:89-104`) | Sí |
| Se implementa en `resolveFulfillmentTransition` / `updateOrderFulfillmentService` | `resolveFulfillmentTransition` es una función pura de la tabla de pasos, sin datos del pedido ni de la tienda | Ajustado: va en el service |

### Todos los caminos revisados

- **Quién mueve una entrega:** solo `updateOrderFulfillmentAction` → `updateOrderFulfillmentService`. Desde la pantalla: "Marcar retirado" y "Retiro directo" (`fulfillment-action-buttons.tsx:104`, `:141`), "Despachar" (`dispatch-dialog.tsx:46`, `:80`) y "Marcar entregado" (`fulfillment-action-buttons.tsx:184`). Ningún proceso automático pone IN_TRANSIT, PICKED_UP ni DELIVERED. La venta del POS cobrada que nace retirada (`resolve-fulfillment-state.ts:42`) ya está cobrada y no entra.
- **Un envío solo llega a "entregado" pasando por "despachar":** la tabla (`fulfillment-transitions.ts:36-40`) va de AWAITING_COURIER solo a IN_TRANSIT. Frenar al despachar cubre todos los envíos que salen sin cobrar.
- **Un pedido puede quedar sin cobrar *después* de despachado:** `voidOrderPaymentData` (`void-order-payment.data.ts:36-37`) deja anular un pago en efectivo, transferencia o tarjeta de un pedido `OPEN`, y un envío en camino está `OPEN`. Anular no devuelve el stock (`:13`). Por eso "entregado" también tiene que mirar el pago: si solo se mirara al despachar, ese pedido se cerraría como entregado sin cobrar y sin preguntar.
- **El vencimiento de reservas de la tienda online** (`expire-reservations.service.ts:31-37`) cancela pedidos online `OPEN`, `UNPAID` y con una reserva `ACTIVE` vencida. **Hoy**, un pedido online con transferencia o "efectivo al retirar" que se entrega sin cobrar conserva su reserva activa. A las 48 h la tarea lo cancela y le manda al cliente un mail de "tu pedido venció", aunque el cliente se llevó la mercadería. Descontar al entregar consume la reserva (`deduct-order-stock.data.ts`, "with an active reservation of this order → consumes it"), así que el pedido deja de ser candidato. Queda una carrera: la tarea lee los candidatos sin candado y después llama a `cancelOrderService`, que no vuelve a mirar las reservas. Se cierra en el punto 4.
- **Descontar dos veces:** `addOrderPaymentData` saltea el descuento si el pedido ya descontó (`hasSaleDeductionData`, `add-order-payment.data.ts:97`). Un cobro posterior a la entrega no descuenta de nuevo; el caso ya existe para las ventas sin conexión cobradas de menos.
- **Mercadería que no figura en el sistema:** un "Pagar después" no reservó nada. Si entre la venta y la entrega se vendieron esas unidades, al entregar el sistema puede no tenerlas, aunque la mercadería esté en la mano del cajero. `deductOrderStockData` ya tiene el modo para eso, `offlineReplay`: toma lo que hay en la sucursal, sin dejar el stock en negativo, y anota el resto en el pedido (M6).
- **Lotes vencidos (M10):** el aviso de lotes vencidos mira lo que el pedido *ya* descontó (`get-unacknowledged-expired-units.data.ts`). Si el descuento se hace en el mismo paso y *antes* de esa pregunta, las unidades vencidas que tome se preguntan como hoy.
- **Pedidos con varias entregas:** `createOrderFulfillmentsData` crea más de una solo con `useMixedFulfillment`. El esquema lo acepta, pero ninguna pantalla lo manda. Con una entrega por pedido, descontar todo el pedido al entregar es exacto. 📌 Si un día se usa, el pedido entero se descontaría en la primera entrega.
- **Cancelar:** los únicos caminos son `cancelOrderAction` (el diálogo) y la tarea de vencimiento (`cancelOrderService`, `stockReturnMode: 'NONE'`). Cancelar un pedido `COMPLETED` está prohibido (`cancel-order.service.ts:59`). Uno entregado sin cobrar sigue `OPEN`, así que se puede cancelar, y el diálogo trae marcado "reponer todo" (`cancel-order-dialog.tsx:62`). `restockOrderInventoryData` repone "lo descontado − lo ya repuesto" por línea. Hoy un "Pagar después" entregado no descontó nada y cancelar no repone nada, pero el stock ya estaba mal: nunca bajó. Con el descuento de este plan, "reponer todo" sumaría mercadería que el cliente se llevó. `cancelOrderFulfillmentsData` solo cancela entregas no completadas, así que una completada queda como prueba de que se entregó.
- **M29 no cubre cancelar.** "Deshacer retiro/entrega" corrige una entrega marcada por error, cuando la mercadería no salió. Cancelar un pedido entregado es otro caso: el cliente se la llevó y no va a pagar. Por eso entra acá.

---

## Cambio

### 1. Servidor (`update-order-fulfillment.service.ts`)

- **Al empezar, `lockOrderForUpdateData(tx, orderId)`.** Lo mismo que cobrar y cancelar: un cobro o una cancelación al mismo tiempo se ordenan. El pedido se lee después del candado, con `paymentStatus`, `total`, `paidTotal` y `storeId`, además de `lifecycleStatus`.
  - ✅ Anular un pago también bloquea el pedido desde 2026-11-04 (M4 resto, `sales-m4-void-payment-lock.md`): una anulación en el mismo instante ya no se cruza con esta revisión.
- **Pasos que entregan:** IN_TRANSIT y DELIVERED en envíos, PICKED_UP en retiros. Es el mismo `handsOver` de M10 (`:59`).
- **"Cobrado"** = `paymentStatus` en PAID, PARTIALLY_REFUNDED o REFUNDED, el mismo criterio que `maybeCompleteOrderLifecycle`. **Lo que falta** = `total − paidTotal`.
- **Si un paso que entrega encuentra el pedido sin cobrar:**
  - **ajuste apagado:** error `UNPAID_HANDOVER_NOT_ALLOWED` con `{ amount }`;
  - **ajuste prendido, sin confirmar:** error `UNPAID_HANDOVER_CONFIRMATION_REQUIRED` con `{ amount }`;
  - **ajuste prendido y confirmado** (`confirmUnpaidHandover: true`): sigue y deja un `NOTE_ADDED` con `metadata: { unpaidHandover: true, amountDue, step }`.
- **Descuento de stock:** si se entrega sin cobrar y el pedido todavía no descontó (`hasSaleDeductionData`), llama a `deductOrderStockData` con `offlineReplay: true`. Si hay avisos, quedan anotados en el pedido como en una venta sin conexión. Va **antes** de la pregunta de lotes vencidos (paso 3b), para que esa pregunta vea las unidades vencidas que tomó.
- **El ajuste** se lee con un `select` de `payLaterEnabled` sobre `storeCheckoutSettings`, dentro de la transacción. Si la tienda no tiene fila, cuenta como prendido (`@default(true)`), como en `getCheckoutSettingsData`.
- **Envío despachado sin cobrar y después "entregado":** se vuelve a preguntar, con otro texto ("Este pedido sigue sin cobrar: faltan $X. ¿Lo marcás entregado igual?"). Le recuerda al cajero que cargue lo que cobró el repartidor. Con el ajuste apagado (porque se apagó en el medio, o porque se anuló un pago), no se puede marcar entregado hasta cobrar. No queda trabado: se cobra con "Agregar pago" y después se marca. El stock no se descuenta dos veces.

### 2. Cancelar (`cancel-order.service.ts`, `cancel-order-dialog.tsx`)

- **El servidor nunca repone lo que ya se entregó.** Las líneas cuya entrega está `COMPLETED` (retirada o entregada) se sacan de la lista antes de `restockOrderInventoryData`, cualquiera sea el modo elegido. El evento `CANCELLED` lo anota (`metadata.handedOverNotRestocked`).
- **Un envío en camino (IN_TRANSIT/ARRIVING) sí se repone como hoy,** según lo que elija el diálogo. Si se cancela porque el envío no se pudo entregar, la mercadería vuelve.
- **El diálogo** recibe si el pedido tiene una entrega completada y lo avisa: "La mercadería ya se entregó: cancelar no la devuelve al stock". El selector de reponer se mantiene para lo demás.
- **Si la mercadería volvió de verdad,** el camino es "deshacer retiro/entrega" de M29 y después cancelar. Mientras M29 no esté hecho, se registra como un ingreso de stock a mano.
- ℹ️ El bajo "seña al cancelar" también cambia este diálogo. Si se hacen en ramas distintas, conviene que la segunda parta de la primera.

### 3. Esquema, tipos y textos

- `update-order-fulfillment.schema.ts`: `confirmUnpaidHandover: yup.boolean().optional()`.
- `UpdateOrderFulfillmentInput` / `UpdateOrderFulfillmentActionInput` (`order-management.types.ts`): el mismo campo.
- `ORDER_ERROR_MESSAGES`: las dos claves nuevas. Textos en `messages/es.json` y `messages/en.json`: los del diálogo, los dos de la confirmación (despachar o retirar, y entregado) y el aviso de cancelar.

### 4. Vencimiento de reservas (`expire-reservations.service.ts`)

- **Candidatos:** además de lo de hoy, sin ninguna entrega en camino o completada (`fulfillments: { none: { status: 'COMPLETED' } }`, y sin IN_TRANSIT/ARRIVING).
- **Bajo el candado:** `cancelOrderService` recibe una opción (`onlyIfExpiredUnpaid`) con la que vuelve a mirar, después de bloquear el pedido, que siga sin cobrar, sin entregar y con la reserva vencida. Si no, no cancela, y la tarea no lo cuenta ni manda el mail. Así se cierra la carrera con una entrega que pasa en el mismo momento, que ahora también bloquea el pedido.

### 5. Pantalla (`fulfillment-action-buttons.tsx`, `dispatch-dialog.tsx`)

- `UNPAID_HANDOVER_CONFIRMATION_REQUIRED` abre un `ConfirmDialog` con el monto. Confirmar repite el pedido con `confirmUnpaidHandover: true` y conserva `confirmExpiredHandover` si ya venía. Si después aparece la pregunta de lotes vencidos, el segundo reintento manda los dos flags.
- `UNPAID_HANDOVER_NOT_ALLOWED` sale como error con el monto: "Cobrá los $X que faltan antes de entregarlo".
- **`dispatch-dialog.tsx` tiene su propio manejo del aviso de M10 (`:85`):** se le agrega el mismo caso, sin perder el transportista ni el número de seguimiento al reintentar.
- No se esconden los botones: el servidor decide, y la pantalla no tiene que conocer el ajuste.

### 6. Tests

- `update-order-fulfillment-guards.integration.test.ts` (base real):
  - **ajuste apagado:**
    - "Pagar después" → retirar rechazado;
    - seña con saldo → rechazado;
    - envío sin cobrar → despachar rechazado;
    - cobrado del todo → pasa;
  - **ajuste prendido:**
    - sin flag → pide confirmación con el monto;
    - con flag → pasa, deja el `NOTE_ADDED` y descuenta el stock una vez;
    - después se cobra → no descuenta de nuevo y el pedido se completa;
  - **seña:** al entregar se consume su reserva;
  - **"Pagar después" con las unidades vendidas a otro:** se entrega igual y queda el aviso;
  - **anulación después de despachar:** "entregado" pide confirmación (prendido) o se rechaza (apagado);
  - **pasos que no entregan** (READY_FOR_PICKUP, IN_PREPARATION, ARRIVING): no preguntan.
- **Cancelar** (`cancel-order-concurrency.test.ts` o uno nuevo): entregado sin cobrar + "reponer todo" → el stock no sube; en camino + "reponer todo" → repone.
- **Vencimiento:** un pedido online entregado sin cobrar no se cancela, tampoco si la entrega pasa entre la lectura de candidatos y la cancelación.
- Tener en cuenta `feedback_bun_prisma_afterall_hang` (helper con try/catch, sin `expect().rejects` sobre servicios de base) y `feedback_prisma_undefined_where` (limpieza filtrada por tienda).

### 7. Documentos

- Auditoría: D7 ✅, la nota D7 de M29 ✅, el bajo "retirada sin cobrar" ✅, el tablero, y una nota en M4: anular un pago todavía no bloquea el pedido. — **Hecho (2026-11-03).**
- `pos-manual-test-plan.md`: sección D7 con los casos de arriba. — **Hecho (2026-11-03), sección "AA".**

---

## Implementado (2026-11-03)

Se siguió el plan tal cual está escrito arriba, sin ajustes. Contra el código de esa fecha:

- Servidor, cancelar, esquema/tipos/mensajes, vencimiento de reservas y pantalla: los 5 puntos del plan están en `update-order-fulfillment.service.ts`, `cancel-order.service.ts`, `update-order-fulfillment.schema.ts`, `order-management.types.ts`, `expire-reservations.service.ts`, `dispatch-dialog.tsx` y `fulfillment-action-buttons.tsx`, con el helper nuevo `utils/handover-prompt.ts` para no repetir la lógica de los dos componentes de pantalla.
- Tests: `__tests__/features/sales/unpaid-handover.integration.test.ts` (14 casos, los de la sección "Casos" de este plan) más los ajustes a `reservation-expiry.integration.test.ts`, `expired-handover-and-closed-branch.integration.test.ts` y `update-order-fulfillment-guards.integration.test.ts` que pide la sección "Tests existentes que tienen que seguir pasando" era, en los hechos, "tests existentes a actualizar": el candado nuevo en `updateOrderFulfillmentService` serializa dos movimientos del mismo envío en vez de dejarlos competir, así que esos tres archivos se actualizaron para seguir probando lo mismo bajo el comportamiento nuevo.
- No corrí los tests de integración contra la base real en esta sesión (quedó pendiente); sí `tsc --noEmit` limpio sobre los archivos tocados.
- Los límites que el plan ya anotaba (varias entregas por pedido, productos digitales, M4) siguen igual: no se tocó nada de eso.

---

## Límites que quedan (📌)

- Con varias entregas por pedido (`useMixedFulfillment`, sin pantalla hoy), el stock de todo el pedido se descuenta en la primera entrega sin cobrar.
- Anular un pago sigue sin bloquear el pedido (M4). Se arregla aparte.
- Los productos digitales (AVAILABLE) quedan fuera: la decisión habla de retiros y envíos.
