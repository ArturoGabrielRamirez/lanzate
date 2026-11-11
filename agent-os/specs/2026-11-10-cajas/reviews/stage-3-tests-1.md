# Etapa 3: tests, vuelta 1

Fecha: 2026-11-11. Hizo los tests: `feature-tester`.

Alcance: los tests de la etapa 3 (spec §4.0, §4.3, §4.4) pedidos en `tasks.md` — unitarios de
`computeShiftExpected` y `applyBlindVisibility`, el test de orden de bloqueos de abrir turno (§9.1) y el
`dbtest` de `openCashShiftAction`/`openCashShiftService` contra la base de pruebas local. No se tocó código
de la app: el implementador y el revisor ya dieron `LISTO` (`reviews/stage-3-code-review-1.md`).

## Resultado

**LISTO.** Todo lo pedido está escrito y corrido, incluido el `dbtest` contra la base de pruebas local (estaba
levantada). Sin hallazgos bloqueantes ni importantes.

## Tests escritos

### Unitarios

- `__tests__/features/cash-registers/compute-shift-expected.test.ts` (7 casos)
  - Cash: suma `apertura + cobrado en efectivo − reembolsado de caja + ingresos − egresos de movimientos`;
    con solo la apertura; un reembolso de caja puede dejar el esperado por debajo de la apertura (nota del
    spec: sale del cajón de quien lo **procesa**, no de quien cobró la venta original); redondeo a dos
    decimales con sumas de punto flotante.
  - Otros métodos: expected = `collected − refunded` por línea, preservando `method`/`customKey`/`methodLabel`;
    dos líneas del mismo método con `customKey` distinto quedan separadas.
  - Mercado Pago: una línea `mpVerified: true` y una `mpVerified: false` (alias sin número) del mismo método
    quedan separadas, cada una con su propio esperado.
  - Nota en el header del archivo: la exclusión del retiro de cierre (`CLOSING_WITHDRAWAL`) del
    `movementsExpense` pasa **antes**, en la consulta de `get-shift-money-lines.data.ts` — esta función pura
    no la conoce, así que no se re-testea acá (se prueba sola cuando exista el cierre, etapa 4).

- `__tests__/features/cash-registers/apply-blind-visibility.test.ts` (4 casos)
  - `blindClose: false` → siempre devuelve todas las sumas, sea quien sea.
  - `blindClose: true`, dueño o supervisor → todas las sumas, también mirando su propio turno (Q1).
  - `blindClose: true`, cajero (ni dueño ni supervisor) → sin `expected`, `collectedByMethod` ni
    `movementsTotal` (las claves no están presentes, no solo `undefined`), con `salesCount`, `movements`,
    `shiftId`, `register` y `branch` intactos.

### Orden de bloqueos (§9.1)

- `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts` (6 casos), con una transacción
  falsa que anota cada consulta (mismo estilo que
  `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts`). Solo se mockea
  `@/lib/prisma` (el `$transaction`) y `notify-cash-event.service` (el efecto fire-and-forget); todo lo demás
  — `cash-locks.data.ts`, `get-store-cash-settings.data.ts`, `list-openable-registers.data.ts`,
  `open-cash-shift.data.ts`, `lockOpenBranchForStockData` — es el código real, porque recibe `tx` por
  parámetro y corre contra la transacción falsa sin hacer falta mockearlo.
  - Dueño: tienda → ajustes → sucursal → caja → cajas abribles → último cerrado → insert, **sin** la fila de
    empleado, secuencia exacta.
  - Empleado: igual, con la fila de empleado `SHARE` entre los ajustes y la sucursal, secuencia exacta.
  - Empleado sin fila activa: rechaza (`FORBIDDEN`) justo después de la fila de empleado, sin tocar la
    sucursal ni la caja, sin ningún insert.
  - Empleado activo sin "Operar caja": mismo rechazo y mismo corte.
  - Ninguna consulta de este camino usa `FOR UPDATE` (se filtran los `$queryRaw`/`$executeRaw` reales y se
    verifica que ninguno contenga la cadena `FOR UPDATE` — cuidando que `FOR NO KEY UPDATE` no la contiene).
  - El insert del turno es la última llamada en los dos caminos felices, después de la caja.

### De base (contra la base de pruebas local)

- `__tests__/features/cash-registers/open-cash-shift.dbtest.ts` (12 casos), llamando a
  `openCashShiftService` directamente (mismo patrón que `later-payments.dbtest.ts`: `requireAuth` y
  `requireStoreAccessForAction` necesitan el contexto de una request de Next y no se ejercitan en un
  `dbtest`). La tienda principal usa el id fijo de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]` (la bandera de §4.18
  es una lista hardcodeada de un solo id; en la base de pruebas, aislada de la real, ese id no choca con
  nada) para que `getStoreCashSettingsData` no fuerce `DISABLED` y se pueda probar `OPTIONAL`.
  - **Caja ocupada:** un segundo intento sobre la misma caja → `REGISTER_IN_USE`.
  - **Índice parcial + `P2002` → `CASH_SHIFT_ALREADY_OPEN` (§3.4, Q4):** la misma persona, una segunda caja de
    la **misma** tienda → rechazo, con `actionWrapper` traduciendo el error crudo de Prisma (se verificó
    `hasError`/`message`, no un campo `success` que esta acción no tiene — `openCashShiftService` no envuelve
    su resultado en `ServerResponse`, así que el éxito se envolvió a mano con `formatSuccess` para que el tipo
    de `actionWrapper` cierre); la misma persona, una caja de **otra** tienda → permitido (el índice es
    `(store_id, opened_by_user_id)`).
  - **Diferencia de apertura sin motivo:** rechaza con `OPENING_REASON_REQUIRED`; con motivo, abre y guarda la
    diferencia.
  - **Modo "Sin cajas":** con los ajustes de la tienda en `DISABLED`, rechaza con `DISABLED` (y se restaura el
    modo al final del mismo test, sin `afterEach` asíncrono).
  - **Tienda fuera de la bandera:** rechaza con `DISABLED` aunque la fila guardada diga `OPTIONAL`.
  - **Caja bloqueada por plan:** con la cuenta en `FREE` (límite 1 por sucursal) y dos cajas activas en una
    sucursal nueva, la segunda (más nueva) → `REGISTER_UNAVAILABLE`; se restaura la cuenta a `ENTERPRISE` al
    final del mismo test.
  - **Empleado sin "Operar caja" o dado de baja:** los dos casos → `FORBIDDEN`.
  - **Los dos `CHECK` de `cash_movements`:** monto ≤ 0 → rechazo (`cash_movements_amount_positive`, sin fila
    creada); movimiento sin turno con una categoría que no es retiro ni aporte → rechazo
    (`cash_movements_shift_or_between_shifts`, sin fila creada); control positivo: un retiro sin turno
    (`OWNER_WITHDRAWAL`) se inserta sin problema.
  - Cada caso de rechazo usa un `try/catch` propio (`rejectionOf`/`rawRejectionOf`), nunca
    `expect().rejects` contra la base; no hay consultas en ningún `afterEach` asíncrono (los resets de
    ajustes/plan van al final del mismo `it`, no en un hook separado).

**Nota de diseño:** la cuenta del dueño de prueba se creó en `ENTERPRISE` (límite 20 por sucursal), no `PRO`
(límite 5): varias pruebas crean su propia caja en la **misma** sucursal principal, y con `PRO` la novena caja
creada en el archivo ya quedaba bloqueada por el plan antes de llegar a los `CHECK` de `cash_movements`
(se encontró corriendo el `dbtest` por primera vez, no es un hallazgo del código: es un detalle de cómo armé
el archivo de test, ya corregido).

## Corridas

- `bun run test cash-registers action-wrapper activity-log`: **14/14 archivos, 90/90 tests** (incluye los 7
  archivos de `cash-registers`: los 4 preexistentes de la etapa 1-2 más los 3 nuevos de esta vuelta, con 45
  tests en total; los 14/14 de `action-wrapper` y los 31/31 de `activity-log` — mismos números que reportó el
  revisor de código).
- `bunx tsc --noEmit`: limpio salvo los 5 errores preexistentes de `.next/dev/types/validator.ts` (páginas que
  no existen), ninguno nuevo ni relacionado con cajas.
- `bunx eslint` sobre los cuatro archivos de test nuevos: limpio (se corrigieron dos problemas menores de
  orden de imports con `--fix` antes de este informe).
- `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db
  cash-registers`: la base de pruebas local estaba levantada. **2/2 archivos, 18/18 tests**:
  `main-register-on-branch.dbtest.ts` (etapa 1, 6/6, sigue pasando) y `open-cash-shift.dbtest.ts` (nuevo,
  12/12).

No hizo falta levantar `start-test-db.ps1`: la base ya respondía en `127.0.0.1:54322`.

## Hallazgos

Ninguno. Todo lo escrito pasó a la primera corrida real contra la app (después de corregir, en el propio test,
el límite de plan explicado arriba, que era un problema del test, no del código).

## Prueba manual

La etapa no agrega pantalla (`listOpenableRegistersAction`, `openCashShiftAction` y `getMyCashShiftAction`
quedan sin consumidor hasta la etapa 6 del POS y la etapa 9). Tal como dice `tasks.md`, lo único que el
usuario puede confirmar a mano es que **nada visible cambió**:

1. Ir a una tienda real cualquiera, como dueño.
2. Navegar el menú de Operaciones (Sucursales, Empleados) y el POS: deberían verse exactamente igual que
   antes de esta etapa — no hay una entrada "Cajas" todavía (eso es la etapa 6) ni ningún cambio de
   comportamiento en la venta (eso es la etapa 7).
3. Abrir el formulario de invitar o editar un empleado y confirmar que los tres permisos de cajas ("Operar
   caja", "Movimientos de caja", "Supervisar cajas") que agregó la etapa 2 siguen ahí y se guardan igual
   (ya los prueba el informe de la etapa 2; esta etapa no los tocó).
4. Hacer una venta normal en el POS (efectivo y tarjeta) y un "Pagar después": todo debería comportarse
   exactamente igual que antes, porque las ventas todavía no llaman a nada de esta etapa (eso es la etapa 7).

No hay ticket, mail ni comportamiento sin conexión que revisar en esta etapa: no hay pantalla ni flujo de
venta tocado. Si algo de lo anterior se ve distinto, es un hallazgo bloqueante para reportar antes de seguir
a la etapa 4.

## Archivos tocados

- `__tests__/features/cash-registers/compute-shift-expected.test.ts` (nuevo)
- `__tests__/features/cash-registers/apply-blind-visibility.test.ts` (nuevo)
- `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts` (nuevo)
- `__tests__/features/cash-registers/open-cash-shift.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (estado de la etapa 3: `en tests` → `lista para QA manual`)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-3-tests-1.md` (este informe)
