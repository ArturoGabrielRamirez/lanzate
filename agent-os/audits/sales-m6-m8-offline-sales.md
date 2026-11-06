# M6, M7 y M8 — Ventas sin conexión

Fecha: 2026-10-30 · Rama: `refactor/pos-storefront-sales` · Estado: **✅ implementado (2026-10-30), falta la prueba manual** (`pos-manual-test-plan.md`, sección M6 + M7 + M8). Las 9 decisiones se aprobaron como están.
Origen: `sales-full-audit-2026-10-28.md`, M6, M7, M8 y D2. Contexto previo: `pos-point-8-offline-sales.md` (la cola offline, decisión 3: "stock insuficiente va a revisión hasta el punto 11").

## Qué pasa hoy

La caja encola una venta solo si el servidor **no respondió** (`decide-checkout-failure.ts`). Al volver internet, `use-offline-order-sync.ts:82` la reenvía con `offlineQueuedAt = momento en que se cobró`. El servidor (`create-order-transaction.service.ts`) la trata así:

| Qué | Dónde | Hoy |
|---|---|---|
| ¿Es offline? | `resolve-offline-moment.ts` | Basta con que venga `offlineQueuedAt`, un texto libre (`order-creation.schema.ts:142`). Una fecha inválida o futura **igual** cuenta como offline. |
| Fecha de la venta | `create-order-transaction.service.ts:336` | `placedAt = queuedAt`, sin límite hacia atrás (más de 72 h también). |
| Promos | `pricePosCartService({ at: moment.at })` → `getRunningEventsForStoreData` | Las fechas se miran a la hora de la venta, pero el **estado**, el valor y los productos se leen como están ahora. Cualquier promo vigente en ese momento se aplica, la haya visto la caja o no. |
| Promo terminada, precios cambiados, medio no habilitado, pago corto, mínimo | líneas 239-322 | Solo avisos (`OfflineSaleWarning`) en el evento `CREATED`. |
| Stock insuficiente | `deduct-order-stock.data.ts:166-171` | `INSUFFICIENT_STOCK` también offline. `classify-sync-error.ts:22` la manda a **revisión**; si el cajero la descarta, la venta no existe y el stock queda inflado. |
| ¿Quién se entera? | `get-store-orders-paginated.data.ts:89`, `offline-sale-alert.tsx` | Solo un ícono en la lista y una alerta en el detalle. Nadie recibe aviso. |

## Decisiones (aprobadas)

| # | Pregunta | Propuesta |
|---|---|---|
| 1 | Venta offline cobrada sin stock suficiente: ¿cuánto se descuenta? (M6, D2) | **Lo que hay en la sucursal, sin dejar el stock en negativo.** Primero las unidades buenas libres, después las vencidas y, si no alcanza, las apartadas por otros pedidos (la mercadería ya salió: si el sistema decía que estaban apartadas, en realidad no estaban). Nunca las de lotes en reclamo o en revisión. Lo que falta queda como nota `STOCK_SHORT` y la venta se registra igual. |
| 2 | Si se usaron unidades apartadas por otro pedido | Aviso `RESERVATIONS_UNCOVERED` en la venta offline con los números de pedido afectados. Al cobrar ese otro pedido ya sale el mensaje claro de A8 (`RESERVED_STOCK_GONE`). |
| 3 | Seña offline (modo RESERVED) sin stock suficiente | Se registra la seña y se aparta lo que haya; lo que falta queda como aviso `STOCK_SHORT`. La mercadería no salió, así que no se toca lo apartado por otros. |
| 4 | Fecha inválida en `offlineQueuedAt` (M7) | **Se rechaza** en el esquema (fecha ISO válida). La cola siempre manda `new Date().toISOString()`, así que solo pasa si alguien la arma a mano. |
| 5 | Fecha en el futuro (reloj de la caja adelantado) | Tolerancia de 5 minutos. Más allá: se registra con fecha de llegada, se evalúa ahora y aviso `CLOCK_AHEAD`. No se rechaza: es una venta real con un reloj mal puesto. |
| 6 | Más de 72 h (M7) | Como hoy se evalúa ahora, pero **`placedAt` pasa a ser la hora de llegada** (no la fecha vieja). La fecha que dijo la caja queda en el evento y en el aviso `QUEUED_TOO_OLD`. |
| 7 | Una venta offline, ¿qué más debe traer? | `clientReferenceId` obligatorio cuando viene `offlineQueuedAt` (la cola siempre lo pone, es su id). Una venta marcada offline sin él se rechaza. |
| 8 | ¿Qué promos valen en una venta offline? (M7 + M8) | Una sola regla, ver abajo. |
| 9 | ¿Quién se entera de las diferencias? (M7) | Notificación nueva `ORDER_OFFLINE_WARNINGS` al dueño y a quien tenga `can_update_orders`, cuando una venta offline llega con avisos. Requiere migración (valor nuevo del enum `NotificationType`). |

### Regla de promos para ventas offline (decisión 8)

> Una promo se aplica a una venta offline si **a la hora de la venta** cumplía las fechas (`startAt ≤ hora < endAt`) **y ya existía** (`createdAt ≤ hora`), y además:
> - **sigue activa ahora**, o
> - **la caja la usó en esa línea** (`expectedSaleEventIds`), aunque ahora esté pausada o terminada.

- **M8 queda resuelto:** si el dueño pausó la promo a las 10:30, la venta de las 10 la trae citada y se respeta. Ya no queda "con deuda".
- **M7 queda acotado:** marcar una venta como offline ya no sirve para sacar una promo vieja de la galera. Una promo pausada o terminada solo vale si la caja la citó **y** estaba vigente a esa hora, y la hora no puede pasar de 72 h.
- **Lo que queda abierto (a propósito):** el valor y los productos de la promo se leen como están ahora. Si el dueño cambió el 20% por un 10% después de la venta, sigue saliendo `PRICE_DIFFERENCE`. Guardar versiones de cada promo resolvería esto, pero es más grande; se anota como límite.
- **Una promo borrada** después de la venta no se puede reconstruir: aviso `PRICE_DIFFERENCE`, como hoy.
- Las ventas normales (sin `offlineQueuedAt`) no cambian.

## Cambios

### A. M6 — La venta offline sin stock se registra con una nota

1. **`deductOrderStockData`** (`deduct-order-stock.data.ts`): opción nueva `offlineReplay`. Sin reserva y con `quantity > available + expired`:
   - toma hasta `stock − held` (incluye lo apartado por otros pedidos), nunca más que `stock`;
   - sube `goodCap` a `stock − held − expired` para que `deductBatchInventoryFifo` pueda usar los lotes buenos que cubrían esas reservas;
   - `STOCK_SHORT` con lo que no estaba;
   - `RESERVATIONS_UNCOVERED` con los pedidos cuyas reservas quedan descubiertas (se leen de las reservas activas de esa variante y sucursal, ya bloqueadas).
   - Sin `offlineReplay` todo sigue igual (`INSUFFICIENT_STOCK`).
2. **`addOrderPaymentData`**: pasa `offlineReplay` y **devuelve** los avisos de stock, así la transacción los suma a los avisos offline.
3. **Seña offline** (`create-order-transaction.service.ts`, bloque RESERVED): con `moment.offline`, en vez de `validateVariantAvailabilityData` (que tira error) se aparta `min(cantidad, disponible)` y se anota el resto. Revisar `reserveOrderInventoryData` para que acepte una cantidad menor a la de la línea.
4. **Avisos offline nuevos** en `OfflineSaleWarning` (`pos-order-rules.types.ts`) y `describe-offline-warnings.ts`: `STOCK_SHORT`, `RESERVATIONS_UNCOVERED`. Así aparecen en la alerta del detalle, en el ícono de la lista y en la notificación.
5. **Cola** (`classify-sync-error.ts`): `INSUFFICIENT_STOCK` deja de llegar en ventas offline. Se mantiene la regla para ventas que ya estén en revisión con el servidor viejo; "Reintentar ahora" las sube con la regla nueva. Ajustar el texto de revisión de stock en `messages/*.json`.

### B. M7 — La marca offline deja de ser una puerta abierta

1. **Esquema** (`order-creation.schema.ts`): `offlineQueuedAt` como fecha ISO válida; si viene, `clientReferenceId` es obligatorio.
2. **`resolveOfflineMoment`**: devuelve `{ offline, at, queuedAt, placedAt, tooOld, clockAhead }`:
   - futura hasta 5 min → se toma como ahora;
   - futura más de 5 min → `at = placedAt = ahora`, `clockAhead`;
   - más de 72 h → `at = placedAt = ahora`, `tooOld`;
   - si no → `at = placedAt = queuedAt`.
3. **`create-order-transaction.service.ts:336`**: `placedAt: moment.placedAt`. Aviso `CLOCK_AHEAD` nuevo.
4. **Promos**: la regla de la decisión 8 (ver C).
5. **Notificación** `ORDER_OFFLINE_WARNINGS`:
   - migración: valor nuevo en `NotificationType` (`prisma/schema.prisma:270`, junto a `ORDER_EXPIRED_UNITS`);
   - `notification-display.constants.ts`, `format-notification-message.ts` y `messages/*.json`;
   - se dispara después de la transacción en `createPosOrderService` con `fireNotification` (como `ORDER_EXPIRED_UNITS` en `apply-mp-payment-to-order.service.ts:381`), con número de venta y cantidad de avisos. Solo la primera vez: un reintento que encuentra la venta ya creada no notifica (se cruza con M30, que no se arregla acá).

### C. M8 — Se respeta la promo que vio la caja

1. **`getRunningEventsForStoreData`** (`features/sale-events/data/`): opción nueva `offline: { at, honoredEventIds }`. La consulta pasa a ser:
   - `startAt ≤ at`, `endAt > at` o nula, `createdAt ≤ at`, sin `COMBO_PRICE`;
   - y (`status = ACTIVE` y vigente ahora) **o** `id ∈ honoredEventIds`.
   - Sin la opción, la consulta es la de hoy.
2. **`resolveEffectivePricesBatch` y `pricePosCartService`**: pasan la opción. Las ids citadas salen de las líneas (`getExpectedSaleEventIds`) y se aplican **por línea**: una promo citada en una línea no habilita esa promo en otra donde la caja no la usó. Para eso, `computeEffectivePrice` recibe por línea la lista de promos permitidas (las vigentes ahora, más las que citó esa línea).
3. **`detectPriceChanges`** no cambia: si la promo se respetó, el precio coincide y no hay aviso.

## Tests

- **`resolve-offline-moment`** (unitario, en `pos-order-rules.test.ts`): fecha válida, +3 min, +10 min, 72 h + 1 min, sin marca.
- **`pos-order-schema.test.ts`**: fecha inválida rechazada; `offlineQueuedAt` sin `clientReferenceId` rechazado.
- **Integración contra la base, archivo nuevo `__tests__/features/sales/offline-replay.integration.test.ts`:**
  - M6: stock 1, venta offline de 3 → venta creada, stock 0, `STOCK_SHORT` 2;
  - M6: stock 3, 3 apartadas por un pedido online, venta offline de 2 → stock 1, `RESERVATIONS_UNCOVERED` con ese pedido; cobrar el pedido después da `RESERVED_STOCK_GONE`;
  - M6: con lotes, un lote en reclamo no se toca; el stock nunca queda negativo;
  - M6: seña offline de 3 con 1 disponible → aparta 1, aviso de 2;
  - M6: la misma venta sin marca offline sigue dando `INSUFFICIENT_STOCK`;
  - M7: marca de hace 80 h → `placedAt` = hoy, `QUEUED_TOO_OLD`;
  - M7: promo terminada ayer, venta "offline" con fecha de cuando estaba vigente y **sin** citarla → no se aplica;
  - M8: promo pausada después de la venta y citada → se aplica, sin `PRICE_DIFFERENCE`;
  - M8: promo creada después de la hora de la venta, con fechas que la cubren → no se aplica;
  - M8: promo citada en la línea A no rebaja la línea B;
  - notificación: una venta con avisos crea `ORDER_OFFLINE_WARNINGS`; una sin avisos, no.
- **Ajustar:** `offline-queue-rules.test.ts` (sigue mandando a revisión el mensaje viejo), `stock-batches.test.ts` y `unified-order-creation.test.ts` si alguno espera `INSUFFICIENT_STOCK` en una venta offline.

## Pruebas manuales (a sumar a `pos-manual-test-plan.md`, sección M6-M8)

1. Cortar internet, vender 3 de un producto con stock 1, volver a conectar: la venta sube sola, el detalle dice "Faltaban 2 unidades en el sistema", el stock queda en 0 y llega la notificación.
2. Igual, con el producto apartado por un pedido online: el aviso nombra el pedido; al cobrarlo en la caja sale el mensaje claro.
3. Con una promo activa, cortar internet, vender, pausar la promo desde otro dispositivo y reconectar: la venta queda pagada, sin deuda ni aviso de precio.
4. Cambiar la hora de la máquina 10 minutos hacia adelante, vender sin conexión y reconectar: la venta queda con la hora real y el aviso de reloj.

## Riesgos y límites

- **Migración:** un valor nuevo del enum. La base de desarrollo es compartida: si `prisma migrate dev` marca un desfase, frenar y revisar antes de aceptar.
- **Seguimos sin poder probar que una venta fue realmente offline.** Lo que se gana es que marcarla así casi no da ventaja: los cobros de menos quedan como deuda, una promo vieja necesita haber sido citada y estar dentro de las 72 h, y el dueño se entera de cada diferencia.
- **Valor de la promo cambiado después de la venta:** sigue saliendo como diferencia de precio (ver la decisión 8).
- **Fuera de alcance:** M30 (notificaciones repetidas al reintentar), M17 ("pagar después" controlado solo en la pantalla).

## Lo implementado (2026-10-30)

Como el plan, con estas precisiones:

- **La notificación** se dispara en `createOrderTransaction`, después del commit, y no en `createPosOrderService`. Es el mismo efecto: solo corre en la vez que crea la venta, porque un reintento encuentra la venta antes y nunca llega ahí. No se notifica a quien cobró (`excludeUserId`).
- **Seña sin conexión que apartó de menos:** al cobrar el saldo después, la parte que quedó sin apartar se controla como cualquier venta (`deductOrderStockData`, rama con reserva). Si no hay stock, sale "Sin stock suficiente".
- **Lo que faltó** (`STOCK_SHORT`, `RESERVATIONS_UNCOVERED`) se muestra en la alerta de venta sin conexión y no se repite en la nota de stock de la orden.
- **Precios por línea:** `resolveEffectivePricesBatch` acepta `key` y `honoredEventIds` por ítem, más `options.offline`. Sin `offline` se ignoran, así que la tienda y la grilla del POS no cambian aunque alguien los mande.
- **Migración:** `20261030235700_offline_warnings_notice`, un valor nuevo del enum.

Tests: `__tests__/features/sales/offline-replay.integration.test.ts` (12 casos contra la base), y casos nuevos en `pos-order-rules.test.ts` (`resolveOfflineMoment`) y `pos-order-schema.test.ts` (la marca).
