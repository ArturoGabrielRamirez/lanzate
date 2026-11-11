# Etapa 4: tests, vuelta 1

Fecha: 2026-11-11. Probó: `feature-tester`.

Alcance: escribir y correr los tests de la etapa 4 ("Servidor: cerrar y movimientos") según la sección "Tests de la
etapa" de `tasks.md` y `spec.md` §4.0, §4.5 y §4.7. No se tocó código de la app: todos los casos pasaron con el
código tal como lo dejó la vuelta 2 de revisión (`reviews/stage-4-code-review-2.md`, `LISTO`).

## Resultado

**LISTO.** Los dos dbtest pedidos (`cash-shift-close.dbtest.ts`, `cash-shift-close-race.dbtest.ts`), el unitario de
`requiresCloseReason`, el de categorías por tipo y los dos de orden de bloqueos (`close-shift-lock-order.test.ts`,
`movement-lock-order.test.ts`) pasan contra la base de pruebas local. No hay hallazgos bloqueantes ni importantes
sobre el código de la app. La etapa pasa a `lista para QA manual`.

## Tests escritos

### Unitarios

- `__tests__/features/cash-registers/requires-close-reason.test.ts` (8 casos): 300/500 no pide motivo; 800/500 sí;
  0/0 (caja exacta) no; 1/0 sí; 500/500 (exactamente en el límite) no; usa valor absoluto (−800/500 sí); −500/500 no;
  tolera el error de redondeo de punto flotante.
- `__tests__/features/cash-registers/create-cash-movement.schema.test.ts` (categorías por tipo, spec §4.7): cada
  categoría válida de `EXPENSE` y de `INCOME` (`CASH_MOVEMENT_CATEGORIES_BY_TYPE`, menos `CLOSING_WITHDRAWAL`,
  recorridas con `it.each`); una categoría de `EXPENSE` combinada con `type INCOME` rechazada y viceversa;
  `CLOSING_WITHDRAWAL` rechazado aunque `type = EXPENSE` (solo la escribe el cierre); `supplierName` requerido para
  `SUPPLIER_PAYMENT`/`SUPPLIER_REFUND`, no exigido para las demás; monto cero o negativo, más de dos decimales, y
  motivo vacío.

### Orden de bloqueos (sección 9.1 del spec)

Con una transacción falsa que anota cada consulta — mismo estilo que
`__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts` (ya existente, de la etapa 3):

- `__tests__/features/cash-registers/lock-order/close-shift-lock-order.test.ts`: revelar (tienda → turno `NO KEY
  UPDATE`, con y sin escritura según `expectedRevealedAt`); cerrar (tienda → caja `NO KEY UPDATE` → turno `NO KEY
  UPDATE` → ajustes → totales → cierre → caja, con y sin retiro — el egreso de cierre se inserta estrictamente entre
  el turno y la actualización final de la caja); cerrar sin conteo (`autoCloseCashShiftService`: lee el `registerId`
  sin bloqueo → caja `NO KEY UPDATE` → turno `NO KEY UPDATE`, releído — turno ya `CLOSED` no escribe nada); ninguna
  consulta usa `FOR UPDATE` sobre `cash_registers` ni `cash_shifts`.
- `__tests__/features/cash-registers/lock-order/movement-lock-order.test.ts`: registrar (tienda → turno `SHARE` →
  lee `recordedAfterReveal` bajo ese lock → insert); **anular, el caso que verifica específicamente la corrección de
  la vuelta 2** (`reviews/stage-4-code-review-1.md`, hallazgo 1): tienda → turno `SHARE` → movimiento `NO KEY
  UPDATE`, con la aserción decisiva `calls.indexOf(SHIFT_SHARE_LOCK) < calls.indexOf(MOVEMENT_LOCK)`; confirma que el
  turno se bloquea con el `shiftId` que ya trae el input (de la acción, sin bloqueo previo), no averiguándolo
  bloqueando primero el movimiento; `shiftId: null` (movimiento entre turnos, etapa 5) no bloquea ningún turno;
  turno cerrado rechaza después de haberlo bloqueado; movimiento ya anulado rechaza.

### `*.dbtest.ts`

- `__tests__/features/cash-registers/cash-shift-close.dbtest.ts` (9 tests): cerrar con efectivo, tarjeta, MP
  verificado, un reembolso de caja y dos movimientos — verifica el esperado por método, `CashShiftMethodTotal`
  congelado (incluido que la fila `MERCADOPAGO` verificada nunca se declara) y `lastClosedCash = leftInRegister`;
  motivo según tolerancia (rechaza sin motivo, acepta con motivo); retiro mayor al conteo rechazado; revelar guarda
  el primer conteo y no lo pisa con una segunda llamada; un supervisor cierra su propio turno sin revelar (cierre
  ciego prendido, Q1); un movimiento creado después de revelar queda con `recordedAfterReveal = true`; un movimiento
  sobre un turno ya cerrado rechaza con `CASH_SHIFT_NOT_OPEN`; `autoCloseCashShiftService` deja `lastClosedCash` =
  esperado sin conteo ni retiro; una segunda llamada sobre un turno ya cerrado no hace nada (no pisa lo que quedó).
- `__tests__/features/cash-registers/cash-shift-close-race.dbtest.ts` (2 tests, contra Postgres real): un "cobro" que
  sostiene el turno `FOR SHARE` (simulado con el mismo lock que tomaría un pago — la integración real con las ventas
  es la etapa 7) hace que el cierre quede bloqueado en `FOR NO KEY UPDATE` hasta que el cobro confirma, y entonces lo
  cuenta en el esperado (se verificó con `pg_stat_activity` que el cierre estaba efectivamente esperando ese lock
  antes de insertar el pago); diez rondas de un movimiento y un cierre del mismo turno al mismo tiempo
  (`Promise.allSettled`) nunca producen un error de Postgres (40P01 ni ningún otro) — el cierre siempre termina
  (lleva `differenceReason` siempre puesto, para que la carrera en sí nunca dispare `CLOSE_REASON_REQUIRED`) y el
  movimiento o se cuenta o queda rechazado por `CASH_SHIFT_NOT_OPEN`, nunca otra cosa; se verificó además que la fila
  del movimiento existe en la base si y solo si su resultado fue "ok".

## Salida de las corridas

- `bun run test cash-registers`: **11/11 archivos, 86 tests, 0 failed** (incluye los 6 unitarios nuevos de esta
  vuelta más los 5 que ya existían de las etapas 1 y 3).
- `TEST_DATABASE_URL=... bun run test:db cash-registers`: **4/4 archivos, 29 tests, 0 failed**
  (`cash-shift-close-race.dbtest.ts` 2, `cash-shift-close.dbtest.ts` 9, `main-register-on-branch.dbtest.ts` 6,
  `open-cash-shift.dbtest.ts` 12 — estos dos últimos son de las etapas 1/3 y siguen pasando). Corrido tres veces más
  solo el archivo de carrera para descartar que dependiera del timing: estable las tres veces.
- `TEST_DATABASE_URL=... bun run test:db activity-log`: **4/4 archivos, 22 tests, 0 failed** — confirma que las
  constantes nuevas de `ACTIVITY_ACTIONS`/`ENTITY_TYPES` (`CASH_SHIFT_CLOSED`, `CASH_MOVEMENT_CREATED`,
  `CASH_MOVEMENT_VOIDED`) no rompieron nada de `activity-log-store-actions.dbtest.ts`,
  `activity-log-infrastructure.dbtest.ts`, `activity-log-integration.dbtest.ts` ni `activity-log-auth-actions.dbtest.ts`.
- `bunx tsc --noEmit`: limpio, sin errores nuevos en todo el repo.
- `bunx eslint` sobre los 6 archivos de test nuevos: limpio.

No hubo ningún `*.integration.test.ts` dentro del filtro `cash-registers` (confirmado con el glob de `AGENTS.md`
antes de correr nada), así que no hizo falta correr archivos uno por uno.

## Hallazgos

Ninguno sobre el código de la app.

Dos cosas se corrigieron **en los tests mismos**, no en el código (como corresponde — ver el punto 4 de la guía):

1. Mi primer borrador de `cash-shift-close-race.dbtest.ts` tenía un *deadlock del propio test*: el callback de la
   transacción "helper" (la que sostiene el turno `FOR SHARE` simulando un cobro en curso) hacía `await
   closePromise` **antes de retornar** (es decir, antes de confirmar y liberar el lock). Como el cierre solo puede
   terminar después de que el helper confirme, y el helper solo confirma cuando su callback retorna, el `await` de
   adentro nunca se resolvía hasta que el propio `lock_timeout` de 10s del cierre lo cancelaba — un timeout
   reproducible 100% de las veces, nada intermitente. Lo diagnostiqué con un archivo `*.dbtest.ts` temporal con
   `console.log` cronometrados (corrido con `bun run test:db`, nunca con `bun run <script>` directo — ver el punto 2)
   y confirmé que, moviendo el `await closePromise` a **después** de que `prisma.$transaction(...)` resuelve
   (o sea, después del commit), el cierre se desbloquea casi al instante (~40 ms) y cuenta el pago. El archivo
   temporal de diagnóstico se borró; el fix quedó en el test real.
2. **Aviso para mí mismo, no un hallazgo de la etapa:** mientras diagnosticaba el punto 1, corrí por error un script
   de diagnóstico suelto con `bun run <script>.ts` (no `bun run test:db`) creyendo que mis reasignaciones de
   `process.env.PRISMA_DATABASE_URL` dentro del propio script lo redirigían a la base de pruebas. No fue así: los
   `import` estáticos de ES modules se resuelven (y `@/lib/prisma` se evalúa, leyendo `.env`) **antes** de que
   corra cualquier línea del módulo que importa, así que el script pegó contra la base compartida real, no la de
   pruebas. Dejó un `User` y una `Subscription` (`diag-race-owner@test.com`, `ENTERPRISE`) ahí. Los detecté y borré
   de inmediato (confirmé con una consulta posterior que la base real quedó sin rastro), y reescribí el diagnóstico
   como un `*.dbtest.ts` real corrido con `bun run test:db` (que sí aísla correctamente, vía `Bun.spawn` con las
   variables de entorno puestas **antes** de levantar el proceso hijo — la única forma correcta). No quedó ningún
   archivo de diagnóstico en el repo ni ninguna fila de prueba en la base compartida.

## Prueba manual

Tal como dice `tasks.md` para la etapa 4:

> No hay pantalla. El usuario confirma que el POS sigue igual.

Esta etapa no agrega ninguna ruta ni componente nuevo (todo es servidor: servicios y acciones de cerrar turno,
revelar y movimientos, sin ninguna pantalla que los llame todavía — eso llega en la etapa 6 en adelante). Pasos para
Horacio, con el servidor que ya tiene corriendo:

1. Entrar al POS de cualquier tienda real (fuera de la bandera de cajas) como dueño o como empleado, como siempre.
2. Hacer una venta en efectivo y otra con tarjeta.
3. Cobrar un "Pagar después" ya creado.
4. Confirmar que todo se ve y se comporta exactamente igual que antes de esta etapa: nada de turnos, cajas ni
   movimientos aparece en ningún lado (ni en el POS, ni en el detalle de la orden, ni en ningún menú), porque esta
   etapa solo agregó código de servidor sin ningún punto de entrada nuevo desde la interfaz.

No hay ticket, mail, ni escenario de varios dispositivos o sin conexión que probar en esta etapa — todo eso depende
de pantallas que no existen todavía (etapas 6, 9, 10, 15).

## Archivos tocados

- `__tests__/features/cash-registers/requires-close-reason.test.ts` (nuevo)
- `__tests__/features/cash-registers/create-cash-movement.schema.test.ts` (nuevo)
- `__tests__/features/cash-registers/lock-order/close-shift-lock-order.test.ts` (nuevo)
- `__tests__/features/cash-registers/lock-order/movement-lock-order.test.ts` (nuevo)
- `__tests__/features/cash-registers/cash-shift-close.dbtest.ts` (nuevo)
- `__tests__/features/cash-registers/cash-shift-close-race.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (`Estado` de la etapa 4: `en tests` → `lista para QA manual`)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-4-tests-1.md` (este informe)

No se tocó ningún archivo de `features/cash-registers/` ni de ninguna otra parte de la app.
