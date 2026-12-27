# Punto 4 — Servidor del POS

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-25), sin publicar: sale junto con el punto 5**.

## Resultado

- **Tests nuevos:**
  - `__tests__/features/sales/pos-order-rules.test.ts`: 32 tests puros (pagos, cambio de precio, marca sin conexión, métodos, vuelto del ticket). Pasan también en la suite completa.
  - `__tests__/features/sales/pos-order-schema.test.ts`: 2 tests (el schema descarta los montos del cliente y conserva notas, expectativas y marca).
  - `__tests__/features/sales/pos-order-server-pricing.test.ts`: 14 tests de integración contra la DB de desarrollo. Cubren: montos del cliente ignorados, impuesto, campaña, `PROMO_ENDED`, `PRICES_CHANGED`, pago insuficiente, vuelto, mínimo (no aplica a presupuestos), método apagado, variante ajena, y en ventas sin conexión: campaña a la hora de la venta + `placedAt`/`createdAt`, pago de menos con avisos, stock descontado una sola vez y variante ajena.
- **Corridos solos:** los 48 tests nuevos pasan. El archivo viejo `create-pos-order.data.test.ts` da 8 pass y 1 fail; ese fail (`should create type-safe OrderEvent`) ya estaba antes.
- **Suite completa:** `bun test` da **1058 pass / 413 fail / 125 errors**. Antes daba 1005 / 393 / 123 (fin del punto 3).
  - **Ningún test que antes pasaba ahora falla.**
  - Las fallas nuevas son solo los 16 tests nuevos que usan el schema o la DB. Fallan **solo en la suite completa**, porque `__tests__/features/sales/order-activity-log-wiring.test.ts` hace `mock.module` de `@/features/sales/schemas/order-creation.schema` y de Prisma para todo el proceso de Bun.
  - Es la misma causa por la que el archivo de integración viejo ya fallaba en la suite completa. Arreglar ese mock va a pendientes, junto con los tests rotos.
- **`tsc --noEmit`:** 0 errores.
- **eslint:** sin errores nuevos. Siguen los 4 de `create-pos-order.data.test.ts` y el de orden de imports de `pos-checkout-form-content.tsx`, que ya estaban.
- **Ajuste respecto del plan:** Mercado Pago **no** se maneja aparte en el POS. Es un método más de la lista de la sucursal, así que el servidor aplica exactamente la regla de la pantalla (métodos habilitados, fiado, pagos múltiples), sin chequear la conexión de MP.
- **Ajuste respecto del plan:** `PROMO_ENDED` se detecta con `expectedSaleEventId`, la campaña que vio el cajero, y no comparando contra el precio de lista. Así un cambio de precio base no se confunde con una promo vencida.
- **Hallazgo del camino:** el schema no tenía `notes`. Con `stripUnknown` se habrían perdido las notas de la orden; se agregó.
- **La pantalla todavía no manda `expectedUnitPrice` / `expectedSaleEventId` / `expectedTotal`.** Lo hace el punto 5. Hasta entonces, el servidor no bloquea por cambio de precio (sin expectativas no compara), pero **sí exige que el pago cubra el total con impuesto**. Por eso no se publica sin el 5.

## Objetivo

Que al confirmar una venta del POS **el servidor calcule todo con sus propios datos**: precios con campaña (punto 2), totales (punto 3), impuesto, envío y mínimo. Además:
- no usa ningún monto que mande la pantalla;
- valida los pagos;
- bloquea la venta si el precio cambió desde que el cajero armó el carrito;
- guarda los números de forma que cierren.

> ⚠️ **No se publica solo.** Este punto se puede implementar y testear solo. Pero si llega a producción sin el punto 5, en una tienda con impuesto el POS **rechaza todas las ventas**, porque la pantalla todavía precarga el cobro sin impuesto. Los puntos 4 y 5 salen juntos.

---

## Qué encontré (camino actual de una venta)

`createPosOrderAction` → `createPosOrderService` (idempotencia + reintento por número de venta) → `createPosOrderTransaction`.

| # | Problema | Dónde |
|---|---|---|
| 1 | **Se valida el input pero se usa el crudo.** `posOrderSchema.validate(input)` descarta el resultado y al service le llega `input` tal cual, con campos que no están en el schema | `create-pos-order.action.ts:72-75` |
| 2 | **`eventPrice` del cliente:** se aplica cualquier valor menor al de la DB, incluso 0 | `calculate-order-total.ts:40`, `create-order-items.data.ts:66`, `pos-order-transaction.service.ts:137` |
| 3 | **`taxRate` y `shippingTotal` del cliente:** se usan tal cual; pueden ser negativos | `pos-order-transaction.service.ts:131-134` |
| 4 | **Variantes, productos y sucursal de retiro sin filtro de tienda** | `get-variant-prices.data.ts:25`, `create-order-items.data.ts:37`, `create-order-fulfillments.data.ts:35` |
| 5 | **No valida que lo pagado cubra el total** en una venta cobrada. Si no alcanza, queda `PARTIALLY_PAID` y abierta sin avisar | `pos-order-transaction.service.ts:173-183` |
| 6 | **Vuelto:** el pago se graba por lo entregado y no por lo cobrado, así que `paidTotal` supera el total y permite reembolsar de más | `add-order-payment.data.ts:49-61`, `create-order-refund.service.ts:47` |
| 7 | **No guarda `taxTotal` ni `shippingTotal`.** El `subtotal` se graba ya descontado y el ticket le vuelve a restar el descuento | `create-order.data.ts:57-60` |
| 8 | **No valida el mínimo de compra** (solo lo hace la pantalla) | — |
| 9 | **No valida el método de pago:** acepta cualquier método aunque esté apagado en la sucursal, el fiado sin `fiadoEnabled` y varios pagos sin `multiplePaymentsEnabled` | `order-creation.schema.ts:15` (ver la pregunta 2) |
| 10 | **El ticket calcula el vuelto como `efectivo − total`.** Cuando el pago guarde solo lo cobrado, el vuelto va a desaparecer del ticket si no se lee del dato nuevo | `print/order-receipt.tsx:187-203` |
| 11 | **El snapshot del alias pisa `metadata`** en vez de sumarle datos. Hoy no choca con el vuelto (son métodos distintos), pero es frágil | `snapshot-payment-alias.data.ts:31-36` |
| 12 | **Lo que lee la configuración:** la tasa de impuesto está en `store.taxRate`. El envío y el mínimo, en `StoreCheckoutSettings`. La tarifa de la sucursal, en `branch.deliveryFlatRate/deliveryFreeAbove` | — |

**Ventas sin internet:** cuando vuelve la conexión, la cola manda la venta con la **misma action**. Los errores nuevos de este punto (precio cambiado, pago insuficiente, debajo del mínimo) empiezan con `errors.order.`, y `isNonRetryableError` los manda a "requiere revisión". Ese estado **no tiene pantalla**: la venta quedaría guardada en el aparato y no se vería nunca (ver la pregunta 1).

---

## Qué se hace

### A. La action usa solo lo validado
- `const data = await posOrderSchema.validate(input, { abortEarly: false, stripUnknown: true })`, y al service se le pasa **`data`**.
- **Se sacan del input:** `eventPrice` (ítem), `taxRate` y `shippingTotal` (orden). Salen del tipo `PosOrderInput` y del mapper de la pantalla (`map-checkout-form-to-order-input.ts`), que deja de mandarlos.
- **Campos nuevos (solo para comparar, nunca para cobrar):**
  - `items[].expectedUnitPrice`: el precio que vio el cajero en esa línea;
  - `expectedTotal`: el total que vio el cajero.
- Si no vienen (cola vieja, otra pantalla), no se compara.

### B. Precios y totales dentro de la transacción
En `pos-order-transaction.service.ts`:
1. **Configuración**, leída una vez antes de la transacción: `store.taxRate` y `StoreCheckoutSettings` (envío, mínimo, fiado, pagos múltiples, métodos por sucursal). Dentro de la transacción, la consulta de la sucursal que ya existe (`FOR SHARE`) suma `delivery_flat_rate` y `delivery_free_above`.
2. **Pertenencia a la tienda:**
   - las variantes se buscan con `product.storeId` (en `getVariantPricesData`, que además deduplica IDs);
   - los productos de los ítems sin variante se buscan filtrados por tienda;
   - `pickupBranchId` tiene que ser una sucursal activa de la tienda.
   - Si algo no es de la tienda, da error `NOT_FOUND`.
3. **Precio de cada línea:**
   - con variante, `resolveEffectivePricesBatch(items, storeId, { tx, at: ahora })`, la regla del punto 2;
   - sin variante (precio libre, sin UI hoy), `listPrice = effectivePrice = customUnitPrice`, sin campaña.
4. **Totales:** `computeOrderTotals(...)`, la calculadora del punto 3, con el impuesto de la tienda, el envío de la sucursal o la tienda y el mínimo.
5. **¿Cambió el precio?** Se compara línea por línea `expectedUnitPrice` contra el precio final. También el `expectedTotal`.
   - Si una línea **tenía campaña y ya no la tiene**: error **`PROMO_ENDED`**, con el nombre del producto. Ejemplo: *"La promoción de 'Remera básica' ya terminó. Actualizamos los precios: revisá el total y volvé a cobrar."*
   - Cualquier otra diferencia (cambió el precio base, empezó una campaña, cambió el impuesto o el envío): error **`PRICES_CHANGED`**. Ejemplo: *"Los precios cambiaron desde que armaste el carrito. Actualizamos el total: revisalo y volvé a cobrar."*
   - La transacción se cancela y no se graba nada. En los dos errores viajan los totales nuevos, para que la pantalla los muestre (punto 5).
   - Tolerancia: $0,00; se compara en centavos.
6. **Mínimo de compra:** si `belowMinimum`, error `BELOW_MINIMUM` con el monto mínimo. **Aplica a todos los modos salvo presupuesto** (ver la pregunta 3).

### C. Validación de pagos
Nueva función pura `features/sales/utils/validate-pos-payments.ts`, testeable sin DB.

| Modo | Regla |
|---|---|
| **Cobrada (PAID)** | La suma de pagos tiene que ser **≥ total**. Si sobra, el sobrante tiene que poder salir de las filas en **efectivo** (es vuelto). Si sobra con tarjeta, transferencia, MP, otro o fiado, da error `PAYMENT_OVERPAID_NON_CASH`. Si falta, da error `PAYMENT_INSUFFICIENT` |
| **Seña (RESERVED) / Preventa (PREORDER)** | La suma puede ser **menor** al total, pero no mayor, salvo vuelto en efectivo con la misma regla. 0 pagos está bien |
| **Sin pagar (UNPAID) / Presupuesto (QUOTE)** | Los pagos que lleguen se ignoran, como hoy |

**Sin pagos en una venta cobrada:** se crea uno en efectivo por el total, igual que hoy, pero con el total del servidor.

**Vuelto:** las filas en efectivo se graban por **lo que cubren del total**. Si hay varias filas en efectivo, el vuelto se descuenta de la última. Ejemplo: venta de $800 pagada con $1.000 en efectivo → `amount = 800` y `metadata = { tendered: 1000, change: 200 }`. Así `paidTotal = total`, el reembolso tiene tope en $800 y devolver $800 deja la orden "devuelta".

La función devuelve los pagos listos para grabar (con su `metadata`). `addOrderPaymentData` acepta `metadata` opcional por pago.

### D. Lo que se graba
- **Order:**
  - `subtotal` = precios normales (antes de descuentos), `discountTotal`, `taxTotal`, `shippingTotal`, `total`;
  - se cumple `subtotal − discountTotal + taxTotal + shippingTotal = total`.
- **OrderItem:**
  - `unitPrice` = precio normal, `price` = precio final, `lineDiscount` ≥ 0, `lineSubtotal = lineTotal` = neto;
  - `lineTax` = 0, porque el impuesto es de la orden.
- **Evento `CREATED`:** suma `saleEventIds` por línea, en `metadata`. Sirve como semilla del pendiente "reportes por campaña" sin tocar la DB.
- `create-order-items.data.ts` recibe las líneas ya calculadas y deja de calcular precios. `calculate-order-total.ts` se borra.

### E. Ticket y snapshot
- **Ticket** (`order-receipt.tsx`): el vuelto se lee de `metadata.change` de los pagos en efectivo. Si no existe (ventas viejas), se calcula como hoy. Se adelanta del punto 7 para que el vuelto no desaparezca.
- **Snapshot del alias:** suma sus datos a la `metadata` existente, sin pisarla.

### F. Mensajes
En `ORDER_ERROR_MESSAGES`, en es y en: `PROMO_ENDED`, `PRICES_CHANGED`, `PAYMENT_INSUFFICIENT`, `PAYMENT_OVERPAID_NON_CASH`, `BELOW_MINIMUM` y `PAYMENT_METHOD_NOT_ENABLED`.

### G. Validación del método de pago (decisión 2)
Dentro de la transacción, con la configuración leída en B.1:
- **Métodos habilitados:** los de la sucursal de la venta (`isEnabled`). Si `perBranchPaymentMethods` está apagado, los de la sucursal principal. Es la misma regla que usa la pantalla en `pos-checkout-form-content.tsx:108-118`.
- **Mercado Pago** no está en esa lista, porque se configura aparte. Se acepta si la tienda tiene la cuenta de MP conectada.
- **Fiado (`ACCOUNT`):** solo con `fiadoEnabled`.
- **Más de un pago:** solo con `multiplePaymentsEnabled`.
- Si algo falla, da error `PAYMENT_METHOD_NOT_ENABLED` con el método.
- Si la sucursal no tiene ningún método configurado, la pantalla ya bloquea el cobro. El servidor aplica lo mismo: rechaza cualquier pago que no sea MP.
- Aplica solo a los modos con pago: cobrada, seña y preventa.

### H. Ventas sin internet (adelanto del servidor del punto 8, decisión 1)

**Cómo funciona hoy la cola:**
1. Si al confirmar no hay conexión (`navigator.onLine === false`), la pantalla guarda la venta en el aparato (IndexedDB), con la hora en `metadata.timestamp`.
2. Cada 5 segundos, y cuando vuelve la conexión, `useOfflineOrderSync` la manda con **la misma action**. *(Nota 2026-12-08, offline etapa 7: ahora vive en `OfflineQueueProvider`, montado en todo el área privada, y fuera del POS sube lo de cualquier tienda del usuario; ver `agent-os/specs/2026-12-05-offline-pwa-compliance/spec.md` 4.9.)*
3. Si sale bien, se borra del aparato.
4. Si falla con un error de los que "no se arreglan reintentando" (`isNonRetryableError`: todo `errors.order.*` que no sea de stock), pasa a "requiere revisión". Ese estado **no tiene pantalla**.

**Qué cambia:**

1. **La marca.** Al mandar una venta guardada, `useOfflineOrderSync` le agrega `offlineQueuedAt = metadata.timestamp`. Se pone al mandar y no al guardar, así también cubre las ventas que ya están en la cola con el formato viejo. La venta normal, con conexión, nunca la lleva.
2. **Validación de la marca en el servidor:**
   - fecha inválida o en el futuro: se usa "ahora";
   - de más de **72 h**: las campañas se evalúan a "ahora" y la venta igual se acepta, con aviso "venta sin conexión demasiado vieja";
   - entre ahora y 72 h atrás: las campañas se evalúan **a esa hora** (`at = offlineQueuedAt`).
3. **No bloquea. Acepta y anota.** Con la marca, en vez de cancelar la venta con un error, el servidor la graba y deja un aviso. Estos casos ya se cobraron en el mostrador:

   | Situación | Venta normal | Venta sin conexión |
   |---|---|---|
   | La promo terminó o cambió el precio | error `PROMO_ENDED` / `PRICES_CHANGED` | se graba con el precio del servidor (a la hora de la venta) + aviso con la diferencia |
   | Se pagó menos que el total | error `PAYMENT_INSUFFICIENT` | se graba **parcialmente pagada** + aviso "faltan $X" (ver la pregunta 4) |
   | Se pagó de más con tarjeta, transferencia, etc. | error `PAYMENT_OVERPAID_NON_CASH` | se graba lo pagado tal cual + aviso "sobran $X" |
   | Debajo del mínimo | error `BELOW_MINIMUM` | se graba + aviso |
   | Método de pago apagado | error `PAYMENT_METHOD_NOT_ENABLED` | se graba + aviso (puede haberse apagado después de la venta) |
   | Variante, producto o sucursal de otra tienda | error | **error igual**: es un dato inválido, no algo que pasó en el mostrador |

4. **Dónde quedan los avisos.** En el evento `CREATED` de la orden, en `metadata.offline`:
   ```
   { queuedAt, evaluatedAt, warnings: [{ code, ...detalle }] }
   ```
   Los códigos posibles son `PRICE_DIFFERENCE` (con producto, precio visto y precio cobrado), `PAYMENT_SHORT`, `PAYMENT_OVER_NON_CASH`, `BELOW_MINIMUM`, `METHOD_NOT_ENABLED` y `QUEUED_TOO_OLD`. **Mostrarlos** en el historial de la orden es parte del punto 8. Mientras tanto quedan guardados, y una venta parcialmente pagada ya aparece en el filtro "Sin pagar" o "Parcial" de la lista de órdenes.
5. **La hora de la venta.** `placedAt` y `createdAt` toman la hora real de la venta (`offlineQueuedAt` válido) en vez de la hora de sincronización (ver la pregunta 5).
6. **Seguridad.** La marca la pone la pantalla. Con maña, alguien podría usarla para que le respeten una promo que estuvo vigente en las últimas 72 h, o para que no se le bloquee un pago insuficiente. Igual:
   - el precio lo calcula el servidor, así que no se puede inventar una promo;
   - todo queda anotado con su aviso;
   - el pago insuficiente queda a la vista como deuda.

**Queda para el punto 8:** arreglar la cola cuando se corta la conexión a mitad del envío (hoy la venta queda "sincronizando" para siempre), una pantalla para "requiere revisión" y el aviso visible en el historial.

**Limitación conocida (punto 11):** si al sincronizar ya no hay stock, porque otra caja vendió mientras tanto, la venta falla por stock y se reintenta hasta 5 veces. Sigue siendo así: decidir si una venta sin conexión puede dejar el stock en negativo es parte del punto 11.

**Tests extra:**
- **Unitarios:** validación de la marca (inválida, futura, más de 72 h, válida → `at`); armado de avisos para cada caso de la tabla.
- **Integración:**
  - venta con marca y promo vencida antes de la hora → se graba con el precio de ese momento, sin aviso;
  - venta con marca y precio base cambiado → se graba con aviso `PRICE_DIFFERENCE`;
  - pago insuficiente con marca → parcialmente pagada con aviso;
  - variante ajena con marca → error.

---

## Tests (antes que el código)

**Unitarios (sin DB):**
- `validate-pos-payments`:
  - cobrada exacta;
  - insuficiente: error;
  - efectivo de más: vuelto;
  - tarjeta de más: error;
  - mixto tarjeta + efectivo con vuelto: el vuelto sale del efectivo;
  - dos filas en efectivo: el vuelto se descuenta de la última;
  - seña menor al total;
  - seña de más con tarjeta: error;
  - sin pagar: ignora los pagos.
- Detección de cambio de precio: promo terminada → `PROMO_ENDED` con el nombre; precio base distinto → `PRICES_CHANGED`; sin `expected*` → no compara.

**Integración** (`__tests__/features/sales/create-pos-order.data.test.ts`, contra la DB de desarrollo, como ya existe):
- `eventPrice`, `taxRate` y `shippingTotal` mandados por el cliente se ignoran;
- con impuesto de la tienda, la venta queda PAID y graba `taxTotal`;
- campaña vigente: `unitPrice` normal, `price` con campaña y `discountTotal` correcto;
- `expectedUnitPrice` con promo vencida: `PROMO_ENDED`, sin orden creada;
- pago insuficiente: error, sin orden creada;
- efectivo de más: `paidTotal = total` y `metadata.change`;
- debajo del mínimo: error;
- variante de otra tienda: error;
- los totales grabados cierran.

Este archivo hoy pasa corrido solo y falla en la suite completa por la DB compartida (eso ya pasaba antes). Lo verifico corriéndolo solo, y la suite completa no tiene que sumar fallas.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/actions/create-pos-order.action.ts` | `stripUnknown` y pasa lo validado |
| `features/sales/schemas/order-creation.schema.ts` | `expectedUnitPrice`, `expectedTotal` (≥ 0) |
| `features/sales/types/order-creation.types.ts` | sin `eventPrice` / `taxRate` / `shippingTotal`; con los `expected*`; líneas calculadas para los ítems |
| `features/sales/services/pos-order-transaction.service.ts` | configuración, pertenencia, regla de precio, calculadora, cambio de precio, mínimo, pagos, vuelto |
| `features/sales/utils/validate-pos-payments.ts` + `utils/detect-price-changes.ts` | **nuevos**, puros |
| `features/sales/data/get-variant-prices.data.ts` | filtro por tienda y dedupe |
| `features/sales/data/create-order.data.ts` | graba subtotal bruto, impuesto y envío |
| `features/sales/data/create-order-items.data.ts` | recibe líneas calculadas; productos filtrados por tienda |
| `features/sales/data/create-order-fulfillments.data.ts` | valida `pickupBranchId` |
| `features/sales/data/add-order-payment.data.ts` | `metadata` opcional por pago |
| `features/sales/data/snapshot-payment-alias.data.ts` | suma la metadata en vez de pisarla |
| `features/sales/utils/calculate-order-total.ts` | **borrar** |
| `features/sales/utils/map-checkout-form-to-order-input.ts` | deja de mandar `eventPrice` / `taxRate` / `shippingTotal` |
| `features/sales/components/print/order-receipt.tsx` | vuelto desde `metadata` |
| `features/sales/constants/messages.ts`, `messages/es.json`, `messages/en.json` | errores nuevos |
| tests (los de arriba) | — |

No se toca la DB.

---

## Decisiones (2026-10-25)

1. **Ventas sin internet:** se adelanta la parte de servidor del punto 8 (sección H).
2. **Método de pago:** lo valida el servidor (sección G).
3. **Mínimo de compra:** no aplica a presupuestos.

4. **Venta sin conexión pagada de menos:** se descuenta el stock igual y la entrega inmediata queda completada. La orden queda `PARTIALLY_PAID` con aviso `PAYMENT_SHORT`. Se implementa así:
   - `addOrderPaymentData` recibe un `forceInventoryDeduction` opcional. Con él descuenta el stock aunque el pago no llegue al total, por el mismo camino de siempre (`SALE_DEDUCT` y lote FEFO del servicio POS).
   - El fulfillment de retiro inmediato se crea como `COMPLETED`, igual que en una venta pagada.
   - El lifecycle queda `OPEN`, porque `maybeCompleteOrderLifecycle` exige que esté pagada, hasta que se cobre la diferencia con "agregar pago". Al completarse el pago, **no** se vuelve a descontar stock: hay un guard que mira si ya existe un `SALE_DEDUCT` de esa orden.
5. **Hora de la venta sin conexión:** `placedAt` y `createdAt` toman `offlineQueuedAt` cuando es válido.

## Preguntas nuevas (de la replanificación de ventas sin internet, respondidas)

**4. Venta sin conexión que se pagó de menos: ¿se descuenta el stock?**
- **Contexto:** hoy el stock se descuenta recién cuando la venta queda totalmente pagada. Una venta sin conexión que al sincronizar quedó "parcialmente pagada" (porque cambió el precio base mientras el aparato no tenía conexión) **no descontaría stock ni se completaría**, aunque la mercadería ya se fue con el cliente.
- **Opciones:**
  - **(a)** Descontar el stock igual y marcar la entrega como hecha. Lo que refleja la realidad: el cliente se llevó la mercadería y debe la diferencia. La orden queda "parcialmente pagada", con el aviso.
  - **(b)** Dejarla como cualquier venta parcialmente pagada: abierta, sin descontar stock, con la entrega pendiente.
- **Recomiendo (a).** Con (b), el stock del sistema queda más alto que el real.

**5. ¿La venta sin conexión queda con la hora en que se hizo o con la hora en que se sincronizó?**
- **Contexto:** hoy queda con la hora de sincronización. Si el aparato estuvo sin conexión desde las 23:00 hasta las 9:00 del día siguiente, la venta figura al otro día.
- **Dato:** las estadísticas (ingresos, gráfico por día, canales) usan `createdAt`. La lista de órdenes muestra `placedAt`.
- **Propuesta:** guardar la hora real de la venta en **las dos** (`placedAt` y `createdAt`, que se puede indicar al crear la orden sin tocar la DB). Así la venta cuenta en el día y la hora en que pasó, tanto en la lista como en las estadísticas.
- **Efecto:** en "Últimas ventas" y en la lista, una venta sincronizada tarde aparece en su lugar cronológico y no arriba de todo.
- ¿Ok?

## Preguntas (respondidas, se dejan como referencia)

**1. Ventas sin internet hasta que llegue el punto 8.**
- **Contexto:** la venta sin conexión ya se cobró en el mostrador. Cuando vuelve internet, la cola la manda al servidor. Con este punto, si la promo terminó en el medio, el servidor la rechaza. Esa venta queda guardada en el aparato como "requiere revisión" y **nadie la ve**, porque no hay pantalla para eso. Se perdería hasta el punto 8.
- **Opciones:**
  - **(a) Adelantar ya la parte de servidor del punto 8.** La cola marca la venta como "hecha sin conexión, a tal hora". El servidor evalúa las campañas **a esa hora** (con un tope de 72 h hacia atrás), no bloquea por cambio de precio y, si falta plata, la deja "parcialmente pagada" en vez de rechazarla. En el punto 8 queda arreglar la cola trabada y el aviso en el historial.
  - **(b) Dejarlo para el punto 8** y aceptar que, mientras tanto, esas ventas pueden quedar trabadas en el aparato.
- **Recomiendo (a).** Son pocas líneas más, porque la regla de precio ya acepta "a tal hora", y evita perder ventas.
- **Ojo:** la marca "sin conexión" la pone la pantalla. Alguien con maña podría usarla para que se le respete una promo de hasta 72 h atrás. El precio igual lo calcula el servidor, así que no podría inventar una promo.

**2. ¿El servidor valida el método de pago?**
- **Contexto:** hoy la pantalla solo ofrece los métodos prendidos, pero el servidor acepta cualquiera: un método apagado en la sucursal, fiado con el fiado desactivado o varios pagos con "pagos múltiples" apagado.
- **Propuesta:** validarlo en el servidor con la misma regla que la pantalla:
  - métodos de la sucursal, o de la principal si los métodos no son por sucursal;
  - fiado solo con `fiadoEnabled`;
  - más de un pago solo con `multiplePaymentsEnabled`.
- Mercado Pago queda afuera de la lista de la sucursal, porque se maneja aparte (se valida que la tienda tenga MP conectado).
- ¿Lo incluyo?

**3. ¿El mínimo de compra aplica a los presupuestos?**
- **Contexto:** hoy la pantalla bloquea también los presupuestos debajo del mínimo.
- **Propuesta:** aplicarlo a todos los modos **menos presupuesto**, porque un presupuesto no es una venta todavía.
- ¿Ok?
