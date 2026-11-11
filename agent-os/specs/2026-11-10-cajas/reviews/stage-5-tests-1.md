# Tests — Etapa 5, vuelta 1

Servidor: ajustes de la tienda, cajas, retirar y aportar efectivo (spec §4.0, §4.1, §4.2, §4.17).

## Resultado

**LISTO** — todos los tests nuevos y los existentes pasan. Sin hallazgos. La etapa pasa a **lista para QA manual**.

## Qué leí antes de escribir

- `agent-os/standards/feature-pipeline.md` (reglas de tests, base de pruebas, zonas compartidas).
- `AGENTS.md`, sección "Testing Guidelines".
- `agent-os/test-database.md`.
- `spec.md` §4.0 (piezas comunes, orden de bloqueos), §4.1 (ajustes), §4.2 (crear/renombrar/archivar) y §4.17
  (retirar/aportar efectivo).
- `tasks.md`, etapa 5 completa (tareas, criterio de terminado, tests de la etapa).
- `reviews/stage-5-code-review-1.md` y `-2.md` (el hallazgo importante de la vuelta 1 — mensajes genéricos de "caja
  en uso" — y su corrección verificada en la vuelta 2).
- Como tests vecinos de estilo: `lock-order/open-shift-lock-order.test.ts`, `lock-order/close-shift-lock-order.test.ts`
  (transacción falsa que anota cada consulta) y `open-cash-shift.dbtest.ts`, `cash-shift-close-race.dbtest.ts`
  (dueño/tienda propios, limpieza por `owner.email`, `rejectionOf`/`rawRejectionOf`, `Promise.allSettled` para
  concurrencia).
- El código implementado completo: los 7 servicios y acciones nuevos, `cash-locks.data.ts`, los `*.data.ts` de
  apoyo, los esquemas Yup, `messages.ts`, `cash-registers.types.ts` y `blocked-registers-by-plan.ts`.

## Tests escritos

### `__tests__/features/cash-registers/lock-order/admin-lock-order.test.ts` (unitario, transacción falsa)

Retirar y aportar efectivo, orden de bloqueos (spec §4.0, §4.17, §9.1):

- **Retirar — sin sucursal**: `tienda KEY SHARE → caja NO KEY UPDATE → turno abierto (lectura) → insert → caja`,
  sin ninguna consulta a `branches`.
- **Retirar — caja en uso**: rechaza justo después de tomar el bloqueo de la caja, sin insertar nada.
- **Aportar — la sucursal va ANTES de la caja**: `tienda → ajustes → sucursal KEY SHARE → caja NO KEY UPDATE →
  cajas abribles → insert → caja`; se verifica el índice exacto de la sucursal contra el de la caja.
- **Aportar — caja en uso**: rechaza después de revalidar contra `listOpenableRegistersData`, sin insertar nada.
- **Ninguna consulta usa `FOR UPDATE`** sobre `cash_registers`, en los dos caminos.

5 tests, los 5 verdes.

### `__tests__/features/cash-registers/cash-registers-admin.dbtest.ts` (contra la base de pruebas)

Cada caso llama al servicio directamente (mismo patrón que `open-cash-shift.dbtest.ts`): los permisos
(`can_manage_branches`, `can_supervise_cash_registers`) viven en la acción, que necesita el contexto de una request
de Next y no se ejercita en un `dbtest` — ya los verificó el revisor de código con tsc/eslint, y los termina de
confirmar la prueba manual con un empleado real. 17 casos:

1. **Ajustes, dos primeros guardados a la vez, sin fila previa** (spec §4.1, hallazgo 18): corre primero en el
   archivo, antes de que exista ninguna fila de `StoreCashSettings` para la tienda de prueba — es justo el
   escenario que el bloqueo de la tienda tiene que resolver. `Promise.allSettled` de dos `updateStoreCashSettingsService`
   concurrentes: los dos terminan `fulfilled`, sin `P2002`, y queda una sola fila en `OPTIONAL`.
2. **Crear con límite**: la primera caja de una sucursal nueva se crea; con la cuenta en FREE, la segunda se
   rechaza con `REGISTER_LIMIT_REACHED_FREE`.
3. **Nombre repetido**: crear con un nombre ya usado (normalizado: con espacios y mayúsculas distintas) se
   rechaza; renombrar a un nombre que ya usa otra caja activa de la misma sucursal también.
4. **Archivar — efectivo pendiente**: rechaza con `REGISTER_HAS_CASH` cuando `lastClosedCash > 0`; se verifica
   además que el texto de `messages/es.json` nombra "Retirar efectivo" (tal como pide `tasks.md`).
5. **Archivar — pagos pendientes a proveedor**: rechaza con `REGISTER_HAS_SUPPLIER_PAYMENTS` con un
   `CashSupplierPayment` `PENDING`.
6. **Archivar — turno abierto**: rechaza con `REGISTER_HAS_OPEN_SHIFT`.
7. **Archivar — última caja activa**: rechaza con `REGISTER_LAST`.
8. **Retirar — caja en uso**: rechaza con `WITHDRAWAL_REGISTER_IN_USE` (el mensaje nuevo, específico de retirar,
   de la vuelta 2 del revisor); se verifica el texto ("Cerrá el turno…") en `es.json`.
9. **Retirar — más que lo que hay**: rechaza con `WITHDRAWAL_EXCEEDS_AVAILABLE_CASH`.
10. **Retirar — funciona con la tienda en "Sin cajas"**: permite retirar (retirar no exige el modo, a diferencia
    de aportar); deja `lastClosedCash` bajo, con el movimiento sin turno (`shiftId: null`, categoría
    `OWNER_WITHDRAWAL`).
11. **Aportar — caja en uso**: rechaza con `CONTRIBUTION_REGISTER_IN_USE` (el mensaje nuevo, específico de
    aportar); se verifica el texto ("…turno abierto…") en `es.json`.
12. **Aportar — caja bloqueada por plan**: con el límite de FREE, la caja más nueva de la sucursal queda
    bloqueada; aportar a esa caja rechaza con `REGISTER_UNAVAILABLE`.
13. **Aportar — tienda en "Sin cajas"**: rechaza con `DISABLED` (aportar sí exige el modo).
14. **Aportar — camino feliz**: deja `lastClosedCash` alto y crea el movimiento `INCOME` / `OWNER_CONTRIBUTION`
    sin turno.
15. **Ajustes — pasar a "Sin cajas" con un turno `OPEN`**: rechaza con `SETTINGS_OPEN_SHIFTS`.
16. **Ajustes — tienda fuera de la bandera**: rechaza con `NOT_AVAILABLE` al intentar `OPTIONAL`; no toca la base
    (no queda ninguna fila de `StoreCashSettings` para esa tienda).

17 tests, los 17 verdes.

**Nota de diseño del archivo:** cada caso que abre un turno con el dueño como actor (para forzar "caja en uso") lo
cierra a mano (`closeShiftDirectly`, un `UPDATE` directo a `status: CLOSED`) antes de que el siguiente caso abra
otro: el índice parcial "un turno abierto por persona por tienda" (spec §3.4, Q4) rechazaría la segunda apertura del
mismo dueño en la misma tienda si no se liberara. Lo encontré corriendo el archivo por primera vez (3 fallos por
`P2002` en `cash_shifts`) y lo corregí ahí mismo, sin tocar código de la app — es un ajuste al test, no un
hallazgo de la implementación.

## Corridas

1. **`bun run test cash-registers`** → 12/12 archivos, **91/91 tests** (86 de antes + 5 de `admin-lock-order.test.ts`
   nuevos). Incluye el archivo nuevo, confirmado con el glob de `feature-pipeline.md` §4 antes de correrlo.
2. **`bun run test activity-log`** → 6/6 archivos, 31/31 tests (sigue pasando, sin tocar nada de esta etapa).
3. **`TEST_DATABASE_URL=... bun run test:db cash-registers-admin`** → 1/1 archivo, **17/17 tests**. La base de
   pruebas local estaba levantada (`127.0.0.1:54322/lanzate_test`); no hizo falta `BLOQUEADO`.
4. **`TEST_DATABASE_URL=... bun run test:db cash-registers`** → 5/5 archivos (el nuevo + los 4 que ya existían de
   las etapas 1, 3 y 4: `cash-shift-close-race.dbtest.ts`, `cash-shift-close.dbtest.ts`,
   `main-register-on-branch.dbtest.ts`, `open-cash-shift.dbtest.ts`), **46/46 tests**, 0 fallos. Confirma que nada
   de esta etapa rompió lo de las etapas anteriores.
5. **`bunx tsc --noEmit`** → limpio, sin salida (sobre todo el repo).
6. **`bunx eslint __tests__/features/cash-registers`** (los 2 archivos nuevos y los existentes del área) → limpio,
   0 errores.
7. Verifiqué que no quedó ninguna fila en la base de pruebas después de la corrida (`SELECT email FROM users WHERE
   email LIKE '%cash-admin%'` → 0 filas): la limpieza de `afterAll` funciona.

Ningún `*.integration.test.ts` corrió, directa ni indirectamente (confirmé el glob de `cash-registers` antes de
correr `bun run test`, y no apareció ninguno).

## Hallazgos

Ninguno. La implementación se comporta exactamente como describe el spec en los 17 + 5 casos ejercitados:
permisos de retirar/aportar (dueño siempre, vía `userId` sin chequeo adicional en el servicio — eso lo hace la
acción), bandera, modo, orden de bloqueos, los dos mensajes específicos de "caja en uso" de la vuelta 2 del
revisor, y los casos borde de plan, nombre repetido y concurrencia de ajustes.

## Prueba manual

**Tal cual dice `tasks.md` para la etapa 5:** "no hay pantalla. El usuario confirma que la app sigue igual."

No hay pantalla nueva en esta etapa (la etapa 6 agrega la de Cajas): es un chequeo de regresión, no de una función
nueva visible. Pasos concretos para Horacio:

1. **Ruta:** el POS de una tienda real (no `lo-de-mauri`, que está en la lista de prueba). **Usuario:** dueño o
   cualquier empleado con acceso al POS, como siempre.
   - Vender en efectivo y con tarjeta: el flujo se ve y se comporta exactamente igual que antes (sin barra de
     turno, sin botón "Abrir caja" — eso llega en la etapa 9).
2. **Ruta:** Operaciones → Empleados, en esa misma tienda real. **Usuario:** dueño.
   - Abrir "Invitar empleado" y "Editar empleado" de alguien existente: no aparecen las tres casillas de permisos
     de caja (ya cubierto por la etapa 2; re-confirmar que esta etapa no las destapó).
   - Editar un empleado sin tocar nada y guardar: los permisos no cambian.
3. **Ruta:** el detalle de cualquier orden reciente, en esa tienda real. **Usuario:** dueño o empleado.
   - No debe aparecer ninguna mención a "caja" ni a "turno" en la lista de pagos (esa línea la agrega la etapa 11).
4. **Nada para probar todavía en `lo-de-mauri`** sobre ajustes, crear/archivar cajas o retirar/aportar efectivo:
   esta etapa no tiene pantalla — esas acciones del servidor se prueban desde la pantalla de Cajas en la etapa 6.
   Si Horacio quiere verificar esta etapa por fuera de los tests automáticos antes de la etapa 6, la única forma es
   leer este informe y los dos de revisión de código; no hay una forma manual de ejercitar estas acciones todavía.

## Archivos tocados en esta vuelta

- `__tests__/features/cash-registers/lock-order/admin-lock-order.test.ts` (nuevo)
- `__tests__/features/cash-registers/cash-registers-admin.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (`Estado` de la Etapa 5 → "lista para QA manual")
- `agent-os/specs/2026-11-10-cajas/reviews/stage-5-tests-1.md` (este informe)
