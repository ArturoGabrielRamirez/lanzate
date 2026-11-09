# Bajo (Órdenes y stock): el servidor no limita la cantidad por línea ni las líneas por venta

**Estado: implementado (2026-11-07). Decisiones confirmadas el 2026-11-07: tienda 99 por línea y 50 líneas; POS 9.999 por línea y 300 líneas; el total se valida.**

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"Sin tope de cantidad ni de cantidad de líneas en el servidor."* Verificada el 2026-10-31, sigue ⏳ al 2026-11-07. C4 ya lo mencionaba ("sin tope de cantidad en el servidor") para la compra como invitado.

> **Para quien implemente:** antes de tocar nada, volvé a leer los tres esquemas y los dos carritos. Otra sesión puede haberlos cambiado desde el 2026-11-07.

---

## El problema, en simple

Las tres puertas de entrada de una venta validan con yup:

| Puerta | Esquema | Línea | Cantidad |
|---|---|---|---|
| POS (también las ventas offline que suben de la cola) | `posOrderSchema`, `order-creation.schema.ts:64-80` | `min(1)` | `integer().min(1)` (`:35-39`) |
| Tienda, comprador con cuenta | `createStorefrontOrderSchema`, `create-storefront-order.schema.ts:30` | `min(1)` | `integer().min(1)` (`:6`) |
| Tienda, invitado (acción **pública**) | `checkoutGuestOrderSchema`, `checkout-guest-order.schema.ts:77` | `min(1)` | `integer().min(1)` (`:19`) |

Ninguna pone un máximo. Los límites que hay están solo en el navegador:
- el carrito de la tienda frena cada línea en `CART_MAX_QUANTITY = 99` (`cart.constants.ts:11`, `use-cart-storage.ts`), pero no limita cuántas líneas hay;
- el POS no tiene tope de cantidad (solo el stock disponible) ni de líneas.

Cualquiera que llame a la acción directamente se saltea el navegador. Qué puede pasar:

1. **Errores técnicos en lugar de un mensaje.**
   - `OrderItem.quantity` es `Int` (hasta 2.147.483.647): una cantidad más grande rompe en Prisma.
   - El total y el subtotal de la venta son `Decimal(10, 2)`, que llega hasta 99.999.999,99. Por ejemplo, 1000 unidades de un producto de $100.000 dan 100.000.000 y Postgres rechaza el número.
   - En los dos casos el usuario ve un error genérico.
2. **Carga en el servidor.** Una venta con miles de líneas hace miles de lecturas y escrituras dentro de una sola transacción: precios, promos, stock y reservas por línea. En la compra como invitado eso lo puede mandar cualquiera, aunque C4 ya limita cuántos pedidos por IP y por email.
3. **Reservas enormes.** Una seña o un pedido de la tienda con una cantidad gigante de algo controlado se rechaza por falta de stock, así que no reserva. De algo ilimitado no se reserva nada. Por ese lado no hay problema.

## Revisión del código

- **Mensajes:** el POS usa claves `errors.order.*` (`ORDER_VALIDATION_MESSAGES`, `features/sales/constants/messages.ts`); la tienda usa los mensajes por defecto de yup. Para los límites nuevos hacen falta claves traducidas en los dos.
- **Ventas offline:** `posOrderSchema` también valida las ventas que suben de la cola offline. Si una venta cobrada en el mostrador supera el límite, el servidor la rechaza y `classifySyncError` la manda a "Requiere revisión" (`errors.order.*`), donde solo se puede descartar. Por eso el límite del POS tiene que ser holgado: nunca tiene que frenar una venta real.
- **Líneas repetidas:** la tienda junta en una línea la misma variante; el POS también. El servidor suma por variante antes de validar el stock (M1). Con un tope por línea y otro de líneas, el total por variante queda acotado igual.
- **El total:** hoy no hay ninguna validación del total contra el máximo de la columna.
- **Encontrado de paso (fuera de alcance):** varias claves de `ORDER_VALIDATION_MESSAGES` no tienen traducción en `messages/es.json` (`quantityMin`, `quantityInteger`, `priceMax`, `itemsRequired` y otras), y `es.json` tiene dos bloques `"order"` dentro de `errors`. Las claves nuevas de este bajo se agregan bien, pero las viejas quedan para otro bajo. *(2026-11-09: hecho; los bloques duplicados no existían, el segundo `"order"` está en `success`. Ver la auditoría, "Órdenes y stock".)*

## Decisiones (confirmadas el 2026-11-07: las tres recomendadas)

**1. Valores para la tienda** (invitado y con cuenta, los dos iguales):
- **Cantidad por línea: 99 (recomendado)**, lo mismo que ya limita el carrito. Ningún comprador real ve un cambio.
- **Líneas por pedido: 50 (recomendado).** Un carrito real rara vez pasa de 20 productos distintos.

**2. Valores para el POS:**
- **Cantidad por línea: 9.999 (recomendado).** Alcanza para una venta mayorista y frena los números absurdos. Tiene que ser holgado por las ventas offline.
- **Líneas por venta: 300 (recomendado).** Una venta de mostrador grande puede tener muchas líneas. El número tiene que estar muy por encima de cualquier venta real, por el mismo motivo.

**3. El total de la venta:**
- **Validarlo (recomendado):** después de calcular precios, si el total pasa de 99.999.999,99 se rechaza con un mensaje claro ("El total supera el máximo permitido"). Así no llega al error de Postgres.
- **No validarlo:** queda el error técnico de la base para ese caso extremo.

## Cambio (con los valores recomendados)

1. **Constantes:**
   - `features/sales/constants/` (junto a las del POS): `POS_MAX_LINE_QUANTITY = 9999`, `POS_MAX_ORDER_LINES = 300` y `ORDER_MAX_TOTAL = 99_999_999.99`.
   - `features/storefront/constants/`: `STOREFRONT_MAX_ORDER_LINES = 50`. La cantidad por línea reutiliza `CART_MAX_QUANTITY` (99), así el carrito y el servidor usan el mismo número.
2. **Esquemas:**
   - `order-creation.schema.ts`: `quantity.max(POS_MAX_LINE_QUANTITY, QUANTITY_MAX)` e `items.max(POS_MAX_ORDER_LINES, ITEMS_MAX)`.
   - `create-storefront-order.schema.ts` y `checkout-guest-order.schema.ts`: `quantity.max(CART_MAX_QUANTITY, ...)` e `items.max(STOREFRONT_MAX_ORDER_LINES, ...)`, con claves `errors.order.*`.
3. **El total:** en el servicio que calcula los precios de la venta (`create-order-transaction.service.ts`, donde se arma `total`), antes de escribir la orden: si `total > ORDER_MAX_TOTAL`, `PosOrderError(ORDER_TOTAL_TOO_LARGE)`. Lo mismo en los lugares que suman al total después de creada la venta, si los hay (recargo al cobrar, `refreshOrderSurchargeData`). Esto se revisa al implementar.
4. **Mensajes** (`messages/es.json` y `en.json`): `quantityMax` ("Cada producto puede llevar hasta {max} unidades."), `itemsMax` ("La venta puede tener hasta {max} productos distintos.") y `totalTooLarge` ("El total supera el máximo permitido."). Las claves van en el bloque `errors.order` que use la app (se confirma cuál de los dos al implementar).

No hay migración ni cambios de pantalla: los carritos ya están por debajo de los límites.

### Tests

- **Unitarios de los esquemas:**
  - En `pos-order-schema.test.ts`: 9.999 unidades pasa y 10.000 no; 300 líneas pasa y 301 no; las dos con su clave.
  - Un archivo nuevo para los dos esquemas de la tienda: 99 pasa, 100 no; 50 líneas pasa, 51 no.
- **Contra la base de dev:** una venta del POS cuyo total pase de 99.999.999,99 (por ejemplo 1.000 unidades a $100.000) se rechaza con `totalTooLarge` y no deja nada escrito.
- **Tests existentes que tienen que seguir pasando:** `pos-order-schema`, `offline-replay`, `offline-queue-rules`, `storefront-mp-link`, `reservation-expiry` (salvo la falla previa por tiempo), `unlimited-availability` (su seña de 10.000 unidades **pasa a fallar** con un tope de 9.999; se baja a 9.999 o se manda en dos líneas, y se anota) y `cancel-order-deposit`.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo pasa a ✅ **Hecho (fecha)**, con los valores elegidos;
  - el tablero suma uno a ✅ y resta uno a ⏳, sobre los números que haya en ese momento;
  - el punto 8 suma este bajo a "Ya hechos";
  - se agrega como bajo nuevo (⏳) lo de las traducciones que faltan en `ORDER_VALIDATION_MESSAGES`.
- **`pos-manual-test-plan.md`:** una sección corta:
  - en el POS, una línea con 10.000 unidades → mensaje claro;
  - una venta normal → sin cambios;
  - en la tienda, el carrito sigue frenando en 99.

## Fuera de alcance

- Las traducciones que faltan en `ORDER_VALIDATION_MESSAGES` y el bloque `errors.order` duplicado en `es.json`. *(Hecho 2026-11-09; no había bloque duplicado.)*
- Limitar el tamaño de otros campos libres (notas, direcciones).

---

## Lo que cambió al implementar

- **Código:** como el plan, con los valores confirmados.
  - Constantes: `POS_MAX_LINE_QUANTITY` (9.999), `POS_MAX_ORDER_LINES` (300) y `ORDER_MAX_TOTAL` en `pos-order.ts`; `STOREFRONT_MAX_ORDER_LINES` (50) en `cart.constants.ts`.
  - Máximos en los tres esquemas.
  - Claves `quantityMax`, `itemsMax`, `cartQuantityMax`, `cartItemsMax` y `totalTooLarge`, en `es.json` y `en.json`.
  - El total se valida en `create-order-transaction.service.ts` (antes de escribir la orden) y en `refresh-order-surcharge.data.ts` (cuando un recargo lo sube).
- **Tests:**
  - En `pos-order-schema.test.ts`, 2 casos nuevos: los bordes de 9.999 y 300.
  - Nuevo `storefront-order-limits.test.ts`, con 4 casos: los bordes de 99 y 50, para comprador con cuenta y para invitado.
  - En `unlimited-availability.integration.test.ts`, un caso nuevo: el total de 100.000.000 se rechaza sin escribir nada. **Sin la validación nueva ese caso falla** con el error de Postgres (`numeric field overflow`).
  - La seña de 10.000 unidades de ese mismo archivo ahora va en dos líneas de 5.000.
  - Pasan los 3 archivos.
- **Tests existentes que pasan:** `offline-replay` (12), `offline-queue-rules` (16), `storefront-mp-link` (19), `cancel-order-deposit` (7) y `payment-surcharge` (12). `payment-surcharges.dbtest.ts` necesita `TEST_DATABASE_URL` y no se corrió. `reservation-expiry` tampoco se corrió: tiene una falla previa por tiempo y no usa los esquemas tocados.
- **Lint y tipos:** limpios en los archivos tocados.
- **Cambio respecto del plan, en la prueba manual:** el POS suma de a una unidad, así que los topes (10.000 unidades o un total de $100.000.000) no se pueden alcanzar a mano. La sección OL de `pos-manual-test-plan.md` prueba que lo normal no cambió, y los topes quedan cubiertos por los tests.
- **Auditoría:** el bajo quedó cerrado, y se agregó como hallazgo nuevo (⏳) el de las traducciones que faltan en `ORDER_VALIDATION_MESSAGES` y el bloque `errors.order` duplicado en `es.json`.
