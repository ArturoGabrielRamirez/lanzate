# M29 — El envío de un pedido solo se mueve por los pasos permitidos, y solo el de ese pedido

**Estado: implementado 2026-10-31.** Tests en verde (`fulfillment-transitions.test.ts`, `update-order-fulfillment-guards.integration.test.ts`, y los que ya pasaban por el service: `pickup-branch-stock`, `expired-handover-and-closed-branch`); falta QA manual (sección M29 de `pos-manual-test-plan.md`).

Auditoría: `sales-full-audit-2026-10-28.md`, M29.

---

## Estado en código (antes)

- `updateOrderFulfillmentAction` controlaba el permiso sobre la tienda del `orderId`, pero el service leía y actualizaba el envío solo por `fulfillmentId`. Con el id de un pedido propio y el de un envío de otra tienda, se movía el envío ajeno.
- El cliente mandaba `status` y el sub-estado que quisiera. El servidor solo revisaba que el sub-estado fuera del tipo de envío (`validateFulfillmentSubStatus`). Se podía:
  - volver de "retirado" o "entregado" a pendiente; si el pedido ya estaba `COMPLETED`, quedaba completo con el envío abierto;
  - poner `CANCELLED` o `FAILED` a un retiro o envío sin cancelar el pedido, que es lo que repone el stock;
  - guardar combinaciones sin sentido (`COMPLETED` + `IN_PREPARATION`);
  - despachar un pedido en `AWAITING_STOCK` (sin stock confirmado): la pantalla mostraba "Despachar" en ese estado.
- El transportista y el número de seguimiento se podían cambiar en cualquier llamada.
- Dos personas moviendo el mismo envío: ganaba la última, sin aviso.

---

## Cambio

### 1. El envío tiene que ser del pedido

`updateOrderFulfillmentService` busca con `findFirst({ id: fulfillmentId, orderId })`. Si no coincide, responde `ORDER_ERROR_MESSAGES.NOT_FOUND`, el mismo mensaje que cuando el pedido no existe. Los errores en inglés del service pasaron a ser claves traducidas (`PosOrderError`).

### 2. Tabla de pasos (`features/sales/utils/fulfillment-transitions.ts`)

`resolveFulfillmentTransition(actual, pedido)` recibe el estado guardado y el sub-estado al que se quiere ir, y devuelve el `status` resultante, o `null` si el paso no está permitido. El cliente ya no manda `status`.

| Tipo | Desde | Hacia | `status` |
|---|---|---|---|
| Retiro | en preparación (o sin sub-estado) | listo | `IN_PROGRESS` |
| Retiro | en preparación (o sin sub-estado) o listo | retirado | `COMPLETED` |
| Retiro | listo | en preparación ("todavía no está") | `IN_PROGRESS` |
| Envío | esperando repartidor (o sin sub-estado) | en camino | `IN_PROGRESS` |
| Envío | en camino | llegando | `IN_PROGRESS` |
| Envío | en camino o llegando | entregado | `COMPLETED` |
| Digital | pendiente | disponible | `IN_PROGRESS` |
| Digital | disponible o entregado | revocado | `CANCELLED` |

- Solo se mueven envíos en `PENDING` o `IN_PROGRESS`. Nada sale de `COMPLETED`, `CANCELLED`, `FAILED` ni `AWAITING_STOCK` (a este lo avanza el pago, en `addOrderPaymentData`).
- "Sin sub-estado" es el envío de una venta del POS "Pagar después" o reservada (`resolveFulfillmentState` lo crea vacío): cuenta como el primer paso de su tipo.
- Se rechaza el campo de otro tipo, más de un campo, o ir al mismo estado.
- El transportista y el seguimiento solo se aceptan con el paso a "en camino".

### 3. Dos personas a la vez

`updateOrderFulfillmentData` hace un `updateMany` con `id`, `orderId`, el `status` y el sub-estado que leyó el service. Si no actualiza nada, el service responde `FULFILLMENT_CHANGED` ("Alguien más actualizó este pedido recién…") y no registra el evento. Un sub-estado vacío se filtra como `null` explícito, nunca `undefined`, que haría que Prisma saltee el filtro.

### 4. La acción

`updateOrderFulfillmentSchema` (`features/sales/schemas/update-order-fulfillment.schema.ts`, aparte del de la pantalla porque usa los enums de Prisma) valida los sub-estados contra los enums y descarta los campos desconocidos, incluido un `status` mandado a mano.

### 5. Pantalla

- `fulfillment-action-buttons.tsx` y `dispatch-dialog.tsx` mandan solo el sub-estado.
- "Despachar" ya no aparece en `AWAITING_STOCK`.

### 6. Mensajes

`errors.order.fulfillmentTransitionNotAllowed`, `errors.order.fulfillmentChanged`, `errors.order.cancelledOrderFulfillment`.

### 7. Tests

- `fulfillment-transitions.test.ts`: la tabla completa, los envíos sin sub-estado y los pasos rechazados.
- `update-order-fulfillment-guards.integration.test.ts` (contra la base):
  - el envío de otra tienda da "no encontrado" y no cambia;
  - un retiro ya retirado no vuelve a "en preparación";
  - el seguimiento fuera del despacho se rechaza;
  - un retiro "Pagar después" se entrega y el pedido se cierra;
  - el despacho guarda transportista y seguimiento;
  - dos personas a la vez: pasa una sola;
  - el `updateMany` no mueve un envío leído viejo ni el de otro pedido.
- `activity-log-gaps.test.ts`: el mock del caso de envíos pasó a `findFirst` + `updateMany` (antes fallaba; los otros casos de ese archivo ya fallaban y no tienen que ver).
- `fulfillment-action-buttons.test.tsx` usa `vi.mock` de vitest y no corre con `bun test`: estaba así antes.

### Fuera de alcance

- Marcar retirado o entregado antes de cobrar (punto bajo de la auditoría): hay que decidir qué pasa con el pago contra entrega.
- ~~Un digital revocado deja el envío `CANCELLED` y el pedido no se cierra nunca: pasaba antes también.~~ **Resuelto (2026-11-04, `sales-m29-digital-revoke-completion.md`):** de raíz — "Hacer disponible" pasa a ser el paso terminal de un digital (`status: COMPLETED`), y "Revocar acceso" se separó en su propio servicio que no reabre el pedido. `maybeCompleteOrderLifecycle` tampoco se bloquea con un digital revocado en un pedido mixto.
- `validateFulfillmentSubStatus` ya no se usa en este camino; queda exportado.

---

## Pruebas manuales

Ver `pos-manual-test-plan.md`, sección M29.
