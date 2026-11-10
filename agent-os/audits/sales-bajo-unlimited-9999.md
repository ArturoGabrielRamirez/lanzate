# Bajo (Órdenes y stock): "stock ilimitado" tiene un tope de 9999 en las reservas

**Estado: implementado (2026-11-07).** Se siguió el plan tal cual (ver "Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"'Stock ilimitado' tiene un tope de 9999 en las reservas."* Verificada el 2026-10-31, sigue ⏳ al 2026-11-07.

Docs relacionados: `docs/inventory-availability.md`, hallazgo 5, que es de donde viene el 9999.

> **Para quien implemente:** antes de tocar nada, volvé a leer `get-available-quantity.data.ts` y sus tres llamadores. Otra sesión puede haberlos cambiado desde el 2026-11-07.

---

## El problema, en simple

`computeAvailableQuantity` responde cuántas unidades se pueden reservar de una variante en una sucursal. Si la variante es ilimitada, en vez de decir "sin límite" devuelve el número **9999**. Quien pregunta compara ese número contra lo pedido, así que **un pedido de más de 9999 unidades de algo ilimitado se rechaza como "sin stock"**:

- **Seña en el POS** (online): `validateVariantAvailabilityData` → `INSUFFICIENT_STOCK` ("quedan 9999").
- **Pedido de la tienda:** pasa por el mismo camino (`checkoutMode: 'RESERVED'`) y da el mismo error. El carrito limita a 99 por línea, pero el servidor no (eso es el punto 3).
- **Seña offline:** no se rechaza, pero `held = min(pedido, 9999)` deja un aviso falso de `STOCK_SHORT` ("faltaron N unidades") en una venta de algo que nunca se agota.
- **Selector de sucursal de la tienda** (`get-storefront-branches.data.ts`): con más de 9999 en el carrito, la sucursal se mostraría deshabilitada por "falta de stock".

Es un caso raro (más de 9999 unidades de una sola variante en un pedido), pero la respuesta es falsa: el sistema dice que no hay stock de algo que no tiene límite.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hay hoy | ¿Sigue? |
|---|---|---|
| `get-available-quantity.data.ts:81` devuelve 9999 | Igual, en `:81` | Sí |

### Quién usa `computeAvailableQuantity` y qué hace con el número

| Llamador | Para qué | ¿El número sale del servidor? |
|---|---|---|
| `validateAvailableStockData`, vía `validateVariantAvailabilityData` (seña online del POS, pedido de la tienda, `extend-order-reservation`, `reopen-cancelled-order`) | Compara `available < pedido` | No |
| `create-order-transaction.service.ts:461` (seña offline, M6) | `held = min(pedido, available)` y el aviso `STOCK_SHORT` | No: solo el aviso |
| `getAvailableQuantityData` → `get-storefront-branches.data.ts:33` | Compara contra el carrito para deshabilitar la sucursal | No: devuelve solo `disabled` |

Ningún llamador manda el número al navegador ni lo guarda. El `9999` que menciona `docs/inventory-availability.md` como "aritmética visible en la UI" ya no aplica:
- `getVariantAvailabilityAction` ya no existe;
- la disponibilidad que ve la tienda sale de `get-storefront-availability.data.ts`, que marca lo ilimitado aparte (`tracked`), sin número;
- la del POS sale de `get-stock-availability-batch.data.ts`, también aparte.

### Otros caminos revisados

- **Reservas:** `reserveOrderInventoryData` saltea lo ilimitado (`isVariantInventoryTracked`), así que nunca se reserva algo ilimitado y `extend`/`reopen` solo validan reservas de variantes controladas. La excepción es una variante que pasó a ∞ con una reserva activa: hoy compara contra 9999, y con el cambio no tiene tope. Eso es lo correcto.
- **POS pagado en el momento:** no pasa por acá. `deductOrderStockData` saltea lo ilimitado sin número.
- **El error `INSUFFICIENT_STOCK`:** solo se arma cuando `available < pedido`, así que nunca lleva el valor "sin límite".

## Cambio

1. **`features/storefront/orders/data/get-available-quantity.data.ts`:**
   - Para una variante ilimitada, `computeAvailableQuantity` devuelve `Number.POSITIVE_INFINITY` en vez de `9999`. Cualquier comparación (`<`, `Math.min`) da lo correcto sin tocar los llamadores.
   - Se actualizan el JSDoc de `computeAvailableQuantity` y de `getAvailableQuantityData` ("Returns 9999") y el comentario de `isVariantInventoryTracked`, que menciona el literal.
   - Se aclara en el JSDoc que el valor no se manda al navegador: `Infinity` se serializa como `null` en JSON. Si algún día un llamador lo devuelve al cliente, tiene que traducirlo.
2. **`features/sales/data/validate-variant-availability.data.ts`:** el comentario que dice "returns `9999` for untracked variants" pasa a "sin límite".
3. **`features/storefront/__tests__/get-available-quantity.test.ts`:** las dos expectativas de `9999` pasan a `Infinity`. Este archivo usa `vitest` y hoy no corre en bun, pero se deja coherente.

No hay migración, ni mensajes, ni cambios de pantalla.

### Relación con el punto 3

Si el punto 3 pone un máximo por línea menor a 9999, este bajo deja de poder pasar **por línea**. Igual puede pasar sumando varias líneas de la misma variante (M1 suma por variante antes de validar), o con un máximo más alto. Este arreglo vale por sí solo y no depende del valor que se elija en el punto 3.

### Tests

Nuevo `__tests__/features/sales/unlimited-availability.integration.test.ts`, contra la base de dev, con dueño, tienda y una variante ilimitada propios:

- **Seña online de 10.000 unidades** de algo ilimitado → se crea, sin reserva.
- **Seña offline de 10.000 unidades** → se crea sin el aviso `STOCK_SHORT`.
- **Una variante controlada sigue con su tope:** seña de 6 con 5 en stock → `INSUFFICIENT_STOCK`, como antes.
- **`getAvailableQuantityData`** de algo ilimitado → `Infinity`.

**Tests existentes que tienen que seguir pasando:** `offline-replay`, `reserved-units`, `storefront-availability`, `reservation-expiry` (salvo la falla previa por tiempo, anotada en `sales-bajo-activity-log-firelog.md`) y `cancel-order-deposit`.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo pasa a ✅ **Hecho (fecha)**, con link;
  - el tablero de Bajos suma uno a ✅ y resta uno a ⏳, sobre lo que haya en ese momento, porque otras sesiones también cierran bajos;
  - "Qué queda" se actualiza igual;
  - el punto 8 suma este bajo a "Ya hechos".
- **`docs/inventory-availability.md`:** una nota en el hallazgo 5 y en el párrafo "Storefront": ilimitado ya no es `9999` sino `Infinity`, y el número no sale del servidor.
- **`pos-manual-test-plan.md`:** una prueba corta. Una seña en el POS de 10.000 unidades de un producto en ∞ se crea, y en la venta no aparece "faltaron unidades".

## Fuera de alcance

- Los límites de cantidad y de líneas en el servidor (punto 3).
- Unificar las tres formas de decir "ilimitado" (`isVariantInventoryTracked`, `isStockTracked` y este valor). Es el refactor que ya anota el hallazgo 5.

---

## Lo que cambió al implementar

- **Código:** como el plan. `computeAvailableQuantity` devuelve `Number.POSITIVE_INFINITY` para lo ilimitado. Se actualizaron sus JSDoc, el de `getAvailableQuantityData` y el comentario de `validate-variant-availability.data.ts`. Los llamadores no se tocaron.
- **Test nuevo** (`__tests__/features/sales/unlimited-availability.integration.test.ts`, 4 casos): la disponibilidad de algo ilimitado es `Infinity`; una seña online de 10.000 unidades se crea sin reservas; una seña offline de 10.000 no deja `STOCK_SHORT`; y una variante controlada con 5 sigue rechazando una seña de 6. **Con el `9999` de antes fallan 3 de los 4** (el de la variante controlada pasa igual).
- **`get-available-quantity.test.ts`** (vitest, no corre en bun): las dos expectativas y sus nombres pasaron de `9999` a `Infinity`.
- **Tests corridos que pasan:** `unlimited-availability` (4), `offline-replay` (12), `reserved-units` (10), `storefront-availability` (2 archivos, 19), `cancel-order-deposit` (7) y `unlimited-stock-per-variant` (8).
  - En una primera corrida, `storefront-availability`, `cancel-order-deposit` y `unlimited-stock-per-variant` tuvieron una falla cada uno. Corridos de nuevo pasaron completos. En ese momento otras sesiones estaban trabajando con la misma base de dev y con archivos sin comitear en este mismo checkout, así que se toman como fallas de esa corrida, no del cambio.
- **Lint y tipos:** limpios en los archivos tocados.
- **Prueba manual:** sección NC de `pos-manual-test-plan.md`.
