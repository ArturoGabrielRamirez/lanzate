# Etapa 12 · Revisión de código 2

Rama `feature/cash-pos-last-orders-and-ticket`, cambios sin commitear (2026-11-14). Esta vuelta revisa solo la
corrección del hallazgo 1 (bloqueante) y del menor 2 de `stage-12-code-review-1.md`.

## Resultado

**LISTO.** `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre los 6 archivos de código tocados: 0 errores y 0 avisos.

## Verificación

### Hallazgo 1: venta sin conexión y error boundary
- **Los dos hooks ya no lanzan.** `usePosLastOrders` y `usePosLastOrdersDrawer` esperan
  `getXAction(storeId).catch(() => null)` dentro de la transición. El rechazo de red queda atrapado y no llega a
  `error.tsx`. Con `null` o `hasError` no tocan el estado: las filas que había quedan.
- **El descarte de respuestas viejas sigue igual.** `requestId` se toma antes de la transición y se compara después del
  `await`, también en el caso de error. Una respuesta vieja que falla tampoco pisa nada.
- **Caminos de `onSuccess` sin resultado: solo ventas encoladas.** En `pos-checkout-form-content.tsx` hay dos
  llamadas:
  - `onSuccess()` (`:352`), solo dentro de `queueSale`. A `queueSale` la llaman la rama `!navigator.onLine` (`:363`)
    y el `catch` de "sin respuesta" (`:446`).
  - `onSuccess(result.payload ?? undefined)` (`:438`), después de descartar los `hasError`. `createPosOrderAction`
    responde éxito con `formatSuccess(CREATED, result)` y un `PosOrderResult` que siempre existe, así que una venta
    creada en el servidor siempre trae `result`.

  `PosCheckoutFormDialog.handleSuccess` le pasa `result` igual a `pos-page-content.tsx`. Es el único que usa el diálogo.
- **La venta sincronizada sigue recargando las listas.** `use-offline-order-sync.ts:112` dispara el evento si
  `uploaded > 0`. Si al sincronizar no hay red, el pedido de los hooks también cae en el `catch`.
- **Caso residual, ya cubierto.** Si el servidor creó la venta pero se perdió la respuesta, cae en el `catch` y se
  encola. El reenvío es idempotente (M30) y la sincronización dispara el evento: el widget se recarga más tarde, no
  nunca.

### Menor 2
- `format-receipt-date-time.ts` usa `{ ...SHIFT_DATE_TIME_OPTIONS, year: 'numeric' }`, exportado de
  `format-shift-opened-at.ts`. `formatShiftOpenedAt` da el mismo resultado de antes, y sus 6 usos y el test de
  `order-detail-payments-cash` no cambian.

### Documentación
- `spec.md`: la corrección y el ✅ de Horacio (cantidad de ventas) están anotados. Quedaba una frase vieja en
  "Arreglo de la recarga", que decía que el evento salía también para la venta encolada: la corregí.
- `HALLAZGOS.md`: entradas del hallazgo 1, del menor 2 (resueltos) y del menor 3 (aceptado), correctas.
- `tasks.md`: `Estado` pasa a `en tests`. La casilla del test de la acción sigue sin marcar, para el tester.

## Hallazgos

1. **menor** · `features/cash-registers/utils/format-shift-opened-at.ts:4`
   - **Qué.** `SHIFT_DATE_TIME_OPTIONS` es una constante exportada desde `utils/`. La regla es "constantes en
     `constants/`".
   - **Qué propone.** No bloquea: es una constante de formato que va con su función. Si se toca, moverla a
     `features/cash-registers/constants/`.

## Para el tester
- Ya se sabe que `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts` falla: no mockea
  `getPosOrdersScopeData` y usa la medianoche UTC.
- Sumar el test de hook de la revisión 1: si la acción rechaza, el hook no lanza ni vacía la lista.
- Sumar el test de `pos-page-content`: `onSuccess()` sin resultado no dispara `POS_SALE_COMPLETED_EVENT`, y con
  resultado sí.
