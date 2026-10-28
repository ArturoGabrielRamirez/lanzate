# Punto 12 — Unificar la creación de ventas

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-27), falta la prueba manual**.

## Resultado

- **Sin cambios de base de datos.**
- **La transacción única:** `features/sales/services/create-order-transaction.service.ts`, el archivo del POS movido y generalizado (`git mv` de `pos-order-transaction.service.ts`). La tienda la usa como una venta "con reserva, sin pagos" y canal `STOREFRONT`. Las diferencias de canal quedaron como opciones en `createOrderData` (dueño de la orden), `createOrderFulfillmentsData` (estado inicial, notas, digital) y `resolveFulfillmentState`.
- **Piezas nuevas:**
  - `features/sales/data/resolve-order-lines.data.ts`: el producto real de cada variante y lo que ya no está a la venta;
  - `features/sales/utils/with-sale-number-retry.ts`: reintento e idempotencia compartidos;
  - `features/storefront/orders/utils/map-storefront-order-input.ts`;
  - `features/stores/data/is-storefront-enabled.data.ts`.
- **Se borró:**
  - `createStorefrontOrderData` (orden, entrega, renglones y reservas a mano). Del archivo quedó solo el adaptador `computeShippingTotal`, que usa un test;
  - el precio libre: `customUnitPrice` en los schemas, los tipos, el cálculo y la constante de mensaje;
  - `CreateStorefrontOrderDataInput`.
- **También cambió:**
  - **`resolveEffectivePricesBatch`** busca la campaña con el producto real de la variante. Esto protege también la grilla, el detalle y el carrito de la tienda;
  - **`reserveOrderInventoryData`** suma por variante, para que una variante repetida no choque con la clave única;
  - **`validateAvailableStockData`** tira `INSUFFICIENT_STOCK` en español, con producto, disponibles y reservadas;
  - **`AddOrderPaymentDataInput.createdByUserId`** acepta null, porque una orden de la tienda no la crea nadie de la tienda.
- **Tests:**
  - `__tests__/features/sales/unified-order-creation.test.ts`: integración, 13/13.
  - **Fixtures:** los productos de los tests de integración pasaron a `status: 'ACTIVE'`, porque por defecto se crean en borrador (decisión 1).
  - **Tests de la tienda:** `create-storefront-order.data`, `delivery-shipping-db-integration` y `order-cancel-refund.service` ahora llaman al servicio. El envío de la tienda sale de la configuración de la base, como en el POS.
  - **Red de seguridad, corridos solos:**
    - POS 17/17;
    - tienda 5/5;
    - orden de la tienda 2/2;
    - envíos de la tienda 3/3;
    - pantalla 13/13;
    - ticket 8/8;
    - campañas por variante 16/16;
    - stock y lotes 16/16;
    - `create-pos-order.data` 9/9;
    - `order-cancel-refund.service` 1/3, igual que antes: el fixture no tiene medios de pago, desde el punto 4.
- **Suite completa:** **1140 pass / 496 fail / 133 errors**. Comparé los nombres con la corrida del punto 11: las únicas fallas nuevas son `unified-order-creation.test.ts` y los describes renombrados de los tests de la tienda. Fallan en la suite completa por la contaminación de mocks de siempre y pasan corridos solos. Además, pasaron de fallar a pasar 3 tests de `validate-variant-availability.test.ts`: se arregló su doble (ahora trae `variant.trackInventory`) y espera el error i18n.
- **`tsc --noEmit`:** 0 errores. **eslint:** sin errores nuevos. Siguen los de `create-pos-order.data.test.ts`, que ya estaban.
- **Desvíos del plan:**
  - **`pricePosCartService` no se renombró.** El nombre aparece en muchos lugares y renombrarlo no cambia nada. Su comentario ya dice que lo usan los dos canales.
  - **La sucursal inexistente** sigue dando el error propio de cada canal: `NOT_FOUND` en el POS y `BRANCH_NOT_FOUND` en la tienda.
  - **`errors.order.fulfillmentTypeInvalid` no tenía texto** en es/en; se agregó. El POS ya lo usaba y mostraba un error genérico.
- **Pruebas manuales:** sección "Punto 12" de `pos-manual-test-plan.md` (12 escenarios).

## Objetivo

Que el POS y la tienda online creen sus ventas con **una sola función**. Las diferencias de cada canal (pagos, sin conexión, presupuesto, comprador invitado) quedan como opciones. Así, una regla que se arregla en un canal no puede quedar vieja en el otro.

---

## Qué encontré

### Cómo se crea una venta hoy

| Paso | POS (`pos-order-transaction.service.ts`) | Tienda online (`create-storefront-order.data.ts`) |
|---|---|---|
| Idempotencia y reintento por número de venta | `create-pos-order.service.ts` | `create-storefront-order.service.ts` (casi igual, ver falla 6) |
| Sucursal | `FOR SHARE` + activa + de la tienda + admite retiro/envío | `findUnique` activa y de la tienda: **sin bloqueo y sin chequear retiro/envío** |
| Precios y totales | `pricePosCartService` (la misma que usa la vista previa del carrito) | su propia copia: `getVariantPricesData` + `resolveEffectivePricesBatch` + `computeOrderTotals` armados a mano |
| Cambió el precio / mínimo | `detectPriceChanges`; sin conexión, en vez de bloquear deja aviso | `detectPriceChanges` (mismo util) |
| Orden | `createOrderData` | `tx.order.create` a mano |
| Entrega | `createOrderFulfillmentsData` (retiro en otra sucursal, entrega mixta, programada) | a mano (retiro, envío o digital, con notas) |
| Renglones | `createOrderItemsData` (productos de la tienda) | a mano (**productos sin filtrar por tienda**) |
| Stock | según el modo: descuento (punto 11), reserva (seña) o nada | siempre reserva, con su propia copia del código de reservas |
| Evento CREATED | con `lineCampaigns` y datos de sin conexión | con `lineCampaigns` |

Pasos, cuentas y evento son los mismos, pero hay dos implementaciones. Las fallas 4, 5 y 6 son justamente arreglos que se hicieron en un canal y no en el otro.

### Fallas

1. **El `productId` que manda la pantalla no se verifica contra la variante (en los dos canales).** El precio se calcula con la variante, pero la campaña se busca por el `productId` que llega del cliente (`resolveEffectivePricesBatch` → `computeEffectivePrice`).
   - **Ejemplo:** "Taza" está al 50% y "Remera" no tiene campaña. Un pedido armado a mano con la variante de la Remera y el `productId` de la Taza cobra la Remera a mitad de precio.
   - Además, el renglón se graba con el producto equivocado: los reportes cuentan una Taza vendida.
   - En el POS hace falta un cajero. En la tienda alcanza con cualquier visitante, porque la acción de invitado es pública.
2. **La tienda graba el nombre de un producto de otra tienda.** Los "snapshots" de los renglones se buscan solo por `productId`, sin filtrar por tienda. Con la falla 1, el ticket puede mostrar el nombre de un producto ajeno.
3. **Se pueden vender productos borrados, en borrador o archivados, y variantes borradas.** La búsqueda del POS y la tienda solo muestran productos activos, pero el servidor no lo vuelve a chequear. Un carrito viejo o un pedido armado a mano los vende igual.
4. **La tienda no bloquea la sucursal ni chequea si admite retiro o envío.**
   - El POS toma `FOR SHARE` sobre la sucursal para que no se archive en el medio (`docs/account-store-branch-lifecycle.md` §3.2). La tienda no lo hace: puede entrar una venta a una sucursal que se está archivando.
   - Un pedido con envío a una sucursal que solo hace retiro se crea igual.
5. **La tienda acepta pedidos con la tienda online apagada.** `storefrontEnabled = false`, que se apaga desde la configuración, solo esconde la página. La acción sigue creando pedidos. Hoy solo se frena cuando el dueño pidió borrar la cuenta.
6. **Doble clic en "Comprar" puede terminar en error.** Si dos envíos con el mismo `clientReferenceId` llegan juntos, el segundo choca con la clave única, reintenta 5 veces y falla, en vez de devolver la orden que ya existe. El POS ya lo resuelve: ante el choque, busca la orden existente.

### Lo que es distinto a propósito (se mantiene como opción del canal)

| | POS | Tienda online |
|---|---|---|
| Quién crea la orden | el cajero (`createdByUserId`) | el comprador o un invitado (`customerUserId`, puede ser null) |
| Modos | pagado, sin pagar, seña, preventa, presupuesto | siempre "sin pagar con reserva" |
| Pagos al crear | sí | no (MP o pago en el local después) |
| Sin conexión | sí (momento de la venta, avisos en lugar de bloqueos) | no |
| Entrega | retiro (también en otra sucursal), envío, mixta, programada | retiro, envío o digital, con notas |
| Precio libre (sin variante) | el schema lo acepta (pregunta 2) | no |
| Vencidas con confirmación | sí (punto 11) | no |

---

## Qué se hace

### A. Una sola transacción: `createOrderTransaction`
Archivo nuevo: `features/sales/services/create-order-transaction.service.ts`. Recibe `{ channel, actor, items, branchId, fulfillment, customer, mode, payments?, offline?, … }` y hace, en este orden:

1. **Sucursal:** `FOR SHARE`, activa, de la tienda y que admita la entrega pedida. Es la versión del POS, ahora también para la tienda (falla 4).
2. **Renglones:** carga las variantes de la tienda **con su producto real** (falla 1), su estado y si están borradas (falla 3, pregunta 1). El `productId` del cliente se ignora: se usa el de la variante.
3. **Precios y totales:** `pricePosCartService`, que pasa a llamarse `priceCartService`. Se borra la copia de la tienda.
4. **Precio cambiado y mínimo:** como hoy en los dos canales; sin conexión deja avisos.
5. **Pagos:** solo si el canal los trae (POS).
6. **Orden:** `createOrderData` con los campos de cada canal (`channel`, quién la creó, comprador, notas, presupuesto).
7. **Entrega:** `createOrderFulfillmentsData` con el tipo digital y las notas que hoy solo arma la tienda.
8. **Renglones:** `createOrderItemsData`, siempre con productos de la tienda (falla 2).
9. **Stock según el modo:**
   - descontar (`addOrderPaymentData` → `deductOrderStockData`, punto 11);
   - reservar (una sola función de reserva para la seña y la tienda);
   - nada.
10. **Evento CREATED:** una sola forma; la parte de sin conexión solo si corresponde.

### B. Los dos servicios quedan como entradas finas
- **`createPosOrderService` y `createStorefrontOrderService`** mantienen su firma, así que las acciones y los tests no cambian. Arman las opciones del canal y llaman a la transacción única.
- **Chequeos de cada canal antes de la transacción:**
  - el dueño pidió borrar la cuenta (los dos);
  - tienda online apagada (solo la tienda, falla 5).
- **Idempotencia y reintento:** un helper compartido, `withSaleNumberRetry`. Ante una clave única repetida, busca la orden por `clientReferenceId` (falla 6).

### C. Se borra
- el cuerpo de `create-storefront-order.data.ts`: la orden, la entrega, los renglones y las reservas armados a mano;
- `pos-order-transaction.service.ts`, que pasa a ser la transacción única;
- la copia de las reservas de la tienda (queda `reserveOrderInventoryData`);
- `computeShippingTotal` de la tienda, si nadie más lo usa.

### D. Tests (antes que el código)
**Integración** (`__tests__/features/sales/unified-order-creation.test.ts`):
- **Falla 1:** variante de la Remera con el `productId` de la Taza en campaña → se cobra precio de lista, y el renglón queda como Remera. En los dos canales.
- **Falla 3:** producto archivado o variante borrada → rechazado, según la pregunta 1. Sin conexión, se acepta con aviso.
- **Falla 4:** pedido online con envío a una sucursal que solo hace retiro → rechazado.
- **Falla 5:** tienda online apagada → rechazado.
- **Falla 6:** dos pedidos simultáneos con el mismo `clientReferenceId` → la misma orden, sin error.
- **Los dos canales graban lo mismo:** para el mismo carrito, POS y tienda dan los mismos totales, renglones y `lineCampaigns`.

**Red de seguridad:** tienen que seguir pasando los de los puntos 4 a 11. Son la red que asegura que la unificación no cambia nada visible: POS, tienda, pantalla, ticket, campañas por variante, stock y lotes, y `create-pos-order.data`.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/services/create-order-transaction.service.ts` (nuevo, reemplaza `pos-order-transaction.service.ts`) | la transacción única |
| `features/sales/services/price-pos-cart.service.ts` → `price-cart.service.ts` | precios con el producto real de la variante |
| `features/sale-events/services/resolve-effective-prices-batch.service.ts` | usa el `productId` de la variante, no el del pedido (protege también la grilla y el detalle de la tienda) |
| `features/sales/data/create-order.data.ts`, `create-order-fulfillments.data.ts`, `create-order-items.data.ts` | campos de los dos canales |
| `features/sales/services/create-pos-order.service.ts`, `features/storefront/orders/services/create-storefront-order.service.ts` | entradas finas + `withSaleNumberRetry` |
| `features/storefront/orders/data/create-storefront-order.data.ts` | se vacía (o se borra) |
| `features/sales/types/order-creation.types.ts`, `features/storefront/orders/types/create-storefront-order.types.ts` | tipo de entrada común |
| `features/sales/constants/messages.ts`, `messages/*.json` | "producto no disponible", "la tienda online está cerrada", "la sucursal no hace envíos" |

**Sin cambios de base de datos.** Lo que se ve no cambia: la pantalla del POS, el checkout de la tienda, el ticket y el detalle de la orden quedan iguales. Solo hay errores nuevos para los casos de las fallas.

## Fuera de este punto (se anota, no se hace)
- **Pagos posteriores, permisos de empleados y "cambiar método":** punto 13.
- **Recargos por medio de pago:** punto 14.
- **"Pagar después" no reserva ni chequea stock al crearse:** está en la auditoría. Se puede sumar como modo con reserva si querés, pero cambia cómo funciona hoy.
- **Mensajes en inglés de las reservas** ("Insufficient stock for variant…") en la seña y la tienda: se pueden pasar al mensaje en español del punto 11 en este mismo punto, porque la función de reserva se unifica. Lo hago salvo que digas lo contrario.

---

## Decisiones (2026-10-27)

1. **Productos vendibles:** solo los activos y las variantes no borradas, en los dos canales. Una venta sin conexión de algo que se archivó mientras tanto se acepta, con aviso en la orden.
2. **Precio libre:** se saca. Todo renglón necesita una variante.
3. **Tienda online apagada:** se rechazan los pedidos nuevos. Los que ya existían siguen su curso.
4. **Mensajes de reserva en inglés:** se pasan al mensaje en español del punto 11.

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Qué productos se pueden vender?**
Hoy el servidor no chequea nada (falla 3).
- **(a) Solo activos y variantes no borradas, en los dos canales.** Es lo mismo que ya muestran la búsqueda del POS y la tienda. Una venta sin conexión de un producto que se archivó mientras tanto se acepta igual, con aviso en la orden, porque la mercadería ya salió.
- **(b) En la tienda solo activos; en el POS también borradores.** Por ejemplo, para vender en el local algo que todavía no publicaste online. Hoy la búsqueda del POS no los muestra, así que habría que sumarlos a la búsqueda.
- **Recomiendo (a).** Si querés vender en el local algo sin publicarlo online, se puede agregar después una opción "solo en el local" por producto.

**2. Precio libre en el POS (renglón sin variante, `customUnitPrice`).**
El schema lo acepta, pero no hay pantalla para usarlo y no pide ningún permiso. Por eso, un pedido armado a mano puede cobrar cualquier producto al precio que quiera.
- **(a) Se saca por ahora.** Todo renglón necesita una variante. Si algún día se quiere "precio libre" o "varios", se hace con su pantalla y su permiso.
- **(b) Se deja, pero con un permiso nuevo** ("Cobrar con precio libre") que hoy nadie tiene por defecto.
- **Recomiendo (a).** Hoy no lo usa nadie, y unificar es más simple sin un caso que no tiene pantalla.

**3. ¿Ves bien que la tienda rechace pedidos con la tienda online apagada (falla 5)?**
El mensaje sería *"La tienda online está cerrada por el momento"*. Un pedido que ya se creó sigue su curso normal, incluido el pago de MP. **Recomiendo que sí.**
