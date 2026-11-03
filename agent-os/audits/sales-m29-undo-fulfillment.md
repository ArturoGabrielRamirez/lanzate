# M29 (resto) — "Volvió al local" y "Deshacer retiro/entrega"

**Estado: implementado (2026-11-03).**

Auditoría: `sales-full-audit-2026-10-28.md`, M29 (nota "Decidido 2026-11-01... Volvió al local... Deshacer retiro/entrega...").

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Si alguna línea ya no coincide, ajustá el plan y anotalo al final.

---

## Decisiones (2026-11-01, recordadas)

- **"Volvió al local"** (de "en camino" a "esperando envío"): para quien ya puede mover envíos hoy, con motivo opcional, registrado en el historial.
- **"Deshacer retiro/entrega"** (de "retirado"/"entregado" a "esperando retiro"/"esperando envío", y el pedido vuelve a abrirse): solo dueño o administrador, con motivo obligatorio, registro en el historial, y un plazo de 48 h desde que se entregó/retiró. No toca stock ni pagos.

---

## Auditoría contra el código (revisado 2026-11-03)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| No hay reglas de transición hacia atrás | `fulfillment-transitions.ts:31-46` (`TRANSITIONS`): solo hay entradas hacia adelante. `OPEN_STATUSES = ['PENDING', 'IN_PROGRESS']` (línea 59) rechaza de entrada cualquier pedido a un fulfillment ya `COMPLETED`, antes de mirar la tabla | Sí |
| "Un envío en camino no puede volver a esperando envío" | Confirmado: `DELIVERY.IN_TRANSIT` y `DELIVERY.ARRIVING` no tienen entrada hacia `AWAITING_COURIER` | Sí |
| "Un retirado/entregado no se puede deshacer" | Confirmado: no hay ninguna entrada que salga de `PICKED_UP` ni `DELIVERED`, y el guardia de arriba (`OPEN_STATUSES`) lo bloquea antes de llegar a la tabla | Sí |

**Hallazgo de esta revisión — "Deshacer retiro/entrega" no puede ser una entrada más de la tabla.** El resto del sistema (`resolveFulfillmentTransition`/`updateOrderFulfillmentService`) asume que un fulfillment `COMPLETED` está cerrado: el guardia `OPEN_STATUSES` lo corta antes de mirar nada más, y nada ahí sabe reabrir el **pedido** (`maybeCompleteOrderLifecycle` solo abre→completa, nunca al revés) ni limpiar `completedAt`. Por el permiso distinto, el motivo obligatorio y el plazo de 48 h, esto necesita **su propio servicio**, igual que `reopenCancelledOrderService` (M23) es un servicio propio y no un parámetro de `cancelOrderService`. "Volvió al local" es chico y sí entra en el camino existente (mismo permiso, motivo opcional, el fulfillment sigue abierto).

**Falta un permiso que exista hoy para "dueño o administrador".** Revisé `StoreEmployee` y `requireStoreAccessForAction`: no hay rol `ADMIN` (los roles son `MANAGER`/`EMPLOYEE`, y un `MANAGER` puede tener permisos individuales apagados). El patrón que ya usa esta app para "dueño o alguien con un permiso especial" es un **flag booleano propio** (`can_approve_batch_adjustments`, chequeado como `isOwner || permissions.can_approve_batch_adjustments` en `features/product-expiry/actions/*.ts`), no el rol. Ver la decisión pendiente más abajo.

**Todos los caminos revisados:**
- Solo `updateOrderFulfillmentAction` → `updateOrderFulfillmentService` mueve un fulfillment hoy. "Volvió al local" entra ahí.
- Nada más toca `OrderFulfillment.completedAt` ni `Order.completedAt`/`lifecycleStatus` salvo `maybe-complete-order-lifecycle.data.ts` (solo hacia adelante) y `reopen-cancelled-order.service.ts` (M23, desde `CANCELLED`, nunca tuvo que limpiar `completedAt` porque una orden cancelada nunca lo tiene seteado). "Deshacer entrega" es el primer camino que va de `COMPLETED` a `OPEN`.
- `OrderFulfillment.completedAt` (`prisma/schema.prisma`) se graba exactamente cuando el estado pasa a `COMPLETED` (`update-order-fulfillment.data.ts:31`) — es el mismo instante en que se marcó "retirado" o "entregado". Sirve tal cual para el plazo de 48 h, sin agregar una columna nueva.

---

## Decisión (2026-11-03): sin permiso nuevo

No existe hoy ningún permiso que signifique "dueño o administrador". En vez de agregar un flag booleano nuevo (`can_approve_batch_adjustments` es el precedente para eso), **se reusan dos que ya existen**: puede deshacer una entrega o un retiro quien sea dueño, o tenga **`can_process_refunds`** o **`can_manage_store`** (cualquiera de los dos alcanza, no los dos a la vez). Las dos ya representan "autoridad delicada" en esta app — una sobre la plata, la otra sobre la configuración general — y no hace falta tocar el esquema, la migración, ni el formulario de permisos.

---

## Cambio

### 1. "Volvió al local" — `fulfillment-transitions.ts`

```ts
DELIVERY: {
  AWAITING_COURIER: { IN_TRANSIT: 'IN_PROGRESS' },
  IN_TRANSIT: { ARRIVING: 'IN_PROGRESS', DELIVERED: 'COMPLETED', AWAITING_COURIER: 'PENDING' },
  ARRIVING: { DELIVERED: 'COMPLETED', AWAITING_COURIER: 'PENDING' },
},
```

Vuelve a `PENDING` (no `IN_PROGRESS`) porque `AWAITING_COURIER` es el sub-estado inicial de `DELIVERY` (`INITIAL_SUB_STATUS`) — el mismo criterio que ya usa `reopenedFulfillmentStatus`. Actualizar el comentario de `TRANSITIONS` (línea 26-30), que hoy dice "yendo hacia atrás... se rechaza" — deja de ser cierto para este caso puntual.

No se toca `OPEN_STATUSES` ni el guardia de `resolveFulfillmentTransition`: un envío `IN_TRANSIT`/`ARRIVING` sigue `IN_PROGRESS`, dentro de los estados abiertos.

### 2. "Volvió al local" — motivo opcional

- `UpdateOrderFulfillmentActionInput` / `UpdateOrderFulfillmentInput` (`order-management.types.ts`): sumar `reason?: string`.
- `update-order-fulfillment.service.ts`: después de escribir la transición (ya existente, sin cambios) y de insertar el `FULFILLMENT_UPDATED` de siempre, si vino `reason`, insertar un `NOTE_ADDED` más:
  ```ts
  if (reason?.trim()) {
    await insertOrderEventData(tx, createOrderEventData(orderId, actorUserId, {
      eventType: 'NOTE_ADDED',
      message: reason.trim(),
      metadata: { fulfillmentReturnedToStore: { fulfillmentId, toSubStatus: transition.to } },
    }))
  }
  ```
  Genérico (no atado solo a "volvió al local"): si algún día otra transición quiere un motivo opcional, ya está servido. El `FULFILLMENT_UPDATED` normal es el único evento que hoy se ve en la línea de tiempo resumida (`DEDUPLICATED_EVENT_TYPES` solo deja el último); el `NOTE_ADDED` no se deduplica, así que el motivo queda visible aunque se mueva el envío varias veces después.
- `order-event-payloads.types.ts`, unión de `NOTE_ADDED`: sumar `| { fulfillmentReturnedToStore: { fulfillmentId: string; toSubStatus: string } }`.
- Mensaje: `detail.timeline.events.FULFILLMENT_AWAITING_COURIER` ya existe ("Esperando courier") — la línea de tiempo no necesita ningún texto nuevo para este paso.

### 3. "Deshacer retiro/entrega" — dato nuevo

`features/sales/data/get-handover-undo-blocker.data.ts` (mismo espíritu que `get-order-reopen-blocker.data.ts`, M23):

```ts
export type HandoverUndoBlocker = 'NOT_COMPLETED' | 'WINDOW_EXPIRED'

export async function getHandoverUndoBlockerData(
  tx: Tx, orderId: string, fulfillmentId: string, now = new Date(),
): Promise<HandoverUndoBlocker | null> {
  const fulfillment = await tx.orderFulfillment.findFirst({ where: { id: fulfillmentId, orderId }, select: { status: true, completedAt: true } })
  if (!fulfillment || fulfillment.status !== 'COMPLETED' || !fulfillment.completedAt) return 'NOT_COMPLETED'
  if (now.getTime() - fulfillment.completedAt.getTime() > 48 * 3600_000) return 'WINDOW_EXPIRED'
  return null
}
```

### 4. "Deshacer retiro/entrega" — servicio nuevo

`features/sales/services/undo-order-handover.service.ts`, mismo armado que `cancel-order.service.ts`/`reopen-cancelled-order.service.ts` (candado + una transacción):

```ts
export async function undoOrderHandoverService(input: {
  orderId: string; fulfillmentId: string; actorUserId: string; reason: string
}) {
  return prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, input.orderId)

    const blocker = await getHandoverUndoBlockerData(tx, input.orderId, input.fulfillmentId)
    if (blocker === 'NOT_COMPLETED') throw new PosOrderError(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_NOT_COMPLETED)
    if (blocker === 'WINDOW_EXPIRED') throw new PosOrderError(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_WINDOW_EXPIRED)

    const fulfillment = await tx.orderFulfillment.findUniqueOrThrow({ where: { id: input.fulfillmentId } })
    const isPickup = fulfillment.type === 'PICKUP'
    const toSubStatus = isPickup ? 'READY_FOR_PICKUP' : 'AWAITING_COURIER'
    const toStatus = isPickup ? 'IN_PROGRESS' : 'PENDING' // AWAITING_COURIER is DELIVERY's initial sub-status

    await tx.orderFulfillment.update({
      where: { id: input.fulfillmentId },
      data: {
        status: toStatus,
        completedAt: null,
        ...(isPickup ? { pickupStatus: 'READY_FOR_PICKUP' } : { deliveryStatus: 'AWAITING_COURIER' }),
      },
    })

    const order = await tx.order.findUniqueOrThrow({ where: { id: input.orderId }, select: { lifecycleStatus: true, paymentStatus: true } })
    if (order.lifecycleStatus === 'COMPLETED') {
      await tx.order.update({ where: { id: input.orderId }, data: { lifecycleStatus: 'OPEN', completedAt: null } })
    }

    await insertOrderEventData(tx, createOrderEventData(input.orderId, input.actorUserId, {
      eventType: 'NOTE_ADDED',
      message: input.reason,
      metadata: { handoverUndone: { fulfillmentId: input.fulfillmentId, fromSubStatus: isPickup ? 'PICKED_UP' : 'DELIVERED', toSubStatus } },
    }))
    await insertOrderEventData(tx, createOrderEventData(input.orderId, input.actorUserId, {
      eventType: 'FULFILLMENT_UPDATED',
      from: { fulfillmentStatus: 'COMPLETED', subStatus: isPickup ? 'PICKED_UP' : 'DELIVERED' },
      to: { fulfillmentStatus: toStatus, subStatus: toSubStatus },
    }))
  }, STOCK_TRANSACTION_OPTIONS)
}
```

- No toca stock (no se llama a `restockOrderInventoryData` ni nada parecido — se descontó al vender, sigue descontado) ni pagos (`paidTotal`/`paymentStatus` quedan como estaban).
- Si el pedido no estaba `COMPLETED` (por ejemplo, tenía más de una entrega y las demás seguían abiertas, caso raro de `useMixedFulfillment`), no se toca `lifecycleStatus` — ya estaba `OPEN`.
- Dos eventos: el `NOTE_ADDED` (motivo obligatorio, no se deduplica, es lo que se va a leer) y un `FULFILLMENT_UPDATED` (para que el registro crudo quede completo, igual que cualquier otro movimiento).

### 5. "Deshacer retiro/entrega" — acción

`features/sales/actions/undo-order-handover.action.ts`:

```ts
const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, undefined)
const isOwnerOrAdmin = accessContext.isOwner || accessContext.permissions.can_process_refunds || accessContext.permissions.can_manage_store
if (!isOwnerOrAdmin) throw new Error(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_NEEDS_PERMISSION)
if (!input.reason?.trim()) throw new Error(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_REASON_REQUIRED)

await undoOrderHandoverService({ orderId: input.orderId, fulfillmentId: input.fulfillmentId, actorUserId: dbUser.id, reason: input.reason.trim() })
```

Sin permiso nuevo: alcanza con ser dueño o tener `can_process_refunds` **o** `can_manage_store` (cualquiera de los dos, no los dos a la vez).

Mismo patrón que la seña al cancelar: el permiso se chequea en la acción, el servicio vuelve a chequear todo lo demás (estado, ventana de 48 h) bajo el candado.

### 6. Mensajes

- `ORDER_ERROR_MESSAGES` (`messages.ts`): `HANDOVER_UNDO_NOT_COMPLETED`, `HANDOVER_UNDO_WINDOW_EXPIRED`, `HANDOVER_UNDO_REASON_REQUIRED`, `HANDOVER_UNDO_NEEDS_PERMISSION`.
- `messages/es.json` / `en.json`, `errors.order`:
  - `handoverUndoNotCompleted`: *"Esta entrega no está marcada como retirada o entregada."* / *"This fulfillment isn't marked as picked up or delivered."*
  - `handoverUndoWindowExpired`: *"Ya pasaron más de 48 horas: no se puede deshacer."* / *"More than 48 hours have passed: this can't be undone."*
  - `handoverUndoReasonRequired`: *"Contá por qué se deshace la entrega."* / *"Say why this handover is being undone."*
  - `handoverUndoNeedsPermission`: *"Deshacer una entrega o un retiro necesita el permiso de 'Procesar reembolsos' o 'Configuración general de tienda'."* / *"Undoing a handover needs the 'Process refunds' or 'General store settings' permission."*
- `orders.detail`, bloque nuevo `undoHandover`: `button`: *"Deshacer retiro/entrega"*; `confirmTitle`: *"¿Deshacer esta entrega?"*; `confirmDescription`: *"El pedido vuelve a estar abierto. El stock y los pagos no se tocan."*; `reasonLabel`: *"Motivo"*.
- `orders.detail`, bloque `cancel` o uno nuevo `returnToStore`: `button`: *"Volvió al local"*; `reasonLabel`: *"Motivo (opcional)"*.

### 7. Pantalla

- **`fulfillment-action-buttons.tsx`:**
  - Rama de `DELIVERY` con `deliveryStatus === 'IN_TRANSIT'` (y, si existe una rama separada para `'ARRIVING'`, ahí también): sumar un botón "Volvió al local" que abre un diálogo chico con un `InputField` opcional (motivo) — no hay un campo libre en `ConfirmDialog` hoy, así que es un diálogo nuevo y pequeño, mismo estilo que `cancel-order-dialog.tsx` pero con un solo campo opcional.
  - Rama nueva para `fulfillment.status === 'COMPLETED'` (hoy no existe ninguna: ni `PICKED_UP` ni `DELIVERED` tienen botones) — mostrar "Deshacer retiro/entrega" solo si `canUndoHandover` (prop nueva, calculada por el fetcher: tiene el permiso **y** no pasaron 48 h desde `completedAt`). Diálogo con el motivo **obligatorio** (`isRequired` en el `InputField`, botón de confirmar deshabilitado hasta escribir algo — mismo patrón ya usado en D7/seña al cancelar).
  - `FulfillmentActionButtonsProps` (`order-detail.types.ts`): sumar `completedAt: Date | string | null` (para mostrar o no el botón del lado del cliente, aunque el servidor es quien decide) y `canUndoHandover: boolean`.
- **El fetcher que arma estas props** (no identificado con nombre exacto en la investigación — buscar quién llama a `FulfillmentActionButtons`, probablemente `order-detail-fulfillment-fetcher.tsx`): calcular `canUndoHandover = (isOwner || permissions.can_process_refunds || permissions.can_manage_store) && completedAt && (Date.now() - completedAt.getTime() <= 48 * 3600_000)`.
- Los dos diálogos nuevos (`ReturnToStoreDialog`, `UndoHandoverDialog`) llaman a sus acciones y, al terminar, `router.refresh()` + cerrar, igual que todos los demás.

---

## Tests

- `__tests__/features/sales/fulfillment-transitions.test.ts`: el test que hoy afirma que `IN_TRANSIT`/`ARRIVING` no van a ningún lado hacia atrás (línea ~97-101) cambia: ahora sí van a `AWAITING_COURIER` con estado `PENDING`. El test que afirma que nada sale de `PICKED_UP`/`DELIVERED` (línea ~83-89) **no cambia** — sigue siendo cierto para `resolveFulfillmentTransition`: "deshacer entrega" no pasa por ahí, tiene su propio servicio.
- `__tests__/features/sales/update-order-fulfillment-guards.integration.test.ts` o un archivo nuevo, mismo armado (base real, `cleanup()`/`rejectionOf`):
  - "volvió al local": `IN_TRANSIT` → `AWAITING_COURIER` con motivo, sin motivo; el pedido sigue `OPEN`/sin completar; el `NOTE_ADDED` queda con el motivo cuando se da uno.
  - cualquier cosa que no sea `IN_TRANSIT`/`ARRIVING` sigue sin poder ir a `AWAITING_COURIER`.
- Archivo nuevo `__tests__/features/sales/undo-order-handover.integration.test.ts`:
  - deshacer un retiro: el pedido pagado y retirado (completado) vuelve a `OPEN`, con `pickupStatus: READY_FOR_PICKUP`, `completedAt: null`; el `NOTE_ADDED` tiene el motivo.
  - deshacer una entrega: mismo caso con `DELIVERY`/`DELIVERED` → `AWAITING_COURIER`.
  - sin motivo → `HANDOVER_UNDO_REASON_REQUIRED`, nada cambia.
  - pasadas 48 h (`completedAt` corrido a mano en el test) → `HANDOVER_UNDO_WINDOW_EXPIRED`.
  - un empleado sin `can_process_refunds` ni `can_manage_store` (y sin ser dueño) → `HANDOVER_UNDO_NEEDS_PERMISSION` (chequear via `requireStoreAccessForAction` directo, como se hizo para C4/seña al cancelar, no se puede invocar la acción completa en los tests por `requireAuth`). Un empleado con **solo uno** de los dos permisos sí puede.
  - no toca stock ni pagos: `paidTotal`/`paymentStatus` quedan iguales antes y después.
  - un pedido con otra entrega todavía abierta (si hay forma de armarlo con `useMixedFulfillment`): deshacer una no debería tocar `Order.lifecycleStatus` si ya estaba `OPEN`.

## Documentación (al terminar)

- `sales-full-audit-2026-10-28.md`: M29 pasa a ✅, con el link a este plan.
- `pos-manual-test-plan.md`: sección M29 (nueva) con los casos de arriba.
- Este archivo: estado a "implementado (fecha)".

## Límites que quedan (📌)

- El plazo de 48 h se mide desde `OrderFulfillment.completedAt`, no desde un aviso al cliente — si el aviso de "entregado" se mandó con demora, la ventana puede sentirse más corta de lo esperado. Aceptado, coincide con la razón de la decisión (el cliente puede haber recibido el aviso).
- Con `useMixedFulfillment` (sin pantalla hoy, no se usa), "deshacer entrega" solo actúa sobre el fulfillment elegido; si quedan otras entregas completadas, el pedido no vuelve a `OPEN` hasta deshacer todas. No se prueba a fondo porque la función no tiene pantalla.

## Diferencias con el plan, durante la implementación (2026-11-03)

- **El motivo obligatorio también se revalida en el servicio**, no solo en la acción — mismo criterio que `depositDecision` en `cancel-order.service.ts` (seña al cancelar): el gate importa en sí, no solo en quien hoy lo llama.
- **`canUndoHandover` se calcula enteramente en el fetcher** (`order-detail-fulfillment-fetcher.tsx`), llamando a `getHandoverUndoBlockerData` directo — no en el componente cliente `OrderDetailFulfillment` como decía el borrador inicial: `Date.now()` dentro del cuerpo de un componente React dispara `react-hooks/purity` (regla de ESLint), incluso en un server component. El fetcher pasa un solo booleano ya resuelto; `OrderDetailFulfillmentProps` quedó con `canUndoHandover: boolean` en vez de `canUndoHandoverPermission`.
- `UndoOrderHandoverActionInput`/`UndoOrderHandoverInput` viven en `order-management.types.ts` (no interfaces locales en el action/service), por la regla de lint `no-restricted-syntax` de la feature.
- Dos diálogos nuevos con el patrón `Form` + `yupResolver` (como `DispatchDialog`), no `ConfirmDialog` con estado local: `return-to-store-dialog.tsx` (motivo opcional) y `undo-handover-dialog.tsx` (motivo obligatorio), con sus schemas `returnToStoreSchema`/`undoOrderHandoverSchema` en `order-management.schema.ts`.
- `updateOrderFulfillmentSchema` (validación de la acción existente) no tenía `reason` y usa `stripUnknown: true` — sin agregarlo ahí, "volvió al local" se habría guardado siempre sin motivo.
- La rama "COMPLETED" nueva en `fulfillment-action-buttons.tsx` excluye explícitamente `type === 'DIGITAL'` (sus estados terminales no tienen deshacer) — sin eso, el botón se habría ofrecido por error en una entrega digital vencida o revocada.
- `ARRIVING` no tiene rama propia en `fulfillment-action-buttons.tsx` hoy (gap preexistente, no de este cambio): "volvió al local" solo se agregó a la rama de `IN_TRANSIT`, que es la única que ya renderiza botones para un envío en curso.
