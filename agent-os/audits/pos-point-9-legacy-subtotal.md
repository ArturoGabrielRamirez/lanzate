# Punto 9 — Corregir el subtotal de las ventas viejas

Guía general: `agent-os/audits/pos-money-integrity-plan.md` · Estado: **descartado (2026-10-26)**: la app todavía no está en producción y las órdenes afectadas son de prueba. Queda como referencia por si apareciera data real con el formato viejo.

## Objetivo

Que las órdenes grabadas **antes** de los puntos 4 (POS) y 6 (tienda online) muestren una cuenta que cierre en el ticket, el detalle y el seguimiento:

`Subtotal − Descuento + Impuesto + Envío = Total`

**No se toca** lo que se cobró: `total`, `paidTotal`, los pagos, el estado de pago, el stock ni los renglones. Solo cambian los campos que se muestran. Lo decidiste al armar la guía: *"se corrige solo el subtotal (`subtotal + descuento`), con una migración de datos. El total y lo cobrado no se tocan"*.

---

## Qué se grababa mal (revisado en el código viejo)

| Canal | Hasta | `subtotal` | `discountTotal` | `taxTotal` | `shippingTotal` | `total` | Renglones |
|---|---|---|---|---|---|---|---|
| **POS** | punto 4 (`1889c6d5f`, 2026-10-25) | **neto** (ya con descuento) | bien | **no se grababa (0)**, aunque estaba sumado en el total | **no se grababa (0)**, aunque estaba sumado en el total | bien | bien |
| **Tienda online** | punto 6 (`8dd66da7f`, 2026-10-26) | **neto** (ya con descuento) | bien | no había impuesto | bien | bien | bien |

Los renglones (`order_items`) ya estaban bien en los dos canales: `unitPrice` = precio normal, `price` = precio final, `lineDiscount` = la diferencia y `lineTotal` = el neto. Así que la suma de los renglones permite saber con certeza cuál era el subtotal bruto.

**Dos problemas distintos:**
1. **Subtotal neto con descuento** (los dos canales). El ticket muestra "Subtotal $1.350 − Descuento $150 = $1.200", pero el total es $1.350. **Se arregla con certeza:** `subtotal = subtotal + descuento`, que es la suma de los precios normales.
2. **Impuesto y envío sin grabar** (solo el POS viejo). Ejemplo: una venta de $1.000 con 21% de IVA tiene total $1.210, pero se grabó impuesto $0 y envío $0, así que el ticket muestra "Subtotal $1.000 · Total $1.210" y no se ve de dónde salen los $210. **No se puede arreglar con certeza:** se sabe cuánto falta, pero no siempre qué parte fue impuesto y qué parte envío. Ver la pregunta 1.

**Quién usa `subtotal`:** solo las pantallas (ticket, detalle, seguimiento y `buildReceiptLines`). No hay reportes, métricas ni facturación que lo sumen (`features/billing` usa su propia tabla `invoices`). Cambiarlo no mueve ningún número de ventas.

## Cuántas hay (base de desarrollo, 2026-10-26)

| Canal | Estado | Cantidad | Fechas |
|---|---|---|---|
| POS | bien (sin descuento, impuesto ni envío) | 29 | 22/08 – 20/10 |
| Tienda online | bien (sin descuento) | 7 | 29/09 |
| Tienda online | **subtotal neto, a corregir** | **3** (ventas #2, #3 y #4: $1.500 − $150) | 21/10 |
| Cualquiera | impuesto o envío sin grabar | **0** | — |

En **producción** no lo sé. Las consultas de abajo ("Consultas para medir producción") te dicen cuántas hay de cada tipo antes de desplegar.

---

## Qué se hace

### A. Migración de solo datos (Prisma)
Archivo nuevo `prisma/migrations/2026102x_fix_legacy_order_subtotal/migration.sql`, sin cambios de esquema. Corre sola con `prisma migrate deploy`, en desarrollo y en producción, igual que `backfill_attribute_definitions`.

**Paso 1 — subtotal (con certeza).** Se corrige una orden solo si **todo** coincide con el formato viejo:
- `discount_total > 0`;
- `subtotal` = Σ `line_total` (es decir, está neto);
- `discount_total` = Σ `line_discount`;
- `subtotal + discount_total` = Σ `unit_price × quantity`. Ese es el bruto, y queda confirmado por los renglones.

```sql
UPDATE orders o
SET subtotal = o.subtotal + o.discount_total
FROM (
  SELECT order_id,
         SUM(line_total) AS net,
         SUM(line_discount) AS disc,
         SUM(unit_price * quantity) AS gross
  FROM order_items GROUP BY order_id
) i
WHERE i.order_id = o.id
  AND o.discount_total > 0
  AND o.subtotal = i.net
  AND o.discount_total = i.disc
  AND o.subtotal + o.discount_total = i.gross;
```

- **Se puede correr dos veces sin problema:** después de corregirla, el subtotal ya no es igual al neto, así que la orden no vuelve a entrar.
- **No toca `updated_at`**, para que las órdenes viejas no aparezcan como "modificadas hoy".
- Las órdenes con descuento que **no** cumplen las cuatro condiciones (datos raros) **no se tocan**. Las lista la consulta de control.

**Paso 2 — impuesto y envío del POS viejo:** según la pregunta 1.

### B. Test de la migración (antes que la migración)
`__tests__/features/sales/legacy-order-subtotal-migration.test.ts`, de integración contra la base de desarrollo, igual que los de los puntos 4 y 6. Arma órdenes con el formato viejo, ejecuta el SQL del archivo (`prisma.$executeRawUnsafe` con el contenido de `migration.sql`, filtrado a las órdenes del test) y verifica:
- **tienda online vieja**, $1.500 − $150: el subtotal pasa a $1.500 y la cuenta cierra;
- **POS viejo con descuento:** lo mismo;
- **orden nueva** (ya bruta): no cambia;
- **orden sin descuento:** no cambia;
- **orden rara** (el descuento no coincide con los renglones): no cambia;
- **se corre dos veces:** el mismo resultado;
- **`total`, `paid_total`, `payment_status` y `updated_at`:** no cambian;
- según la pregunta 1, los casos de impuesto y envío.

Para que el test no toque las órdenes reales de desarrollo, el SQL del test se ejecuta con un `AND o.id = ANY($ids)` que solo agrega el test. La migración real corre sobre todas.

### C. Nada de código de pantallas
El ticket, el detalle y el seguimiento ya muestran lo grabado (punto 7). Al corregir los datos, `buildReceiptLines` deja de marcar estas órdenes como `isConsistent: false`.

### D. Pasos para aplicarla
1. `bunx prisma migrate dev --create-only --name fix_legacy_order_subtotal`, que genera la carpeta vacía, y pegar el SQL.
2. `bunx prisma migrate dev` para aplicarla en desarrollo. **Si da error o drift, freno y te pregunto.** La base de desarrollo es compartida y puede tener migraciones de otras sesiones.
3. Correr las consultas de control: tienen que dar 0 órdenes con el subtotal neto.

---

## Consultas para medir producción (solo lectura, correlas antes de desplegar)

**1. Cuántas se corrigen con certeza (paso 1):**
```sql
SELECT o.channel, COUNT(*), MIN(o.created_at), MAX(o.created_at)
FROM orders o
JOIN (SELECT order_id, SUM(line_total) net, SUM(line_discount) disc, SUM(unit_price*quantity) gross
      FROM order_items GROUP BY order_id) i ON i.order_id = o.id
WHERE o.discount_total > 0 AND o.subtotal = i.net AND o.discount_total = i.disc
  AND o.subtotal + o.discount_total = i.gross
GROUP BY o.channel;
```

**2. Cuántas no cierran por impuesto o envío sin grabar (pregunta 1):**
```sql
SELECT o.channel, COUNT(*),
       SUM(o.total - (o.subtotal - o.discount_total)) AS diferencia_total
FROM orders o
WHERE o.tax_total = 0 AND o.shipping_total = 0
  AND o.total <> o.subtotal - o.discount_total   -- antes de corregir el subtotal
  AND o.total <> o.subtotal                       -- después de corregirlo
GROUP BY o.channel;
```

**3. Control, después de la migración: las que siguen sin cerrar (para mirar a mano).** Antes de la migración también lista las de la consulta 1.
```sql
SELECT o.id, o.channel, o.sale_number, o.subtotal, o.discount_total, o.tax_total, o.shipping_total, o.total
FROM orders o
JOIN (SELECT order_id, SUM(unit_price*quantity) gross FROM order_items GROUP BY order_id) i ON i.order_id = o.id
WHERE o.subtotal - o.discount_total + o.tax_total + o.shipping_total <> o.total
   OR (o.discount_total > 0 AND o.subtotal <> i.gross);
```

---

## Archivos

| Archivo | Cambio |
|---|---|
| `prisma/migrations/2026102x_fix_legacy_order_subtotal/migration.sql` | **nuevo**: solo `UPDATE`, sin cambios de esquema |
| `__tests__/features/sales/legacy-order-subtotal-migration.test.ts` | **nuevo** |
| `agent-os/audits/pos-manual-test-plan.md` | escenarios del punto 9 |
| `agent-os/audits/pos-money-integrity-plan.md` | ✅ al terminar |

No se toca código de la app.

## Pruebas manuales (se suman a `pos-manual-test-plan.md`)
1. **Ventas #2, #3 y #4 de la tienda online** (desarrollo): el ticket, el detalle y el seguimiento muestran Subtotal $1.500, Descuento −$150 y Total $1.350, y la cuenta cierra.
2. **Lo cobrado no cambia:** en esas órdenes, los pagos, el estado de pago y "Pagado" son los mismos que antes.
3. **Una venta nueva** (hecha después del punto 6): se ve igual que antes.
4. **La prueba 7.10** del punto 7 ("orden vieja"): ahora cierra.

---

## Preguntas

**1. Ventas viejas del POS con impuesto o envío que no se grabaron.**
- **Contexto:** antes del punto 4, el POS sumaba el impuesto y el envío al total, pero no los guardaba aparte. Ejemplo: una venta de $1.000 con IVA 21% tiene total $1.210, impuesto grabado $0 y envío grabado $0. El ticket muestra "Subtotal $1.000 · Total $1.210" y no se entiende de dónde salen los $210. En desarrollo **no hay ninguna**; en producción no sé (la consulta 2 te lo dice).
- **Opciones:**
  - **(a) Completar solo cuando es seguro.** Si la diferencia es exactamente el impuesto de la tienda (neto × tasa actual, al centavo) se graba como impuesto; si la tienda no cobra impuesto y la venta fue con envío, como envío. Si no coincide con nada, no se toca y aparece en la consulta 3. *Riesgo:* si la tienda cambió su tasa después, esa venta simplemente no se completa. No inventa nada.
  - **(b) No tocarlas.** Quedan con la cuenta sin cerrar en el ticket (no se rompe; muestra lo grabado).
  - **(c) Poner toda la diferencia como "impuesto"** sin verificar. Cierra siempre, pero puede decir "Impuesto $500" cuando en realidad fue envío.
- **Recomiendo (a)** si la consulta 2 en producción da más que unas pocas. Si da 0, la pregunta no importa y solo hago el paso 1.

**2. ¿Migración automática o script manual?**
- **Contexto:** la migración de Prisma se ejecuta sola al desplegar (`prisma migrate deploy`), una sola vez, y queda registrada. Un script lo ejecutás vos cuando quieras.
- **Recomiendo la migración**, como ya se hizo con `backfill_attribute_definitions`. Es una sola vez, queda en el historial y no te olvidás de correrla. Las consultas de arriba sirven para mirar producción antes.

**3. ¿Dejar rastro en el historial de cada orden?**
- **Contexto:** se puede agregar un evento "Nota" en cada orden corregida ("Subtotal corregido automáticamente: $1.350 → $1.500"). Se vería en el historial del detalle.
- **Recomiendo no hacerlo.** No cambia nada de lo cobrado, y llenaría el historial de notas técnicas que el dueño no necesita. El rastro queda en la migración, que dice exactamente qué criterio se usó.
