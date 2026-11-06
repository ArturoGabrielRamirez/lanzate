# Pendiente — Que las reservas de la tienda online venzan

Guía general: `agent-os/audits/pos-money-integrity-plan.md` (pendientes sueltos) · Estado: **plan, falta aprobar las decisiones de abajo.**

## Objetivo

Que un pedido online sin pagar **no bloquee stock para siempre**, ni en la tienda ni en el POS. Cada reserva tiene un plazo. Cuando vence, las unidades vuelven a estar disponibles en los dos canales en ese mismo momento, el pedido se cancela solo y Mercado Pago deja de aceptar el pago. Además, la grilla de la tienda deja de decir "hay stock" cuando lo que hay está reservado o vencido.

---

## Qué encontré

### Cómo funciona hoy
- **Todo pedido online es una venta RESERVED** (punto 12): crea una `InventoryReservation` `ACTIVE` por variante y no descuenta stock.
- **La reserva solo se libera al cancelar el pedido** (`releaseOrderReservations`, llamada únicamente desde `cancel-order.service.ts:64`). No hay plazo ni tarea que la libere.
- **Desde el punto 11 el POS respeta esas reservas.** Las restan:
  - `sumActiveReservedQuantity`: la venta del POS, la validación de la tienda y el disponible del detalle y del selector de sucursal;
  - `getStockAvailabilityBatchData`: la búsqueda y el escáner del POS.
- **Si el comprador sale del widget de Mercado Pago, no tiene cómo retomar el pago.** El widget vive solo en el checkout. La página de seguimiento muestra datos de transferencia, no MP.

### Fallas
1. **Un pedido abandonado bloquea stock para siempre**, en la tienda y en el POS. Por ejemplo, un checkout de MP cerrado o un "pago en el local" que nunca se pagó. Solo se recupera cancelando a mano.
2. **La grilla de la tienda usa el stock crudo** (`computeIsOutOfStock` / `computeIsVariantOutOfStock` en `features/storefront/utils/mapping.ts`). No resta reservas, lotes vencidos ni lotes en reclamo. La tarjeta dice "hay stock" y el detalle, 0.
3. **La preferencia de MP de la tienda no vence** (`create-mp-bricks-preference.action.ts`, `create-mercadopago-order-checkout.service.ts`). Se puede pagar en cualquier momento, aunque el pedido ya se haya cancelado o cobrado en el local.
4. **Un pago de MP que llega sobre un pedido cancelado** pasa a `CAPTURED`, pero no descuenta nada, porque las reservas ya se liberaron. Tampoco avisa a nadie. La plata queda cobrada en un pedido cancelado.

### Lo que ya sirve
- **`OrderCancellation.cancelledByUserId` acepta null.** Una cancelación del sistema no necesita usuario.
- **Existe la notificación `ORDER_CANCELLED`** y la infraestructura de emails (`sendEmail` + plantillas). Hoy no hay ningún email al comprador por su pedido.
- **El POS ya hace vencer sus QR de MP** (`expiration_date_to` en `generate-pos-mp-qr.action.ts`, y `expire-pos-mp-qr.action.ts` para vencerlos al momento). Se reusa el mismo patrón.

---

## Decisiones (tuyas)

1. **Plazos por defecto.** Propuesta:
   - Mercado Pago: **30 minutos**;
   - pago al retirar, transferencia y efectivo: **48 horas**.

   Los dos se pueden cambiar por tienda.
2. **Al vencer, el pedido se cancela** con el motivo "venció sin pago" (recomendado). La otra opción es solo liberar el stock y dejarlo abierto. No la recomiendo: un pedido abierto sin stock reservado engaña al comprador que va a retirar.
3. **Extender la reserva desde el detalle del pedido** ("el cliente avisa que pasa mañana"). Propuesta: sí, con un botón que suma el plazo de nuevo.
4. **Pagos de MP en efectivo** (Rapipago, Pago Fácil): se pagan días después, así que no entran en 30 minutos. Propuesta: excluirlos de la preferencia de la tienda (`excluded_payment_types: ticket, atm`). La alternativa es estirar el plazo hasta el vencimiento del cupón, que es más compleja.
5. **Email al comprador** cuando vence ("tu pedido venció, los productos se liberaron"). Propuesta: sí, si dejó email. Sería el primer email de pedidos al comprador.

---

## Qué se hace

### A. La reserva tiene fecha de vencimiento
- **Columna nueva `expires_at`** (nullable) en `inventory_reservations`, con índice `(status, expires_at)`. Migración.
- **Nace con plazo** en `reserveOrderInventoryData`, según el canal y el medio elegido:
  - **tienda:** `now + plazo del medio` (MP o el resto);
  - **seña del POS:** `null`, nunca vence. El dueño eligió reservar a propósito.
- **Configuración:** dos campos nuevos en `StoreCheckoutSettings`:
  - `reservationMinutesMercadoPago`, por defecto 30;
  - `reservationHoursOther`, por defecto 48.

  Se editan en la misma pantalla que el mínimo de compra y el envío.

### B. Una reserva vencida deja de contar en el acto
Una sola condición SQL compartida: "activa y (sin plazo o plazo futuro)". La usan:
- `sumActiveReservedQuantity` (venta del POS, validación de la tienda, disponible del detalle y del selector de sucursal);
- `getStockAvailabilityBatchData` (búsqueda y escáner del POS).

Así el stock vuelve a estar disponible **apenas vence**, sin depender de cuándo corra la tarea del punto E.

### C. Cobrar un pedido cuya reserva ya venció
En `deductOrderStockData`, una reserva vencida **no se consume como reserva**:
- se libera;
- la venta pasa por el control normal de disponible (stock − otras reservas − lotes en reclamo y vencidos), porque esas unidades pudieron venderse mientras tanto.

Por camino:
- **En el local** (cobro posterior): si alcanza, se descuenta. Si no, el cajero ve "sin stock" con el producto, como en una venta común.
- **Webhook de MP:** el pago ya entró, así que no se corta. Se descuenta lo que haya y el faltante queda anotado en la orden (`STOCK_SHORT`), como ya pasa hoy con los lotes.

### D. Mercado Pago deja de cobrar lo vencido
- **Las dos formas de crear la preferencia de la tienda** (Bricks y checkout) se crean con:
  - `expires: true` y `expiration_date_to` igual al vencimiento de la reserva;
  - sin pagos en efectivo, si se aprueba la decisión 4.
- **Antes de crear la preferencia** se exige: pedido de la tienda, `OPEN`, sin cobrar, con la reserva vigente y con Mercado Pago como medio elegido. Si no, se muestra un error claro. Esto cierra también el problema 2 de la revisión: hoy se puede pagar cualquier pedido.
- **Si el pedido se cobra en el local o se cancela,** la preferencia pendiente se vence al momento, con el patrón de `expire-pos-mp-qr`.

### E. Tarea programada que cancela los vencidos
- **Ruta nueva** `app/api/sales/expire-reservations/route.ts` y entrada en `vercel.json`.
- **Busca** los pedidos `OPEN` sin cobrar con reservas activas vencidas hace más de **15 minutos**. Ese margen deja llegar el webhook de un pago de MP que se aprobó justo al límite.
- **Para cada uno**, `cancelOrderService` con:
  - `reasonCode: 'RESERVATION_EXPIRED'` y `cancelledByUserId: null`;
  - `stockReturnMode: 'NONE'`: nunca descontó nada, solo libera.
- **Avisa** `ORDER_CANCELLED` al dueño y a quien tenga `can_update_orders`, y manda el email al comprador (decisión 5).
- **Va de a lotes** (por ejemplo 100 por corrida), cada pedido en su propia transacción. Un pedido que falla no frena al resto.
- **Ojo, ver "Fuera de alcance":** hoy ninguna ruta de cron del proyecto puede correr en Vercel. Esta ruta nueva se hace bien de entrada: `GET` y `Authorization: Bearer CRON_SECRET`.

### F. Pago tarde sobre un pedido ya cancelado
En `processMpOrderPaymentWebhookService`, si el pedido está `CANCELLED` cuando el pago se aprueba:
- el pago se registra igual, porque la plata entró;
- queda una nota bien visible en la orden ("Pago recibido después de cancelar: devolvelo o reactivá el pedido");
- se avisa al dueño.

No se descuenta stock.

### G. Extender la reserva (si se aprueba la decisión 3)
- **Botón "Extender reserva"** en la tarjeta de acciones del detalle, con permiso `can_update_orders`.
- **Si la reserva todavía está vigente,** se le suma el plazo.
- **Si ya venció y el pedido sigue abierto,** primero se vuelve a validar el disponible con bloqueo, porque las unidades pudieron venderse. Si no hay, avisa.
- **Si el pedido usa MP,** también se extiende el vencimiento de la preferencia.
- Queda un evento en el historial.

### H. Tienda online
1. **Checkout:** el plazo se ve antes de confirmar, en el resumen y en el diálogo "Acepto y confirmo". Por ejemplo: "Tenés 30 minutos para pagar con Mercado Pago" o "Te guardamos los productos 48 horas".
2. **Seguimiento del pedido** (`order-tracking-client.tsx`):
   - mientras está vigente, "Reservado hasta las 18:30";
   - si venció, el estado "Venció sin pago", con su propio texto, no el "cancelado" genérico.
   - Necesita `reservationExpiresAt` y `cancelReasonCode` en `get-storefront-order-tracking.data.ts`.
3. **"Mis pedidos" del comprador:** la misma etiqueta para los vencidos.
4. **Widget de MP:** si la preferencia se rechaza por vencida, cancelada o ya cobrada (punto D), muestra "Este pedido venció" en vez de un error genérico.
5. **Grilla** (falla 2):
   - un `withSellableStock` del lado del servidor, igual que `withEventPrices`, trae en pocas consultas las reservas vigentes y los lotes en reclamo y vencidos de las variantes de la página;
   - `computeIsOutOfStock` y `computeIsVariantOutOfStock` pasan a usar el disponible (`computeSellableStock`) en vez del stock crudo.
   - Lo usan `/products` y la sección de destacados.

### I. Panel
- **Detalle del pedido:**
  - "Reserva hasta …" mientras esté vigente;
  - el motivo "Venció sin pago" en la cancelación;
  - el botón del punto G.
- **Textos de la cancelación automática** en el historial y las notificaciones (i18n es/en).

---

## Tests

- **Reglas puras:** vigente o vencida; plazo según canal y medio; seña sin plazo.
- **Integración (DB):**
  - una reserva vencida no resta ni en el POS ni en la tienda;
  - cobrar en el local con la reserva vencida descuenta si hay stock y da "sin stock" si se vendió;
  - un webhook con la reserva vencida descuenta lo que haya y anota el faltante;
  - un webhook sobre un pedido cancelado registra el pago, deja la nota y no toca stock;
  - la tarea cancela solo los vencidos fuera del margen, y no toca señas del POS ni pedidos cobrados;
  - extender una reserva vencida sin stock avisa y no extiende.
- **Preferencia:** se rechaza para pedidos cancelados, cobrados, del POS o con otro medio elegido. Sale con `expiration_date_to`.
- **Grilla:** una variante con todo reservado o vencido se muestra "Sin stock".
- **Pruebas manuales:** se suman a `agent-os/audits/pos-manual-test-plan.md` al terminar.

---

## Fuera de alcance (tarea aparte)

**Los crons existentes no pueden correr en Vercel.** Las 5 rutas de `vercel.json` son:
- `stores/close-abandoned`
- `billing/cancel-anonymized-subscriptions`
- `profile/purge-anonymized-media`
- `profile/purge-anonymized-auth-users`
- `marketplace/mercadopago/refresh-tokens`

Todas exportan solo `POST` y exigen un header propio, `x-internal-secret`. Vercel Cron llama con `GET` y manda `Authorization: Bearer $CRON_SECRET`, así que en producción responderían 405 o 401. La más delicada es `refresh-tokens`: sin ella, los tokens de MP de las tiendas vencen y se corta el cobro online. Se arregla aparte; esta guía solo hace bien su ruta nueva.
