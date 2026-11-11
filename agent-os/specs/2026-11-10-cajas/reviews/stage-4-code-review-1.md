# Etapa 4: revisión de código, vuelta 1

Fecha: 2026-11-11. Revisó: `feature-code-reviewer`.

Alcance: los archivos que informó el implementador (schemas, data, services, actions nuevos de cierre y
movimientos; `cash-locks.data.ts` extendido; `types`, `constants`, `notify-cash-event.service.ts`,
`activity-log.constants.ts`, `messages/*.json`, `tasks.md`), comparados contra `spec.md` §4.0, §4.5 y §4.7 (§4.6
queda fuera, es de la etapa 13) y la etapa 4 de `tasks.md`.

## Resultado

**CON OBSERVACIONES.** Un hallazgo bloqueante: el orden de bloqueos de "Anular movimiento" está invertido respecto
de `spec.md` §4.0 (bloquea el movimiento antes que el turno, no después). Todo lo demás — el cierre, revelar, el
cierre sin conteo, registrar un movimiento, el autocompletado de proveedor, los textos y los cuatro puntos que el
implementador pidió confirmar — está correcto. La etapa queda `en revisión`.

## Verificación

- `bunx tsc --noEmit`: limpio, sin errores nuevos ni preexistentes en los archivos tocados.
- `bunx eslint` sobre los 25 archivos de la etapa: limpio.
- `bun run test cash-registers`: `7/7 archivos, 45 tests, 0 failed` (los mismos 7 archivos de las etapas 1 y 3; esta
  etapa no agrega tests propios, le toca al `feature-tester`).
- No corrí `test:db`: no hay `*.dbtest.ts` nuevos de esta etapa todavía (le toca al `feature-tester`, según
  `tasks.md`).

## Lo que se miró

### Corrección contra §4.5 y §4.7

- **Cerrar** (`closeCashShiftService`): permiso (quien abrió, dueño o supervisor); cierre ciego sin revelar
  (`REVEAL_REQUIRED`, y nunca se aplica al dueño/supervisor aunque cierren su propio turno); motivo exigido solo
  cuando `|contado − esperado| > tolerancia` (`requiresCloseReason`, con `> ` estricto: una diferencia **igual** a la
  tolerancia no pide nada, coincide con "una caja exacta nunca pide nada; con tolerancia 0 cualquier diferencia pide
  motivo"); `withdrawal > countedCash` rechazado (duplicado en el schema y en el servicio, no es un problema);
  `leftInRegister = contado − retiro`; el movimiento `CLOSING_WITHDRAWAL` solo se crea si `withdrawal > 0`;
  `CashRegister.lastClosedCash` actualizado. Un `declared` de un método `MERCADOPAGO` verificado se ignora
  (`buildCashShiftMethodTotals`: `declared: line.mpVerified ? null : …`).
- **Revelar** (`revealCashShiftCloseService`): solo quien abrió el turno; si `expectedRevealedAt` ya estaba, no pisa
  el primer conteo (`revealedCountedCash` se deja como estaba y se usa para calcular la diferencia que devuelve).
- **Cerrar sin conteo** (`autoCloseCashShiftService`): releer el estado y no hacer nada si ya no está `OPEN`;
  `closingCountedCash/closingDifference = null`; `leftInRegister = lastClosedCash = esperado`; sin movimiento de
  retiro. Ver la pregunta 1 del implementador, confirmada más abajo.
- **Movimientos** (`createCashMovementService`/`voidCashMovementService`): categoría válida para el tipo
  (`CASH_MOVEMENT_CATEGORIES_BY_TYPE`, `CLOSING_WITHDRAWAL` nunca entra por el schema); `supplierName` exigido para
  `SUPPLIER_PAYMENT`/`SUPPLIER_REFUND`; `recordedAfterReveal` leído bajo el `SHARE` del turno (choca con el
  `NO KEY UPDATE` de revelar, así que nunca corren a ciegas uno del otro); anular rechaza un movimiento ya anulado,
  uno `CLOSING_WITHDRAWAL` o uno sin turno (`MOVEMENT_NOT_VOIDABLE`, cubre los dos casos de "tampoco" del spec);
  turno cerrado → `CASH_SHIFT_NOT_OPEN` (la rama de supervisor es la etapa 8a, tal como dice la propia tarea).
- **Autocompletado de proveedor** (`listCashSupplierNamesData`): junta nombres de `CashMovement` y
  `CashSupplierPayment`, filtrados por `storeId` (sin fuga entre tiendas), hasta 10, orden alfabético.

### Todos los caminos de escritura

`Grep` por `CashShiftMethodTotal`, `cashMovement.create/update`, `cashShift.update` y `lastClosedCash`: los únicos
escritores son los de esta etapa (`close-cash-shift.data.ts`, `cash-movement.data.ts`), que ya corresponden a los
cuatro caminos de 4.5/4.7. No quedó ningún escritor de estos modelos sin pasar por los bloqueos de `cash-locks.data.ts`.

### Seguridad y permisos

- Las tres acciones nuevas que reciben un id (`closeCashShiftAction`, `revealCashShiftCloseAction`,
  `voidCashMovementAction`) resuelven primero el `storeId` real desde la base (`getCashShiftLockTargetsData` /
  `getCashMovementLockTargetsData`, sin bloqueo) y usan **ese** `storeId` para `requireStoreAccessForAction`, nunca
  uno que venga del cliente: no hay forma de pedir el cierre de un turno de otra tienda pasando un `storeId` falso.
  `requireStoreAccessForAction` sin un permiso explícito igual exige ser empleado activo o dueño de esa tienda — no
  es un agujero, es la pieza de "cualquier acceso a la tienda pasa el gate; el chequeo real depende de quién abrió
  ESTE turno", como dice el comentario de cada acción, y el chequeo real pasa dentro del servicio.
- `createCashMovementService` repite el chequeo de `can_record_cash_movements` dentro de la transacción, además del
  que ya hizo la acción (mismo patrón "hallazgo-6" de la etapa 3: defensa contra un permiso que se pierde en el medio).

### Transacciones y bloqueos — el hallazgo bloqueante

`voidCashMovementService` (`features/cash-registers/services/void-cash-movement.service.ts:29-40`) bloquea en este
orden:

```ts
await lockStoreForCashData(tx, input.storeId);
const movement = await lockCashMovementData(tx, input.movementId);      // movimiento NO KEY UPDATE
// ... valida categoría, voidedAt ...
const shift = await lockCashShiftData(tx, movement.shiftId, 'SHARE');   // turno SHARE
```

`spec.md` §4.0 dice lo contrario, dos veces: la fila de la tabla ("Anular movimiento (4.7) | tienda → turno `SHARE`
→ movimiento `NO KEY UPDATE` → …") y la lista general de la regla de orden ("… → caja → **turno** → pago pendiente a
proveedor, **movimiento a anular** (`NO KEY UPDATE`) → …"). El propio JSDoc de la función, dos líneas arriba del
código, describe el orden correcto ("Lock order: store KEY SHARE → shift SHARE → movement NO KEY UPDATE") — el
código no hace lo que dice su comentario.

Hoy esto no produce un *deadlock* demostrable (ningún otro camino de esta etapa bloquea un movimiento puntual antes
de bloquear su turno), pero rompe la garantía general de "no hay ciclo" de §4.0, que está construida sobre que
**todo** camino respeta el mismo orden, y es exactamente lo que el test de orden de la sección 9.1
(`movement-lock-order.test.ts`, todavía no escrito — le toca al `feature-tester`) va a verificar y hacer fallar.

**Por qué pasa:** la acción (`void-cash-movement.action.ts:28`) ya lee `targets.shiftId` sin bloqueo con
`getCashMovementLockTargetsData` antes de llamar al servicio, pero no se lo pasa (`VoidCashMovementInput` no tiene
`shiftId`); el servicio tiene que volver a averiguarlo, y lo único que tiene a mano para eso es bloquear primero el
movimiento.

**Propuesta:** agregar `shiftId: string | null` a `VoidCashMovementInput` (ya se calcula en la acción, es gratis) y,
dentro del servicio, si no es `null`, bloquear `lockCashShiftData(tx, shiftId, 'SHARE')` **antes** de
`lockCashMovementData`; si es `null` (movimiento entre turnos, etapa 5) no hay turno que bloquear y se sigue
directo al movimiento. Como `shiftId` de un `CashMovement` es inmutable una vez creado (ya lo documenta el JSDoc de
`getCashMovementLockTargetsData`), no hace falta volver a leerlo después de bloquear el movimiento — alcanza con
seguir comparando `movement.storeId !== input.storeId` como ya hace.

## Hallazgos

1. **bloqueante** · `features/cash-registers/services/void-cash-movement.service.ts:29-40`,
   `features/cash-registers/actions/void-cash-movement.action.ts:28-36`,
   `features/cash-registers/types/cash-registers.types.ts:350-354` (`VoidCashMovementInput`). Orden de bloqueos
   invertido: bloquea el movimiento `NO KEY UPDATE` antes que el turno `SHARE`, al revés de la fila de "Anular
   movimiento" y de la lista general de §4.0. **Propuesta:** sumar `shiftId` a `VoidCashMovementInput` (la acción ya
   lo tiene vía `getCashMovementLockTargetsData`) y, en el servicio, bloquear el turno `SHARE` antes del movimiento
   cuando `shiftId` no es `null`.

2. **menor** · `messages/es.json` (`errors.cashRegisters.closeReasonRequired`): "La diferencia supera la tolerancia:
   contá el motivo." — "contá el motivo" suena a "contalo en voz alta"; más claro sería "explicá el motivo" o "contá
   por qué". No bloquea, es solo redacción.

## Las cuatro preguntas del implementador

1. **Confirmado: la interpretación es correcta.** "Cerrar sin conteo" sí escribe `CashShiftMethodTotal` (con
   `declared: null` en todas las filas) y no escribe el movimiento de retiro — así lo dice la fila de la tabla de
   4.0 ("Cierre sin conteo (4.5) | igual que cerrar, sin el egreso"), y es la única foto que un turno cerrado sin
   conteo va a tener para el balance de la etapa 17. Lo agregué a "Lo que cambió al implementar" de `spec.md` para
   que quede explícito y no se vuelva a preguntar en una etapa futura.
2. **Aceptable.** `tasks.md` no lista un `schemas/reveal-cash-shift-close.schema.ts` propio; el esquema de dos campos
   adentro de la acción es razonable y, como dice el propio comentario, es el mismo patrón que va a usar
   `correctCashShiftCountAction` en la etapa 13.
3. **No es un vacío de esta etapa.** `notifyCashEvent` "hasta la etapa 15 solo hace `fireLog`" es una regla general
   de §4.13 para **todos** los puntos de 4.3 a 4.12, no una excepción para la apertura — así que no implementar
   `LARGE_EXPENSE` todavía es lo que pide el plan, no una omisión.
4. **Correcto, y lo dice la propia tarea.** `tasks.md` dice explícitamente "el anulado en turno cerrado va en la
   etapa 8a"; rechazar con `CASH_SHIFT_NOT_OPEN` sin rama de supervisor es el alcance de esta etapa.

## Preguntas para el usuario

Ninguna: todo lo revisado se resuelve leyendo el código y el plan.

## Documentación actualizada

- `tasks.md`: las casillas de la etapa 4 ya estaban marcadas por el implementador y coinciden con el diff real; el
  `Estado: en revisión` queda como está (no pasa a `en tests` porque hay un hallazgo bloqueante).
- `spec.md`: nueva entrada "Etapa 4" en "Lo que cambió al implementar", con los archivos de `data`/`utils` no
  listados uno por uno en `tasks.md`, `lockCashShiftForCloseData` como función nueva (en vez de ensanchar
  `lockCashShiftData`), la confirmación de que "cerrar sin conteo" escribe `CashShiftMethodTotal`, y la nota sobre
  el schema de `revealCashShiftCloseAction`.
- `HALLAZGOS.md`: sin entradas nuevas — el único hallazgo real de esta revisión es el de orden de bloqueos, que es
  accionable y queda en este informe para que el implementador lo corrija en esta misma etapa, no es un hallazgo
  menor para acumular.
- `agent-os/refactor-log.md`: sin cambios — la etapa no agrega ni reemplaza componentes de UI (no hay pantalla
  todavía).
- `docs/*.md` y `agent-os/audits/*.md`: revisé `agent-os/audits/pos-point-13-later-payments.md` y
  `agent-os/audits/sales-bajo-stock-lock-order.md` (citado por §4.0 para el modo de bloqueo `FOR KEY SHARE`/`FOR
  UPDATE`): ninguno de los dos queda cerrado ni necesita una nota nueva por esta etapa (el primero ya lo anotó la
  etapa 2; el segundo es la referencia de la que 4.0 toma la decisión, no algo que esta etapa cierre).

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/spec.md` (sección "Lo que cambió al implementar")
- `agent-os/specs/2026-11-10-cajas/reviews/stage-4-code-review-1.md` (este informe)
