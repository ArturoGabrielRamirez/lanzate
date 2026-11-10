# Bloque 3 — Que las reservas venzan, y que no se pueda vaciar la tienda con pedidos falsos

Origen: `sales-full-audit-2026-10-28.md` (C4, M1, M2, M4, M23) · Base: `pos-pending-reservation-expiry.md`, actualizado con lo que ya resolvieron los bloques 1 y 2 · Estado: **implementado (2026-10-29)**, falta la prueba manual.

## Resultado

- **Migraciones:**
  - `20261029233009_reservation_expiry_and_order_limits`: `inventory_reservations.expires_at` con índice `(status, expires_at)`, `store_checkout_settings.reservation_minutes_mercado_pago` (30) y `reservation_hours_other` (48), `orders.client_ip_hash` con índice, y `NotificationType.ORDER_PAID`;
  - `20261029233100_backfill_storefront_reservation_expiry`: las reservas online que ya existían reciben **48 horas desde el despliegue**, así nada se cancela de golpe. Las señas del POS quedan sin plazo.
- **A y B:**
  - `reservationDeadline` (`features/sales/utils/reservation-deadline.ts`) calcula el plazo al reservar, en `createOrderTransaction`;
  - `LIVE_RESERVATION_SQL` y `liveReservationWhere` (`features/sales/utils/active-reservation.ts`) en las cuatro lecturas de reservas.
- **C:**
  - `deductOrderStockData` libera las reservas vencidas (`releaseReservationsByIdsData`) y las pasa por el control normal de stock;
  - el aviso de Mercado Pago (`tolerateShortStock`) toma lo que haya y anota `STOCK_SHORT`.
  - **M2:** `applyMpPaymentToOrderService` consulta `hasSaleDeductionData`.
- **D:**
  - el link de Mercado Pago vence cuando vence la reserva (`getOrderReservationDeadlineData`);
  - con la reserva vencida da `MP_ORDER_EXPIRED`;
  - `canPayWithMercadoPago` exige una reserva vigente.
- **E:**
  - `expireReservationsService` y la ruta `api/sales/expire-reservations`: en `vercel.json` a diario a las 05:30, y en el SQL de pg_cron de `sales-block1-mp-webhooks.md` cada 10 minutos (a los 5, 15, 25…);
  - email `OrderExpiredEmail` al comprador;
  - `cancelOrderService` acepta `cancelledByUserId: null`, y entonces no escribe el registro de actividad, que exige un usuario.
- **F:**
  - `PAID_AFTER_CANCEL` en `applyMpPaymentToOrderService`, la tarjeta de aviso y el texto de la notificación, que ahora tiene una rama propia para cada código;
  - notificación `ORDER_PAID` cuando un pedido online queda pagado.
- **G:** `extendOrderReservationService` y `extendOrderReservationAction`, con la tarjeta `OrderReservationCard` en el detalle ("Reserva hasta…" o "La reserva venció", y el botón).
- **H:**
  - aviso del checkout con el plazo real del medio;
  - seguimiento con "Te guardamos los productos hasta…" y "Venció sin pago";
  - "Mis pedidos" con la etiqueta `EXPIRED_UNPAID`.
- **I:** en el historial del panel, "Reserva extendida" y "Venció sin pago"; tarjeta "Plazo de reserva" en Ajustes → Pagos (`ReservationDeadlinesCard`, con el `NumberStepper` global, solo el dueño, de 10 a 1440 minutos y de 1 a 336 horas).
- **J (M1):** las cantidades se suman por variante antes de validar.
- **K (M4):** `cancelOrderService` empieza con `lockOrderForUpdateData`.
- **L:**
  - `checkStorefrontOrderLimitsService`: 3 pedidos sin pagar por email o cuenta, 3 por IP, y 10 por hora por IP;
  - `getClientIpHash` hace el HMAC con `ORDER_IP_HASH_SECRET`; sin esa variable, los topes por IP no se aplican;
  - **BotID:** `withBotId` en `next.config.ts`, `instrumentation-client.ts` (protege el POST del checkout) y `checkBotId()` en la compra de invitado;
  - el paquete `botid` 1.5.12 está en `package.json`, `bun.lock` y `package-lock.json` (en este último solo su entrada).
- **Tests:** `__tests__/features/sales/reservation-expiry.integration.test.ts`, 19 contra la base.
- **`tsc`:** 0 errores. **eslint:** sin errores nuevos; los de `buyer-orders-integration`, `buyer-orders-ui` y `stores/types/components.ts` (`LucideIcon`) ya estaban.

### Antes de desplegar
- [ ] `ORDER_IP_HASH_SECRET` cargado en Vercel.
- [ ] El SQL de pg_cron de `sales-block1-mp-webhooks.md` incluye las dos tareas: correrlo una sola vez.
- [ ] Confirmar en Vercel que BotID funcione en el plan Hobby: Firewall → BotID.

## Objetivo

1. **Un pedido online sin pagar no aparta stock para siempre.** Cada reserva tiene plazo. Al vencer:
   - las unidades vuelven a estar disponibles en el POS y en la tienda, en ese mismo momento;
   - el pedido se cancela solo;
   - el link de Mercado Pago deja de cobrar.
2. **Nadie puede dejar la tienda "agotada"** con pedidos de invitado falsos.
3. **Se cierran cuatro carreras y bordes del mismo circuito:**
   - líneas repetidas que apartan de más (M1);
   - doble descuento de stock (M2);
   - cancelar mientras se cobra (M4);
   - pago que llega sobre un pedido cancelado (M23).

---

## Qué cambió desde el plan base (`pos-pending-reservation-expiry.md`)

| Punto del plan base | Ahora |
|---|---|
| Decisión 4: excluir Rapipago y Pago Fácil | ✅ Hecho en el bloque 2 (M24). Se saca. |
| D: que Mercado Pago deje de cobrar lo vencido | En parte hecho en el bloque 2: el link vence a los 30 minutos, se valida el pedido y se vence al cobrar en el local o cancelar. Falta: que el link dure **lo mismo que la reserva** y que no se genere uno para una reserva vencida. |
| E: tarea que cancela los vencidos | El plan Vercel es **Hobby**, así que se usa el mismo esquema del bloque 1: Supabase pg_cron cada 10 minutos, y Vercel una vez por día como respaldo. Antes de cancelar un pedido de Mercado Pago, **se concilia**: si el pago entró y el aviso no llegó, se cobra en vez de cancelarse. |
| F: pago tarde sobre un pedido cancelado (M23) | Va en `applyMpPaymentToOrderService` (bloque 1), que ya tiene notas y avisos de "pago a revisar". Se suma el caso `PAID_AFTER_CANCEL`. |
| H5: la grilla usa el stock crudo (M25) | Se propone dejarlo para otro bloque (decisión 7). |

---

## Qué encontré (además de lo del plan base)

### 1. Las reservas no tienen plazo (C4)
Sigue igual que en el plan base. `InventoryReservation` no tiene `expires_at`, y lo único que libera una reserva es cancelar el pedido.

Las que restan reservas activas del disponible son:
- `sumActiveReservedQuantity` y `sumActiveReservedQuantitiesData` (venta del POS, validación de la tienda, disponible del detalle);
- `getStockAvailabilityBatchData` (búsqueda y escáner del POS);
- `getVariantStockOverviewData` ("Ajustar stock", que no deja bajar del stock apartado).

### 2. Líneas repetidas apartan de más (M1)
- `create-order-transaction.service.ts:365-385` valida el disponible **por línea**, pero `reserve-order-inventory.data.ts` reserva **la suma** por variante.
- Con 5 disponibles, `[{v, 3}, {v, 3}]` reserva 6.
- La compra de invitado es pública y se puede armar a mano.

### 3. Doble descuento de stock (M2): ya casi resuelto por el bloque 1
- El cobro en el local (`addOrderPaymentService`) bloquea la orden y no descuenta si ya hubo un descuento (`hasSaleDeductionData`).
- Desde el bloque 1, el aviso de Mercado Pago también bloquea la orden antes de cobrar.
- Falta: que el aviso también consulte `hasSaleDeductionData`, y un test que lo pruebe con los dos caminos a la vez.

### 4. Cancelar mientras se cobra (M4)
`cancel-order.service.ts:43-61` lee el estado de la orden **sin candado**, mientras que el cobro sí bloquea. Así se puede saltar "no se cancela una venta completada".

### 5. Pago sobre un pedido cancelado (M23)
- Hoy el pago se cobra y se descuenta lo que haya en `reservedOnly` (nada, porque las reservas ya se liberaron). El pedido queda "cancelado y pagado", sin aviso.
- Además, **no hay ninguna notificación cuando un pedido online se paga**.

### 6. Abuso de pedidos de invitado (C4)
- `create-guest-storefront-order.action.ts` es pública: sin límite de frecuencia, sin captcha y sin tope de pedidos sin pagar.
- No existe nada de "rate limiting" en el proyecto: solo los límites propios de Supabase para el login.
- `StoreCheckoutSettings.allowGuestCheckout` ya permite que el dueño apague la compra de invitado. *Nota (2026-11-08): cuando se escribió esto, nadie leía la columna. Pasó a ser cierto con [`sales-bajo-checkout-unused-settings.md`](sales-bajo-checkout-unused-settings.md): interruptor en Ajustes → Pagos, pantalla de cuenta requerida en el checkout y rechazo en `createStorefrontOrderService`.*

---

## Decisiones (aprobadas 2026-10-29, las 7 como se proponen)

Las 1, 2, 3 y 5 vienen del plan base. Mantengo las propuestas.

1. **Plazos por defecto:**
   - Mercado Pago: **30 minutos**, lo mismo que el link de pago;
   - pago al retirar, transferencia y efectivo: **48 horas**.

   Los dos se pueden cambiar por tienda, en la pantalla del mínimo de compra y el envío.
2. **Al vencer, el pedido se cancela** con el motivo "venció sin pago". Recomendado. La alternativa es solo liberar el stock y dejarlo abierto, pero engaña al comprador que va a retirar.
3. **"Extender reserva"** desde el detalle del pedido, por ejemplo cuando el cliente avisa que pasa mañana. Propuesta: sí, un botón que suma el plazo de nuevo.
4. **Email al comprador** cuando vence: "tu pedido venció, los productos se liberaron". Propuesta: sí, si dejó email. Sería el primer email de pedidos al comprador.
5. **Contra pedidos falsos.** Propuesta, todo con lo que ya tenemos y sin servicios nuevos:
   - **tope de pedidos abiertos sin pagar:** 3 por email y 3 por IP, por tienda;
   - **frecuencia:** hasta 10 pedidos por hora por IP y por tienda;
   - **Vercel BotID** en la compra de invitado. Es invisible para la persona y frena bots.

   Para la IP se guarda **solo un hash** (`orders.client_ip_hash`), no la IP.

   La alternativa es un captcha visible, Cloudflare Turnstile. Agrega un paso para el comprador; lo dejaría para si BotID no alcanza.

   *A confirmar al implementar:* que el modo básico de BotID esté disponible en el plan Hobby. BotID solo actúa en los despliegues de Vercel; en `localhost` deja pasar todo.
6. **Avisar al dueño cuando un pedido online se paga** (M23). Propuesta: sí, notificación nueva `ORDER_PAID` en la campanita. Lleva migración.
7. **La grilla de la tienda muestra stock que está reservado o vencido** (M25). Propuesta: **dejarlo para otro bloque**. No hace perder plata (el checkout valida), y este bloque ya es grande. La ficha ya tiene dónde enchufar el cálculo desde A6.

---

## Qué se hace

### A. La reserva tiene plazo
- **Migración:** columna `expires_at` (nullable) en `inventory_reservations`, con índice `(status, expires_at)`.
- **`StoreCheckoutSettings`:** `reservationMinutesMercadoPago` (30) y `reservationHoursOther` (48).
  - Se editan en la pantalla de ajustes del checkout, con los componentes globales (`agent-os/refactor-log.md`).
- **`reserveOrderInventoryData`** recibe `expiresAt`:
  - tienda: ahora + el plazo del medio elegido;
  - seña del POS: `null`, nunca vence.

### B. Una reserva vencida deja de contar en el acto
- **Una sola condición SQL compartida** (`ACTIVE_RESERVATION_SQL`): `status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > NOW())`.
- **La usan** las cuatro lecturas del hallazgo 1, más `listOrderReservations` cuando se pide lo vigente.
- El stock vuelve a estar disponible **apenas vence**, sin esperar a la tarea del punto E.

### C. Cobrar un pedido cuya reserva venció
- **`deductOrderStockData`:** una reserva vencida no se consume como reserva. Se libera, y la venta pasa por el control normal de disponible, porque esas unidades pudieron venderse mientras tanto.
  - **En el local:** si alcanza, se descuenta. Si no, el cajero ve "sin stock" con el producto.
  - **Aviso de Mercado Pago:** el pago ya entró, así que no se corta. Se descuenta lo que haya y el faltante queda anotado (`STOCK_SHORT`), como ya pasa con los lotes.
- **M2:** `applyMpPaymentToOrderService` consulta `hasSaleDeductionData` antes de descontar. Se suma el test con el cobro en el local y el aviso a la vez.

### D. El link de Mercado Pago dura lo mismo que la reserva
- **`getStorefrontMpPaymentLinkService`:**
  - si la reserva venció, error "Este pedido venció" (`MP_ORDER_EXPIRED`);
  - si sigue vigente, el link vence **cuando vence la reserva**, en vez de `STOREFRONT_MP_LINK_TTL_MS` fijo.
- **`getStorefrontOrderTrackingData`:** `canPayWithMercadoPago` (bloque 2) también exige que la reserva siga vigente. Si no, el seguimiento mostraría un botón que siempre da error.
- **El aviso del checkout** ("Tenés 30 minutos…") sale del plazo real de la tienda.

### E. Tarea que cancela los pedidos vencidos
- **Ruta nueva** `app/api/sales/expire-reservations/route.ts`: `GET`, `isAuthorizedCronRequest`, y `x-internal-secret` con el mismo `MP_RECONCILE_SECRET`, así no hace falta otro secreto.
- **Busca** pedidos online `OPEN`, sin cobrar, con reservas vencidas hace más de 5 minutos.
- **Para cada uno:**
  1. si el medio es Mercado Pago, **primero concilia** (`reconcileOrderMpPaymentsService`). Si estaba pagado, se cobra y termina ahí;
  2. si no, `cancelOrderService` con `reasonCode: 'RESERVATION_EXPIRED'`, `cancelledByUserId: null` y `stockReturnMode: 'NONE'`. El bloque 2 ya vence el link;
  3. avisa `ORDER_CANCELLED` al dueño y a quien tenga `can_update_orders`, y manda el email al comprador (decisión 4).
- **Va de a lotes** (100 por corrida), cada pedido en su propia transacción. Uno que falla no frena al resto.
- **Programación:**
  - en `vercel.json`, una vez por día como respaldo;
  - en Supabase, una segunda línea `cron.schedule` cada 10 minutos. El bloque SQL de `sales-block1-mp-webhooks.md` se actualiza para incluir las dos tareas. Todavía no se corrió en producción, así que se corre una sola vez con las dos.

### F. Pago sobre un pedido cancelado (M23)
- **En `applyMpPaymentToOrderService`,** si el pedido está `CANCELLED` cuando el pago se aprueba:
  - el pago se registra igual, porque la plata entró;
  - **no se descuenta stock**;
  - nota y aviso `PAID_AFTER_CANCEL`: "Pago recibido después de cancelar: devolvelo o reactivá el pedido".
  - Es un código nuevo de `MpPaymentIssue`. Hay que sumarlo a la tarjeta de aviso del detalle (`orders.detail.mpPaymentIssues`) y al texto de la notificación `ORDER_PAYMENT_ISSUE`. Ese texto hoy usa `other` para la moneda distinta: se le da una rama propia a `CURRENCY_MISMATCH`, así el código nuevo no cae en ese texto.
- **Decisión 6:** notificación `ORDER_PAID` cuando un pedido online queda pagado por Mercado Pago.

### G. Extender la reserva (decisión 3)
- **Botón "Extender reserva"** en la tarjeta de acciones del detalle del pedido, con permiso `can_update_orders`. Solo para pedidos online abiertos sin cobrar.
- **Reserva vigente:** se le suma el plazo del medio.
- **Reserva vencida, con el pedido todavía abierto:** primero se revalida el disponible con candado, porque las unidades pudieron venderse. Si no hay, avisa y no extiende.
- **Si el medio es Mercado Pago:** el link pendiente se vence. El próximo "Pagar con Mercado Pago" genera uno con el plazo nuevo.
- Queda un evento en el historial.

### H. Tienda online
1. **Checkout:** el plazo real en el aviso, según el medio: "Tenés 30 minutos para pagar" o "Te guardamos los productos 48 horas".
2. **Seguimiento:**
   - mientras está vigente: "Reservado hasta las 18:30";
   - si venció: estado "Venció sin pago", con su texto.
   - Hace falta `reservationExpiresAt` y `expiredUnpaid` (un booleano, no el motivo en texto: A6).
3. **"Mis pedidos":** la misma etiqueta para los vencidos. `BuyerOrder` (`getBuyerOrdersData`) hoy trae solo `lifecycleStatus`: se le suma `expiredUnpaid`, que sale del motivo de la cancelación.

### I. Panel
- **Detalle del pedido:** "Reserva hasta …", el motivo "Venció sin pago" en la cancelación y el botón del punto G.
- **Textos:** cancelación automática, `PAID_AFTER_CANCEL` y `ORDER_PAID`, en es/en.

### J. Líneas repetidas (M1)
En `createOrderTransaction` (modo `RESERVED`), las cantidades se **suman por variante antes de validar**. Así se valida exactamente lo que después se reserva.

### K. Cancelar mientras se cobra (M4)
`cancelOrderService` empieza con `lockOrderForUpdateData`, igual que el cobro, y recién después lee el estado.

### L. Contra pedidos falsos (decisión 5)
- **Columna `orders.client_ip_hash`:** un HMAC de la IP con un secreto del servidor. Se guarda solo en pedidos de la tienda.
- **En `createStorefrontOrderService`** (invitado y con sesión), antes de crear:
  - abiertos sin pagar de la tienda con el mismo email (o el mismo usuario) **≥ 3** → "Ya tenés pedidos pendientes de pago en esta tienda";
  - mismo hash de IP: **≥ 3** abiertos sin pagar, o **≥ 10** en la última hora → "Demasiados pedidos seguidos, probá más tarde".
- **Vercel BotID** en `createGuestStorefrontOrderAction`: el componente en el checkout y la verificación en el servidor. Si dice bot, se rechaza.
  - **Dependencia nueva:** el paquete `botid` (última estable: 1.5.12), que no está instalado. Va con la aprobación de la decisión 5, con `bun add` y los dos lockfiles, como se hizo con `@mercadopago/sdk-react` en el bloque 2.
- **Los topes** son constantes por ahora. Se pueden pasar a la configuración de la tienda si hace falta.

---

## Tests

- **Reglas puras:** el plazo según canal y medio; la seña sin plazo; vigente o vencida.
- **Integración (contra la base):**
  - una reserva vencida no resta ni en el POS ni en la tienda ni en "Ajustar stock";
  - cobrar en el local con la reserva vencida descuenta si hay stock, y da "sin stock" si se vendió;
  - el aviso de Mercado Pago con la reserva vencida descuenta lo que haya y anota el faltante;
  - **M2:** el cobro en el local y el aviso de Mercado Pago a la vez descuentan una sola vez;
  - **M23:** el aviso sobre un pedido cancelado registra el pago, deja `PAID_AFTER_CANCEL` y no toca stock;
  - **la tarea:**
    - cancela solo los vencidos fuera del margen;
    - no toca señas del POS ni pedidos cobrados;
    - un pedido de Mercado Pago con el pago aprobado en Mercado Pago se **cobra**, no se cancela;
  - **extender:** una reserva vencida sin stock avisa y no extiende; una vigente suma el plazo;
  - **el link de Mercado Pago:** rechazado con la reserva vencida; vence cuando vence la reserva;
  - **M1:** `[{v, 3}, {v, 3}]` con 5 disponibles se rechaza;
  - **M4:** cancelar y cobrar a la vez nunca dejan "cancelado y cobrado";
  - **topes:** el 4.º pedido sin pagar con el mismo email se rechaza, y también el 11.º en una hora con la misma IP.
- **Pruebas manuales:** se suman a `pos-manual-test-plan.md`.

---

## Revisión contra el código (2026-10-29, después del commit del bloque 2)

No hubo commits nuevos desde `b0d3865c8`. Se revisó cada referencia del plan:

| Referencia | Estado |
|---|---|
| M1: validación por línea (`create-order-transaction.service.ts:365-385`) y suma en `reserve-order-inventory.data.ts` | ✅ Igual |
| M4: `cancel-order.service.ts` lee la orden sin candado (ahora `:45`) | ✅ Igual. Solo se corrió la línea |
| M2: `addOrderPaymentService` bloquea la orden, y `add-order-payment.data.ts` chequea `hasSaleDeductionData`; `applyMpPaymentToOrderService` bloquea pero no chequea | ✅ Igual |
| Lecturas de reservas activas (B): `sum-active-reserved-quantity`, `sum-active-reserved-quantities`, `get-stock-availability-batch`, `get-variant-stock-overview` y `listOrderReservations` | ✅ Igual. `get-stranded-open-orders-at-store` también lee reservas activas, pero solo para el registro del cierre forzado de una tienda: no cambia |
| `cancelOrderService` libera siempre las reservas, con `stockReturnMode: 'NONE'` también, y ya llama a `retireOrderMpPaymentLinksService` (bloque 2) | ✅ La tarea del punto E se apoya en eso |
| `reconcileOrderMpPaymentsService` e `isAuthorizedCronRequest` (bloque 1), `MP_RECONCILE_SECRET` | ✅ Existen |
| `createStorefrontOrderService` lo usan las compras con sesión y de invitado | ✅ Un solo lugar para los topes (L) |
| Pantalla de ajustes para los plazos | ✅ `features/stores/components/settings/payments/`, junto a mínimos y envío |
| Aviso del checkout (`storefront.checkout.payment.mpRedirectNotice`) | Dice "30 minutos" fijo. H.1 lo pasa al plazo real |

**Ajustes que se sumaron al plan:**
- `canPayWithMercadoPago` exige reserva vigente (D);
- `PAID_AFTER_CANCEL` en la tarjeta de aviso y en el texto de la notificación (F);
- `expiredUnpaid` en "Mis pedidos" (H.3);
- el paquete `botid` como dependencia nueva (L).

---

## Fuera de alcance
- **M25** (la grilla muestra stock que está reservado o vencido): decisión 7.
- **M3** ("retirar en otra sucursal" descuenta de la sucursal que vende).
- **M22** (el recargo cambia entre el resumen y la confirmación).
- **Pregunta 3 de `pos-pending-mp-verification.md`:** avisar de un pago huérfano del POS. Implementada (2026-11-04, `sales-c3-orphan-pos-payment-notice.md`).
