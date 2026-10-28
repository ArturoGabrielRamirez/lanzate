# Punto 11 — Stock y lotes iguales en los dos canales

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-26), falta la prueba manual**.

## Resultado

- **Sin migración.** Solo cambió el comentario de `BatchConsumption.quantityDelta` en el schema, porque los valores negativos ya se usan para las reversas.
- **Piezas nuevas:**
  - `features/product-expiry/utils/plan-batch-movements.ts`: reglas puras para descontar y reponer lotes y para el disponible;
  - `features/product-expiry/data/get-unsellable-batch-quantities.data.ts`: unidades en reclamo y vencidas por variante;
  - `features/sales/data/deduct-order-stock.data.ts`: el único descuento de stock y lotes;
  - `features/sales/data/get-stock-availability-batch.data.ts` + `actions/get-pos-stock-availability.action.ts`: disponible para el POS, también para empleados;
  - `features/sales/utils/expired-cart-lines.ts`, `utils/stock-warnings.ts`;
  - `components/order-detail/order-stock-alert*.tsx`: aviso en el detalle de la orden.
- **Se borró:**
  - `consume-order-reservations.data.ts` (absorbido por el descuento único);
  - `get-variants-stock.action.ts` y su `.data.ts`, reemplazados por el disponible;
  - el bucle de lotes de `pos-order-transaction.service.ts`;
  - `InsufficientBatchStockError`;
  - `product-expiry/__tests__/deduct-batch-inventory-fifo.test.ts`: simulaba el algoritmo viejo; lo cubre el test nuevo de las reglas.
- **Tests:**
  - `features/product-expiry/__tests__/plan-batch-movements.test.ts`: 13/13;
  - `features/sales/__tests__/restock-order-inventory.test.ts`: reescrito para la lógica nueva, 7/7;
  - `__tests__/features/sales/expired-cart-lines.test.ts`: 3/3;
  - `offline-queue-rules.test.ts`: +2 casos;
  - `__tests__/features/sales/stock-batches.test.ts`: integración con la base de desarrollo, 16/16.
  - En `create-pos-order.data.test.ts` se ajustaron dos casos: el error ahora es la clave i18n, y el test tomaba el primer evento sin orden.
  - Siguen pasando los de los puntos 4 a 10, corridos solos: POS 17/17, tienda 5/5, orden de la tienda 2/2, pantalla 13/13, ticket 8/8, campañas por variante 16/16, `create-pos-order.data` 9/9.
- **Suite completa:** **1137 pass / 474 fail / 131 errors** (antes 1120 / 450 / 129). Comparando los nombres con la corrida del punto 10, no hay ninguna falla nueva fuera de `stock-batches.test.ts`; los 4 tests de `restock-order-inventory.test.ts` que fallaban antes ahora pasan. Las fallas nuevas son los tests de integración de este punto, por la contaminación de mocks ya conocida: corridos solos pasan. También fallan corridos solos tres archivos, todos por causas previas a este punto:
  - `validate-variant-availability.test.ts`: el doble no trae `variant.trackInventory`;
  - `expiry-data-functions.test.ts`;
  - `order-cancel-refund.service.test.ts`: el fixture no tiene medios de pago habilitados, desde el punto 4.
- **`tsc --noEmit`:** 0 errores. **eslint:** sin errores nuevos. Quedan dos cosas previas:
  - el aviso de `setIsMpQrPaid` en `pos-checkout-form-content.tsx`;
  - errores en `create-pos-order.data.test.ts`.
- **Desvíos del plan:**
  - **El popup se pide solo en el cobro del POS.** Un cobro posterior desde el detalle de la orden ("Pagar después", cambio de método) no tiene dónde preguntar y la mercadería ya salió. Ahí se descuenta la vencida y queda anotado "se descontó N de lotes vencidos", igual que en una venta sin conexión.
  - **Sin conexión el popup aparece igual** si el carrito ya sabía de las vencidas. El servidor no lo exige.
  - **El webhook de MP solo consume reservas activas.** Si el pedido se canceló antes de que llegara el pago, no descuenta nada (antes tampoco). Si el stock no alcanza para una reserva, no corta el cobro: lo anota en la orden.
  - **`actionWrapper` ahora pasa los valores i18n** de cualquier error que los traiga, no solo los de la acción de venta del POS. Así el error de stock se lee bien también en "registrar pago".
  - **La línea de tiempo** muestra "Aviso de stock" para esas notas.
  - **`docs/inventory-cancel-refund.md`:** el hallazgo 4 quedó marcado como resuelto.
- **Pruebas manuales:** sección "Punto 11" de `pos-manual-test-plan.md` (20 escenarios).

## Objetivo

Que una unidad se venda, se descuente y se reponga **con las mismas reglas** en el POS y en la tienda online, sin importar cómo ni cuándo se cobró la venta. Para los productos con vencimiento, que el stock y la suma de los lotes **siempre coincidan**.

---

## Qué encontré

### Lo que ya está bien (arreglado en auditorías anteriores, no se toca)
- **Seña del POS y tienda online:** reservan con la misma función (`validateAvailableStockData`). Esa función bloquea la fila y calcula `stock − reservas activas`.
- **Consumo de reservas:** cuando se cobra una seña o un pedido online (pago posterior o webhook de MP), `consumeOrderReservations` también descuenta los lotes.
- **Ajuste manual de stock:** bloqueado para los productos con vencimiento (`update-inventory.service.ts`). Ahí el stock solo se mueve con los lotes.
- **Reposición repetida:** reembolso + cancelación ya no reponen dos veces. Hay un tope por renglón de la orden.

### Cómo se mueve el stock hoy

| Camino | Stock | Lotes |
|---|---|---|
| POS cobrado (`PAID`) | `addOrderPaymentData`, rama "sin reservas" | un bucle aparte en `pos-order-transaction.service.ts:281-313` |
| POS seña, tienda online (reservas) | `consumeOrderReservations` | dentro de `consumeOrderReservations` |
| Cobro posterior de una orden sin reservas ("Pagar después", presupuesto, cambio de método) | `addOrderPaymentData`, rama "sin reservas" | **no se descuentan** |
| Webhook de MP (tienda) | `consumeOrderReservations` | sí |
| Cancelar / reembolsar | `restockOrderInventoryData` | **no se reponen** |

### Fallas

1. **El POS vende lo reservado por la tienda online.** La rama "sin reservas" de `addOrderPaymentData` (`:98-117`) compara contra el stock crudo, sin restar las reservas activas. Por ejemplo: hay 2 unidades y un comprador online reservó 2 (pagando con MP). El POS vende 1 y queda 1. Cuando llega el webhook, `consumeOrderReservations` tira "Insufficient stock". El pago ya se cobró y la orden del comprador queda trabada.
2. **Los lotes se descuentan en dos lugares, y en uno falta.** El POS cobrado tiene su propio bucle de lotes. Las órdenes que se cobran después pasan por la rama "sin reservas", que no descuenta lotes.
3. **Se venden los lotes vencidos primero.** `deductBatchInventoryFifo` ordena por vencimiento sin filtrar los vencidos. El cajero entrega una unidad buena, pero el sistema descuenta la vencida: la merma nunca se registra y la alerta desaparece.
4. **Todo o nada.** Si los lotes no cubren la cantidad, se lanza un error, se captura con un `console.warn` y **no se descuenta ningún lote**.
5. **Los lotes en reclamo cuentan como stock para vender.** Son los lotes en `PENDING_CREDIT`: el stock los incluye (la resincronización suma todos los lotes con cantidad mayor a 0), pero el descuento los saltea, y eso dispara el "todo o nada".
6. **Por qué 3, 4 y 5 hacen daño después.** Cada vez que se carga un lote, se aprueba un ajuste o se resuelve un reclamo, el stock **se pisa** con la suma de los lotes. Si una venta descontó stock pero no lotes, la próxima carga hace **reaparecer** esas unidades como stock para vender.
7. **Cancelar o devolver no repone los lotes.** La unidad vuelve al stock, pero no a su lote. La próxima resincronización la borra. El comentario de `restock-order-inventory.data.ts:52-63` dice que "no se sabe de qué lote salió". **Eso ya no es cierto:** `BatchConsumption` guarda lote, renglón y cantidad, y su campo `quantityDelta` ya reserva los valores negativos para las reversas.
8. **Cancelar una orden que nunca descontó stock lo repone igual.** El botón "Cancelar" del detalle siempre manda `RESTOCK_ALL` (`order-detail-actions-card.tsx`). `restockOrderInventoryData` repone `cantidad − ya repuesto`, sin mirar si alguna vez se descontó. Cancelar un "Pagar después", un presupuesto o una seña **suma stock fantasma**.
9. **Se repone en otra sucursal.** El stock se descuenta en la sucursal de la orden (o la de la reserva), pero se repone en `fulfillment.branchId`. Las dos difieren en un retiro en otra sucursal.
10. **El POS muestra el stock crudo.** La búsqueda, el escáner, el carrito y el rechequeo al cambiar de sucursal no restan las reservas. Además, el rechequeo (`getVariantsStockAction`) exige ser dueño: para un empleado falla sin aviso y no marca nada.

### Pregunta que quedó del punto 8
Una venta sin conexión que, al subir, no tiene stock suficiente (porque otra caja vendió mientras tanto) hoy va a "revisión". En el punto 8 quedó para acá decidir si eso se mantiene o si se permite stock negativo (pregunta 3).

---

## Qué se hace

### A. Una sola regla de "disponible para vender"
`computeAvailableQuantity` pasa a ser la única cuenta para los dos canales:

> disponible = stock − reservas activas − unidades en lotes en reclamo − unidades en lotes vencidos

- Solo los productos con vencimiento restan lotes. El resto queda como hoy.
- **En el POS, además, las unidades vencidas se pueden vender con confirmación** (decisión 1). Disponible con vencidas = disponible + unidades vencidas. Superar el disponible común pide confirmar; superar el disponible con vencidas no se puede.
- **La usan:**
  - la seña y la tienda online, como ya hacen;
  - **el POS cobrado** y **los cobros posteriores**, en lugar de comparar contra el stock crudo (fallas 1 y 2);
  - la vista del POS (punto F).
- **Ventas sin conexión:** según la pregunta 3.

### B. Un solo lugar que descuenta: `deductOrderStockData`
Es una función nueva en `features/sales/data/` y es lo único que baja stock por una venta. La llaman:
- `addOrderPaymentData`: cobro en el POS, cobros posteriores y cambio de método;
- el webhook de MP, en lugar de llamar directo a `consumeOrderReservations`.

**Qué hace, por cada renglón de la orden:**
1. **Bloquea la fila** de stock, ordenando por variante para no trabarse con otra venta.
2. **Elige de dónde descontar:**
   - si el renglón tiene una reserva activa, la consume en esa sucursal;
   - si no, valida el disponible (punto A) en la sucursal de la orden.
3. **Descuenta el stock** y escribe **un movimiento `SALE_DEDUCT` por renglón**, con `orderItemId`. Hoy se escribe uno por variante y sin renglón, y eso es lo que impide reponer bien.
4. **Si el producto tiene vencimiento, descuenta los lotes** con la regla del punto C. Escribe un `BatchConsumption` por lote.

**Se borran:** el bucle de lotes de `pos-order-transaction.service.ts` y la lógica de stock duplicada en `consumeOrderReservations` (queda como un paso interno de la función nueva). `hasSaleDeductionData` sigue evitando que una venta offline cobrada de menos descuente dos veces.

### C. Descuento de lotes que nunca deja el stock y los lotes desparejos
`deductBatchInventoryFifo` se reescribe:
1. **Primero, los lotes buenos:** sin reclamo y sin vencer, del vencimiento más cercano al más lejano.
   - **Las reservas online se protegen:** una venta del POS toma lotes buenos solo hasta `buenos − reservado por otras órdenes`. Así, las unidades buenas que cubren un pedido online no se las lleva el POS.
2. **Si no alcanzan, los vencidos:** del más viejo al más nuevo. La orden queda con el aviso *"Se vendieron N unidades de lotes vencidos (confirmado por el cajero)"*. Pasa en tres casos:
   - el cajero lo confirmó en el POS (decisión 1);
   - una reserva cuyo lote venció antes del cobro;
   - una venta sin conexión, porque la mercadería ya salió.
3. **Los lotes en reclamo nunca se tocan.**
4. **Si aun así falta,** porque los datos ya estaban desparejos, descuenta lo que hay, **no corta la venta** y deja en la orden el aviso *"Faltaron N unidades en los lotes"*. Nada de `console.warn`.

Como el disponible (punto A) ya resta reclamos y vencidos, en una venta normal siempre alcanzan los lotes buenos. Los pasos 2 y 4 son casos raros, y quedan a la vista en la orden. Con esto, **stock = suma de los lotes** se mantiene en cada venta, y la resincronización que pisa el stock (falla 6) deja de hacer daño. No hace falta pasarla a un cálculo por diferencia.

### D. Reponer lo que de verdad salió, al mismo lote y a la misma sucursal
`restockOrderInventoryData`:
1. **Tope nuevo por renglón:** `descontado − ya repuesto`. "Descontado" sale de los `SALE_DEDUCT` del renglón. Una orden que nunca descontó no repone nada (falla 8): cancelarla solo libera las reservas, como ya hace.
2. **Repone en la sucursal donde se descontó,** leída del movimiento (falla 9).
3. **Los lotes:** si el producto tiene vencimiento, devuelve las unidades a **los mismos lotes de los que salieron**. Lo hace con filas negativas en `BatchConsumption`, siguiendo el orden de la pregunta 2. Si el lote ya venció, la unidad vuelve como vencida, porque es su fecha real. Se borra el `console.warn` y se actualiza el comentario viejo.
4. **Órdenes viejas, de antes de este punto:** sus `SALE_DEDUCT` no tienen renglón. Si un renglón no tiene movimientos propios, se usa el total de la variante en la orden. Son órdenes de prueba; alcanza con que no se rompan.

### E. Ventas sin conexión
Según la pregunta 3. El descuento pasa por la misma función del punto B, con la opción "la mercadería ya salió".

### F. Pantalla del POS
- **La búsqueda y el escáner muestran el disponible,** no el stock crudo: "3 disponibles". Para los productos con vencimiento, si hay unidades vencidas, se ve "+2 vencidas".
- **El carrito no deja sumar más que el disponible,** con el mismo mensaje en español que devuelve el servidor.
- **El rechequeo al cambiar de sucursal** usa el disponible y funciona para empleados: valida el acceso a la tienda, igual que el resto del POS.
- **Unidades vencidas (decisión 1):**
  - La búsqueda muestra "3 disponibles · +2 vencidas".
  - **Si la cantidad del carrito supera lo disponible en lotes buenos,** el renglón muestra "incluye 2 vencidas" y, al cobrar, aparece un popup: *"Yogur: 2 de las 3 unidades salen de lotes vencidos (vencieron el 25/10). ¿Querés venderlas igual?"*. **Cancelar** vuelve al carrito; **Vender igual** cobra.
  - **El servidor también lo exige:** si una venta consumiría vencidas y no viene la confirmación `confirmExpiredVariantIds`, la rechaza con `EXPIRED_CONFIRMATION_REQUIRED` y la cantidad por producto, y la pantalla muestra el mismo popup. Cubre el caso de un lote que vence entre que se armó el carrito y se cobró.
  - **En la tienda online, nunca:** el disponible no cuenta las vencidas.
  - **Ventas sin conexión:** no hay a quién preguntarle al subir. Se aceptan y quedan con el aviso en la orden. La mercadería ya salió, y el cajero vio "+2 vencidas" en la pantalla al venderlas.
- **Si el servidor bloquea por stock,** el error dice en español qué producto, cuánto hay y si la causa son reservas online: *"Remera Rojo / M: quedan 0 disponibles (2 reservadas por pedidos online)"*.

### G. Tests (antes que el código)
- **Unitarios de la regla de lotes:** buenos primero; vencidos al final; los en reclamo nunca; parcial con aviso; reposición al mismo lote en el orden de la pregunta 2.
- **Integración contra la base de desarrollo:**
  - POS cobrado contra stock reservado online: se bloquea;
  - pago posterior de un "Pagar después" con vencimiento: descuenta los lotes;
  - webhook de MP: consume la reserva y los lotes;
  - cancelar un "Pagar después", una seña o un presupuesto: no repone nada;
  - cancelar y reembolsar parcial una venta con lotes: vuelven al lote y a la sucursal correctos, y stock = suma de los lotes;
  - venta sin conexión según la pregunta 3;
  - cargar un lote después de todo lo anterior: no aparece stock fantasma.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/storefront/orders/data/get-available-quantity.data.ts` | disponible con reclamos y vencidos |
| `features/sales/data/deduct-order-stock.data.ts` (nuevo) | único descuento por venta |
| `features/sales/data/add-order-payment.data.ts` | usa la función nueva |
| `features/sales/data/consume-order-reservations.data.ts` | pasa a ser un paso interno de la función nueva |
| `features/sales/services/process-mp-order-payment-webhook.service.ts` | usa la función nueva |
| `features/sales/services/pos-order-transaction.service.ts` | se va el bucle de lotes |
| `features/product-expiry/utils/deduct-batch-inventory-fifo.ts` | regla nueva y reversa |
| `features/sales/data/restock-order-inventory.data.ts` | tope por lo descontado, sucursal y lotes |
| `features/sales/data/get-variants-stock.data.ts`, `actions/get-variants-stock.action.ts` | disponible y acceso de empleados |
| la búsqueda del POS (`use-pos-product-search`, `get-products.data.ts` con sucursal), `pos-search-results.tsx`, `use-pos-cart.ts`, `use-pos-barcode-handler.ts` | mostrar y topear por disponible |
| `features/sales/constants/messages.ts`, `messages/es.json`, `messages/en.json` | errores y avisos nuevos |
| detalle e historial de la orden | mostrar los avisos de lotes, igual que los de las ventas sin conexión |

**Sin cambios de schema:** `InventoryMovement.orderItemId` y los valores negativos de `BatchConsumption.quantityDelta` ya existen.

## Fuera de este punto (se anota, no se hace)
- **Preventas:** cuando llega el stock, no hay cómo resolverlas (auditoría B).
- **Productos con vencimiento y "sin control de stock" a la vez:** los lotes bajan y el stock no.
- **Lotes viejos sin variante.**
- **Transferencias entre sucursales:** también mandan primero los vencidos. Es otro flujo; se puede sumar si querés.
- **La grilla de la tienda no muestra "sin stock".**

---

## Decisiones (2026-10-26)

1. **Lotes vencidos:**
   - **Se descuenta primero de los lotes buenos,** por fecha de vencimiento, como se venía haciendo.
   - **Si no quedan lotes buenos, en el POS se puede vender la vencida:** antes aparece un popup para que el cajero confirme. En la tienda online no se puede.
2. **Devolución parcial:** vuelve a su lote original. Si el renglón salió de un solo lote, que es casi siempre, va exactamente a ese lote. Si salió de varios lotes y se devuelve una parte, se toma el de vencimiento más cercano entre los que salieron.
3. **Venta sin conexión sin stock disponible:** se mantiene la revisión. Las vencidas no cuentan como falta de stock en una venta sin conexión (decisión 1).

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Se pueden vender las unidades de lotes vencidos?**
Ejemplo: yogur con 5 unidades. 3 vencen el 30/10 y 2 vencieron ayer.
- **(a) No, en ningún canal.** Disponible: 3. Para sacar las vencidas, el dueño registra la merma con un ajuste de lote, como ya existe. Si la fecha estaba mal cargada, se corrige el lote. *Es una sola regla para los dos canales.*
- **(b) Solo en el POS, con aviso.** La tienda muestra 3 y el POS muestra 5 ("+2 vencidas"). Problema: si hay una reserva online de 3, el POS puede vender las 2 buenas que quedan sin reservar... y en realidad toma las buenas, porque se descuentan primero. El pedido online termina saliendo de lotes vencidos. Para evitarlo, el POS tendría que descontar primero las vencidas cuando vende "de más", y eso suma una regla distinta por canal.
- **Recomiendo (a).** Es lo que pide el punto ("iguales en los dos canales") y la merma queda registrada.

**2. Si devuelven una parte, ¿a qué lote vuelve la unidad?**
Ejemplo: se vendieron 3. Salieron 2 del lote A (vence el 05/11) y 1 del lote B (vence el 20/11). Devuelven 1 y no se sabe de qué lote es.
- **(a) Al de vencimiento más cercano (A).** Es lo conservador: se vuelve a vender primero y avisa antes.
- **(b) Al último que se descontó (B).** "Deshace" la venta en orden inverso.
- **Recomiendo (a).** Si se devuelve todo, vuelve exactamente lo que salió de cada lote: la pregunta es solo para devoluciones parciales.

**3. Una venta sin conexión que, al subir, no tiene stock disponible.**
Ejemplo: sin conexión, el cajero vende 2 remeras. Mientras tanto, la otra caja vendió la última, o un comprador online reservó las 2.
- **(a) Se mantiene "revisión" (como hoy, punto 8).** La venta no sube hasta que el dueño cargue stock (o un lote) o cancele la reserva online, y después aprieta "Reintentar ahora". El mensaje dice la causa, por ejemplo "2 reservadas por pedidos online". El stock nunca queda negativo, y las reservas online nunca quedan sin cubrir.
- **(b) Se acepta igual y el stock puede quedar negativo,** con un aviso en la orden. No sirve para los productos con vencimiento: no hay lote del cual descontar una unidad negativa, así que esos irían a revisión igual. Y si se comió una reserva, el pedido online falla cuando paga.
- **(c) Se acepta tomando lo que haya,** sin bajar de 0, y el aviso dice cuánto faltó. El stock queda alto en la diferencia hasta que alguien lo corrija.
- **Recomiendo (a).** Es el único que no rompe ni las reservas ni los lotes. El caso es raro: dos cajas sin conexión vendiendo la última unidad.
