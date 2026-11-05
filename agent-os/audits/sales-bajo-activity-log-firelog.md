# Bajo (Órdenes y stock): el registro de actividad que falla en segundo plano no se atrapa

**Estado: implementado (2026-11-05).** Se siguió el plan tal cual, salvo lo anotado al final ("Lo que cambió al implementar").

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Órdenes y stock". La línea dice: *"`try { void insertActivityLog() } catch`: el catch no atrapa el error asíncrono."* También lo nombra `pos-full-audit.md`, punto 8 ("BAJA — Capas").

No hay otro doc dedicado a este bajo.

> **Para quien implemente:** antes de tocar nada, volvé a leer los cuatro services y `features/global/utils/fire-log.ts`. Otra sesión puede haberlos cambiado desde el 2026-11-05.

---

## El problema, en simple

Después de agregar un pago, cancelar, cambiar el medio de pago o anular un pago, el servidor anota la acción en el registro de actividad "en segundo plano", sin esperar a que termine. El código lo hace así:

```ts
try {
  void insertActivityLog({ ... })
} catch (e) {
  console.error(...)
}
```

`insertActivityLog` es `async`. Si falla (por ejemplo, la base no responde), el error llega como una promesa rechazada **después** de que el `try` ya terminó, así que el `catch` nunca se ejecuta. El error queda como un rechazo sin manejar: no queda en ningún log con contexto y, según cómo esté configurado Node, puede tirar el proceso.

El arreglo ya existe y lo usa el resto de la app: `fireLog` (`features/global/utils/fire-log.ts`), que hace `insertActivityLog(params).catch(console.error)`.

## Auditoría contra el código

| Lo que dice la auditoría | Lo que hay hoy | ¿Sigue? |
|---|---|---|
| Quedan 4 lugares de ventas | Son **5 llamadas en 4 archivos**: `add-order-payment.service.ts:150-162`, `cancel-order.service.ts:189-201` (cancelar) y `:208-220` (devolución de la seña al cancelar, agregada con `sales-deposit-on-cancel.md`), `change-order-payment-method.service.ts:126-138`, `void-order-payment.service.ts:45-57` | Sí, con una llamada más |
| `create-pos-order.action.ts` ya usa `fireLog` | Correcto (M30) | — |
| `apply-mp-payment-to-order.service.ts` y `assign-order-refund-items.service.ts` ya usan `.catch()` | Correcto (`:354-362` y `:92-100`, con `.catch(() => {})`) | No es parte de este bajo |
| El ejemplo del JSDoc de `insert-activity-log.data.ts` muestra el patrón roto | Sigue igual (`:25-30`). Además, la línea "Errors propagate to the caller's try/catch" (`:15`) es engañosa para quien llama sin `await` | Sí |

### Todos los caminos revisados

- **Fuera de ventas:** `grep "void insertActivityLog"` en `features/` y `app/` encuentra solo estos 5 lugares, más los dos services de MP que ya tienen `.catch()` y los comentarios de `fire-log.ts` y `insert-activity-log.data.ts`. El resto de la app ya usa `fireLog`.
- **Comportamiento cuando todo anda bien:** no cambia. `fireLog` llama a la misma `insertActivityLog` con los mismos parámetros y tampoco espera a que termine. La respuesta al usuario sale igual de rápido y el registro queda igual.
- **Comportamiento cuando falla el registro:** antes, rechazo sin manejar. Ahora, `console.error('[Activity Log] Failed to insert log:', e)`. Se pierde el prefijo por service (`[cancelOrderService]`, etc.), pero `insertActivityLog` ya recibe `action`/`entityId`, y el mensaje de error de Prisma alcanza para diagnosticar. Es el mismo criterio que en el resto de la app.
- **Transacciones:** las 5 llamadas ya están después de que termina la transacción. Nada cambia de lugar.
- **Tests que mockean el registro:** `order-activity-log-wiring.test.ts`, `activity-log-gaps.test.ts` y `cancel-order-concurrency.test.ts` mockean el módulo `insert-activity-log.data`. `fireLog` importa `insertActivityLog` de ese mismo módulo, así que el mock la sigue interceptando. `createPosOrderAction`, que ya usa `fireLog`, pasa hoy en ese mismo archivo con ese mismo mock.

## Cambio

1. **`features/sales/services/add-order-payment.service.ts`**: reemplazar el `try { void insertActivityLog(...) } catch` por `fireLog({...})` con los mismos parámetros. Cambiar el import de `insertActivityLog` por `fireLog` de `@/features/global/utils/fire-log`.
2. **`features/sales/services/cancel-order.service.ts`**: lo mismo en las **dos** llamadas (`ORDER_CANCELLED` y `ORDER_REFUNDED` de la seña). Las condiciones `if (...)` que las rodean quedan igual.
3. **`features/sales/services/change-order-payment-method.service.ts`**: lo mismo. El `try/catch` de `snapshotPaymentAliasData` que está justo antes **no se toca**: ese sí tiene `await` y su `catch` funciona.
4. **`features/sales/services/void-order-payment.service.ts`**: lo mismo.
5. **`features/global/data/insert-activity-log.data.ts`**: en el JSDoc, cambiar el `@example` roto por uno que use `fireLog` para el caso "sin esperar" y `await insertActivityLog(...)` dentro de `try/catch` para el caso "esperando". Aclarar que la frase "Errors propagate to the caller's try/catch" vale solo si se usa `await`.

No hay mensajes nuevos, ni traducciones, ni migración.

### Tests

En `__tests__/features/sales/order-activity-log-wiring.test.ts`, agregar un caso: `insertActivityLog` rechaza (`mockInsertActivityLog.mockImplementationOnce(async () => { throw new Error('db down') })`), `cancelOrderService` igual resuelve con la orden, y no queda un rechazo sin manejar. Para chequear esto último: escuchar `process.on('unhandledRejection')` durante el test y esperar un tick. Es el lugar donde ya se prueba el cableado del registro en `cancelOrderService`, que es el service con dos llamadas.

Para los otros tres services no hace falta un caso por service: el comportamiento lo da `fireLog` y queda probado una vez.

**Tests existentes que tienen que seguir pasando:**
- `__tests__/features/sales/order-activity-log-wiring.test.ts`
- `__tests__/features/activity-log/activity-log-gaps.test.ts`
- `features/sales/__tests__/cancel-order-concurrency.test.ts`
- los tests de los cuatro services que existan en `__tests__/features/sales/` (se buscan al implementar)

## Documentación (al terminar)

- **Este doc:** `Estado` pasa a `implementado (fecha)`, más "Lo que cambió al implementar" si hubo diferencias.
- **`sales-full-audit-2026-10-28.md`:**
  - La línea del bajo pasa de ⏳ a ✅ **Hecho (fecha)**, con el link a este doc y la aclaración de que eran 5 llamadas, no 4.
  - "Tablero de estado": la fila de Bajos suma uno a ✅ y resta uno a ⏳.
  - "Qué queda: código": el conteo de bajos pendientes baja en uno.
  - "Orden sugerido", punto 8: se agrega a "Ya hechos".
- **`pos-full-audit.md`**, punto 8: nota corta de que la parte de `void insertActivityLog()` está resuelta, con link.
- **`pos-manual-test-plan.md`**: una sección nueva corta. No hay forma práctica de forzar la falla del registro a mano, así que la prueba manual es de no-regresión: después de agregar un pago que completa la venta, cancelar (con y sin devolución de seña), cambiar el medio de pago y anular un pago, el registro de actividad muestra la entrada correspondiente.

## Fuera de alcance

- Los dos services de MP que ya usan `.catch(() => {})` (descartan el error sin loguearlo). Funciona, pero no deja rastro. Pasarlos a `fireLog` sería mejor, pero no es lo que pide este bajo; se puede sumar si lo pedís.
- Los "montos falsos" de los eventos `PAYMENT_UPDATED` (`paidTotal: 0`): es el bajo siguiente, con su propio plan.

---

## Lo que cambió al implementar

- **Código:** como el plan. Las 5 llamadas pasaron a `fireLog` con los mismos parámetros, y el JSDoc de `insertActivityLog` tiene ahora los dos ejemplos (sin esperar con `fireLog`, esperando con `await` dentro de `try/catch`).
- **Test nuevo** (`order-activity-log-wiring.test.ts`, "still cancels, and leaves no unhandled rejection, when writing the activity log fails"): se confirmó que **falla con el código anterior**. Con el `try { void ... }` viejo, bun reporta `error: db down` como rechazo sin manejar y el caso falla. Con `fireLog` pasa.
- **Tests corridos que pasan:** `order-activity-log-wiring` (4), `activity-log-gaps` (7), `cancel-order-deposit` (7), `void-payment-concurrency` (12), `reserved-units` (10), `expired-handover-and-closed-branch` (6), `offline-replay` (12), `order-replay-alias-snapshot` (8) y `storefront-mp-link` (19).
- **Fallas previas, no tocadas (ninguna pasa por el código de este cambio):**
  - `cancel-order-concurrency.test.ts` y `order-permission-gating.test.ts` (los dos en `features/sales/__tests__/`) no llegan a correr: usan `vi.mock` (estilo vitest) y bun no lo tiene.
  - `pickup-branch-stock` ("cancelling puts the units back at the pickup branch") y `unpaid-handover` ("a delivery still on its way is put back, like before") cancelan una venta con plata cobrada sin pasar `depositDecision`. Por eso `cancel-order.service.ts:135` corta con `errors.order.depositDecisionRequired` dentro de la transacción, antes de llegar al registro. Es la regla de `sales-deposit-on-cancel.md`: los fixtures de esos tests no se actualizaron cuando entró. La de `unpaid-handover` ya estaba anotada como previa en D9.
  - `reservation-expiry` ("the same IP: 15 unpaid open, and 10 per hour") se pasa del tiempo límite (90 s) creando pedidos de la tienda. No usa ninguno de los cuatro services.
- **Prueba manual:** sección HH de `pos-manual-test-plan.md`.
