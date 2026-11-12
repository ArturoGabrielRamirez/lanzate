# Punto 13 — Pagos posteriores

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-28), falta la prueba manual**.

## Resultado

- **Sin cambios de base de datos.**
- **Servicios** (`add-order-payment`, `void-order-payment`, `change-order-payment-method`): reciben el `storeId` que la acción ya verificó con el permiso, y buscan la orden con `{ id, storeId }`. Si no está, `ORDER_ERROR_MESSAGES.NOT_FOUND`.
- **"Cambiar método":** ya no usa `addOrderPaymentData`.
  - Bloquea la orden, cancela el pago y crea uno nuevo con el mismo monto, moneda y fecha. Si el pago tenía una referencia, la conserva.
  - No toca el stock ni el estado de la orden.
  - Valida el método nuevo con `checkPaymentMethodsAllowed`.
  - Si se elige el mismo método, no hace nada.
- **"Registrar pago":**
  - solo métodos en persona;
  - método habilitado, fiado y varios pagos (`checkPaymentMethodsAllowed`);
  - `FOR UPDATE` sobre la orden;
  - el saldo pendiente como tope, con `validatePosPayments` (solo el efectivo puede pasarse, y lo que sobra se guarda como vuelto);
  - si no queda saldo, `ORDER_ALREADY_PAID`.
- **Botones:** "Anular" pide "Procesar reembolsos" y "Cambiar método" pide "Editar órdenes". Los dos permisos llegan desde `page.tsx` hasta `PaymentCardRow`.
- **Drawer:** `PosLastOrderDrawerRow.paymentMethods` trae los métodos distintos de los pagos capturados. `describePaymentMethods` los nombra: uno, "A + B" o "Mixto (N pagos)".
- **i18n:** `errors.order.alreadyPaid` y `orders.paymentMethod.mixed`.
- **Tests:**
  - `__tests__/features/sales/later-payments.test.ts`: integración, 10/10;
  - `__tests__/features/sales/payment-methods-label.test.ts`: 3/3;
  - `get-last-orders-for-drawer.action.test.ts`: actualizado a `paymentMethods`;
  - `activity-log-gaps.test.ts`: firma nueva del servicio;
  - `stock-batches.test.ts`: firma nueva del servicio.
  - **Red de seguridad:** los de los puntos 4 a 12 corridos solos (ver abajo).
- **Suite completa:** **1142 pass / 514 fail / 135 errors**. Comparé los nombres con la corrida del punto 12: las únicas fallas nuevas son las de `later-payments.test.ts`, que en la suite completa caen por la contaminación de mocks de siempre y corridas solas pasan. El test de componente `pos-last-orders-drawer.test.tsx` ya fallaba entero antes de este punto (lo confirmé con el código anterior); igual se actualizó su fixture a `paymentMethods`.
- **`tsc --noEmit`:** 0 errores. **eslint:** sin errores nuevos. Sigue un `any` en `activity-log-gaps.test.ts`, que ya estaba.
- **Desvío:** el test "sin permiso, la acción rechaza" se sacó. `requireStoreAccessForAction` necesita el contexto de una request de Next y, llamada desde bun test, no termina. La guarda de permiso de las tres acciones ya existía y no cambió.
- **Pruebas manuales:** sección "Punto 13" de `pos-manual-test-plan.md` (10 escenarios).

## Objetivo

Que los pagos que se tocan **después** de la venta funcionen para quien tenga permiso, con las mismas reglas que el cobro del POS. Son tres acciones, todas desde el detalle de la orden:
- registrar un pago;
- anular un pago;
- cambiar el método de un pago.

Además, que el drawer de "Últimas ventas" muestre el pago que de verdad quedó.

---

## Qué encontré

### Cómo funciona hoy

| Acción | Acción del servidor (permiso) | Servicio | Datos |
|---|---|---|---|
| Registrar pago | `add-order-payment.action.ts` (`can_update_orders`) | `addOrderPaymentService` | `addOrderPaymentData` (descuenta stock al completarse, punto 11) |
| Anular pago | `void-order-payment.action.ts` (`can_process_refunds`) | `voidOrderPaymentService` | `voidOrderPaymentData` |
| Cambiar método | `change-order-payment-method.action.ts` (`can_update_orders`) | `changeOrderPaymentMethodService` | cancela el pago y llama a `addOrderPaymentData` |

Las acciones ya chequean el permiso del empleado. El problema está un paso más abajo.

### Fallas

1. **Solo funciona para el dueño.** Los tres servicios buscan la orden con `store: { ownerId: userId }`. Un empleado que pasa el chequeo de permiso recibe igual *"Order not found or access denied"*.
2. **"Cambiar método" falla en toda venta completada.** El botón se muestra (`payment-card-row.tsx`), pero el servicio vuelve a crear el pago con `addOrderPaymentData`, que rechaza las órdenes que no están abiertas. Casi toda venta del POS (pagada y con retiro en el momento) queda completada, así que en la práctica el botón no sirve nunca.
3. **Los botones no miran el permiso.** "Anular" y "Cambiar método" aparecen para cualquiera que vea el detalle; el servidor recién rechaza al confirmar. "Registrar pago" sí mira el permiso.
4. **Un pago posterior no tiene las reglas del cobro del POS (punto 4):**
   - **se puede pagar de más:** un pago de $5.000 en una orden de $1.000 deja `paidTotal` en $5.000, y después se podría reembolsar de más;
   - **no se guarda el vuelto** cuando el que paga de más es efectivo;
   - **no se valida el método:** se puede registrar o cambiar a un método apagado en la sucursal, a "fiado" con el fiado apagado, o a Mercado Pago a mano cuando la acción no es para eso;
   - **dos pagos al mismo tiempo** sobre la misma orden no se bloquean entre sí: los dos ven el mismo saldo.
5. **El drawer de "Últimas ventas" muestra el primer pago**, aunque esté anulado o haya otros. Una venta cobrada en efectivo y cambiada a tarjeta sigue diciendo "Efectivo"; una con dos pagos muestra uno solo.

---

## Qué se hace

### A. Los servicios dejan de pedir que seas dueño
- **La acción ya verificó el acceso** a la tienda de la orden con el permiso que corresponde. Ahora le pasa ese `storeId` al servicio, y el servicio busca la orden con `{ id, storeId }` en lugar de `ownerId` (falla 1).
- **Permisos:** quedan los de hoy, salvo lo que digas en la pregunta 1.

### B. "Cambiar método" sin pasar por el cobro
Ya no usa `addOrderPaymentData`, que es para cobrar. Es un cambio de método sobre un pago que ya existe:
1. Bloquea la orden (`FOR UPDATE`).
2. Valida el pago: es de la orden, está capturado y no es de Mercado Pago real (el que tiene `mpPaymentId`).
3. Valida el método nuevo con la misma regla del POS (`checkPaymentMethodsAllowed`): habilitado en la sucursal, y fiado solo si está prendido.
4. Cancela el pago viejo y crea uno nuevo con el mismo monto y el método nuevo. En el detalle sigue viéndose el viejo tachado, como hoy.
5. No toca el stock ni el estado de la orden: una venta completada sigue completada (falla 2).
6. Escribe el evento `PAYMENT_METHOD_CHANGED`, como hoy.

Si el método viejo era efectivo con vuelto, el pago nuevo no conserva el "entregó / vuelto", porque ya no aplica.

### C. "Registrar pago" con las reglas del POS
En `addOrderPaymentService`:
- **bloquea la orden** (`FOR UPDATE`) para que dos pagos simultáneos no vean el mismo saldo;
- **valida el método** con `checkPaymentMethodsAllowed` y la configuración de la tienda: métodos de la sucursal, fiado, varios pagos;
- **pagar de más:** usa `validatePosPayments` con el saldo pendiente como total. Solo el efectivo puede pasarse, y lo que sobra es vuelto (se guarda aparte, como en el POS). Una tarjeta por más del saldo se rechaza.
- **Mercado Pago no se registra a mano** desde acá. Su cobro va por el QR o el checkout.

### D. Botones según el permiso
- **"Anular":** solo con "Procesar reembolsos".
- **"Cambiar método":** solo con "Editar órdenes", o lo que se decida en la pregunta 1.
- **De dónde sale:** el detalle ya calcula los dos permisos (`page.tsx`). Se pasan hasta `PaymentCardRow`.

### E. Drawer de "Últimas ventas"
- Toma solo los pagos **capturados**.
- **Un método:** su nombre. **Dos:** "Efectivo + Tarjeta". **Tres o más:** "Mixto". **Ninguno:** "Sin pago", como hoy.

### F. Tests (antes que el código)
**Integración** (`__tests__/features/sales/later-payments.test.ts`):
- un empleado con "Editar órdenes" registra un pago y cambia el método; uno sin el permiso, no;
- un empleado con "Procesar reembolsos" anula; uno sin el permiso, no;
- cambiar el método de una venta **completada** funciona: la orden sigue completada y el stock no se toca;
- cambiar a un método apagado en la sucursal, o a fiado con el fiado apagado, se rechaza;
- registrar tarjeta por más del saldo se rechaza; efectivo de más guarda el vuelto, y `paidTotal` queda igual al total;
- dos pagos simultáneos sobre el mismo saldo: entra uno, el otro se rechaza por pagar de más;
- el drawer muestra el método vigente y "Efectivo + Tarjeta" para pagos mixtos.

**Unitario:** el nombre del drawer para 0, 1, 2 y 3 métodos.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/actions/add-order-payment.action.ts`, `void-order-payment.action.ts`, `change-order-payment-method.action.ts` | pasan el `storeId` al servicio |
| `features/sales/services/add-order-payment.service.ts` | sin `ownerId`; bloqueo, método y pagar de más |
| `features/sales/services/void-order-payment.service.ts` | sin `ownerId` |
| `features/sales/services/change-order-payment-method.service.ts` | sin `ownerId`; cambio directo, sin `addOrderPaymentData`; valida el método |
| `features/sales/data/get-last-orders-for-drawer.data.ts` + util del nombre | pagos capturados y mixtos |
| `features/sales/components/order-detail/order-detail-payments-*.tsx`, `payment-card-row.tsx`, `features/sales/types/order-detail.types.ts` | permisos hasta los botones |
| `features/sales/constants/messages.ts`, `messages/*.json` | errores nuevos en español: "método no habilitado", "el pago supera el saldo" |

**Sin cambios de base de datos.**

## Fuera de este punto (se anota, no se hace)
- **Fiado / cuenta corriente:** hoy figura como plata cobrada. Es una feature nueva, en los pendientes de la guía.
- **Anular un pago de una venta completada:** sigue bloqueado. Para devolver plata de una venta terminada está el reembolso.
- **Mercado Pago:** verificar el pago del QR en el servidor y que venza de verdad (pendientes de la guía).
- **El drawer** cuenta "hoy" con la hora del servidor y mezcla todas las sucursales. Es aparte; si querés lo sumo.

---

## Decisiones (2026-10-28)

1. **Permisos:** quedan como hoy. Registrar pago y cambiar método piden "Editar órdenes"; anular pide "Procesar reembolsos".
2. **Cambiar el método de una venta completada:** se puede siempre, y queda en la línea de tiempo. Cuando exista el cierre de caja, se bloquean los días cerrados. *(2026-11-12: reemplazado por la etapa 8a de cajas: cambiar el método de un pago de un turno cerrado lo hace solo el dueño o un supervisor, con motivo, y escribe ajustes; ver `agent-os/specs/2026-11-10-cajas/spec.md` §4.9.)*

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Qué permiso pide cada acción?**
Hoy:
- registrar pago → "Editar órdenes";
- cambiar método → "Editar órdenes";
- anular → "Procesar reembolsos".

Un empleado nuevo trae "Editar órdenes" prendido y "Procesar reembolsos" apagado.
- **(a) Se queda así.** Un cajero puede cobrar un "Pagar después" o corregir "lo cobré en efectivo pero era tarjeta". Anular, que saca plata de la orden, queda para quien puede reembolsar.
- **(b) "Cambiar método" también pide "Procesar reembolsos".** Pasar de efectivo a tarjeta cambia cuánta plata debería haber en la caja, y alguien podría usarlo para tapar un faltante.
- **(c) Un permiso nuevo, "Gestionar pagos",** para las tres acciones, apagado por defecto. Necesita una migración chica del JSON de permisos y la casilla en la pantalla de empleados.
- **Recomiendo (a).** Es lo que ya dicen las acciones y lo que espera la pantalla de permisos. Si después aparece el tema de la caja, (b) es un cambio de una línea.

**2. ¿Hasta cuándo se puede cambiar el método de una venta completada?**
Ejemplo: una venta del lunes cobrada en efectivo; el jueves alguien la cambia a tarjeta.
- **(a) Siempre.** Queda en la línea de tiempo de la orden quién lo cambió y cuándo (`PAYMENT_METHOD_CHANGED`).
- **(b) Solo el mismo día de la venta.** Después, solo el dueño.
- **Recomiendo (a) por ahora.** Todavía no existe un "cierre de caja" que se pueda desordenar, y el cambio queda registrado. Cuando exista el cierre de caja, conviene bloquearlo para los días cerrados.
