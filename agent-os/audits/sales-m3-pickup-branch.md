# M3 — Retirar en otra sucursal desde el POS

Fecha: 2026-10-30 · Rama: `refactor/pos-storefront-sales` · Estado: **✅ implementado (2026-10-30), falta la prueba manual** (`pos-manual-test-plan.md`, sección M3). Las 5 decisiones se aprobaron como están.
Origen: `sales-full-audit-2026-10-28.md`, M3. El bloque 3 lo dejó fuera de alcance.

## Qué pasa hoy

En el POS el cajero puede elegir "Sucursal de retiro" (tecla `B`, `branch-item.tsx`). Esa sucursal solo llega a la entrega (`OrderFulfillment.branchId`, `create-order-fulfillments.data.ts:40`). Todo lo demás usa la sucursal de la caja (`Order.branchId`):

| Qué | Dónde | Sucursal que usa hoy |
|---|---|---|
| Validar y descontar stock (cobrada) | `create-order-transaction.service.ts:354` → `deduct-order-stock.data.ts:100` | caja |
| Validar y reservar (seña) | `create-order-transaction.service.ts:378,387` | caja |
| Cobro posterior ("pagar después") | `add-order-payment.service.ts:112` | caja |
| Seña, tienda o MP al completar | `deduct-order-stock.data.ts:100` (`reservation.branch_id`) | la de la reserva (= caja) |
| Reponer al cancelar o devolver | `restock-order-inventory.data.ts:66` (sucursal del movimiento `SALE_DEDUCT`) | donde se descontó |
| Stock del carrito y búsqueda | `pos-page-content.tsx:146`, `use-pos-product-search.ts:54` | caja |
| Lotes vencidos a confirmar | `expired-cart-lines.ts` (sale del stock del carrito) | caja |
| Estado de la entrega | `resolve-fulfillment-state.ts:38` | cobrada + retiro + sin fecha → `COMPLETED / PICKED_UP` |
| Etiqueta "Retiro · sucursal" en el detalle | `order-fulfillment-hero-card.tsx:31` | caja (mal) |
| Ventas de hoy en la ficha de la sucursal | `get-branch-today-orders.data.ts:12` | caja |
| Ticket | `print/order-receipt.tsx:60` | caja; no dice dónde se retira |
| Archivar sucursal con pedidos abiertos | `has-open-orders-at-branch.data.ts:32` | las dos ✅ |

**Dos errores:**
1. El stock sale de la caja aunque la mercadería sale de la sucursal de retiro. Si la caja no tiene stock, se rechaza la venta aunque la otra sí tenga.
2. La venta queda "retirada" y completada al cobrar, aunque el cliente todavía no fue a buscarla. En la otra sucursal nadie ve que tiene un retiro pendiente.

**La tienda online no tiene el problema.** Ahí el comprador elige la sucursal y esa pasa a ser `Order.branchId`, así que stock, reserva y entrega coinciden. Este plan no la cambia.

## Regla nueva

> **El stock de una venta sale de la sucursal de su entrega.**
> - Retiro → la sucursal de retiro.
> - Envío → la sucursal que vende (no hay "enviar desde otra sucursal").
> - `Order.branchId` sigue siendo la caja que cobró: medios de pago, recargos, tarifa de envío, ventas y analítica de esa caja.

Cada `OrderItem` tiene `fulfillmentId` obligatorio y todas las entregas de una orden comparten sucursal (`create-order-fulfillments.data.ts:84`, `baseData`). Así, "la sucursal de la entrega del ítem" es un dato que ya existe y no hace falta una columna nueva.

## Decisiones (propuesta, a confirmar)

| # | Pregunta | Propuesta |
|---|---|---|
| 1 | ¿En qué estado queda una venta cobrada para retirar en otra sucursal? | Entrega `PENDING / IN_PREPARATION`, la orden `OPEN` y pagada, igual que un retiro agendado o uno de la tienda. Se completa sola cuando la otra sucursal marca "Retirado" (`update-order-fulfillment.service.ts:84` ya llama a `maybeCompleteOrderLifecycle`). |
| 2 | ¿Cuándo se descuenta el stock? | Al cobrar, como hoy. La mercadería ya está vendida y no se puede vender a otro. Sale de la sucursal de retiro. |
| 3 | Las ventas y la analítica, ¿de qué sucursal son? | De la caja que cobró (`Order.branchId`), sin cambios. El movimiento de stock queda en la sucursal de retiro. |
| 4 | Venta sin conexión con la sucursal de retiro archivada mientras tanto | Hoy da `NOT_FOUND` y la venta queda trabada. Propuesta: se descuenta de la caja, la entrega queda en la caja y se deja el aviso `PICKUP_BRANCH_UNAVAILABLE`, como el resto de los avisos de ventas sin conexión. |
| 5 | ¿Qué sucursales ofrece el selector? | Solo activas y con `supportsPickup`. El servidor también lo valida (hoy solo valida que exista). |

## Cambios

### A. Servidor: el stock sale de la sucursal de la entrega

1. **`deductOrderStockData`**
   - Leer `fulfillment.branchId` de cada ítem: `orderItem.findMany` con `fulfillment: { select: { branchId: true } }`.
   - Cuando no hay reserva, usar esa sucursal en vez del argumento `branchId`: `stockBranchId = reservation?.branch_id ?? expiredReservation?.branch_id ?? item.fulfillment.branchId`.
   - Sacar el parámetro `branchId` de `DeductOrderStockInput` y de `addOrderPaymentData`, así ningún llamador puede volver a pasar la caja. Llamadores a ajustar:
     - `create-order-transaction.service.ts` (cobrada, seña, preventa);
     - `add-order-payment.service.ts:112`;
     - `apply-mp-payment-to-order.service.ts:290`;
     - tests: `stock-batches.test.ts`, `pos-order-server-pricing.test.ts`.
   - Hoy da el mismo resultado en todos los casos menos el retiro en otra sucursal: tienda y envíos tienen entrega = caja, y lo digital no lleva stock.
   - El plan por variante ya usa la clave variante × sucursal, así que no cambia la forma de bloquear ni de agrupar.
2. **`createOrderTransaction`, seña (RESERVED):** calcular una vez `stockBranchId` con un util nuevo, `resolveStockBranchId(orderInput)`: retiro con `pickupBranchId` → `pickupBranchId`; si no → `branchId`. Usarlo en `validateVariantAvailabilityData` y `reserveOrderInventoryData`. La reserva guarda esa sucursal, así que completar la seña (`add-order-payment` o MP) ya descuenta de ahí.
3. **Validar la sucursal de retiro** (`create-order-transaction.service.ts:178`): además de activa y de la tienda, que tenga `supportsPickup`. Extender `findActiveStoreBranchData` o crear un `findPickupBranchData`. Sin conexión, se aplica la decisión 4.
4. **`resolveFulfillmentState`:** nuevo parámetro `pickupElsewhere` (`pickupBranchId` presente y distinto de `branchId`). Cobrada + retiro + `pickupElsewhere` → `PENDING / IN_PREPARATION`. Sin cambios para el retiro en la misma sucursal (sigue `COMPLETED / PICKED_UP` al instante).
5. **Reponer:** no hay que tocar la lógica, porque ya repone donde se descontó. Sí hay que **sacar el `items[].branchId` que no se usa** de `RestockOrderItem` (`order-management.types.ts:27`), de `toRefundableOrderLines` y de `cancel-order.service.ts:80`. Hoy confunde: parece que repone en la sucursal de la entrega, pero no la lee.

### B. Pantalla del POS

6. **Stock en la sucursal de retiro.** Cuando el selector tiene una sucursal distinta de la caja, el checkout pide el disponible de los productos del carrito en esa sucursal (`getPosStockAvailabilityAction` con `branchId = pickupBranchId`; no hace falta una acción nueva). Con eso:
   - el bloqueo por "sin stock" (`pos-checkout-form-content.tsx:208`) usa ese disponible;
   - se marca cada línea sin stock suficiente ("Sin stock en Norte: quedan 1");
   - los lotes vencidos a confirmar (`getExpiredCartLines`) se calculan sobre esa sucursal.
   - Si el servidor igual rechaza (cambió entre medio), ya existen el mensaje `INSUFFICIENT_STOCK` y la ventana de lotes vencidos (`EXPIRED_CONFIRMATION_REQUIRED`).
7. **El selector** (`branch-item.tsx`):
   - si está vacío, mostrar la sucursal de la caja y no la principal (hoy cae en `isMain`, aunque vacío significa "la misma caja");
   - listar solo sucursales activas con retiro;
   - mostrarlo solo cuando la modalidad es retiro.
   - Antes de tocarlo, leer `agent-os/refactor-log.md` y usar los componentes globales.
8. **Confirmación y ticket:** si se retira en otra sucursal, la confirmación y el ticket (`order-receipt.tsx`) dicen "Retira en: Norte".

### C. Que la otra sucursal se entere

9. **Detalle de la venta:** la etiqueta de la entrega (`order-fulfillment-hero-fetcher.tsx:18`, `order-fulfillment-hero-card.tsx:31`) toma la sucursal de la entrega, no la de la orden.
10. **Ficha de la sucursal:** `get-branch-today-orders.data.ts` suma las ventas cuya entrega es de esa sucursal (`OR fulfillments some branchId`), con una marca "Retiro de venta en Centro". Así Norte ve lo que tiene que entregar. No hay hoy una lista de "pedidos a retirar"; crearla queda fuera de este punto.
11. **Notificación (opcional):** nada se filtra por sucursal hoy (`fire-notification.ts`). Queda fuera; se puede sumar después un tipo `PICKUP_ASSIGNED`.

## Lo que no cambia

- La tienda online: su `branchId` ya es la sucursal de retiro.
- Envíos: siguen saliendo de la caja.
- Analítica y ventas por sucursal: siguen en la caja (decisión 3).
- Medios de pago, recargos, alias de transferencia y tarifa de envío: de la caja.
- Archivar sucursales: ya mira las dos (`has-open-orders-at-branch.data.ts`).
- Cancelar una venta pagada para retirar en otra sucursal: como queda `OPEN`, se puede cancelar, y repone en Norte porque sigue los movimientos.

## Casos a cubrir

| Modo | Retiro en otra sucursal: qué tiene que pasar |
|---|---|
| Cobrada (PAID) | Valida y descuenta en Norte; la entrega queda `IN_PREPARATION` y la orden abierta y pagada; "Retirado" la completa. |
| Cobrada sin stock en Norte (sí en Centro) | Se rechaza con "sin stock" de Norte. La pantalla ya lo avisa antes. |
| Pagar después (UNPAID) | No toca stock; el cobro posterior descuenta en Norte. |
| Seña (RESERVED) | Reserva en Norte; completar la seña consume en Norte. |
| Preventa / presupuesto | Sin cambios (no tocan stock). |
| Sin conexión | Descuenta en Norte con `forceInventoryDeduction`; si Norte se archivó, aplica la decisión 4. |
| Producto con vencimiento | Lotes de Norte; la confirmación de vencidos mira Norte. |
| Cancelar / devolver | Repone en Norte. |
| Retiro en la misma caja | Igual que hoy: descuenta en la caja y queda completada al instante. |
| Envío | Igual que hoy (desde la caja). |
| Tienda online | Igual que hoy. |

## Tests

Contra la base real, en un archivo nuevo `__tests__/features/sales/pickup-branch-stock.integration.test.ts`, con dos sucursales:
1. Cobrada para retirar en Norte: baja el stock de Norte, Centro no se mueve, y el movimiento `SALE_DEDUCT` queda en Norte.
2. Sin stock en Norte y con stock en Centro: `INSUFFICIENT_STOCK`.
3. La entrega queda `PENDING / IN_PREPARATION` y la orden `OPEN + PAID`; marcar `PICKED_UP` la completa.
4. Pagar después: el cobro posterior descuenta en Norte.
5. Seña: la reserva queda en Norte y completarla consume ahí.
6. Cancelar y devolver reponen en Norte.
7. Una sucursal de retiro sin `supportsPickup` o archivada se rechaza; sin conexión, aplica la decisión 4.
8. Regresión: el retiro en la misma caja sigue completado al instante, y el stock de la tienda online sale de su sucursal.

Unitarios:
- `resolveFulfillmentState` con `pickupElsewhere`;
- `resolveStockBranchId`;
- el disponible del checkout con otra sucursal.

Actualizar los tests que pasan `branchId` a `deductOrderStockData`, `addOrderPaymentData` o `restockOrderInventoryData`.

Pruebas manuales: nueva sección M3 en `pos-manual-test-plan.md`.

## Orden de implementación

1. A1 y A5 (descuento por la sucursal de la entrega, sacar los `branchId` sobrantes), con los tests 1, 4, 6 y 8.
2. A2, A3 y A4 (reserva, validación, estado de la entrega), con los tests 2, 3, 5 y 7.
3. B6, B7 y B8 (pantalla).
4. C9 y C10 (que Norte lo vea).
5. Prueba manual y marcar M3 ✅ en la auditoría.
