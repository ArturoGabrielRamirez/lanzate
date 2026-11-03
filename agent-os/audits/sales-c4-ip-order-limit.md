# C4 (resto) — Subir el tope por IP, y que no acuse al comprador

**Estado: implementado (2026-11-03).** Se siguió el plan tal cual, sin ajustes al código — el único cambio fue en el test (ver abajo).

- Tests: `reservation-expiry.integration.test.ts`, describe `'limits against fake orders'` — el test del tope por IP pasa a 15 y espera `TOO_MANY_PENDING_ORDERS_FROM_IP`. Al escribirlo encontré que crear los 15 pedidos uno tras otro (como decía el plan) pisa el tope de 10 por hora antes de llegar a 15 pendientes — son dos límites independientes que antes nunca se cruzaban porque ambos valían lo mismo. El test resuelve esto atrasando el `createdAt` de cada pedido justo después de crearlo (simula 15 compradores reales espaciados en el tiempo, no 15 de golpe), así solo se prueba el límite de pendientes. Pasan los 21 tests del archivo.
- `tsc --noEmit` y `eslint` limpios.

Auditoría: `sales-full-audit-2026-10-28.md`, C4 (nota "Decisión 2026-11-01: el tope por IP sube de 3 a 15...").

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Si alguna línea ya no coincide, ajustá el plan y anotalo al final.

---

## Decisión (2026-11-01, recordada)

- El tope de pedidos sin pagar **por IP** sube de 3 a **15**.
- Su mensaje cambia a uno que no acusa al comprador: **"Hay muchos pedidos sin pagar desde esta conexión. Probá en unos minutos o terminá de pagar uno pendiente."**
- El tope de **3 por email** (o cuenta) queda igual — ese sí es "la misma persona", el mensaje actual ("Ya tenés pedidos pendientes de pago...") sigue siendo correcto ahí.
- El de **10 por hora por IP** queda igual, mensaje y número.
- No se saca el límite de IP (alguien con emails distintos podría seguir apartando stock: 10 por hora, reservas de 48 h).

---

## Auditoría contra el código (revisado 2026-11-03)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| Tope de 3 sin pagar por IP, cuenta a todos los que comparten esa IP | `check-storefront-order-limits.service.ts:24,34`: **una sola constante**, `MAX_OPEN_UNPAID_ORDERS = 3` (`order-limits.constants.ts:2`), usada igual para el chequeo por comprador (línea 23-24) y por IP (línea 28-34) | Sí |
| El mensaje de la IP es el mismo que el del comprador | Las dos ramas (`pending`, línea 24; `pendingFromIp`, línea 34) tiran `GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS`, el mismo texto: "Ya tenés pedidos pendientes de pago en esta tienda..." | Sí |
| El de 10 por hora por IP queda igual | `MAX_ORDERS_PER_IP_PER_HOUR = 10` (línea 5), chequeo en la línea 35, mensaje `TOO_MANY_ORDERS` ("Hiciste demasiados pedidos seguidos...") | Sí, no se toca |
| Hace falta `ORDER_IP_HASH_SECRET` para que el límite por IP funcione | `client-ip-hash.ts:11-12`: sin la variable, `getClientIpHash()` devuelve `null` y las dos ramas de la línea 27 (`if (clientIpHash)`) se saltean enteras | Sí — sigue siendo una pregunta de entorno, no de código; ya está anotada en "Preguntas abiertas" |

**Todos los caminos revisados:** `checkStorefrontOrderLimitsService` tiene un único llamador, `create-storefront-order.service.ts:65`, para toda compra online (invitado o con cuenta). No hay otro lugar que llame a estos dos topes ni que use `MAX_OPEN_UNPAID_ORDERS`.

---

## Cambio

### 1. Constantes — `order-limits.constants.ts`

Partir la constante única en dos, una por cada chequeo (hoy comparten el mismo número por casualidad, no porque sean la misma regla):

```ts
/** Unpaid online orders the same buyer (email or account) may have open per store (block 3). */
export const MAX_OPEN_UNPAID_ORDERS_PER_BUYER = 3

/** Unpaid online orders from the same IP may have open per store (block 3, C4):
 *  higher than the buyer limit because an IP can be many real buyers at once
 *  (mobile data, a shared office or home wifi). */
export const MAX_OPEN_UNPAID_ORDERS_PER_IP = 15

/** Online orders from one IP per store in the last hour (block 3). */
export const MAX_ORDERS_PER_IP_PER_HOUR = 10
```

### 2. Mensajes

- `guest-order.messages.ts`, `GUEST_ORDER_ERROR_MESSAGES`: una clave nueva al lado de `TOO_MANY_PENDING_ORDERS`:
  ```ts
  TOO_MANY_PENDING_ORDERS_FROM_IP: 'errors.guestOrder.tooManyPendingOrdersFromIp',
  ```
- `messages/es.json` / `messages/en.json`, al lado de `tooManyPendingOrders`:
  - `tooManyPendingOrdersFromIp`: *"Hay muchos pedidos sin pagar desde esta conexión. Probá en unos minutos o terminá de pagar uno pendiente."*
  - en inglés: *"There are a lot of unpaid orders from this connection. Try again in a few minutes or finish paying one that's pending."*
- `tooManyPendingOrders` (la del comprador) y `tooManyOrders` (la de 10/hora) no cambian.

### 3. Servicio — `check-storefront-order-limits.service.ts`

```ts
if (buyer.length > 0) {
  const pending = await prisma.order.count({ where: { ...openUnpaid, OR: buyer } })
  if (pending >= MAX_OPEN_UNPAID_ORDERS_PER_BUYER) throw new Error(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS)
}

if (clientIpHash) {
  const [pendingFromIp, lastHourFromIp] = await Promise.all([
    prisma.order.count({ where: { ...openUnpaid, clientIpHash } }),
    prisma.order.count({ where: { storeId, channel: 'STOREFRONT', clientIpHash, createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) } } }),
  ])
  if (pendingFromIp >= MAX_OPEN_UNPAID_ORDERS_PER_IP) throw new Error(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS_FROM_IP)
  if (lastHourFromIp >= MAX_ORDERS_PER_IP_PER_HOUR) throw new Error(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_ORDERS)
}
```

Actualizar también el comentario de JSDoc de la función (menciona "MAX_OPEN_UNPAID_ORDERS" por su nombre viejo).

### 4. Tests

- `__tests__/features/sales/reservation-expiry.integration.test.ts`, describe `'limits against fake orders'`:
  - el test `'the same IP: 3 unpaid open, and 10 per hour'` pasa a **15**: el loop crea 15 pedidos sin pagar con `ipA` en vez de 3, y el 16.º se rechaza con `TOO_MANY_PENDING_ORDERS_FROM_IP` (no `TOO_MANY_PENDING_ORDERS`). Renombrar el `it` a `'the same IP: 15 unpaid open, and 10 per hour'`.
  - el test `'a 4th unpaid order with the same email is refused'` no cambia: sigue en 3, sigue esperando `TOO_MANY_PENDING_ORDERS`.
  - caso nuevo: con emails distintos pero la misma IP, confirmar que el comprador número 4, 5... hasta el 15 pasan (antes se habrían cortado en el 4.º) — ya lo cubre el test de arriba al subir el loop a 15, no hace falta uno aparte.
- Nada en `pos-order-rules.test.ts` ni otro archivo usa `MAX_OPEN_UNPAID_ORDERS`, así que no hay otro lugar para actualizar.

### 5. Documentación (al terminar)

- `sales-full-audit-2026-10-28.md`, C4: la nota "Decisión (2026-11-01)" pasa a ✅ con fecha y el link a este plan.
- `pos-manual-test-plan.md`, sección "Bloque 3": sumar un caso que confirme el tope nuevo de 15 por IP (hoy no hay ninguna fila que pruebe el límite por IP aparte del de 10/hora, V.11 solo prueba el de 3 por email).
- Este archivo: estado a "implementado (fecha)".

---

## Límites que quedan (📌)

- Sigue dependiendo de `ORDER_IP_HASH_SECRET` en producción; sin esa variable, los dos límites por IP (pendientes y por hora) se saltean enteros y solo queda el de 3 por email. Es una pregunta de entorno, ya anotada; no se resuelve en este cambio.
