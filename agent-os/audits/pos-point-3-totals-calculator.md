# Punto 3 — Calculadora única de totales

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **implementado (2026-10-25)**.

## Resultado

- **Tests:** `bun test` antes daba 1005 pass / 393 fail / 123 errors (fin del punto 2). Ahora da **1026 pass / 393 fail / 123 errors**, sin fallas nuevas. Los 21 tests nuevos están en `__tests__/features/sales/compute-order-totals.test.ts`.
- **Test viejo de envío de la tienda online** (`features/storefront/__tests__/shipping-computation.test.ts`): está escrito en Vitest (`vi.mock`) y con Bun ya no corría. Sus 4 casos (retiro, tarifa sin umbral, umbral alcanzado, sucursal antes que tienda) quedan cubiertos por los tests nuevos de `computeShippingTotal`.
- **`tsc --noEmit`:** 0 errores.
- **eslint de los archivos tocados:** sin errores nuevos. Los 2 de orden de imports en `pos-checkout-form-content.tsx` y `get-user-pos-stores.service.ts` ya estaban en la versión anterior.
- **Hecho:**
  - la calculadora `features/sales/utils/compute-order-totals.ts`, con `computeOrderTotals` y `computeShippingTotal`;
  - sus tipos en `features/sales/types/order-totals.types.ts`;
  - el envío de la tienda online delega en la regla compartida, sin cambio de comportamiento;
  - la opción "Redondear totales" sale de la configuración, la pantalla, los tipos, los datos y las traducciones;
  - se borró `calculate-rounded-total.ts`.
- **Queda para el punto 5:** `calculate-shipping-cost.ts`, que todavía usa la pantalla del POS.

## Objetivo

Una sola función que, con los productos del carrito y la configuración de la tienda y la sucursal, calcula **todos** los montos de una venta: subtotal, descuento, impuesto, envío, total y si alcanza el mínimo de compra. La usan la pantalla y el servidor, del POS y de la tienda online, así siempre dan el mismo número.

**Alcance:** este punto crea la calculadora y saca la opción de redondeo. Quién la usa:
- **ya en este punto:** solo el cálculo de envío de la tienda online, porque es la misma lógica y no cambia nada;
- **punto 4:** el servidor del POS;
- **punto 5:** la pantalla del POS;
- **punto 6:** la tienda online.

---

## Qué encontré

### Hoy hay 3 fórmulas de envío y 2 de mínimo
| Qué | Dónde | Cómo |
|---|---|---|
| Envío del POS | `features/sales/utils/calculate-shipping-cost.ts` | Solo la tarifa **de la tienda**. Usa el umbral de envío gratis de la tienda. Se evalúa sobre la suma de precios normales, sin descuento |
| Envío de la tienda online | `computeShippingTotal` en `features/storefront/orders/data/create-storefront-order.data.ts:29` | **Sucursal primero, después tienda.** El umbral se evalúa sobre el subtotal con descuento |
| Mínimo de compra (POS, footer) | `pos-checkout-footer.tsx:38` | Compara contra el **total con impuesto y envío** |
| Mínimo de compra (POS, cobro) | `pos-checkout-form-content.tsx:190` | Compara contra **productos + envío, sin impuesto** |
| Mínimo de compra (tienda online) | — | **No existe** |

### Impuesto
- `store.taxRate`, de 0 a 100. Hoy se suma sobre los productos, nunca sobre el envío. El texto de configuración dice "aplicado sobre el subtotal".
- La pantalla lo calcula sobre los precios normales y el servidor sobre los precios con descuento. Lo arreglan los puntos 4 y 5; la calculadora ya lo hace bien.

### Redondeo de totales
- Opción "Redondear totales" en **Configuración → POS → Pantalla** (`pos-display-card.tsx:91-102`), guardada en `StorePosSettings.roundTotals`.
- Se usa en dos lugares de la pantalla: el footer y el cobro (`calculate-rounded-total.ts`). El servidor nunca la usó.
- Archivos que la leen o escriben:
  - **tipos:** `pos-settings.types.ts` (3 tipos), `sales/types/pos.types.ts`;
  - **datos:** `get-pos-display-settings.data.ts`, `get-pos-settings.data.ts`, `update-pos-display-settings.data.ts`, `upsert-pos-settings.data.ts`, `find-user-pos-stores.data.ts`;
  - **servicio y constantes:** `get-user-pos-stores.service.ts`, `pos-settings.constants.ts`;
  - **pantalla:** la tarjeta, su skeleton y 2 textos en es/en.

### De paso
- `upsertPosSettingsData` y `updateStorePosSettingsAction` no las llama nadie. Quedan para la limpieza de código del compañero.
- La configuración del POS tiene 4 opciones que guardan datos pero **no hacen nada**: "permitir cambiar precio", "productos sin catálogo", "descuentos del cajero" y "descuento máximo". Coincide con el botón "Descuento" del POS, que tampoco funciona. Va a pendientes, no entra acá.

---

## Qué se hace

### A. La calculadora
Archivo nuevo: `features/sales/utils/compute-order-totals.ts`. Es una función pura, sin acceso a la DB, que se puede usar en la pantalla y en el servidor.

```
computeOrderTotals({
  lines: [{ key, listPrice, effectivePrice, quantity }],
  taxRate,                          // % de la tienda
  shipping: {
    fulfillmentType,                // PICKUP | DELIVERY | DIGITAL
    branchFlatRate, branchFreeAbove,
    storeFlatRate,  storeFreeAbove,
  },
  minimumOrderAmount,               // null = sin mínimo
})
→ {
  lines: [{ key, listPrice, effectivePrice, quantity, lineGross, lineDiscount, lineNet }],
  subtotal,        // Σ precio normal × cantidad (antes de descuentos)
  discountTotal,   // Σ (normal − final) × cantidad
  netSubtotal,     // subtotal − descuento = lo que valen los productos
  taxTotal,        // netSubtotal × tasa, redondeado al centavo
  shippingTotal,
  total,           // netSubtotal + taxTotal + shippingTotal, exacto
  belowMinimum,    // true si no llega al mínimo
}
```

**Reglas:**
1. **Todo en centavos enteros** por dentro, así nunca aparece un $0,01 de diferencia entre la pantalla y el servidor. Entra y sale en pesos.
2. **Precio por unidad:** ya viene redondeado al centavo por la regla del punto 2. Si viene con más decimales (por ejemplo, de un producto sin catálogo), se redondea al centavo.
3. **Impuesto:** sobre `netSubtotal` (lo que se cobra por los productos), **no sobre el envío**. Se redondea al centavo. No hay redondeo de totales.
4. **Envío** (la misma regla en el POS y en la tienda online):
   - solo si es DELIVERY;
   - tarifa: primero la de la sucursal, si no la de la tienda, si no $0;
   - umbral de envío gratis: primero el de la sucursal, si no el de la tienda;
   - es gratis si `netSubtotal ≥ umbral`.
5. **Mínimo de compra:** se compara contra `netSubtotal` (ver la pregunta 1). Que no se llegue al mínimo **no bloquea la cuenta**: la calculadora solo lo informa, y quien la usa decide qué hacer.
6. Cuidados: con cantidad 0 la línea no suma; las cantidades negativas y los precios negativos dan error (programación defensiva, no deberían llegar nunca).

### B. Envío de la tienda online usa la misma regla
`computeShippingTotal` de `create-storefront-order.data.ts` pasa a llamar a la regla de envío de la calculadora, exportada como `computeShippingTotal` desde `features/sales/utils/compute-order-totals.ts`. El comportamiento de la tienda online **no cambia**: hoy ya hace sucursal → tienda sobre el subtotal con descuento. El test que ya existe (`features/storefront/__tests__/shipping-computation.test.ts`) tiene que seguir pasando igual.

`features/sales/utils/calculate-shipping-cost.ts` (la fórmula del POS) **se deja hasta el punto 5**, porque todavía la usan la pantalla del POS y el footer. En el punto 5 se borra.

### C. Sacar la opción de redondeo
- **Configuración del POS:** se saca el interruptor "Redondear totales" de la tarjeta y del skeleton.
- **Footer y cobro del POS:** dejan de redondear (`calculate-rounded-total.ts` se borra).
- **Tipos, datos, servicio y constantes:** se saca el campo de la lista de archivos de arriba. Las consultas que lo pedían por nombre dejan de pedirlo, y los guardados dejan de escribirlo.
- **i18n:** se borra `display.roundTotals` (label y description) en es y en.
- **DB:** la columna `round_totals` queda (sin tocar la DB), pero nadie la lee.

> Efecto inmediato: si alguna tienda tenía "Redondear totales" prendido, el POS deja de redondear. Ejemplo: muestra $1.234,57 en lugar de $1.235. Es lo que decidimos.

### D. Tests (antes que el código)
`__tests__/features/sales/compute-order-totals.test.ts`:
- **básicos:** sin productos (todo en 0); un producto sin descuento; uno con campaña (subtotal, descuento y neto correctos);
- **centavos:** 3 × $33,33 = $99,99 exacto; impuesto 21% sobre $99,99 = $21,00 (20,9979 redondeado);
- **impuesto:** sobre el neto y no sobre el envío;
- **envío:**
  - retiro sin envío;
  - entrega con tarifa de sucursal;
  - sin tarifa de sucursal, usa la de la tienda;
  - sin ninguna, $0;
  - umbral de sucursal vs. tienda;
  - gratis justo en el umbral;
  - el umbral se evalúa después del descuento;
- **mínimo:** debajo, justo y sin mínimo;
- **errores:** cantidad negativa o precio negativo.

El test existente de envío de la tienda online, sin cambios. Antes de empezar corro la suite completa: la última corrida dio 1005 / 393 / 123, y no tiene que haber fallas nuevas.

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sales/utils/compute-order-totals.ts` | **nuevo**: calculadora y regla de envío |
| `features/sales/types/order-totals.types.ts` | **nuevo**: tipos de entrada y salida (la regla de lint pide tipos en `types/`) |
| `features/storefront/orders/data/create-storefront-order.data.ts` | `computeShippingTotal` delega en la calculadora |
| `features/sales/utils/calculate-rounded-total.ts` | **borrar** |
| `features/sales/components/pos-checkout-footer.tsx`, `checkout-form/pos-checkout-form-content.tsx` | sin redondeo |
| `features/stores/components/settings/pos/pos-display-card.tsx`, `pos-display-skeleton.tsx` | sin el interruptor |
| `features/stores/constants/pos-settings.constants.ts`, `types/pos-settings.types.ts`, `data/*pos*settings*.data.ts`, `data/find-user-pos-stores.data.ts`, `services/get-user-pos-stores.service.ts`, `features/sales/types/pos.types.ts` | sin `roundTotals` |
| `messages/es.json`, `messages/en.json` | sin `display.roundTotals` |
| `__tests__/features/sales/compute-order-totals.test.ts` | **nuevo** |

No se toca la DB.

## Cómo lo probás
1. Configuración → POS → Pantalla: ya no aparece "Redondear totales".
2. En el POS, con un producto de precio con centavos (por ejemplo $333,33 con una campaña del 15%), el total muestra los centavos exactos y no se redondea.
3. La tienda online calcula el envío igual que antes.

El resto de lo que hace la calculadora se va a ver en los puntos 4, 5 y 6.

---

## Decisiones (2026-10-25)

1. **Mínimo de compra:** se mide sobre los productos con descuento (`netSubtotal`), sin impuesto ni envío.
2. **Impuesto:** solo sobre los productos. El envío se suma aparte.
3. **Envío gratis:** el umbral se compara con lo que valen los productos después del descuento.

Estas reglas quedan en la calculadora desde este punto. La pantalla del POS sigue con sus cálculos actuales y las adopta en el punto 5; la tienda online, en el punto 6.

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Sobre qué monto se mide el mínimo de compra?**
- **Contexto:** hoy el POS lo mide distinto en dos lugares. El resumen de abajo del carrito lo compara contra el total con impuesto y envío; el cobro, contra productos + envío. La tienda online no lo controla.
- **Ejemplo:** mínimo $5.000, productos por $4.500, envío $800 y 21% de impuesto.
  - Contra **productos con descuento**: $4.500, **no llega**.
  - Contra el **total**: $4.500 + $945 + $800 = $6.245, **llega**.
- **Propuesta:** medirlo contra **lo que valen los productos, después de descuentos y sin impuesto ni envío**. Es lo más común ("pedido mínimo de $5.000 en productos") y evita que alguien alcance el mínimo solo por pagar envío.
- ¿Ok?

**2. ¿El impuesto se cobra también sobre el envío?**
- **Contexto:** hoy no (el texto de la configuración dice "sobre el subtotal").
- **Propuesta:** dejarlo así: el impuesto va sobre los productos y el envío se suma aparte.
- ¿Ok?

**3. ¿El envío gratis se mide antes o después del descuento?**
- **Contexto:** por ejemplo, envío gratis desde $10.000 y productos por $11.000 con $2.000 de descuento por una campaña.
  - Después del descuento: $9.000, **paga envío**. Es lo que hace hoy la tienda online.
  - Antes del descuento: $11.000, **envío gratis**. Es lo que hace hoy el POS.
- **Propuesta:** **después del descuento** (lo que el cliente realmente paga en productos), igual que la tienda online.
- ¿Ok?
