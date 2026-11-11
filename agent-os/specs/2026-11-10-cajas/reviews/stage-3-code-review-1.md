# Etapa 3: revisión de código, vuelta 1

Fecha: 2026-11-11. Revisó: `feature-code-reviewer`.

Alcance: los archivos sin commitear que informó el implementador — todo lo nuevo en `features/cash-registers/`
(`data/cash-locks.data.ts`, `data/open-cash-shift.data.ts`, `data/get-shift-money-lines.data.ts`,
`data/get-cash-shift-summary.data.ts`, `data/list-openable-registers.data.ts`,
`services/get-cash-actor-context.service.ts`, `services/open-cash-shift.service.ts`,
`services/notify-cash-event.service.ts`, `utils/compute-shift-expected.ts`, `utils/apply-blind-visibility.ts`,
`schemas/open-cash-shift.schema.ts`, `actions/open-cash-shift.action.ts`, `actions/get-my-cash-shift.action.ts`,
`actions/list-openable-registers.action.ts`, `constants/messages.ts`) y lo modificado
(`data/ensure-main-cash-register.data.ts`, `types/cash-registers.types.ts`, `features/stores/data/lock-branches-for-stock.data.ts`,
`features/global/constants/activity-log.constants.ts`, `features/global/utils/action-wrapper.ts`, `messages/es.json`,
`messages/en.json`).

## Resultado

**LISTO.** Sin bloqueantes ni importantes. La etapa pasa a `en tests`.

## Verificación

- `bunx tsc --noEmit`: los mismos 5 errores preexistentes de `.next/dev/types/validator.ts` (páginas que no existen),
  ninguno relacionado con cajas. Confirmado tal cual lo informó el implementador.
- `bunx eslint` sobre `features/cash-registers/` y los cuatro archivos compartidos tocados: limpio.
- `bun run test cash-registers`: 4/4 archivos, 28/28 tests.
- `bun run test action-wrapper`: 1/1, 14/14.
- `bun run test activity-log`: 6/6, 31/31.
- `TEST_DATABASE_URL=... bun run test:db cash-registers` (`main-register-on-branch.dbtest.ts`, de la etapa 1): 6/6,
  contra la base de pruebas local (`127.0.0.1:54322`), confirmado por mí, no solo por el reporte del implementador.
- Punto dudoso que verifiqué aparte: si `$queryRaw` con `@prisma/adapter-pg` devuelve `last_closed_cash` como
  `Prisma.Decimal` (para que `.toNumber()` de `cash-locks.data.ts` no rompa en runtime). Escribí un `dbtest`
  descartable contra la base de pruebas: la columna vuelve como instancia de `Decimal`, no como string. Sin problema.

## Lo que se miró

- **Fórmula del esperado de efectivo (4.0) contra `compute-shift-expected.ts` y `get-shift-money-lines.data.ts`.**
  Coincide término a término: `openingCountedCash + cashCollected − cashRefundedFromDrawer + movementsIncome −
  movementsExpense`, con `CASH` separado de los demás métodos por la razón que da el implementador (un reembolso en
  efectivo sale del cajón del turno que lo **procesa**, no del que cobró la venta original) — es exactamente la nota
  de la sección 4.0 del spec, no una interpretación nueva. Los otros métodos van por `collected − refunded` con la
  partición de `MERCADOPAGO` en verificado/no verificado tal cual 4.0.
- **Orden de bloqueos de `cash-locks.data.ts` contra la tabla de 4.0.** Revisé cada función una por una contra la
  columna "Orden" de la tabla del spec; los modos (`FOR KEY SHARE`, `FOR NO KEY UPDATE`, `FOR SHARE`, los dos
  advisory) y el JSDoc (que reproduce la tabla completa) coinciden. Ninguna toma `FOR UPDATE` sobre cajas, turnos,
  pagos pendientes o `store_employees`, como pide la regla.
- **`openCashShiftService` contra 4.3, paso a paso:** `lockStoreForCashData` → `getStoreCashSettingsData(tx, ...)`
  (adentro de la transacción, después de la tienda, nunca antes — hallazgo 4 de la revisión 2 de la etapa 1) →
  `lockActiveCashOperatorData` solo si no es dueño → `lockOpenBranchForStockData` → `lockCashRegisterData('NO KEY
  UPDATE')` → re-lectura del estado de la caja con `listOpenableRegistersData(tx)` para decidir `IN_USE` /
  `PLAN_BLOCKED` → `openingExpectedCash = register.lastClosedCash` → motivo obligatorio si la diferencia no es cero →
  `createCashShiftData`. Cada validación de la lista de 4.3 (`CASH_REGISTERS_DISABLED`, `FORBIDDEN`, caja
  inexistente/de otra sucursal/bloqueada por plan, caja en uso, motivo de diferencia) tiene su rama. "La persona no
  tiene otro turno abierto en la tienda" se resuelve, tal cual dice el spec, por el índice parcial
  `cash_shifts_one_open_per_user_idx` y la traducción del `P2002` en `action-wrapper.ts` — no hay una verificación
  redundante antes del insert, que es lo que pide la sección 4.3 ("no comparten caja; las separa el índice").
- **`getMyCashShiftAction` / `getCashShiftSummaryData` / `applyBlindVisibility` contra 4.4.** El cierre ciego saca
  `expected`, `collectedByMethod` y `movementsTotal` solo cuando `blindClose` está prendido y quien mira no es dueño
  ni supervisor — probé mentalmente los cuatro casos (cajero bajo cierre ciego, cajero sin cierre ciego, dueño,
  supervisor en su propio turno) contra Q1 y los cuatro coinciden. La cantidad de ventas se cuenta por `orderId`
  distinto (no por fila de pago), evitando que una venta con pago dividido cuente dos veces.
- **Caminos de escritura de `CashShift`.** Grep de `tx.cashShift.create` / `.update` en todo `features/`: la única
  escritura es `createCashShiftData` en `open-cash-shift.data.ts`. Ningún otro camino de esta etapa toca la tabla.
- **Permisos y pertenencia a la tienda.** `openCashShiftAction` exige `can_operate_cash_register` en
  `requireStoreAccessForAction` y lo vuelve a chequear dentro de la transacción (hallazgo 6, contra la carrera con
  una baja o con que le quiten el permiso entre el primer chequeo y el bloqueo). `getMyCashShiftAction` solo pide
  acceso a la tienda, como dice 4.4 (la pantalla decide qué mostrar con `canOperate`/`isSupervisor`). Nada cruza
  tiendas: todas las consultas de `get-cash-shift-summary.data.ts` y `get-shift-money-lines.data.ts` van filtradas
  por `shiftId`/`storeId` + `userId` concretos.
- **Hallazgos 2, 3 y 4 de `reviews/stage-1-code-review-1.md`.** Los tres quedaron resueltos en
  `ensure-main-cash-register.data.ts`: ya no hay SQL en línea (usa `lockStoreForCashData` /
  `lockBranchCashRegistersAdvisoryData`), la transacción propia usa `SET LOCAL lock_timeout = '10s'` +
  `STOCK_TRANSACTION_OPTIONS`, y ahora lee `store.deletedAt` y sale con `false` para una tienda cerrada. Marcados
  resueltos en `HALLAZGOS.md`.
- **Desvíos que señaló el implementador:**
  1. La separación de `CASH` en `ShiftMoneyLines` es fiel a 4.0 (verificado arriba) — no es una desviación real, es
     la fórmula tal cual está escrita.
  2. `open-cash-shift.data.ts` nuevo, sin estar en `tasks.md`: correcto, mismo patrón que
     `create-cash-register.data.ts` de la etapa 1 (sin lock propio, el `insert` no puede ir en el `.service.ts`).
  3. `errors.cashRegisters.notAuthenticated` propia en vez de una ajena: confirmé que `features/sales`,
     `features/dashboard`, `features/billing`, etc. también definen su propia clave por feature — es el patrón del
     repo, no una excepción.
  4. `errors.cashRegisters.busy` reservada sin traductor de `P2010`: confirmé por grep que ningún llamador de
     `STOCK_TRANSACTION_OPTIONS` + `SET LOCAL lock_timeout` de `features/sales` traduce ese error tampoco hoy. Mismo
     hueco preexistente en todo el repo; no es nuevo de esta etapa y no amerita hallazgo.

## Hallazgos

1. **menor** · `agent-os/specs/2026-11-10-cajas/spec.md` §11.1.
   La tabla "Archivos de zonas de Arturo que se tocan" no listaba `features/global/utils/action-wrapper.ts`, que esta
   etapa modificó (traduce el `P2002` de `cash_shifts_one_open_per_user_idx`). Es una zona compartida real: ese
   archivo normaliza errores de Prisma para toda la app, ya tiene ramas de otras features, y dos personas agregando
   una rama a la vez en la misma función es un punto de conflicto real al mergear.
   **Propuesta:** ya corregido en esta revisión — agregué la fila que faltaba a §11.1 y una entrada a
   `HALLAZGOS.md`. Falta que el coordinador le avise a Arturo, junto con `activity-log.constants.ts` (que la etapa
   ya tenía marcado para avisar).

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `agent-os/specs/2026-11-10-cajas/tasks.md`: `Estado` de la etapa 3 pasa de `en revisión` a `en tests` (las trece
  casillas ya estaban marcadas y correctas).
- `spec.md`: sección nueva "Etapa 3" en "Lo que cambió al implementar" (los cuatro desvíos revisados arriba); fila
  nueva en §11.1 para `action-wrapper.ts`.
- `HALLAZGOS.md`: los hallazgos 2, 3 y 4 de la etapa 1 marcados `resuelto en la etapa 3`, con enlace a este informe;
  entrada nueva por la fila faltante de §11.1.
- `agent-os/refactor-log.md`: sin cambios — esta etapa no toca UI.
- Nada de `agent-os/audits/*.md` ni `docs/*.md` cierra todavía: las notas de "cuando exista el cierre de caja" de
  `pos-point-13-later-payments.md` las cierran las etapas 7 y 8a (ya documentado así desde la etapa 1), no la 3.

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/spec.md`
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`
- `agent-os/specs/2026-11-10-cajas/reviews/stage-3-code-review-1.md` (este informe)
