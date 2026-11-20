# Etapa 4: revisión de código, vuelta 2

Fecha: 2026-11-11. Revisó: `feature-code-reviewer`.

Alcance: verificar que la corrección de los dos hallazgos de `reviews/stage-4-code-review-1.md` sea correcta y
completa, sin repetir toda la revisión de la vuelta 1 (que ya dio `LISTO` para todo lo demás). Archivos revisados:
`features/cash-registers/types/cash-registers.types.ts`, `features/cash-registers/actions/void-cash-movement.action.ts`,
`features/cash-registers/services/void-cash-movement.service.ts`, `features/cash-registers/data/cash-movement.data.ts`,
`messages/es.json`, `messages/en.json`.

## Resultado

**LISTO.** Los dos hallazgos de la vuelta 1 están corregidos tal como se propuso, sin efectos secundarios. La etapa
pasa a `en tests`.

## Verificación de los dos hallazgos

### 1. Orden de bloqueos (bloqueante) — corregido

`features/cash-registers/services/void-cash-movement.service.ts:23-52` ahora bloquea en este orden:

```ts
await lockStoreForCashData(tx, input.storeId);                                        // tienda KEY SHARE
const shift = input.shiftId ? await lockCashShiftData(tx, input.shiftId, 'SHARE') : null; // turno SHARE
const movement = await lockCashMovementData(tx, input.movementId);                     // movimiento NO KEY UPDATE
```

Coincide con `spec.md:672` ("Anular movimiento (4.7) | tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → …") y
con la lista general de §4.0 en `cash-locks.data.ts:45` ("Void a movement (4.7) | store → shift SHARE → movement NO
KEY UPDATE → …"). El JSDoc de la función también quedó alineado con el código.

**Derivación de `shiftId`:** `void-cash-movement.action.ts:28,35` sigue leyendo `targets.shiftId` sin bloqueo con
`getCashMovementLockTargetsData` (sin cambios de comportamiento ahí) y ahora se lo pasa al servicio a través del
nuevo campo `VoidCashMovementInput.shiftId: string | null` (`cash-registers.types.ts`). El servicio no lo vuelve a
derivar de otra forma: usa directamente `input.shiftId` para el bloqueo del turno y, recién después, bloquea el
movimiento y compara (`movement.storeId !== input.storeId`, sin tocar `shiftId` ahí). No se reintrodujo el problema
original (bloquear el movimiento para poder saber qué turno bloquear).

**Caso `shiftId === null`:** cuando `input.shiftId` es `null`, `shift` queda `null` y no se bloquea ningún turno. El
movimiento se bloquea igual; como ese movimiento tiene `shiftId: null` (es la única razón por la que `targets.shiftId`
sería `null`, dado que `CashMovementLockTargets.shiftId` viene de la misma columna), la validación
`if (movement.category === CLOSING_WITHDRAWAL || !movement.shiftId) throw MOVEMENT_NOT_VOIDABLE` dispara antes de
llegar al `if (!shift) throw SHIFT_NOT_FOUND`. Es el mismo resultado que antes de la corrección (en la vuelta 1, el
chequeo de categoría/`shiftId` también corría antes de intentar bloquear un turno): sin regresión. No hay otro
camino hoy que cree un `CashMovement` con `shiftId: null` (eso es alcance de la etapa 5), así que este caso es
puramente defensivo por ahora, igual que antes.

Confirmé con `Grep` que `voidCashMovementService` tiene un solo llamador (`void-cash-movement.action.ts`); no quedó
ningún otro punto de entrada sin actualizar.

### 2. Texto de `closeReasonRequired` (menor) — corregido

`messages/es.json:825`: `"La diferencia supera la tolerancia: explicá el motivo."` — ya no dice "contá el motivo".
El inglés (`messages/en.json`) no necesitaba cambios (ya decía "say why").

## Verificación técnica

- `bunx tsc --noEmit`: limpio, sin errores nuevos.
- `bunx eslint` sobre los archivos tocados por esta vuelta (y, de paso, sobre el resto de los archivos nuevos de la
  etapa 4): limpio.
- `bun run test cash-registers`: `7/7 archivos, 45 tests, 0 failed` — coincide con lo informado por el implementador.
  No corrí `test:db`: esta vuelta no tocó ningún `*.dbtest.ts` (siguen sin existir los de la etapa 4, le toca al
  `feature-tester`).

## Lo que no se repitió

No volví a revisar desde cero la corrección (cierre, revelar, cierre sin conteo, categorías de movimiento,
autocompletado de proveedor, permisos, transacciones de los demás caminos): la vuelta 1 ya los dio por buenos y esta
vuelta no los tocó (confirmado por `git status`/`git diff`, acotado a los archivos informados por el implementador).

## Hallazgos

Ninguno.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `tasks.md`: `Estado: en revisión` → `Estado: en tests` para la etapa 4 (las casillas ya estaban marcadas y
  coinciden con el diff real desde la vuelta 1).
- `spec.md`: sin cambios nuevos — la corrección de esta vuelta es un arreglo de bug encontrado en revisión, no una
  diferencia de plan que necesite una línea en "Lo que cambió al implementar" (esa sección ya tiene la entrada de la
  etapa 4 de la vuelta 1, que sigue vigente y no cambió).
- `HALLAZGOS.md`: sin entradas nuevas — el hallazgo bloqueante de la vuelta 1 no estaba acumulado ahí (vivía en el
  informe de revisión para que el implementador lo corrigiera en la misma etapa) y ya está resuelto; no corresponde
  agregarlo como hallazgo abierto.
- `agent-os/refactor-log.md`: sin cambios — esta vuelta no agrega ni reemplaza componentes de UI.
- `docs/*.md` / `agent-os/audits/*.md`: sin cambios — nada que esta vuelta cierre o modifique ahí (ya revisado en la
  vuelta 1).

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/tasks.md` (Estado de la etapa 4)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-4-code-review-2.md` (este informe)
