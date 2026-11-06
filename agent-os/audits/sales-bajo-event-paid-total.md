# Bajo (Órdenes y stock): los eventos de pago guardan `paidTotal: 0`

**Estado: implementado (2026-11-05).** Se siguió el plan tal cual, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"Algunos eventos guardan montos falsos (`paidTotal: 0`)"*, verificado el 2026-10-31.

No hay otro doc dedicado a este bajo.

> **Para quien implemente:** antes de tocar nada, volvé a leer los tres archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-05.

---

## El problema, en simple

Cada vez que se cobra, se anula un pago o se cambia el medio de pago, queda un evento en el historial de la venta (`OrderEvent`) con el estado "antes" y "después". Ese estado incluye cuánto había cobrado la venta (`paidTotal`). En tres lugares ese monto está escrito a mano como `0`, antes y después. El historial dice "cobrado: 0 → 0" aunque se hayan cobrado $600.

Hoy no se nota porque ninguna pantalla muestra ese número. Pero el dato guardado es falso. Cualquiera que lo use después (un reporte, una auditoría, soporte mirando la base) va a leer mal. Los eventos de pagos de Mercado Pago sí guardan el monto real, así que el mismo campo vale una cosa o la otra según de dónde vino el pago.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hay hoy | ¿Sigue? |
|---|---|---|
| `add-order-payment.data.ts:121-122` | Igual, `PAYMENT_UPDATED` con `paidTotal: 0` en `from` y `to` | Sí |
| `void-order-payment.data.ts:54-55` | Se movió a `:82-83` (el candado y el control de devoluciones de M4/M20 se agregaron antes). Mismo `paidTotal: 0` | Sí, en otra línea |
| `change-order-payment-method.service.ts:112-113` | Ahora `:113-114`, evento `PAYMENT_METHOD_CHANGED` | Sí |

**El patrón correcto ya existe** en `apply-mp-payment-to-order.service.ts:218-224` y `:326-332`: el "antes" sale de `order.paidTotal` leído al principio, y el "después" de un `findUniqueOrThrow({ select: { paidTotal: true } })` hecho después de `recalculateOrderPaymentStatus`.

### Todos los caminos revisados

- **Quién escribe estos eventos:** `grep "paidTotal"` en `features/` encuentra solo estos tres lugares con `0` fijo, más los dos de MP que ya están bien. `addOrderPaymentData` también se usa al crear la venta (`create-order-transaction.service.ts`, la seña o el pago inicial). Ahí el "antes" real es 0, porque la venta recién se crea, y el cambio lo deja igual.
- **Quién lee estos eventos:**
  - El historial del admin (`order-status-timeline.tsx`, `order-timeline.constants.tsx`) usa `paymentStatus` y `method`, nunca `paidTotal`.
  - La página de seguimiento del comprador (`buyer-order-events.ts`) copia solo `lifecycleStatus`, `paymentStatus`, `fulfillmentStatus`, `subStatus` y `method`. El monto no llega al comprador, ni antes ni después del cambio.
  - No hay reportes que lean el `from`/`to` de los eventos.
  - O sea: cambia el dato guardado, ninguna pantalla cambia.
- **De dónde sale el valor:** `recalculateOrderPaymentStatus` suma los pagos `CAPTURED` y guarda `paidTotal` en la orden, dentro de la misma transacción. Leerlo después de esa llamada da el valor recién calculado. El "antes" es el `paidTotal` de la orden al empezar, que siempre lo mantiene esa misma función.
- **Recargo:** `paidTotal` suma `amount`, sin el recargo (`surchargeAmount`). El evento guarda lo mismo que la orden, sin inventar otra cuenta.
- **Venta gratis (total 0):** `recalculateOrderPaymentStatus` deja `paidTotal` en 0. El evento dice 0 → 0, y eso es lo real.
- **Cambiar el medio de pago:** cancela una fila y crea otra por el mismo monto. El "antes" y el "después" quedan iguales (por ejemplo 600 → 600). Es correcto: el cambio no mueve plata.
- **Transacciones y candados:** las tres lecturas nuevas van dentro de la transacción que ya existe y después del candado de la orden (`lockOrderForUpdateData` / `FOR UPDATE`) donde lo hay. En `addOrderPaymentData` el candado lo toma quien la llama. No se agrega ninguna escritura.
- **Eventos viejos:** los que ya están guardados con 0 quedan como están. Reconstruirlos sumando pagos por fecha es posible, pero nadie lee ese campo y no lo pide este bajo.

## Cambio

1. **`features/sales/data/add-order-payment.data.ts`**
   - Sumar `paidTotal: true` al `select` de la orden del principio.
   - Si va a escribir el evento (`!skipEvent`), leer `paidTotal` de nuevo después de `maybeCompleteOrderLifecycle`.
   - Usar `order.paidTotal.toNumber()` y el valor nuevo en `from` y `to`.
2. **`features/sales/data/void-order-payment.data.ts`**: lo mismo. `paidTotal: true` en el `select` de la orden, y una lectura después de `recalculateOrderPaymentStatus`.
3. **`features/sales/services/change-order-payment-method.service.ts`**: lo mismo con `orderRecord`. `paidTotal: true` en su `select`, y una lectura después de `recalculateOrderPaymentStatus`.

No hay cambios de tipos (`paidTotal: number` ya está en los payloads), ni mensajes, ni traducciones, ni migración.

### Tests

En `__tests__/features/sales/void-payment-concurrency.integration.test.ts`, que ya crea ventas con seña y llama a `addOrderPaymentService` y `voidOrderPaymentService` contra la base de dev, sumar un `describe` con una venta de $1000 y seña de $600 en efectivo:

- **Cobrar el resto ($400):** el último `PAYMENT_UPDATED` dice `from.paidTotal = 600` y `to.paidTotal = 1000`.
- **Cambiar el medio de pago de la seña** (`changeOrderPaymentMethodService`, efectivo → tarjeta): `PAYMENT_METHOD_CHANGED` dice 600 → 600.
- **Anular la seña:** el último `PAYMENT_UPDATED` dice 600 → 0.
- **El evento de la seña al crear la venta:** 0 → 600. Prueba el camino de `create-order-transaction`.

**Tests existentes que tienen que seguir pasando:** `void-payment-concurrency`, `offline-replay`, `expired-handover-and-closed-branch`, `order-replay-alias-snapshot`, `reserved-units`, `order-activity-log-wiring`, `activity-log-gaps` y `order-status-timeline`.

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar" si hubo diferencias.
- **`sales-full-audit-2026-10-28.md`:**
  - La línea del bajo pasa de ⏳ a ✅ **Hecho (fecha)**, con el link a este doc y las líneas actualizadas.
  - "Tablero de estado": la fila de Bajos pasa de `8 | 1 | 18` a `9 | 1 | 17`.
  - "Qué queda: código": 17 bajos pendientes.
  - "Orden sugerido", punto 8: se suma a "Ya hechos".
- **`pos-manual-test-plan.md`:** no se agrega sección. Ninguna pantalla muestra el monto del evento, así que no hay nada que probar a mano. Se puede mirar en la base (`order_events`, columnas `from` y `to`) después de cobrar, anular o cambiar el medio de pago.

## Fuera de alcance

- Corregir los eventos viejos guardados con 0.
- Mostrar el monto cobrado en el historial del admin. Sería una mejora de pantalla, no lo que pide este bajo.

---

## Lo que cambió al implementar

- **Código:** como el plan. Los tres lugares leen `paidTotal` de la orden al empezar (dentro del `select` que ya existía) y lo vuelven a leer después de `recalculateOrderPaymentStatus`, en la misma transacción.
- **Tests nuevos** (`void-payment-concurrency.integration.test.ts`, describe "payment events keep the real amount charged"): seña y resto (0 → 600, 600 → 1000), cambio de medio de pago (600 → 600) y anular la seña (600 → 0). El primero cubre también el camino de crear la venta (`create-order-transaction`). Se sumaron tres casos y no cuatro: la seña al crear la venta queda probada dentro del primero.
- **Tests corridos que pasan:** `void-payment-concurrency` (15), `activity-log-gaps` (7), `order-activity-log-wiring` (4), `order-status-timeline` (6), `offline-replay` (12), `expired-handover-and-closed-branch` (6), `order-replay-alias-snapshot` (8) y `reserved-units` (10).
- **Nota:** `bun run test order-activity-log-wiring` se quedó colgado una vez, sin llegar a mostrar resultados. Corrido solo con `bun test` pasa (4 casos en 12 s). Ese archivo mockea todo y no pasa por ninguno de los tres lugares tocados.
- **Prueba manual:** no hay sección nueva en `pos-manual-test-plan.md` (ver "Documentación").
