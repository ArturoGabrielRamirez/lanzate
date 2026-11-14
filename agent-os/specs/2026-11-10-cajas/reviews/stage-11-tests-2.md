# Etapa 11 — Tests, vuelta 2

Fecha: 2026-11-13. Alcance: solo la corrección revisada en `reviews/stage-11-code-review-2.md` (la línea de caja de cada pago solo en pagos `CAPTURED`, `features/sales/components/order-detail/payment-card-row.tsx:72`).

## 1. Resultado

`LISTO`

## Tests escritos / cambiados

`__tests__/features/sales/components/order-detail-payments-cash.test.tsx`:

- `PaymentCardRow: the cash line`: se reemplazó el test que fijaba lo viejo ("Sin caja" también en PENDING y CANCELLED) por:
  - `"Opcional": a <status> payment shows no cash line, with or without a shift`, para `PENDING`, `AUTHORIZED`, `FAILED` y `CANCELLED` (4 tests): ni "Sin caja" sin turno, ni "Caja principal · turno de Ana" con turno.
  - `"Opcional": the same payments once CAPTURED do show their line`: "Sin caja" sin turno y la línea del turno con turno.
- `OrderDetailPaymentsList passes the context`:
  - `"Obligatorio", employee without a shift…`: ahora dos pagos, uno `CAPTURED` y uno `PENDING`; hay exactamente una línea "Sin caja" (la del cobrado). Lo de "Registrar pago" sigue igual (sin "Efectivo", con la explicación, solo `CARD`).
  - `no context (a real store)…`: el pago pasó a `CAPTURED`, así "ningún pago dice Sin caja" no pasa de casualidad por el estado.
  - `renderList` ahora arma una orden `PARTIALLY_PAID` (500 de 1000): con un pago `CAPTURED` y sin pagos múltiples, "Registrar pago" solo aparece en modo recuperación (`order-detail-payments-list.tsx:37`). Era un ajuste del test, no del código.
- Comentario de cabecera actualizado.

## Corridas

- `bun test __tests__/features/sales/components/order-detail-payments-cash.test.tsx`: 32 pass, 0 fail.
- `bun run test cash-registers order-detail refund-selection custom-payment-methods` (verificado antes: ninguno de los 39 archivos es `*.integration.*`; el runner solo toma `*.test.{ts,tsx}`): 39/39 archivos, 578 tests, 0 fallas.
- `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre el archivo de test: limpio.
- dbtests: no aplica (la corrección es solo de UI).

## 2. Hallazgos

Ninguno.

## 3. Preguntas para el usuario

Ninguna.

## Prueba manual (Horacio, servidor ya levantado)

Tienda lo-de-mauri, como dueño, cajas en modo **Opcional** (Ajustes de cajas).

1. Abrí un pedido con un link de MercadoPago generado y **sin pagar** (`/[locale]/dashboard/.../orders/<id>`). En la tarjeta de pagos, el pago MP pendiente **no** muestra "Sin caja" ni nombre de caja.
2. Abrí un pedido con un pago **cobrado** (por ejemplo, efectivo registrado en el detalle). El pago muestra su línea: "Caja principal · turno de <cajero>" si se cobró con turno abierto, o "Sin caja" si no.
3. En ese pedido usá "Cambiar método" sobre el pago cobrado. El pago viejo queda tachado (cancelado) y **no** muestra línea de caja; el pago nuevo sí la muestra.

## 4. Archivos tocados

- `__tests__/features/sales/components/order-detail-payments-cash.test.tsx`
- `agent-os/specs/2026-11-10-cajas/reviews/stage-11-tests-2.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (Estado → lista para QA manual)
