# Bajo (Medios de pago): un pago cambiado a Mercado Pago no tiene vuelta atrás

**Estado: implementado (2026-11-07).** El usuario aprobó las cinco decisiones tal cual se propusieron. Se siguió el plan, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Medios de pago". La línea dice: *"Cambiar un pago a Mercado Pago no tiene vuelta atrás."* Verificado el 2026-10-31; sigue ⏳ al 2026-11-07. También aparece como "⏳ Bajo" en el nodo "Cambiar el medio de un pago" de `flujo-de-compra.html`.

Relacionados (no se cambian sus decisiones): `pos-point-13-later-payments.md` (cambiar y anular pagos), `pos-pending-mp-verification.md` (pagos de MP del POS verificados o no), `mp-order-refund.md` y A1-MP (devolución por la API de MP), `sales-deposit-on-cancel.md` (la plata cobrada en el local al cancelar), `sales-m4-void-payment-lock.md` (candado al anular).

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-07.

---

## El problema, en simple

En el detalle de una venta, "Cambiar método" ofrece Mercado Pago como destino. Pero una vez que el pago quedó como Mercado Pago, el botón desaparece y el servidor rechaza cualquier cambio. Si el cajero se equivocó ("era efectivo, no Mercado Pago"), no hay forma de corregirlo: tampoco se puede anular. Es un camino de ida.

El bloqueo tiene sentido para un pago de Mercado Pago **real**: la plata está en Mercado Pago, tiene un número de pago, y se devuelve por la API. Pero muchos pagos de Mercado Pago no son eso: son **cargados a mano**, sin número:

- un pago cambiado a Mercado Pago desde el detalle;
- una transferencia al alias de MP que el cajero confirmó sin número (decisión Q1.a de `pos-pending-mp-verification.md`);
- una venta sin conexión cuyo pago de MP no se pudo verificar al sincronizar (el número se descarta, queda el aviso `MP_NOT_VERIFIED`).

Para el sistema, esos pagos son iguales a una transferencia: nadie los puede devolver por la API, y el cajero los registró a mano. Hoy se tratan como si fueran reales.

## Decisiones

1. **Cambiar el medio de un Mercado Pago cargado a mano: sí** (propuesto). El de Mercado Pago real sigue bloqueado.
2. **Anular un Mercado Pago cargado a mano: sí, con las mismas reglas que una transferencia** (propuesto): solo con "Procesar reembolsos", con la orden abierta, y sin que deje devoluciones sin cubrir (M4/M20). El real sigue con "Los pagos de Mercado Pago no se anulan desde acá: hacé una devolución."
   - Alternativa: permitir solo cambiar, no anular. No la recomiendo: un pago al alias que nunca llegó se tiene que poder sacar igual que una transferencia que nunca llegó.
3. **Qué cuenta como "Mercado Pago real" para cambiar y anular** (propuesto): el pago tiene número de pago (`mpPaymentId`), **o** está atado a un cobro de MP en curso (`mpExternalReference` o `mpPreferenceId`, es decir, un link o QR de la tienda o del POS que todavía puede recibir un aviso de MP). Hoy un pago `CAPTURED` atado a un cobro siempre tiene número (ver "Todos los caminos"), así que en la práctica decide el número; la referencia es una defensa por si un aviso tardío de MP cae sobre esa fila.
   - Los pagos de MP **pendientes** (link de la tienda esperando el aviso) ya no se pueden cambiar ni anular: solo se cambian pagos `CAPTURED`. No cambia.
4. **Coherencia en devolver y cancelar (propuesto: incluirlo).** Hoy, al cancelar una venta, un Mercado Pago cargado a mano:
   - muestra el aviso "Esta orden fue pagada con MercadoPago… podrás reembolsar el pago directamente desde el detalle", que es falso: no hay número para devolver por la API;
   - y **no cuenta** como plata cobrada en el local, así que el diálogo de cancelar no pide decidir entre devolverla o quedársela (`sales-deposit-on-cancel.md`): esa plata queda sin decisión.
   El diálogo de devolución ya lo trata bien (lo manda a la devolución manual, `order-refund-dialog.tsx:415-418`). Propuesta: el aviso de MP y la plata "a devolver a mano" usen el mismo criterio que el diálogo de devolución (**tiene número → por MP; no tiene → a mano**). Es un arreglo chico y es lo que le pasa a un pago recién cambiado a MP; si preferís dejarlo para otro bajo, queda anotado como hallazgo.
5. **Cambiar A Mercado Pago marca el pago "vía Mercado Pago"** (propuesto). "Agregar pago" y la venta del POS graban `provider: 'MERCADOPAGO'` en toda fila de MP (`add-order-payment.data.ts:69-73`), y el detalle muestra "Vía Mercado Pago · sin verificar". Cambiar el medio hoy no lo graba, así que el mismo pago se ve distinto según cómo se cargó.

## Auditoría contra el código

| Lo que dice la auditoría / el pedido | Lo que hay hoy (2026-11-07) | ¿Sigue? |
|---|---|---|
| El servidor rechaza cambiar un pago de MP | `change-order-payment-method.service.ts:70`: `if (payment.method === 'MERCADOPAGO') throw new Error('MercadoPago payment methods cannot be changed manually')`. Error suelto, no `PosOrderError`: la pantalla mostraría "error inesperado" | Sí (línea 70, no 69) |
| Se puede cambiar **a** MP | `CHANGEABLE_PAYMENT_METHOD_VALUES` (`constants/payment-methods.ts:41-42`) incluye `MERCADOPAGO`; lo usan la acción (`change-order-payment-method.action.ts:21`), el esquema (`order-management.schema.ts:71`) y el diálogo (`change-payment-method-dialog.tsx:38,43`) | Sí |
| La pantalla oculta "Cambiar" y "Anular" para MP | `payment-card-row.tsx:43-53`, `payment.method !== 'MERCADOPAGO'` en `canChange` y `canVoid` | Sí |
| Anular también bloquea todo MP | `void-order-payment.data.ts:43`, `PosOrderError(PAYMENT_NOT_VOIDABLE)` si `method === 'MERCADOPAGO'` | Sí |
| Un MP real tiene `mpPaymentId`; uno a mano no | `prisma/schema.prisma:1421-1455`. POS verificado: `add-order-payment.data.ts:74-82` graba número y `mpStatus`. POS sin verificar / offline: `create-order-transaction.service.ts:299-307` descarta el número. Tienda: la fila nace `PENDING` con referencia y pasa a `CAPTURED` solo por el aviso, que graba el número (`apply-mp-payment-to-order.service.ts`) | Sí |
| La devolución ya distingue por número | `order-refund-dialog.tsx:415-418` | Sí |
| La tarjeta de acciones decide solo por medio | `order-detail-actions-card.tsx:49` (`hasMercadoPagoPayment`) y `:53-56` (`localRefundableAmount`) | Sí |
| El servidor de cancelar decide solo por medio | `get-order-local-refundable-amount.data.ts:19`, `method: { not: 'MERCADOPAGO' }` (lo usa `cancel-order.service.ts:130`) | Sí (hallazgo de esta revisión) |
| Cambiar a MP no graba `provider` | `change-order-payment-method.service.ts:94-106`: crea la fila sin `provider` | Sí (hallazgo de esta revisión) |

### Todos los caminos revisados

- **Quién cambia un pago:** solo `changeOrderPaymentMethodService`, llamado por `changeOrderPaymentMethodAction` (permiso "Editar órdenes"), desde `ChangePaymentMethodDialog` en `payment-card-row.tsx`. Toma el candado de la orden (`FOR UPDATE`, `:60`), cancela la fila y crea otra por el mismo monto, recargo y fecha. No toca stock ni el ciclo de la venta.
- **Quién anula un pago:** solo `voidOrderPaymentService` → `voidOrderPaymentData` (candado M4, control de devoluciones M20). Anular sí cambia el total cobrado y saca el recargo (`refreshOrderSurchargeData`).
- **Quién crea filas de MP `CAPTURED`:**
  - `add-order-payment.data.ts` (venta del POS y "Agregar pago"; este último no ofrece MP, `MANUAL_PAYMENT_METHOD_VALUES`): con número solo si se verificó.
  - `apply-mp-payment-to-order.service.ts` (aviso de MP, conciliación, "Verificar pago"): siempre con número.
  - `change-order-payment-method.service.ts`: sin número ni referencia.
  - Ningún camino crea una fila `CAPTURED` con referencia y sin número. La regla de la decisión 3 es por si eso cambia.
- **Aviso tardío de MP:** `findOrderPaymentForMpPaymentData` busca primero por número y después por `mpExternalReference`. Un pago cargado a mano no tiene ninguna de las dos: un aviso nunca lo va a buscar, y cambiarlo o anularlo no deja nada que el aviso pueda pisar. Por eso la regla bloquea también lo que tiene referencia.
- **Pagos de MP pendientes** (`order-detail-payments-list.tsx:37`, "Verificar pago"): el servicio ya rechaza cambiar lo que no es `CAPTURED`, y la pantalla no muestra los botones. No cambia.
- **Alias guardado (`snapshotPaymentAliasData`):** corre después del cambio. Si el destino es transferencia o MP a mano y la fila nueva no tiene alias guardado, guarda el de la sucursal (M30). La fila vieja de MP a mano queda cancelada con su `aliasMpSnapshot`; la nueva (por ejemplo efectivo) no lo necesita. Bien en los dos sentidos.
- **Evento `PAYMENT_METHOD_CHANGED`:** guarda medio, estado de pago y `paidTotal` antes y después (`sales-bajo-event-paid-total.md`). MP → efectivo se ve igual que cualquier otro cambio. El historial (`order-timeline.constants.tsx`) traduce el medio; no hay nada específico de MP.
- **Aviso `MP_NOT_VERIFIED` de una venta sin conexión:** queda en la venta, no en la fila del pago (`verify-pos-mp-payments.service.ts:82`). Si el cajero cambia ese pago a efectivo, el aviso queda en el historial como lo que pasó. Bien.
- **Pagos huérfanos de MP del POS (C3):** `notify-orphan-pos-mp-payments.service.ts` mira qué números de pago ya están usados. Un pago a mano no tiene número: no cambia nada.
- **Devolución:** `getOrderRefundableEntries` lista todo `CAPTURED`; el diálogo manda a la API solo los que tienen número. `processMpRefundService` rechaza sin número (`NO_MP_PAYMENT`). Un MP a mano ya va por devolución manual. No cambia.
- **Cancelar:** `cancel-order.service.ts:130` → `getOrderLocalRefundableAmountData` (decisión 4).
- **Recibos e impresión:** muestran el medio de cada pago; no deciden nada por MP.
- **Reservas** (`reservation-deadline.ts`, `expire-reservations.service.ts`, `extend-order-reservation.service.ts`): miran el medio elegido en la tienda o retiran links pendientes; no tocan pagos `CAPTURED`.

## Cambio

1. **Nuevo `features/sales/utils/mp-payment-kind.ts`** (sin Prisma, lo usan servidor y pantalla):
   - `isProviderBackedMpPayment(payment)`: `method === 'MERCADOPAGO'` y tiene `mpPaymentId`, `mpExternalReference` o `mpPreferenceId`. Decide cambiar y anular.
   - `isMpApiRefundablePayment(payment)`: `method === 'MERCADOPAGO'` y tiene `mpPaymentId`. Es la regla que ya usa `order-refund-dialog.tsx:415-418`; decide el aviso de MP y la plata a devolver a mano.
   - Los dos reciben un objeto chico (`{ method, mpPaymentId?, mpExternalReference?, mpPreferenceId? }`), así sirven para la fila de Prisma, el pago serializado y `OrderRefundableEntry`.
2. **`features/sales/services/change-order-payment-method.service.ts`:**
   - Sumar `mpPaymentId`, `mpExternalReference`, `mpPreferenceId` al `select` del pago.
   - Reemplazar el `throw new Error(...)` de `:70` por `if (isProviderBackedMpPayment(payment)) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_NOT_CHANGEABLE)`, mismo patrón que `PAYMENT_NOT_VOIDABLE`.
   - Al crear la fila nueva: `...(newMethod === 'MERCADOPAGO' ? { provider: 'MERCADOPAGO' } : {})`, como `add-order-payment.data.ts:73` (decisión 5).
3. **`features/sales/data/void-order-payment.data.ts`:** mismos campos en el `select`, y `:43` pasa a `if (isProviderBackedMpPayment(payment)) throw new PosOrderError(PAYMENT_NOT_VOIDABLE)`.
4. **`features/sales/constants/messages.ts`:** `PAYMENT_NOT_CHANGEABLE: 'errors.order.paymentNotChangeable'`, al lado de `PAYMENT_NOT_VOIDABLE`.
5. **`messages/es.json` y `messages/en.json`**, al lado de `paymentNotVoidable`:
   - es: "Este pago entró por Mercado Pago: no se le puede cambiar el medio. Si hay que devolverlo, hacé una devolución."
   - en: "This payment came in through Mercado Pago: its method can't be changed. To give it back, make a refund."
6. **`features/sales/components/order-detail/payment-card-row.tsx:43-53`:** `payment.method !== 'MERCADOPAGO'` → `!isProviderBackedMpPayment(payment)` en `canChange` y `canVoid`.
7. **Decisión 4:**
   - `features/sales/data/get-order-local-refundable-amount.data.ts:19`: el `where` pasa a `NOT: { method: 'MERCADOPAGO', mpPaymentId: { not: null } }` (lo mismo que `isMpApiRefundablePayment`, escrito como filtro de Prisma; comentario que lo diga).
   - `features/sales/components/order-detail/order-detail-actions-card.tsx:49,54`: `hasMercadoPagoPayment` y `localRefundableAmount` usan `isMpApiRefundablePayment(e)` (las entradas ya traen `mpPaymentId`).
8. **Constante:** el comentario de `CHANGEABLE_PAYMENT_METHOD_VALUES` dice que un MP cambiado a mano se puede volver a cambiar. La lista no cambia.

Sin migración ni cambio de tipos públicos.

### Tests

- **Nuevo `__tests__/features/sales/mp-payment-kind.test.ts`** (unitario, sin base): los dos helpers con: MP con número; MP con solo referencia; MP con solo preferencia; MP sin nada (a mano); efectivo/transferencia (con y sin campos de MP, siempre `false`); `null` y `undefined` en los campos.
- **Nuevo `__tests__/features/sales/mp-payment-change.dbtest.ts`** (con base, **no se corre** contra la base del `.env`; queda para `bun run test:db` con `TEST_DATABASE_URL`):
  - efectivo → MP: la fila nueva tiene `provider: 'MERCADOPAGO'` y sin número;
  - MP a mano → efectivo: anda, `PAYMENT_METHOD_CHANGED` con `from.method = 'MERCADOPAGO'`;
  - MP con número → rechazo `PAYMENT_NOT_CHANGEABLE`, la fila sigue `CAPTURED`;
  - anular MP a mano (orden abierta) anda; anular MP con número → `PAYMENT_NOT_VOIDABLE`;
  - `getOrderLocalRefundableAmountData` cuenta el MP a mano y no el que tiene número.

**Tests existentes que tienen que seguir pasando** (unitarios, se corren): `bun run test sales` filtrado a los de detalle/pagos (`order-refund-dialog`, `payment-card`, `cancel-order-dialog`, los que encuentre el filtro). Los de base que tocan estos servicios (`later-payments.dbtest.ts`, `payment-surcharges.dbtest.ts`, `cancel-order-deposit.integration.test.ts`, `void-payment-concurrency.integration.test.ts`) no se corren desde esta sesión: corren contra la base de dev compartida.

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (fecha)`, más "Lo que cambió al implementar" si hubo diferencias.
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo en "Medios de pago" pasa a ✅ **Hecho (fecha)** con resumen y link a este doc;
  - "Tablero de estado", fila Bajos: un hecho más, un pendiente menos;
  - "Qué queda: código": un bajo pendiente menos;
  - "Orden sugerido", punto 8: se suma a "Ya hechos";
  - si se hace la decisión 4: una línea en el ✅ de "seña al cancelar" (Órdenes y stock) diciendo que un MP a mano ahora cuenta como plata a devolver a mano.
- **`flujo-de-compra.html`:** el nodo `a_change` deja de decir "⏳ Bajo".
- **`pos-manual-test-plan.md`:** sección nueva al final de las de auditoría (antes de "Cruce POS ↔ tienda online"), prefijo **MPC** (no usado).

## Fuera de alcance

- Cambiar o anular un pago de Mercado Pago real. Se devuelve por la API (A1-MP).
- "Agregar pago" con Mercado Pago desde el detalle (hoy no se ofrece).
- Cambiar parte de un pago (dividirlo en dos medios).
- Los pagos de MP pendientes de la tienda: siguen como están.
- Un aviso en la pantalla que explique por qué un MP real no tiene "Cambiar".
- **Mejora futura, aparte (propuesta del usuario, 2026-11-07): cobrar con QR de Mercado Pago desde el detalle de una orden.** El caso: una orden de la tienda sin pagar, a retirar, y el cliente paga con Mercado Pago al llegar al local. El pago tendría que quedar verificado contra MP, como en el POS (`verifyPosMpPaymentsService`). Va en "Agregar pago" (hoy `MANUAL_PAYMENT_METHOD_VALUES` no ofrece `MERCADOPAGO`), no en "Cambiar medio". No se implementa con este bajo.

## Lo que cambió al implementar

- **Tests:** los casos del `.dbtest.ts` quedaron en `__tests__/features/sales/mp-payment-change.dbtest.ts` tal cual el plan, más un caso de un pago atado solo a una referencia (sin número). Arman la venta con una seña de $300 en efectivo (`RESERVED`, orden abierta) y la cambian a Mercado Pago con el servicio real; el "MP real" se simula grabando `mpPaymentId` o `mpExternalReference` en esa fila. **No se corrió** desde esta sesión (la base del `.env` es la de dev compartida); queda para `bun run test:db` con `TEST_DATABASE_URL`.
- **Tests existentes de base que tocan estos servicios** (`later-payments.dbtest.ts`, `payment-surcharges.dbtest.ts`, `cancel-order-deposit.integration.test.ts`, `void-payment-concurrency.integration.test.ts`) tampoco se corrieron, por lo mismo. Ninguno arma un pago de Mercado Pago para cambiarlo o anularlo (revisado con `grep`), así que el cambio no les mueve ningún resultado esperado.
- **Reservas vencidas:** se revisó `expire-reservations.service.ts`, que llama a `cancelOrderService` sin decidir sobre la seña. Solo toma órdenes `UNPAID`, así que nunca tiene plata cobrada y el cambio de la decisión 4 no le pide una decisión que no puede dar.
- **`cancel-order.action.ts:30`** también lee `getOrderLocalRefundableAmountData` para pedir el permiso de Procesar reembolsos cuando hay plata local: con la decisión 4, cancelar una venta con un MP a mano pide ese permiso, igual que con una transferencia.
