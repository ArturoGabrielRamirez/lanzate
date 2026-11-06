# M27 — El checkout no cambia la sucursal ni el tipo de entrega por su cuenta

**Estado: implementado 2026-10-31.** Tests unitarios en verde; falta QA manual (ver abajo).

En el código, la función de precios quedó en `features/storefront/utils/apply-cart-price-sync.ts` (la usa `syncItemPrices`), y `updateState` no guarda nada si no hubo cambios.

Auditoría: `sales-full-audit-2026-10-28.md`, M27.

---

## Estado en código (2026-10-31)

**Sigue igual que en la auditoría.** En `features/storefront/components/checkout-form.tsx`:

- El efecto que trae las sucursales (`:197-221`) depende de `items` entero.
- Cada vez que se busca la sucursal, **pisa la elección**: elige la primera habilitada y su primer tipo de entrega (`:208-217`). No mira qué tenía elegido el comprador.
- `syncItemPrices` (`features/storefront/hooks/use-cart-storage.ts:153-174`) **siempre** arma un array nuevo de `items`, aunque ningún precio haya cambiado.

Cadena que causa el problema:

1. El pedido se rechaza con "los precios cambiaron" → `handleOrderError` llama `syncCartPrices()` (`:173`).
2. `syncItemPrices` cambia `items` (nuevo array) → se vuelve a correr el efecto de sucursales.
3. El efecto vuelve a la primera sucursal y a su primer tipo de entrega. Si el comprador había elegido **envío**, pasa a **retiro**: desaparece el paso de dirección. Si había elegido otra sucursal, cambia la sucursal → el efecto de medios de pago (`:224-232`) borra el medio elegido.
4. No se muestra ningún aviso: el comprador solo ve el error de precios.

**También pasa al entrar**, no solo tras el error: al montar se sincronizan los precios una vez (`:192-194`), así que las sucursales se buscan dos veces. Si el comprador elige algo antes de que vuelva la segunda respuesta, se le pisa.

*En simple:* el comprador elige "envío a domicilio en la sucursal Centro", le sale "los precios cambiaron", y sin decirle nada el checkout queda en "retiro en la sucursal Norte" sin medio de pago.

---

## Cambio

### 1. Buscar las sucursales solo cuando cambia lo que importa

Las sucursales disponibles dependen de qué variantes y cuántas hay en el carrito, no del precio.

- Armar una clave `variantId:quantity` ordenada (como ya se hace con `cartVariantIdsKey`) y usarla como dependencia del efecto, leyendo los items desde `itemsRef`.
- Así un cambio de precio no vuelve a buscar sucursales. Un cambio de cantidad sí (el stock por sucursal puede cambiar).

### 2. Respetar la elección del comprador cuando se vuelve a buscar

Sacar la elección a una función pura, `resolveCheckoutBranchSelection(branches, current)` en `features/storefront/utils/`:

- Si la sucursal elegida sigue habilitada → se queda. Si su tipo de entrega sigue ofrecido → se queda; si no, el primero que ofrezca.
- Si no había nada elegido (primera carga) → la primera habilitada y su primer tipo, como hoy.
- Si la elegida ya no está habilitada (por ejemplo, ya no tiene stock) → la primera habilitada.
- Devuelve `{ branchId, fulfillmentType, changed }`, donde `changed` es `true` solo si había una elección y hubo que cambiarla.

El efecto lee la elección actual desde un ref (para no depender de ella) y aplica el resultado.

### 3. Avisar si hubo que cambiarla

Si `changed` es `true`, mostrar un aviso en la tarjeta de sucursal: "La sucursal o el tipo de entrega que elegiste ya no está disponible para tu carrito. Revisá tu elección." Se borra cuando el comprador elige otra cosa.

- Clave nueva `storefront.checkout.branch.selectionChanged` en `messages/es.json` y `messages/en.json`.

### 4. No crear un carrito nuevo si los precios no cambiaron

En `syncItemPrices`, devolver el mismo item si precio, precio de lista, nombre de promo y `saleEventIds` son iguales, y no actualizar el estado si ningún item cambió. Evita renders y guardados en localStorage inútiles. Con el punto 1 ya no es necesario para M27, pero cierra la causa.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/storefront/components/checkout-form.tsx` | Clave del efecto, ref con la elección actual, aplicar `resolveCheckoutBranchSelection`, aviso |
| `features/storefront/utils/resolve-checkout-branch-selection.ts` (nuevo) | Función pura del punto 2 |
| `features/storefront/components/checkout-branch-section.tsx` | Prop opcional para el aviso |
| `features/storefront/hooks/use-cart-storage.ts` | `syncItemPrices` sin cambios inútiles |
| `messages/es.json`, `messages/en.json` | `storefront.checkout.branch.selectionChanged` |

## Tests

`__tests__/features/storefront/resolve-checkout-branch-selection.test.ts`:

- Primera carga → primera habilitada, primer tipo, `changed: false`.
- Elección sigue válida → no cambia, `changed: false`.
- Sucursal sigue, pero ya no ofrece el tipo elegido → mismo branch, otro tipo, `changed: true`.
- Sucursal elegida ahora deshabilitada → primera habilitada, `changed: true`.
- Ninguna habilitada → `null`, sin romper.

Y `__tests__/features/storefront/apply-cart-price-sync.test.ts`: sin cambios de precio devuelve el mismo array; solo se reemplazan los items que cambiaron.

## QA manual

1. Entrar al checkout con un producto con promo, elegir **envío** en una sucursal que **no** sea la primera, completar dirección y elegir medio de pago.
2. En otra pestaña, cambiar el precio o terminar la promo del producto.
3. Confirmar el pedido → sale "los precios cambiaron". La sucursal, el envío, la dirección y el medio de pago siguen elegidos; el resumen muestra el precio nuevo.
4. Volver a confirmar → el pedido se crea con lo elegido.
5. Bajar a cero el stock de esa sucursal y cambiar la cantidad en el carrito → el checkout cambia de sucursal **y muestra el aviso**.

## Fuera de alcance

- Volver a buscar sucursales cuando el pedido se rechaza por falta de stock (hoy solo se refrescan precios). Sería otro punto si hace falta.
- El estado `branchId` / `fulfillmentType` que guarda el carrito (`setBranch`, `setFulfillmentType`) no lo usa el checkout; no se toca.
