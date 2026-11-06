# Bajo (Órdenes y stock): cancelar no repone si después se apagó el control de stock

**Estado: plan (2026-11-05), sin implementar. Falta una decisión (ver "Decisión a confirmar").**

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"Si se apaga el control de stock después de vender, cancelar no repone."* Verificado el 2026-10-31.

Docs relacionados: `docs/inventory-cancel-refund.md` (el tope "descontado − ya repuesto", hallazgos 1, 2 y 4) y `docs/inventory-stock-write.md` (qué hace el formulario del producto con el stock al pasar a "ilimitado").

> **Para quien implemente:** antes de tocar nada, volvé a leer `restock-order-inventory.data.ts` y la parte de `update-full-product.data.ts` que pasa una variante a ilimitado. Otra sesión puede haberlos cambiado desde el 2026-11-05.

---

## El problema, en simple

Una venta descuenta stock (queda un movimiento `SALE_DEDUCT` por línea). Si se cancela o se devuelve, `restockOrderInventoryData` repone lo que salió. Pero antes de reponer pregunta si la variante **hoy** controla stock, y si no, la saltea:

```ts
if (!variant || !isStockTracked({ productTrackInventory: ..., variantTrackInventory: ... })) return []
```

Entonces, si entre la venta y la cancelación alguien pasó el producto o la variante a "stock ilimitado", esas unidades no vuelven. Lo que pasa después depende de **dónde** se apagó el control, porque el formulario del producto trata distinto los dos casos:

| Dónde se apagó | Qué hace el formulario con el stock | Qué pasa hoy al cancelar | ¿Es un problema? |
|---|---|---|---|
| **En el producto** (`product.trackInventory = false`) | Nada: las filas de `VariantInventory` quedan con sus números, "dormidas". Al volver a prender el control, reaparecen tal cual | No repone. Las filas dormidas quedan cortas por lo que se canceló | **Sí.** Al prender el control de nuevo, el stock muestra N unidades menos de las que hay |
| **En la variante** (`variant.trackInventory = false`) | Borra las filas de la variante, con un `MANUAL_ADJUSTMENT` por sucursal (motivo `UNLIMITED_STOCK`) que lleva el stock a 0. Al volver a prender el control, se carga el stock inicial de nuevo (`create-initial`) | No repone, y no hay filas | **No.** El dueño ya dio de baja ese stock a propósito; al prender el control lo vuelve a cargar |

Esto vale igual para las **devoluciones** (`RETURN_RESTOCK`): usan la misma función.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hay hoy | ¿Sigue? |
|---|---|---|
| `restock-order-inventory.data.ts:105` saltea la variante | Igual, en `:106` | Sí |
| — | **Además:** la venta en sí sí controla al momento de vender (`deduct-order-stock.data.ts:116`), así que el `SALE_DEDUCT` existe y el tope "descontado − repuesto" ya sabe cuánto reponer | — |

### Todos los caminos revisados

- **Quién llama a `restockOrderInventoryData`:** cancelar (`cancel-order.service.ts`), la devolución manual (`create-order-refund.service.ts`), asignar productos a una devolución (`assign-order-refund-items.service.ts`) y la devolución por Mercado Pago (`process-mp-refund.service.ts`). Todas pasan por la misma regla, así que un solo cambio las cubre.
- **Si una fila no existe:** la función ya la recrea en 0 antes de sumar (`createMany ... skipDuplicates`). Con el producto apagado las filas suelen estar, pero si una sucursal no tiene, se crea.
- **Productos con vencimiento:** no se pueden pasar a ilimitado mientras tengan unidades o lotes (M14, `hasUnitsInStockOrLots`). Si llegan a reponer, `restockBatchInventory` solo vuelve a los lotes que existen en esa sucursal. No cambia.
- **Lo que se ve mientras el control está apagado:** nada. Disponibilidad, POS y tienda usan `isStockTracked` y muestran "ilimitado". Las filas dormidas no se leen hasta prender el control.
- **Volver a prender el control en la variante:** `resolveVariantStockWrite` devuelve `create-initial` solo si la variante **no tiene filas**. Si se repusiera igual con la variante apagada (opción A), se crearía una fila con N unidades y el stock inicial que tipee el dueño **se ignoraría** (`keep`). Es la razón para no reponer en ese caso.
- **El tope de reposición:** cuando se saltea, no se escribe movimiento, así que lo saltado sigue contando como "por reponer". Si después se prende el control y hay **otra** devolución de esa línea, repondría también lo saltado antes. Es un caso de borde muy raro (cancelar ya cierra la venta). Se acepta y se anota en "Fuera de alcance".

## Decisión a confirmar

- **A. Reponer siempre según lo que se descontó**, esté prendido o no el control. Es una línea menos de código, pero en el caso "variante apagada" crea una fila de stock escondida, y al volver a prender el control el stock inicial que tipee el dueño no se carga.
- **B (recomendada). Reponer según dónde se apagó:**
  - producto apagado y variante prendida → **sí** repone, en las filas dormidas, para que estén bien al volver a prender el control;
  - variante apagada → **no** repone, como hoy, porque su stock se dio de baja a propósito y se vuelve a cargar al prenderlo.
- **C. Dejarlo como está** y solo documentarlo.

## Cambio (con B)

1. **`features/sales/data/restock-order-inventory.data.ts`:**
   - El filtro pasa de `isStockTracked(...)` a `variant.trackInventory`. Lo que decide es la variante; el producto apagado ya no corta.
   - Un comentario explica los dos casos y por qué (filas dormidas vs. filas borradas con ajuste).
   - El JSDoc de la función suma esta regla.
2. **`docs/inventory-cancel-refund.md`:** el paso 4 ("Descarta items... cuyo producto tenga `trackInventory=false`") se actualiza con la regla nueva.

No hay mensajes, ni traducciones, ni migración. La pantalla de cancelar y devolver no cambia.

### Tests

Nuevo `__tests__/features/sales/restock-untracked.integration.test.ts`, contra la base de dev con el patrón de `cancel-order-deposit.integration.test.ts`: dueño y tienda propios, venta en efectivo con stock controlado (10 unidades, vender 3).

- **Producto apagado después de vender:** cancelar con `RESTOCK_ALL` → la fila vuelve a 10 y hay un `CANCEL_RESTOCK` de 3. Prender el control de nuevo → el stock es 10.
- **Variante apagada después de vender** (filas borradas como lo hace el formulario): cancelar → no se crea ninguna fila y no hay `CANCEL_RESTOCK`.
- **Devolución con el producto apagado:** `createOrderRefundService` con una unidad → la fila sube 1.
- **Control prendido (sin cambios):** cancelar repone como antes.

`features/sales/__tests__/restock-order-inventory.test.ts` usa `vitest` y un `tx` falso viejo (le faltan `createMany` y `branch.findMany`), así que hoy no corre en bun. No se toca: se prueba en la base.

**Tests existentes que tienen que seguir pasando:** `cancel-order-deposit`, `pickup-branch-stock` (salvo la falla previa "cancelling puts the units back at the pickup branch", anotada en `sales-bajo-activity-log-firelog.md`), `unpaid-handover`, `mp-partial-refunds` y `reserved-units`.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar".
- **`sales-full-audit-2026-10-28.md`:** la línea del bajo pasa a ✅ **Hecho (fecha)** con link. El tablero de Bajos pasa de `10 | 1 | 16` a `11 | 1 | 15`, "Qué queda" baja a 15 y el punto 8 suma este bajo a "Ya hechos".
- **`pos-manual-test-plan.md`:** una sección corta:
  - vender 3 de un producto con stock 10;
  - pasar el producto a "stock ilimitado";
  - cancelar la venta reponiendo stock;
  - volver a prender el control → el stock es 10.
  
  Y el caso de la variante: apagarla, cancelar, prenderla cargando un stock inicial → queda el stock que se cargó.

## Fuera de alcance

- La devolución posterior que repone lo saltado antes (ver "El tope de reposición").
- Avisar en el diálogo de cancelar que una línea no va a reponer porque la variante es ilimitada. Hoy el diálogo no lo dice, ni antes ni después de este cambio.
