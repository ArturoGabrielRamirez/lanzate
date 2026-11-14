# Etapa 11 — Revisión de código, vuelta 2

Fecha: 2026-11-13. Alcance: solo la corrección posterior a la prueba manual (decisión de Horacio: la línea de caja de cada pago solo en pagos `CAPTURED`).

Archivos: `features/sales/components/order-detail/payment-card-row.tsx`, `spec.md` (§6.2 y "Lo que cambió al implementar", Etapa 11), `HANDOFF.md`, `tasks.md`.

## 1. Resultado

`LISTO`

## Verificado

- El cambio de código es una sola condición: `cashLine` es `null` si `!showsCashRegisters(cashContext) || payment.status !== 'CAPTURED'` (`payment-card-row.tsx:72`). Comentario actualizado.
- `OrderPaymentTxnStatus` tiene `PENDING`, `AUTHORIZED`, `CAPTURED`, `FAILED`, `CANCELLED`: todos los que no son `CAPTURED` quedan sin línea.
- No cambia nada más: `canChange`, `canVoid` y `shiftAccess` (R6) siguen igual; fuera de la bandera o en "Sin cajas" sigue sin línea (primer término de la condición). En `CAPTURED` las tres ramas (sin turno → "Sin caja"; turno encontrado con o sin cajero; turno no encontrado → nada) siguen igual.
- Doc coherente: §6.2, "Lo que cambió al implementar" (Etapa 11) y `HANDOFF.md` dicen lo mismo y citan la decisión.
- `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre el archivo: limpio.

## 2. Hallazgos

Ninguno. (Ya conocido: 2 tests de `__tests__/features/sales/components/order-detail-payments-cash.test.tsx` fijan el comportamiento viejo; los actualiza el tester.)

## 3. Preguntas para el usuario

Ninguna.

## 4. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-11-code-review-2.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (Estado → en tests)
