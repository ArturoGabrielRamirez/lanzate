# D1 — Promociones que se combinan

Origen: `sales-full-audit-2026-10-28.md`, decisión D1 · Estado: **implementado (2026-10-29)**, falta la prueba manual.

## Resultado

- **Base:** migración `20261029195455_sale_event_combinable` (`sale_events.is_combinable`, por defecto `false`), aplicada en desarrollo.
- **Regla:** `compute-effective-price.ts` compara cada promo sola contra la cadena de las combinables. El resultado trae `appliedEvents`, `saleEventIds` y `eventName` unido con " + ".
- **Lo que viaja:** `saleEventId` pasó a `saleEventIds` en el POS, la tienda y el servidor. El servidor sigue aceptando `expectedSaleEventId` (ventas offline en cola y carritos viejos) con `getExpectedSaleEventIds`. `lineCampaigns` guarda una lista por línea, y `getLineCampaigns` lee también el formato viejo.
- **Pantallas:** casilla en el formulario (deshabilitada con precio fijo), chip "Combinable" en la tabla, fila en el detalle y una línea de texto en cada tarjeta de la sección de promos de la tienda.
- **Tests:**
  - 11 casos nuevos de la regla (`resolve-effective-price.test.ts`, 32 en total);
  - `detect-price-changes`: 2 casos;
  - `receipt-lines`: 2 casos;
  - `get-expected-sale-event-ids.test.ts`, nuevo: 7 casos;
  - integración contra la base: venta con dos combinables y PROMO_ENDED al pausar una (`pos-order-server-pricing.test.ts`);
  - los 40 de integración de precios (POS, tienda y campañas por variante) pasan.
- **`tsc`:** 0 errores. **eslint:** sin errores nuevos; queda el `DialogDescription` sin usar de `sale-event-detail-sheet.tsx`, que ya estaba.
- **Pruebas manuales:** `pos-manual-test-plan.md`, sección D1.

## Decisión tomada

Cada promo tiene una casilla **"Se combina con otras promos"**, apagada por defecto.

- Si dos o más promos que aplican al producto están marcadas, **se encadenan**: $10.000 con "Tienda 10%" y "Producto 20%", las dos marcadas, sale $10.000 × 0,90 × 0,80 = **$7.200**.
- Si no, sigue como hoy: **gana la que deja el precio más bajo** ($8.000 en el mismo ejemplo).
- El ticket, el carrito y la ficha muestran los nombres de todas las que se aplicaron: "Tienda 10% + Producto 20%".

Las promos que ya existen quedan sin marcar. **Al desplegar no cambia ningún precio.**

### Antecedentes

"Gana la más barata" se decidió en el spec de septiembre (`agent-os/specs/2026-09-02-sale-events/spec.md:30`) y se mantuvo en el punto 2 (`pos-point-2-single-price-rule.md`). No había ningún plan para combinar promos.

---

## Qué encontré

### La cuenta vive en un solo lugar

`features/sale-events/utils/compute-effective-price.ts` es una función pura. La usan todos los que muestran o cobran un precio con promo, a través de `resolveEffectivePricesBatch`:

| Lugar | Archivo |
|---|---|
| Carrito y búsqueda del POS | `features/sales/actions/get-pos-variant-prices.action.ts`, `services/preview-pos-cart.service.ts` |
| Servidor del POS (cobro) | `features/sales/services/price-pos-cart.service.ts` → `create-order-transaction.service.ts` |
| Grilla de la tienda | `features/storefront/services/with-event-prices.service.ts` |
| Ficha de la tienda | `app/[locale]/s/[subdomain]/products/[slug]/page.tsx` |
| Checkout de la tienda | `features/sale-events/actions/resolve-storefront-cart-prices.action.ts` |
| Ventas offline | mismo servicio, con `at` = hora de la venta |

**Cambiar la cuenta es un solo archivo.** Lo que da trabajo es que el resultado hoy trae **una** promo (`saleEventId` + `eventName`) y eso viaja por muchos lugares.

### Dónde viaja "la promo aplicada"

| Dato | Dónde | Uso |
|---|---|---|
| `EffectivePriceResolution.saleEventId / eventName` | `sale-event.types.ts:79-80` | resultado de la regla |
| `saleEventId / eventName` en las líneas del POS | `pos-cart-pricing.types.ts:38,61,80`, `pos-cart-pricing.utils.ts:24-26`, `pos-page-content.tsx:185-188`, `pos.types.ts:64` | mostrar la promo en el carrito; "tiene promo" = `saleEventId != null` |
| `expectedSaleEventId` | `order-creation.schema.ts:45`, `create-storefront-order.schema.ts:9`, `checkout-guest-order.schema.ts:22`, `map-checkout-form-to-order-input.ts:40`, `checkout-form.tsx:163` | la promo que vio la caja o el comprador |
| `detectPriceChanges` | `detect-price-changes.ts:38` | "la promo terminó" si cambió el id |
| `lineCampaigns` (evento CREATED) | `line-campaigns.ts`, `receipt.types.ts:9-16`, `create-order-transaction.service.ts:430` | nombre de la promo en el ticket y en el seguimiento |
| Carrito de la tienda (localStorage) | `storefront/types/cart.types.ts:20-33`, `use-cart-storage.ts:167-168` | nombre en el carrito y en el resumen del checkout (`checkout-order-summary.tsx:76-84`) |

### Modelo

`SaleEvent` (`prisma/schema.prisma`) no tiene ningún campo de prioridad ni de combinación. Hace falta una columna nueva.

---

## Qué se hace

### A. Base de datos

- `SaleEvent.combinable Boolean @default(false) @map("is_combinable")`.
- Migración con `prisma migrate dev`. La base de desarrollo es compartida: si aparece un desvío, investigar antes de aceptar un reset.

### B. La regla (`compute-effective-price.ts`)

1. Se juntan las promos vigentes que aplican a la variante, como hoy: activas, dentro de las fechas, con el alcance correcto y `allowPromotions`.
2. **Candidatos:**
   - cada promo sola, como hoy;
   - **la cadena de todas las combinables**, si hay dos o más.
3. **La cadena:**
   - primero el precio fijo, si hay (ver la pregunta 1);
   - después los porcentajes, uno sobre otro: `precio × (1 − a/100) × (1 − b/100)…`;
   - se redondea a centavos **una sola vez, al final** (ver la pregunta 3).
4. **Gana el candidato más barato.** El comprador nunca paga más que hoy: la mejor promo sola sigue siendo candidata.
5. Siguen igual: nunca más caro que el precio normal, nunca menos de $0.
6. **Empates:**
   - entre una promo sola y la cadena, gana la promo sola (menos nombres en el ticket);
   - entre promos solas, el desempate de hoy (la que termina antes, después la creada primero).
7. **Resultado nuevo:**
   ```
   { listPrice, effectivePrice, appliedEvents: [{ id, name }], eventName, saleEventIds }
   ```
   - `appliedEvents` va en orden de aplicación;
   - `eventName` = los nombres unidos con " + ", para mostrar;
   - `saleEventIds` reemplaza a `saleEventId`, y "tiene promo" pasa a ser `saleEventIds.length > 0`.

### C. Lo que viaja

| Qué | Cambio |
|---|---|
| Tipos del POS y de la tienda | `saleEventId` → `saleEventIds: string[]`; `eventName` sigue siendo un texto, ahora unido |
| `expectedSaleEventId` | Se agrega `expectedSaleEventIds: string[]`. El servidor **sigue aceptando el campo viejo**, porque puede haber ventas offline en cola y carritos guardados con el formato anterior |
| `detectPriceChanges` | "La promo terminó" si alguna de las promos esperadas ya no está en las actuales. Que entre una promo nueva no bloquea: el precio solo baja |
| `lineCampaigns` | Cada línea guarda una lista `[{ saleEventId, name }]`. `getLineCampaigns` lee también el formato viejo (un solo objeto), así los tickets de antes no cambian |
| Carrito de la tienda en localStorage | Los campos nuevos son opcionales; un carrito viejo se reconcilia con el servidor como hoy |

### D. Pantallas

| Dónde | Cambio |
|---|---|
| `sale-event-form.tsx` | Casilla "Se combina con otras promos", con ayuda: "Si otra promo marcada aplica al mismo producto, los descuentos se encadenan. Si no, se aplica la de mejor precio." Componentes globales según `agent-os/refactor-log.md` |
| `sale-events-table.tsx`, `sale-event-detail-sheet.tsx` | Chip "Combinable" |
| Schema de la acción de crear/editar | `combinable: boolean` |
| Carrito del POS, ticket, detalle de la venta | Muestran `eventName` (ya unido): no cambia el componente |
| Tienda: ficha, grilla, carrito, resumen del checkout | Muestran `eventName` unido. **Solo cambian los datos que reciben, no el diseño** (ver la pregunta 5) |
| `promotions-section.tsx` | Hoy cada promo se ve como si se sumara a las otras (hallazgo "Bajos → Promociones" de la auditoría). Se aclara en cada tarjeta si se combina o no |

### E. Tests (antes que el código)

`features/sale-events/__tests__/resolve-effective-price.test.ts`, sobre la función pura:
- dos combinables, porcentaje + porcentaje: $10.000 → $7.200;
- una combinable y una no: gana la mejor sola ($8.000);
- tres promos, dos combinables: gana el más barato entre las tres solas y la cadena de las dos;
- la cadena nunca sube el precio ni baja de $0;
- cadena con 50% + 50% + 50%: $1.250, nunca negativo;
- redondeo: 15% + 15% sobre $333,33 redondea una sola vez;
- empate entre una promo sola y la cadena: gana la sola;
- `allowPromotions = false`: precio normal aunque haya combinables;
- promo combinable pausada o vencida: no entra en la cadena;
- `appliedEvents` en orden y `eventName` unido.

Además:
- `detect-price-changes`: falta una de las promos esperadas → "la promo terminó"; aparece una nueva → no bloquea;
- `line-campaigns`: lee el formato viejo y el nuevo;
- schema del pedido: acepta `expectedSaleEventId` (viejo) y `expectedSaleEventIds`;
- integración (base real): venta del POS con dos combinables; el total, `lineDiscount` y `lineCampaigns` guardados.

### F. Pruebas manuales (para sumar a `pos-manual-test-plan.md`)

1. "Tienda 10%" combinable + "Remera 20%" combinable. Una remera de $10.000 en el POS: $7.200, con los dos nombres en el carrito y en el ticket.
2. Desmarcar "Tienda 10%": la remera vuelve a $8.000 y muestra solo "Remera 20%".
3. Lo mismo en la tienda: grilla, ficha, carrito y checkout muestran $7.200 y los dos nombres; el pedido se guarda a $7.200.
4. Con el checkout abierto, pausar una de las dos promos y confirmar: aviso de "la promo terminó".
5. Un ticket de una venta anterior a este cambio sigue mostrando su promo.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `prisma/schema.prisma` + migración | `SaleEvent.combinable` |
| `features/sale-events/utils/compute-effective-price.ts` | candidatos, cadena y desempate |
| `features/sale-events/types/sale-event.types.ts` | `appliedEvents`, `saleEventIds`, `combinable` en `RunningEventForPricing` |
| `features/sale-events/data/get-running-events-for-store.data.ts` | traer `combinable` |
| `features/sale-events/schemas/sale-event.schema.ts`, `data/create-sale-event.data.ts`, `data/update-sale-event.data.ts` | guardar `combinable` |
| `features/sale-events/components/sale-event-form.tsx`, `sale-events-table.tsx`, `sale-event-detail-sheet.tsx` | casilla y chip |
| `features/sales/types/pos-cart-pricing.types.ts`, `pos.types.ts`, `pos-order-rules.types.ts`, `order-creation.types.ts`, `receipt.types.ts` | ids en lista |
| `features/sales/utils/pos-cart-pricing.utils.ts`, `detect-price-changes.ts`, `line-campaigns.ts`, `map-checkout-form-to-order-input.ts` | ids en lista, lectura del formato viejo |
| `features/sales/services/price-pos-cart.service.ts`, `preview-pos-cart.service.ts`, `create-order-transaction.service.ts` | pasar la lista |
| `features/sales/schemas/order-creation.schema.ts`, `features/storefront/orders/schemas/*.schema.ts` | `expectedSaleEventIds`, el campo viejo se acepta igual |
| `features/sales/components/pos-page-content.tsx` | "tiene promo" con la lista |
| `features/storefront/types/cart.types.ts`, `hooks/use-cart-storage.ts`, `components/checkout-form.tsx`, `services/with-event-prices.service.ts`, `components/sections/promotions-section.tsx` | datos y el texto de la sección de promos |
| `messages/*.json` | textos de la casilla, el chip y la sección de promos |

---

## Preguntas abiertas

> **Respondidas (2026-10-29): se toman las 6 propuestas.** El precio fijo no se combina (la casilla se deshabilita y el servidor la guarda apagada); no hay tope; el redondeo es uno solo, al final; el tope del cajero sigue contra el precio con promos; en la tienda solo cambian los datos y el texto de la sección de promos; "excluir de la promo general" queda fuera.

1. **¿El precio fijo se puede combinar?** Propuesta: **no**. La casilla se deshabilita para "precio fijo": un precio fijo dice "esto cuesta $X", y que encima se le aplique un 10% sorprende. Así la cadena es solo de porcentajes. Si se permite, el precio fijo va primero y los porcentajes después.
2. **¿Tope de descuento combinado?** Por ejemplo, "nunca más de 50% en total". Propuesta: no en esta primera versión, pero el formulario avisa cuántas promos combinables hay vigentes al marcar la casilla.
3. **Redondeo:** ¿una sola vez al final (propuesta, más exacto) o en cada paso? Solo cambia algún centavo; lo importante es que el POS, la tienda y el servidor hagan lo mismo, y lo hacen porque usan la misma función.
4. **Descuento manual del cajero:** hoy ya se aplica sobre el precio con promo, con el tope de `maxDiscountPercent`. Con promos combinadas, ¿el tope se mide contra el precio con promos o contra el precio normal? Propuesta: dejarlo como está (contra el precio con promos).
5. **Tienda pública:** `AGENTS.md` dice que no se toque `features/storefront` ni `app/[locale]/s/` en el refactor de interfaz. Acá solo cambian los datos y el texto de la sección de promos, no el diseño. Confirmar que está bien.
6. **Fuera de este punto**, aunque sea el siguiente paso natural: "excluir de la promo general" (que un producto con "precio especial" no reciba el 20% de toda la tienda). Con este plan se resuelve a medias: si la promo general no es combinable, gana la más barata, que sigue siendo el 20%.
