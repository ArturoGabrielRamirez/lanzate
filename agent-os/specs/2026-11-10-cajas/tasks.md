# Cajas: etapas

**Plan aprobado: 2026-11-10** (Horacio, después de las revisiones `reviews/plan-review-1.md` a `-3.md`). Por dónde va el trabajo: `HANDOFF.md`, en esta misma carpeta.

Leer primero `spec.md` (diseño) y `planning/requirements.md` (decisiones, §13.3 y §13.4). Cada etapa se mergea por separado y
deja la app funcionando. Las referencias "4.x" son secciones de `spec.md`. Todas las rutas son desde la raíz del repo.

Reglas que valen para todas las etapas (`agent-os/standards/feature-pipeline.md`): imports con `@/`, Prisma solo en
`*.data.ts` (los servicios de ventas que ya usan `tx` directo siguen su patrón), acciones con `actionWrapper`, Yup,
textos en `messages/es.json` y `messages/en.json`, componentes globales de `agent-os/refactor-log.md`. Nunca correr un
`*.integration.test.ts`. Ninguna etapa toca la tienda pública.

**Reglas de este trabajo (P1 (c), `spec.md` 4.18 y 12):**
- Se hacen **todas** las etapas, en orden, **una por vez** (sin paralelo en el mismo checkout: comparten `messages/*.json`, `activity-log.constants.ts` y el índice de git).
- **La bandera queda apagada hasta la etapa 20.** Ninguna etapa la enciende ni saca una tienda real de "Sin cajas". Cada etapa se prueba en las tiendas de `CASH_REGISTERS_PREVIEW_STORE_IDS`.
- **El modo de una tienda de prueba se cambia con la pantalla de cajas** (desde la etapa 6), nunca con SQL a mano: la base es la de producción.
- **Bloqueos:** todo camino nuevo o tocado sigue la tabla de 4.0 (tienda → empleado → orden → sucursal → caja → turno → pago pendiente, antes de cualquier insert; ningún `FOR UPDATE` sobre filas de cajas). Cada etapa que agrega un camino agrega su test de orden (9.1).
- **Avisos:** cada etapa que agrega un punto de 4.3 a 4.12 llama a `notifyCashEvent` ahí mismo; la etapa 15 solo lo completa.
- **Ventana de cuidado:** las etapas 7, 8a, 8b, 9, 11, 12, 14a y 14b no se mergean entre el ~10/12 y el ~18/12 (lanzamiento). Cambian caminos que usan todas las tiendas, aunque con la bandera apagada no cambien el resultado.
- **Base de pruebas (T28 del spec):** ya existe (Supabase en local, `lanzate_test` en `127.0.0.1:54322`; `agent-os/standards/feature-pipeline.md` §4 y §5). Desde la etapa 1, cada etapa que cambia el esquema aplica su migración también a esa base, y cada etapa corre sus `*.dbtest.ts` ahí con `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db <filtro>`. Si no conecta, el agente devuelve `BLOQUEADO` pidiendo que se levante con `E:\personal-dev\lanzate-testdb\start-test-db.ps1`; nunca se usa otra base. Ninguna etapa escribe en la base de producción para probar: ni SQL a mano ni scripts.

---

## Etapa 1. Esquema, migración, bandera, "Caja principal" y límites

Estado: hecha (2026-11-11, `9b2985f7`+`14ce5874`). Revisión de código 1: `LISTO` (`reviews/stage-1-code-review-1.md`); tests 1: `LISTO` (`reviews/stage-1-tests-1.md`); prueba manual aprobada por Horacio. Hallazgos menores acumulados en `HALLAZGOS.md`.

**Depende de:** nada. **Avisar a Arturo antes** (migración, alta de sucursales, límites por plan).

**Objetivo:** que existan las tablas y la bandera, y que toda sucursal tenga su "Caja principal", sin cambiar nada visible.

**Tareas**
- [x] `prisma/schema.prisma`: enums, modelos y cambios de 3.1 a 3.3, tal cual (con `deletedAt`, `mpVerified`, `orderRefundId`, `CashMovement.shiftId` opcional y todos los montos de las tablas nuevas en `Decimal(14, 2)`; sin `LATE_MP_CONFIRMATION` ni `CashRegister.isMain`).
- [x] `npx prisma migrate status`. Si muestra algo inesperado, **detenerse** y devolver `BLOQUEADO`.
- [x] `npx prisma migrate dev --create-only --name add_cash_registers`.
- [x] Revisar el SQL generado contra 3.6 (nada que borre, renombre o agregue `NOT NULL` sin valor por defecto) y agregar a mano los índices parciales y los dos `CHECK` de 3.4 (el segundo con `OWNER_WITHDRAWAL` y `OWNER_CONTRIBUTION`) y el relleno de 3.6 punto 7 (sin `is_main`).
- [x] `npx prisma migrate deploy` y `npx prisma generate`. El archivo de migración se commitea el mismo día. _(2026-11-10: aplicada a la base real y commiteada en `e8316551f`, con el esquema.)_
- [ ] Aplicar la migración a la base de pruebas con el comando de `feature-pipeline.md` §4: `PRISMA_DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bunx prisma migrate deploy`. **Antes de seguir, leer que Prisma diga `127.0.0.1:54322`**; si dice otra dirección, detenerse y devolver `BLOQUEADO`. Si no conecta, `BLOQUEADO` pidiendo que se levante la base con `E:\personal-dev\lanzate-testdb\start-test-db.ps1` (§5). _(2026-11-10: aplicada a `lanzate_test`, según el coordinador.)_
- [x] `features/cash-registers/constants/cash-registers-release.constants.ts`: `CASH_REGISTERS_RELEASED = false`, `CASH_REGISTERS_PREVIEW_STORE_IDS` con las tiendas de prueba que indique Horacio (4.18). _(2026-11-10: `lo-de-mauri`, `cmva86xjc001hbsj6uowcj0t2`.)_
- [x] `features/cash-registers/utils/is-cash-registers-available.ts` (puro).
- [x] `features/cash-registers/constants/cash-registers.constants.ts`: `DEFAULT_MAIN_REGISTER_NAME = 'Caja principal'`, `CASH_AMOUNT_MAX = 99_999_999_999.99` (3.2), `CASH_MOVEMENT_CATEGORIES_BY_TYPE`, `RESULT_CATEGORY_TREATMENT` (P4 (a)).
- [x] `features/cash-registers/types/cash-registers.types.ts`.
- [x] `features/cash-registers/data/get-store-cash-settings.data.ts` (con la bandera: fuera de ella, `DISABLED`).
- [x] `features/cash-registers/data/create-cash-register.data.ts` y `ensure-main-cash-register.data.ts` (tienda → sucursal → advisory → insert).
- [x] `features/stores/services/create-store.service.ts` y `create-branch.service.ts`: crear la "Caja principal" en la misma transacción que la sucursal.
- [x] `features/subscriptions/types/subscription.ts`, `config/accountLimits.constants.ts` (`cashRegistersPerBranch`: 1 / 5 / 20) y `accountLimits.utils.ts` (`hasReachedCashRegistersPerBranchLimit`).
- [x] `features/cash-registers/utils/blocked-registers-by-plan.ts` (puro).

**Criterio de terminado:** migración aplicada a la base real y a la de pruebas, y commiteada; `migrate status` limpio;
`main-register-on-branch.dbtest.ts` pasa contra la base de pruebas; una tienda nueva y una sucursal
nueva traen su "Caja principal"; `bunx tsc --noEmit` sin errores nuevos; `bun lint` limpio en los archivos tocados.

**Tests de la etapa**
- Unitarios: `isCashRegistersAvailable` (fuera de la lista, en la lista, con `RELEASED`); `getStoreCashSettingsData` con la bandera apagada devuelve `DISABLED` aunque la fila diga `OPTIONAL`; `blockedRegistersByPlan` (FREE con 2 cajas bloquea la más nueva).
- `__tests__/features/cash-registers/main-register-on-branch.dbtest.ts`: alta de tienda y de sucursal crean exactamente una caja activa llamada "Caja principal"; `ensureMainCashRegisterData` dos veces no duplica. Se escribe y se corre en esta misma etapa, contra la base de pruebas: `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db main-register-on-branch`.
- Siguen pasando: `branch-limits.dbtest.ts`, `branch.data.dbtest.ts`.

**Prueba manual**
1. Crear una sucursal nueva en una tienda de prueba y abrir el POS: todo igual que antes.
2. Vender en efectivo y con tarjeta: todo igual.

---

## Etapa 2. Permisos de caja

Estado: hecha (2026-11-11, `37e64742`+`6f4560f8`). Revisión de código: LISTO (2 vueltas, `reviews/stage-2-code-review-1.md` y `-2.md`); tests: LISTO (`reviews/stage-2-tests-1.md`); prueba manual aprobada por Horacio. Hallazgos menores en `HALLAZGOS.md`.

**Depende de:** 1. **Avisar a Arturo antes** (permisos de empleados, diálogos de empleados).

**Objetivo:** los tres permisos nuevos, con sus preajustes (P5 (a)), ocultos en los diálogos con la bandera apagada.

**Tareas**
- [x] `features/employees/constants/employee-permissions.constants.ts`: `can_operate_cash_register` ("Operar caja"), `can_record_cash_movements` ("Movimientos de caja"), `can_supervise_cash_registers` ("Supervisar cajas"), y `CASH_PERMISSION_KEYS`.
- [x] `features/employees/constants/employee-defaults.constants.ts`: Encargado con los tres en `true`; Empleado con operar y movimientos en `true` y supervisar en `false` (P5 (a)). Actualizar el comentario del archivo.
- [x] `features/employees/types/employee.types.ts`: `StoreEmployeePermissions`, `InviteEmployeePayload`, `EditEmployeePayload` con las tres claves.
- [x] `features/employees/schemas/employee.schema.ts`: las tres claves en `employeeBaseSchema`.
- [x] `features/employees/data/insert-store-employee.data.ts`, `insert-store-invitation.data.ts` (las dos funciones), `update-store-employee.data.ts`, `get-employee-diff-snapshot.data.ts`, `services/invitation-acceptance.service.ts`: copiar las tres claves.
- [x] `features/stores/data/get-store-access-context.data.ts`: `EMPLOYEE_PERMISSIONS_SELECT`.
- [x] `features/employees/components/invite-employee-dialog.tsx` y `edit-employee-dialog.tsx`: ocultar `CASH_PERMISSION_KEYS` si `!isCashRegistersAvailable(storeId)`; los valores se mandan igual; "marcar todos" recorre solo las casillas visibles.
- [x] `features/global/constants/activity-diff-fields.constants.ts` y `messages/*.json` (`activityLog.fields`): las tres claves.

**Criterio de terminado:** en una tienda de prueba, los diálogos muestran las tres casillas con los preajustes; en una
tienda real, no se ven; editar un empleado sin tocar nada no cambia ningún permiso; tsc y lint limpios.

**Tests de la etapa**
- Unitarios: las tres claves en `PERMISSION_KEYS`; preajustes (Encargado los tres prendidos; Empleado supervisar apagado); `inviteEmployeeSchema` y `editEmployeeSchema` aceptan y exigen las tres; diálogos (con `render-with-intl`) sin las casillas con la bandera apagada, y "marcar todos" que no cambia las ocultas.
- Siguen pasando: `features/employees/__tests__/*.test.ts`.

**Prueba manual**
1. En una tienda de prueba, invitar un empleado como Encargado: las tres casillas prendidas. Cambiar el rol a Empleado: "Supervisar cajas" se apaga.
2. En una tienda real, abrir invitar y editar: no aparecen las casillas de caja.
3. Editar un empleado existente y guardar sin tocar nada: los permisos no cambian.

---

## Etapa 3. Servidor: abrir y ver el turno

Estado: hecha (2026-11-11, `e264e5c64`+`6c2cac1d2`). Revisión de código: `LISTO` (`reviews/stage-3-code-review-1.md`); tests: `LISTO` (`reviews/stage-3-tests-1.md`); prueba manual aprobada por Horacio (junto con las de las etapas 1 y 2). Hallazgos menores acumulados en `HALLAZGOS.md`.

**Depende de:** 2. **Base de pruebas:** la local de `feature-pipeline.md` §4 (`lanzate_test` en `127.0.0.1:54322`), con la migración de la etapa 1 ya aplicada (T28 del spec). Si `test:db` no conecta, el implementador devuelve `BLOQUEADO` pidiendo `start-test-db.ps1` (§5), sin usar otra base.

**Objetivo:** las reglas de 4.0, 4.3 y 4.4 como acciones probadas, sin pantalla todavía.

**Tareas**
- [x] Antes de empezar: `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db cash-registers` corre el `dbtest` de la etapa 1 contra la base de pruebas, y sigue pasando.
- [x] `features/cash-registers/data/cash-locks.data.ts`: los bloqueos de 4.0, con el JSDoc de la regla y de la tabla de caminos. Una línea en el JSDoc de `features/stores/data/lock-branches-for-stock.data.ts` que remite acá.
- [x] `features/cash-registers/data/ensure-main-cash-register.data.ts` (de la etapa 1): reemplazar el SQL en línea de la tienda y del advisory por `lockStoreForCashData` y `lockBranchCashRegistersAdvisoryData`, sacar el `TODO(stage 3)` y, si sigue abriendo su propia transacción, usar `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS` (4.0). Ver `reviews/stage-1-code-review-1.md`, hallazgos 2 y 3.
- [x] `services/get-cash-actor-context.service.ts`.
- [x] `data/get-shift-money-lines.data.ts` y `utils/compute-shift-expected.ts` (puro, por método, con MP verificado y no verificado).
- [x] `utils/apply-blind-visibility.ts` (puro; Q1: dueño y supervisor siempre con sumas).
- [x] `schemas/open-cash-shift.schema.ts`.
- [x] `services/open-cash-shift.service.ts` + `actions/open-cash-shift.action.ts` (4.3, con la relectura del empleado y el modo leído con `getStoreCashSettingsData(tx)` **después** de la tienda, nunca en la acción).
- [x] `data/get-cash-shift-summary.data.ts` + `actions/get-my-cash-shift.action.ts` (4.4).
- [x] `data/list-openable-registers.data.ts` + `actions/list-openable-registers.action.ts`.
- [x] `services/notify-cash-event.service.ts` (por ahora solo `fireLog`).
- [x] `features/cash-registers/constants/messages.ts` (`errors.cashRegisters.*`) y `messages/*.json`.
- [x] `features/global/constants/activity-log.constants.ts`: `CASH_SHIFT_OPENED`; entidad `CASH_SHIFT`. **Avisar a Arturo.**

**Criterio de terminado:** 4.3 y 4.4 se cumplen, incluidos los errores y la bandera; los `dbtest` de las etapas 1 y 3 corren contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- Unitarios: `computeShiftExpected` (apertura + efectivo − reembolsos de caja ± movimientos, sin el retiro de cierre; otros métodos por clave; MP verificado aparte); `applyBlindVisibility` (cajero sin sumas; dueño y supervisor con sumas, también en su turno).
- `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts` (9.1), con la lectura de los ajustes después de la tienda y antes del empleado.
- `__tests__/features/cash-registers/open-cash-shift.dbtest.ts`: caja ocupada; persona con turno en otra caja de la misma tienda (rechazo, por el índice parcial y el `P2002` traducido a `CASH_SHIFT_ALREADY_OPEN`) y en otra tienda (permitido, Q4); diferencia sin motivo; modo "Sin cajas"; tienda fuera de la bandera; caja bloqueada por plan; empleado sin "Operar caja" o dado de baja; los dos `CHECK` de `cash_movements` (monto ≤ 0 rechazado; movimiento sin turno con una categoría que no es retiro ni aporte rechazado).

**Prueba manual:** no hay pantalla. El usuario solo confirma que el POS y los empleados siguen igual.

---

## Etapa 4. Servidor: cerrar y movimientos

Estado: hecha (2026-11-11, `ba990b5ef`+`318b86048`). Revisión de código: `LISTO` (2 vueltas, `reviews/stage-4-code-review-1.md` y `-2.md` — hallazgo bloqueante de orden de bloqueos en anular movimiento, corregido); tests: `LISTO` (`reviews/stage-4-tests-1.md`); prueba manual aprobada por Horacio. Hallazgos menores acumulados en `HALLAZGOS.md`.

**Depende de:** 3.

**Objetivo:** las reglas de 4.5 y 4.7 (revelar, cerrar, cerrar sin conteo, movimientos). La corrección de conteo (4.6)
va en la etapa 13.

**Tareas**
- [x] `utils/requires-close-reason.ts` (puro: `|dif| > tolerancia`).
- [x] `schemas/close-cash-shift.schema.ts`, `schemas/cash-movement.schema.ts`, `schemas/void-cash-movement.schema.ts`.
- [x] `services/reveal-cash-shift-close.service.ts` + acción.
- [x] `services/close-cash-shift.service.ts` + acción: `CashShiftMethodTotal` (con `mpVerified`), retiro, `lastClosedCash`; `notifyCashEvent`.
- [x] `services/auto-close-cash-shift.service.ts` (sin acción; recibe `tx`; relee el estado).
- [x] `services/create-cash-movement.service.ts` + acción; `services/void-cash-movement.service.ts` + acción (solo turno abierto; el anulado en turno cerrado va en la etapa 8a). Los dos llaman a `notifyCashEvent`.
- [x] `data/list-cash-supplier-names.data.ts` + `actions/list-cash-supplier-names.action.ts`.
- [x] `features/global/constants/activity-log.constants.ts`: `CASH_SHIFT_CLOSED`, `CASH_MOVEMENT_CREATED`, `CASH_MOVEMENT_VOIDED`.
- [x] `messages/*.json`.

**Criterio de terminado:** el cierre deja todo lo de 4.5; los movimientos cumplen 4.7; los `dbtest` de la etapa corren contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- Unitarios: `requiresCloseReason` (300/500 no, 800/500 sí, 0/0 no, 1/0 sí, 500/500 no); categorías por tipo.
- `.../lock-order/close-shift-lock-order.test.ts` y `.../lock-order/movement-lock-order.test.ts` (9.1).
- `__tests__/features/cash-registers/cash-shift-close.dbtest.ts`: cerrar con efectivo, tarjeta, MP verificado, un reembolso de caja y movimientos (esperado correcto); motivo según tolerancia; retiro mayor al conteo rechazado; revelar guarda el primer conteo y no lo pisa; un supervisor cierra su propio turno sin revelar; movimiento después de revelar queda marcado; movimiento en turno cerrado rechazado; cierre sin conteo deja `lastClosedCash` = esperado; cierre sin conteo de un turno ya cerrado no hace nada.
- `__tests__/features/cash-registers/cash-shift-close-race.dbtest.ts`: un cobro con el turno en `SHARE` hace esperar al cierre, que lo cuenta; un movimiento y un cierre del mismo turno a la vez terminan sin deadlock.

**Prueba manual:** no hay pantalla. El usuario confirma que el POS sigue igual.

---

## Etapa 5. Servidor: ajustes de la tienda, cajas, retirar y aportar efectivo

Estado: hecha (2026-11-11, `b5b9837a3`+`ce601c767`). Revisión de código: `LISTO` (2 vueltas, `reviews/stage-5-code-review-1.md` y `-2.md` — hallazgo importante de mensajes genéricos de "caja en uso", corregido); tests: `LISTO` (`reviews/stage-5-tests-1.md`); prueba manual aprobada por Horacio. Hallazgos menores acumulados en `HALLAZGOS.md`.

**Depende de:** 4.

**Objetivo:** las reglas de 4.1, 4.2 y 4.17 (retirar y aportar efectivo con la caja libre) como acciones probadas.

**Tareas**
- [x] `schemas/store-cash-settings.schema.ts`, `data/upsert-store-cash-settings.data.ts`, `services/update-store-cash-settings.service.ts` + acción (4.1: tienda siempre bloqueada; bandera).
- [x] `schemas/cash-register.schema.ts`; `services/` + `actions/`: `create-cash-register`, `rename-cash-register`, `archive-cash-register` (sin marca de principal que pasar), `list-store-cash-registers` (4.2).
- [x] `schemas/register-cash-between-shifts.schema.ts` (retirar y aportar, con `CASH_AMOUNT_MAX`).
- [x] `services/withdraw-register-cash.service.ts` + acción (4.17: sin sucursal; relee `deletedAt` bajo la caja).
- [x] `data/record-register-cash-between-shifts.data.ts` (insert del movimiento sin turno y cambio de `lastClosedCash`, sin bloqueos propios; lo usan retirar, aportar y, en la etapa 16, asignar con aporte).
- [x] `services/contribute-register-cash.service.ts` + `actions/contribute-register-cash.action.ts` (4.17: modo leído después de la tienda, sucursal `KEY SHARE` antes de la caja, caja libre y no bloqueada por el plan).
- [x] `features/global/constants/activity-log.constants.ts`: `CASH_SETTINGS_UPDATED`, `CASH_REGISTER_CREATED`, `CASH_REGISTER_RENAMED`, `CASH_REGISTER_ARCHIVED`, `CASH_REGISTER_WITHDRAWAL`, `CASH_REGISTER_CONTRIBUTION`; entidad `CASH_REGISTER`.
- [x] `features/cash-registers/constants/messages.ts` y `messages/*.json`.

**Criterio de terminado:** 4.1, 4.2 y 4.17 se cumplen, con la bandera y los permisos; los `dbtest` de la etapa corren contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- `.../lock-order/admin-lock-order.test.ts` (9.1), con retirar (sin sucursal) y aportar (sucursal antes de la caja).
- `__tests__/features/cash-registers/cash-registers-admin.dbtest.ts`: crear con límite (FREE: la segunda rechazada); nombre repetido; archivar con efectivo (el mensaje nombra "Retirar efectivo"), con pendientes, con turno y la última; retirar efectivo (caja en uso rechazada, más que lo que hay rechazado, con la tienda en "Sin cajas" permitido, deja `lastClosedCash` bajo); aportar efectivo (caja en uso rechazada, caja bloqueada por plan rechazada, tienda en "Sin cajas" rechazada, deja `lastClosedCash` alto y el movimiento sin turno); pasar a "Sin cajas" con turno abierto rechazado; ajustes a `OPTIONAL` en una tienda fuera de la bandera rechazado; dos primeros guardados de ajustes a la vez sin `P2002`.

**Prueba manual:** no hay pantalla. El usuario confirma que la app sigue igual.

---

## Etapa 6. Pantalla de cajas

Estado: hecha; prueba manual aprobada por Horacio el 2026-11-12. Revisión de código 1: `CON OBSERVACIONES` (`reviews/stage-6-code-review-1.md`). Revisión de código 2: `CON OBSERVACIONES` en la sesión original; las observaciones quedaron resueltas en seguimiento documentado en `reviews/stage-6-code-review-2.md` (correcciones confirmadas, acción de listado sin uso eliminada, verificación focalizada completada). Tests vuelta 1: `LISTO` (`reviews/stage-6-tests-1.md`): 19/19 archivos y 122/122 tests pasan; `bunx tsc --noEmit`, ESLint focalizado y `git diff --check` pasan. Sin tests de base de datos ni `*.integration.test.ts`. PR #532 mergeado a `dev`; bump `v0.107.3` (`78708a7f0`) y tag anotado `v0.107.3` publicados.

**Depende de:** 5. **Avisar a Arturo** (navegación de la tienda; la lista completa de archivos está en `spec.md` §11.1, que la revisión 1 amplió).

**Objetivo:** configurar el modo, la tolerancia, el cierre ciego y el umbral; crear, renombrar, archivar y retirar
efectivo. Desde acá, el modo de las tiendas de prueba se cambia por pantalla.

**Tareas**
- [x] `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/page.tsx` + `loading.tsx` (con `ListSkeleton`): guard (dueño, `can_manage_branches` o `can_supervise_cash_registers`, y la bandera; si no, `notFound()`). Leer antes la guía de rutas de `node_modules/next/dist/docs/`.
- [x] `features/cash-registers/components/admin/`: `cash-registers-page-content.tsx`, `cash-register-row.tsx` (+ `CASH_REGISTER_ROW_GRID_CLASSNAME` en `constants/`), `cash-register-form-dialog.tsx`, `cash-settings-panel.tsx`, `register-cash-between-shifts-dialog.tsx` (retirar y aportar, un solo diálogo con `mode`).
- [x] `features/stores/constants/store-admin-sidebar.constants.tsx`: "Cajas" en el submenú de Operaciones, después de Empleados, sin atajo propio.
- [x] `features/stores/components/store-side-nav.tsx`: filtrar "Cajas" por `href` (dueño, `can_manage_branches` o `can_supervise_cash_registers`, y la bandera). Revisar que los filtros por índice existentes (1 y 2) siguen apuntando a Sucursales y Empleados.
- [x] `features/stores/components/bottom-nav/operations-actions-panel.tsx`: la misma entrada en el celular.
- [x] `features/stores/constants/store-page-header.constants.ts`: `"cash-registers"` en `getOperationsSubsectionConfig`.
- [x] `messages/*.json`.

**Criterio de terminado:** la pantalla muestra cada caja con su estado y permite configurarlas según la sección 7 del
spec, en pantalla y en el servidor; en una tienda real no aparece ni la entrada ni la ruta.

**Tests de la etapa**
- Unitarios en `__tests__/features/cash-registers/cash-registers-menu-visibility.test.tsx` (menú de escritorio y celular por permiso/bandera), `cash-registers-screen.test.tsx` (supervisor y configurador; estados Libre, En uso y Bloqueada por el plan; aporte oculto en "Sin cajas") y `store-cash-settings.schema.test.ts` (tolerancia cero y umbral vacío/nulo). **LISTO:** las pruebas focalizadas y de regresión de navegación/i18n pasan; resultados en `reviews/stage-6-tests-1.md`.

**Prueba manual**
1. En la tienda de prueba, entrar a Operaciones → Cajas. Cambiar el modo a "Opcional", tolerancia $500, cierre ciego prendido.
2. En `lo-de-mauri` (plan FREE), crear "Mostrador 2": avisa el límite del plan y no la crea.
   - **Decisión de Horacio (2026-11-12):** las dos cuentas de prueba disponibles son FREE, así que a mano se prueba solo el caso FREE. El caso PRO ("se crea") no se prueba a mano: queda cubierto por tests (los `dbtest` de la etapa 5, `cash-registers-admin.dbtest.ts`, y los de componente de esta etapa).
3. Con un empleado de prueba que solo tiene "Supervisar cajas": ve Cajas en el menú y la pantalla, sin los botones de configurar.
4. En la Caja principal (libre), "Aportar efectivo" $5.000 con motivo: el efectivo de la fila sube $5.000. "Retirar efectivo" $2.000: baja $2.000.
5. En una tienda real, como dueño: no aparece "Cajas" en el menú, y la URL da "no encontrado".

---

## Etapa 7. Venta del POS y cobro posterior con turno (servidor)

Estado: hecha (2026-11-12, `1228a5a5e`+`10515d3a9`). Revisión de código 1: `LISTO` (`reviews/stage-7-code-review-1.md`); tests 1: `LISTO` (`reviews/stage-7-tests-1.md`); prueba manual aprobada por Horacio. Hallazgos menores en `HALLAZGOS.md`. PR #533 mergeado a `dev`; bump `v0.107.4` y tag publicados.

**Depende de:** 3. **Ventana de cuidado** (no mergear entre el ~10/12 y el ~18/12).

**Objetivo:** filas 1 a 6 de la tabla 5.1: la venta del POS (en línea y sin conexión) y "Registrar pago" quedan en el
turno que corresponde.

**Tareas**
- [x] `features/cash-registers/services/resolve-payment-cash-shift.service.ts` (tabla de 4.0, con P3 (b)).
- [x] `features/cash-registers/data/create-cash-shift-adjustments.data.ts` (filas por método con `groupId`).
- [x] `features/sales/types/order-creation.types.ts`, `types/pos-order-rules.types.ts`, `schemas/order-creation.schema.ts`: `cashShiftId`, `cashActor`, `paidAt`, avisos `CASH_SHIFT_UNKNOWN` y `CASH_SHIFT_MISSING`.
- [x] `features/sales/data/add-order-payment.data.ts`: `cashShiftId` y `paidAt`.
- [x] `features/sales/services/create-order-transaction.service.ts`: solo con `channel === 'POS'`, resolver el turno entre las sucursales y el número de venta (turno `SHARE`); pasar `cashShiftId` y `paidAt` (sin conexión: `moment.placedAt ?? now`); ajuste `LATE_OFFLINE_SALE` si el turno está cerrado y `notifyCashEvent` después del commit; actualizar el JSDoc de concurrencia.
- [x] `features/sales/services/create-pos-order.service.ts`, `actions/create-pos-order.action.ts`: pasar el actor de caja.
- [x] `features/sales/services/add-order-payment.service.ts`, `actions/add-order-payment.action.ts`: turno de quien cobra.
- [x] `features/sales/utils/describe-offline-warnings.ts` y `messages/*.json`. (`features/sales/constants/messages.ts` no se tocó: las claves de error de turno viven en `features/cash-registers/constants/messages.ts`; ver "Lo que cambió al implementar" del spec. Revisión: `reviews/stage-7-code-review-1.md`.)

**Criterio de terminado:** filas 1 a 6 de 5.1 como dice la tabla; con "Sin cajas" o fuera de la bandera, nada cambia
salvo `paidAt` sin conexión; los `dbtest` nuevos y los que "siguen pasando" corren contra la base de pruebas y pasan;
tsc y lint limpios.

**Tests de la etapa**
- Unitarios: `resolvePaymentCashShift` con todas las filas de la tabla de 4.0 (con `tx` falso).
- `.../lock-order/sales-paths-lock-order.test.ts`, casos de venta y cobro (9.1).
- `__tests__/features/cash-registers/sale-to-shift.dbtest.ts`: venta en `REQUIRED` sin turno (empleado rechazado, dueño "sin caja"); venta en otra sucursal rechazada; `CASH_SHIFT_CHANGED`; venta sin conexión a un turno cerrado (pago vinculado + ajuste; `paidAt` de la venta); turno desconocido sin conexión (sin caja + aviso); cobro posterior en efectivo sin turno (en `REQUIRED`, empleado rechazado; en `OPTIONAL`, "sin caja"; tarjeta siempre permitida).
- Siguen pasando: `later-payments.dbtest.ts`, `create-pos-order.data.dbtest.ts`, `payment-surcharges.dbtest.ts`, `pos-order-schema.test.ts`, `pos-order-rules.test.ts`, `offline-queue-rules.test.ts`.

**Prueba manual**
1. En una tienda real: vender en efectivo y con tarjeta, cobrar un "Pagar después". Todo igual que antes.
2. Revisar el detalle de una venta sin conexión: los avisos nuevos no aparecen si no corresponden.

---

## Etapa 8a. Cambios, anulaciones y reembolsos locales con turno (servidor)

Estado: hecha (2026-11-12, `0c0fb6ce2`+`b1c2ca1a2`, más `d61bb6f34`). Revisión de código 1: `LISTO` con menores (`reviews/stage-8a-code-review-1.md`); tests 1: `LISTO` (`reviews/stage-8a-tests-1.md`); prueba manual aprobada por Horacio (solo lo que se ve hoy: los casos con turno se cubren con tests hasta las etapas 9 a 11). Aparte, `d61bb6f34` agrega los textos de Historial que faltaban de las etapas 4 y 5 (hallazgo de la prueba manual). Dos tests viejos de ventas fallan por motivos ajenos a la etapa (ver el informe). PR #534 mergeado a `dev`; bump `v0.107.5` y tag publicados.

**Depende de:** 4 y 7. **Ventana de cuidado.**

**Objetivo:** filas 7 a 10 de la tabla 5.1: R6, ajustes de turnos cerrados con su aviso, y medio del reembolso local y
de la seña.

**Tareas**
- [x] `features/sales/services/change-order-payment-method.service.ts`, `actions/change-order-payment-method.action.ts`, `types/order-management.types.ts`, `schemas/order-management.schema.ts`: R6, `reason`, herencia de turno y `paidAt`, ajuste y `notifyCashEvent` (`LATE_ADJUSTMENT`).
- [x] `features/sales/data/void-order-payment.data.ts`, `services/void-order-payment.service.ts`, `actions/void-order-payment.action.ts`: igual.
- [x] `features/sales/data/create-order-refund.data.ts` (sin cambios de código: hace `...input`, el tipo `CreateOrderRefundDataInput` ya trae `cashSource` y `cashShiftId`), `services/create-order-refund.service.ts`, `actions/create-order-refund.action.ts`: `cashSource`.
- [x] `features/sales/services/cancel-order.service.ts`, `actions/cancel-order.action.ts`: `cashSource` de la seña.
- [x] `features/cash-registers/actions/get-refund-cash-check.action.ts` (aviso R4, solo booleano, permiso del diálogo).
- [x] `features/cash-registers/services/void-cash-movement.service.ts`: anulado en turno cerrado (ajuste `MOVEMENT_VOIDED` y aviso).
- [x] `messages/*.json`.
- [x] Hallazgo abierto de la etapa 7: `SET LOCAL lock_timeout = '10s'` al empezar la transacción de `features/sales/services/add-order-payment.service.ts`.

**Criterio de terminado:** filas 7 a 10 de 5.1 como dice la tabla; con "Sin cajas", nada cambia; los `dbtest` corren
contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- Unitarios: armado de ajustes (cambio: −viejo +nuevo con el mismo `groupId`; anulación; movimiento).
- `.../lock-order/sales-paths-lock-order.test.ts`, casos de cambio y reembolso (9.1).
- `__tests__/features/cash-registers/payment-changes-and-refunds.dbtest.ts`: cambio de método en turno abierto ajeno (cajero rechazado, supervisor sí); cambio en turno cerrado (supervisor con motivo; ajustes; el pago nuevo hereda turno y hora); anulación en turno cerrado; reembolso desde la caja (con y sin turno, en `OPTIONAL` y `REQUIRED`; dueño sin caja) y fuera de la caja; seña devuelta desde la caja; anular un movimiento de turno cerrado (supervisor, ajuste).
- Siguen pasando: `later-payments.dbtest.ts`, `order-cancel-refund.service.dbtest.ts`.

**Prueba manual**
1. En una tienda real: cambiar el método de un pago, anular el pago de una seña, reembolsar y cancelar con seña. Todo igual que antes.

---

## Etapa 8b. Reembolsos y contracargos de Mercado Pago (servidor)

Estado: hecha (2026-11-12, `39eab34e3`+`4215b5cac`). Revisión de código 1: `LISTO` con menores (`reviews/stage-8b-code-review-1.md`); tests 1: `LISTO` (`reviews/stage-8b-tests-1.md`); prueba manual aprobada por Horacio (solo que los reembolsos por MP sigan igual: los casos con turno cerrado se cubren con tests hasta las etapas 9 y 10). PR #535 mergeado a `dev`; bump `v0.107.6` y tag publicados.

**Depende de:** 8a. **Ventana de cuidado.**

**Objetivo:** filas 12a a 13b de la tabla 5.1: un solo ajuste `MP_REVERSAL` por reembolso de un pago de un turno cerrado,
llegue por donde llegue (4.11).

**Tareas**
- [x] `features/cash-registers/data/record-mp-reversal-adjustment.data.ts` (4.11, `ON CONFLICT DO NOTHING`).
- [x] `features/sales/data/record-mp-refunds.data.ts` (pasos 1 y 2, `reversalShiftIds`), `types/webhook.types.ts`, `services/apply-mp-payment-to-order.service.ts` (avisos después del commit).
- [x] `features/marketplace/services/process-mp-refund.service.ts`: el helper en las tres ramas del paso 3 y en "ya reembolsado" (`:185-200`).

**Criterio de terminado:** filas 12a a 13b de 5.1 como dice la tabla; un pago sin turno no hace ninguna consulta de
cajas; los `dbtest` corren contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- Unitarios: armado del ajuste de MP.
- `.../lock-order/mp-reversal-lock-order.test.ts` (9.1).
- `__tests__/features/cash-registers/mp-reversal-adjustment.dbtest.ts`: con el pago en un turno cerrado, un solo ajuste en cada orden de llegada (webhook por el paso 1 y después Lanzate; webhook por el paso 2 y después Lanzate; Lanzate primero y después el webhook; "ya reembolsado"); ninguno si el turno estaba abierto; contracargo.
- Siguen pasando: `order-payment-webhook-refund.dbtest.ts`, `mp-payment-change.dbtest.ts`.

**Prueba manual**
1. En una tienda real con Mercado Pago: reembolsar por MP una venta del POS cobrada con QR. Todo igual que antes.

---

## Etapa 9. POS: abrir caja y vender con turno

Estado: hecha (2026-11-12, `5eedcb5fa`+`7604586de`). Revisión de código: `LISTO` (2 vueltas, `reviews/stage-9-code-review-1.md` y `-2.md`; los hallazgos 1 a 4 de la vuelta 1, corregidos). Tests: `LISTO` (`reviews/stage-9-tests-1.md`, 81 tests nuevos; tsc en 0). Prueba manual aprobada por Horacio. PR #536 mergeado a `dev`; bump `v0.107.7` y tag publicados. Hallazgos menores en `HALLAZGOS.md`.

**Depende de:** 6 y 7. **Ventana de cuidado** (no mergear entre el ~10/12 y el ~18/12): cambia el checkout, la cola sin
conexión y el selector de sucursal del POS de todas las tiendas (T31 del spec).

**Objetivo:** que el cajero vea su turno, abra caja, venda con la sucursal fija y que las ventas (también las sin
conexión) lleven su turno. Resuelve R-12.

**Tareas**
- [x] `features/cash-registers/hooks/use-my-cash-shift.ts` (lee `getMyCashShiftAction`, recarga al abrir, cerrar y ante `CASH_SHIFT_CHANGED`). Si `!isCashRegistersAvailable(storeId)`, **no llama** a la acción y devuelve "sin cajas". Si la primera carga falla, devuelve "sin cajas" (no se muestra nada); si falla una recarga con un modo ya conocido distinto de `DISABLED`, devuelve el error para la barra (6.1).
- [x] `features/cash-registers/components/pos/pos-cash-shift-bar.tsx` (6.1, sin atajo).
- [x] `features/cash-registers/components/pos/open-cash-shift-dialog.tsx` (6.1).
- [x] `features/cash-registers/components/pos/pos-cash-shift-required-state.tsx` (`EmptyState`).
- [x] `features/sales/components/pos-page-content.tsx`, `pos-header.tsx`: montar la barra y el estado obligatorio. (Más `PosCashShiftProvider` en `features/cash-registers/context/pos-cash-shift-context.tsx`, `usePosCashShift` y el diálogo de apertura montado una vez; ver "Lo que cambió al implementar" del spec.)
- [x] `features/sales/components/pos-branch-selector.tsx`: fija con turno; sin turno, recordar la última por persona y tienda (`localStorage`) en vez de la principal, validada contra las sucursales activas. **Lo de "sin turno" no depende de la bandera (R-12): se puede sacar como PR chico si el lanzamiento lo necesita antes.**
- [x] `features/sales/components/checkout-form/pos-checkout-form-content.tsx`: `cashShiftId` en `orderData` (también en la cola); `CASH_SHIFT_CHANGED` y `CASH_SHIFT_REQUIRED` en `resolvePosOrderErrorAction`.
- [x] `features/sales/utils/classify-sync-error.ts`: confirmar que ningún error de caja manda una venta encolada a revisión (el servidor no los tira sin conexión) y cubrirlo con un test. (Confirmado sin cambios; el test lo escribe el tester.)
- [x] `messages/*.json`.

**Criterio de terminado:** en la tienda de prueba, en "Opcional" y "Obligatorio", se abre caja desde el POS, la sucursal
queda fija y las ventas quedan vinculadas; en "Sin cajas" y en las tiendas reales el POS se ve como hoy (salvo la
sucursal recordada).

**Tests de la etapa**
- Componentes (`render-with-intl`): la barra en los tres modos; el diálogo de apertura (solo cajas libres, motivo al diferir, bloqueada por plan deshabilitada); el estado obligatorio para empleado y no para dueño; selector de sucursal deshabilitado con turno.
- Unitarios: la clave de la sucursal recordada; la recordada archivada se descarta; `classifySyncError` con los errores de caja; `useMyCashShift` sin la bandera no llama a la acción, y con la primera carga fallida no muestra nada.

**Prueba manual**
1. En la tienda de prueba, poner "Opcional" desde Operaciones → Cajas. Abrir el POS: aparece "Sin turno" y "Abrir caja".
2. Abrir caja contando lo mismo que quedó: abre sin pedir motivo. En otra prueba, contar otro monto: pide motivo.
3. Con turno, intentar cambiar de sucursal: el selector está fijo y explica por qué.
4. Vender en efectivo y con tarjeta. Cortar la red (F12 → Network → Offline), vender, volver: la venta sube y queda en el turno.
5. Pasar la tienda a "Obligatorio", entrar como empleado sin turno: no deja vender. Entrar como dueño: avisa pero vende.
6. Cerrar el POS sin turno, volver a abrirlo: recuerda la última sucursal elegida. Archivar esa sucursal y volver: usa la principal.
7. En una tienda real: el POS no muestra nada de cajas y vende como antes (solo cambia que recuerda la sucursal). Con F12 → Network, no aparece ninguna llamada a la acción del turno.

---

## Etapa 10. POS: cerrar caja y movimientos

Estado: hecha (2026-11-13, `c7635b86f`+`3016b2d50`). Prueba manual aprobada por Horacio. PR #537 mergeado a `dev`; bump `v0.107.8` y tag publicados. Tests vuelta 3: `LISTO` (`reviews/stage-10-tests-3.md`: 5 tests nuevos y 2 ampliados sobre la revalidación al cambiar; diálogo de cierre 37/37, unitarios del área 33/33 archivos y 504 tests, `tsc` en 0). Antes: en tests (revisión de código 4: `LISTO`, `reviews/stage-10-code-review-4.md`). Antes: en revisión (corrección: hallazgo 1, bloqueante, de `reviews/stage-10-tests-2.md`: después de un error en un `NumberField` del cierre, corregir el valor no dejaba enviar. `noValidate` en el `<form>` del cierre y revalidación al cambiar un campo con error en `use-close-cash-shift.ts`; los 32 tests del diálogo pasan). Antes: en tests (corrección chica: hallazgo 2 de `reviews/stage-10-tests-1.md`, opción (b) de Horacio, el retiro sin tope en el campo. Revisión de código 3: `LISTO` (`reviews/stage-10-code-review-3.md`); falta que el tester ajuste el test que fijaba el recorte). Antes: lista para QA manual. Tests vuelta 1: `LISTO` (`reviews/stage-10-tests-1.md`: 90 tests nuevos; unitarios del área 33/33, dbtests de `cash-registers` 8/8, `tsc` en 0; 3 menores sin código de la app a corregir). Revisión de código 1: `CON OBSERVACIONES` (`reviews/stage-10-code-review-1.md`: 1 importante, el permiso para anular en el servidor, y 5 menores). Corrección de la revisión 1: los seis hallazgos, resueltos (ver `HALLAZGOS.md`). Revisión de código 2: `LISTO` (`reviews/stage-10-code-review-2.md`: los seis, verificados, y 2 menores nuevos, abiertos en `HALLAZGOS.md`). Las casillas están verificadas contra el código.

**Depende de:** 4 y 9.

**Objetivo:** cerrar el turno en pasos (con cierre ciego) y registrar ingresos y egresos desde el POS.

**Tareas**
- [x] `features/cash-registers/components/pos/pos-cash-shift-panel.tsx` (`SheetDrawer`). (Se abre con un clic en el badge de la barra; el estado de panel y diálogos vive en `PosCashShiftDialogsProvider`, ver "Lo que cambió al implementar" del spec.)
- [x] `features/cash-registers/components/pos/close-cash-shift-dialog.tsx` y sus pasos (`close-step-checklist.tsx`, `close-step-count.tsx`, `close-step-result.tsx`, `close-step-withdrawal.tsx`, `close-step-done.tsx`).
- [x] `features/cash-registers/components/pos/cash-movement-dialog.tsx`, con autocompletado de proveedor (`cash-supplier-name-field.tsx`).
- [x] `features/cash-registers/components/cash-movement-list.tsx` (anulado tachado, "registrado al cierre", botón Anular con motivo en `void-cash-movement-dialog.tsx`).
- [x] `features/cash-registers/hooks/use-close-cash-shift.ts` (estado de los pasos; sin revelar para dueño y supervisor, Q1).
- [x] `messages/*.json`.
- [x] Arreglo pendiente de la etapa 9 (`HALLAZGOS.md`, revisión 2, hallazgo 1), aprobado por Horacio: `requestOpenDialog` sin respuesta conocida no avisa "no tenés permiso", y `CASH_SHIFT_REQUIRED` pide abrir caja solo si la recarga falló o la venta sigue bloqueada.

**Criterio de terminado:** el cierre ciego no muestra el esperado hasta contar (salvo a dueño y supervisores); el motivo
se pide según la tolerancia; el retiro deja lo que queda en caja; MP verificado no se declara; los movimientos se cargan
y se anulan.

**Tests de la etapa**
- Componentes: cierre ciego (sin esperado en el paso 2, con esperado en el 3); cierre no ciego (esperado en vivo); supervisor en su propio turno con cierre ciego (esperado en vivo); motivo según tolerancia; retiro mayor al conteo bloqueado; MP verificado sin campo de declarado; diálogo de movimiento con categorías por tipo y proveedor obligatorio.

**Prueba manual**
1. Con turno abierto (empleado de prueba sin "Supervisar cajas"), cargar un egreso "Gastos del local" de $1.000 y un ingreso "Ingreso de cambio" de $5.000.
2. Vender $10.000 en efectivo. Abrir "Cerrar caja": primero pregunta por pagos y gastos; contar sin ver el esperado; ver la diferencia.
3. Con tolerancia $0, contar $100 de menos: pide motivo. Contar exacto: no pide nada.
4. Después de ver la diferencia, volver y cargar un egreso: queda marcado "registrado al cierre".
5. Retirar una parte y confirmar: muestra lo que queda en caja. Abrir caja de nuevo: "En el cierre anterior quedaron $X".
6. Anular un movimiento con el turno abierto: queda tachado.
7. Como dueño, abrir y cerrar un turno propio: ve el esperado desde el principio.

---

## Etapa 11. Detalle de la orden: reembolsos, seña, cobros y cambios

Estado: hecha (2026-11-13, `11a0ebbbb`+`72632c1f6`, corrección `a12f1a0fc`). Chequeo manual de la corrección aprobado por Horacio. PR #540 mergeado a `dev`; bump `v0.107.11` y tag publicados. Antes: lista para QA manual (corrección chica después de la prueba manual; tests vuelta 2 `LISTO` en `reviews/stage-11-tests-2.md`: 39/39 archivos, 578 tests, `tsc` en 0; revisión de código 2 `LISTO` en `reviews/stage-11-code-review-2.md`: la línea de caja de cada pago solo en pagos `CAPTURED`, decisión de Horacio a la pregunta 1 de `reviews/stage-11-tests-1.md` y al menor 3 de `reviews/stage-11-code-review-1.md`). Antes: hecha (2026-11-13, `11a0ebbbb`+`72632c1f6`). Prueba manual aprobada por Horacio. Tests vuelta 1: `LISTO` (`reviews/stage-11-tests-1.md`: 80 tests nuevos; unitarios y regresión 39/39 archivos, 574 tests; `order-detail-cash-context.dbtest.ts` 6/6 contra la base local, corrido por el coordinador el 2026-11-13 después de levantar la base; `tsc` en 0). Revisión de código 1: `LISTO` (`reviews/stage-11-code-review-1.md`).

**Depende de:** 8a y 9. **Ventana de cuidado.**

**Objetivo:** que el detalle de la orden pida el medio del reembolso y aplique las reglas de caja en cobros, cambios y
anulaciones.

**Tareas**
- [x] `features/sales/components/order-detail/order-refund-dialog.tsx`: `ToggleGroup` del medio, opción de caja deshabilitada sin turno (habilitada para el dueño), aviso R4.
- [x] `features/sales/components/order-detail/cancel-order-dialog.tsx`: medio de la devolución de la seña.
- [x] `features/sales/components/order-detail/add-payment-dialog.tsx`: efectivo deshabilitado para un empleado sin turno, solo en `REQUIRED` (P3 (b)).
- [x] `features/sales/components/order-detail/change-payment-method-dialog.tsx`, `payment-card-row.tsx`: botones según R6, motivo y aviso con turno cerrado.
- [x] `features/sales/data/get-order-detail.data.ts`, `types/order-detail.types.ts`, `components/order-detail/order-detail-payments-fetcher.tsx`, `order-detail-payments-list.tsx`: caja y cajero de cada pago, estado del turno, y el contexto de caja del que mira (modo efectivo, para R6 y el medio). La línea de caja de cada pago ("Caja principal · turno de Ana" o "Sin caja") **no se muestra** si el modo efectivo es `DISABLED` (6.2).
- [x] `messages/*.json`.

**Criterio de terminado:** con "Sin cajas" o fuera de la bandera, el detalle de la orden se ve como hoy: los diálogos y
también la lista de pagos, sin la línea "Sin caja"; con cajas, cada diálogo cumple 6.2.

**Tests de la etapa**
- Componentes: medio del reembolso (deshabilitado sin turno, habilitado para el dueño, oculto en "Sin cajas"); efectivo en "Registrar pago" (deshabilitado sin turno solo en `REQUIRED`); botones según R6; motivo con turno cerrado; la línea de caja de cada pago oculta en `DISABLED` y visible en `OPTIONAL`.

**Prueba manual** (en la tienda de prueba)
1. Como empleado con turno: reembolsar $500 "Efectivo de la caja". Cerrar el turno: el esperado bajó $500.
2. Como empleado sin turno: la opción de caja aparece deshabilitada con la explicación; "Fuera de la caja" funciona.
3. Como dueño sin turno: la opción de caja dice "Queda sin caja".
4. Reembolsar más que el efectivo esperado: aparece el aviso, pero deja confirmar.
5. Cancelar un pedido con seña y devolverla desde la caja.
6. En "Obligatorio", cobrar en efectivo un pedido online como empleado sin turno: no deja; con tarjeta, sí. En "Opcional": deja, y el pago figura "Sin caja".
7. Como cajero B, mirar un pago del turno abierto de A: no aparecen "Cambiar método" ni "Anular". Como supervisor, sí.
8. Como supervisor, cambiar el método de un pago de un turno cerrado: pide motivo; en el turno aparece el ajuste.
9. En una tienda real, abrir el detalle de una venta: los pagos no muestran "Sin caja" ni nada de cajas.

---

## Etapa 12. POS: últimas órdenes (S1 + R-11) y ticket de cierre

Estado: hecha (2026-11-14, `04699f27a`+`777fa4a34`). Prueba manual aprobada por Horacio (incluidos los pendientes de la 14a con turno abierto). PR #541 mergeado a `dev`; bump `v0.107.12` y tag publicados. Antes: lista para QA manual (implementación 2026-11-13; causa de R-11 y diferencias con el plan en "Lo que cambió al implementar", etapa 12, del spec). Revisión de código 1: `CON OBSERVACIONES` (`reviews/stage-12-code-review-1.md`), un hallazgo bloqueante: la recarga automática después de una venta sin conexión llama a una acción de servidor dentro de `startTransition` sin `try/catch`, y el error de red cae en el `error.tsx` y tapa el POS; vuelve al implementador. Las casillas marcadas están verificadas contra el código. Corrección del hallazgo 1 (2026-11-14): los hooks atrapan el rechazo y conservan las filas, y el evento ya no sale de una venta encolada; vuelve a revisión. Revisión de código 2: `LISTO` (`reviews/stage-12-code-review-2.md`). Tests vuelta 1 (`reviews/stage-12-tests-1.md`): `BLOQUEADO` solo por la base de pruebas apagada (`drawer-scope.dbtest.ts` escrito, no ejecutado: P1001 contra 127.0.0.1:54322); los unitarios nuevos y la regresión pasan (45 archivos, 628 tests) y `tsc` queda en 0. Tests vuelta 2 (`reviews/stage-12-tests-2.md`): `LISTO`. Con la base levantada, `drawer-scope.dbtest.ts` falló por un error del test (los `beforeAll` anidados corrían antes de tiempo), no del código; corregido, 21/21, y `later-payments.dbtest.ts` 22/22.

**Depende de:** 10. **Ventana de cuidado.**

**Objetivo:** que el cajón y el widget muestren solo lo del turno cuando hay uno abierto (sin turno, toda la tienda como
hoy, con el día argentino; requisitos §13.4), se actualicen después de cada venta, y que el cierre imprima su ticket.

**Tareas**
- [x] Reproducir R-11 antes de cambiar nada y anotar la causa en el informe. (Dos causas: el widget solo pedía al cambiar de tienda, y el cajón contaba "hoy" desde la medianoche UTC del servidor; ver el spec.)
- [x] `features/sales/data/get-last-orders-for-drawer.data.ts`, `actions/get-last-orders-for-drawer.action.ts`, `hooks/use-pos-last-orders-drawer.ts`: con turno abierto, alcance por turno; sin turno (y siempre en "Sin cajas" o fuera de la bandera), **toda la tienda, como hoy**; "hoy" desde la medianoche argentina (`startOfDayInTimeZone`). **El día argentino no depende de la bandera (R-11) y no cambia qué órdenes se ven, solo desde cuándo.**
- [x] `features/sales/data/get-last-orders-by-store.data.ts`, `actions/get-last-orders.action.ts`, `hooks/use-pos-last-orders.ts`: mismo alcance; recarga al terminar una venta (evento después de `onSuccess` en `pos-page-content.tsx`). **La recarga no depende de la bandera (R-11): se puede sacar como PR chico, junto con el día argentino, si el lanzamiento la necesita antes.**
- [x] `app/[locale]/(print)/stores/[subdomain]/cash-shifts/[shiftId]/print/page.tsx` (bandera; si no, `notFound()`) + `features/cash-registers/components/print/cash-shift-receipt.tsx` (S12, con `PrintPageShell` de `features/sales/components/print/print-page-shell.tsx`) + `data/get-cash-shift-receipt.data.ts` + permiso de la sección 7 del spec.
- [x] Botón "Imprimir ticket" en el último paso del cierre.
- [x] Revisar y actualizar `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts`. (Revisado: la firma de la acción no cambió y `tsc` queda en 0, pero el caso "excludes yesterday" falla de 21 a 24 h porque arma su "hoy" en UTC; queda para el tester, ver `HALLAZGOS.md`. Actualizado por el tester el 2026-11-14: `reviews/stage-12-tests-1.md`.)

**Criterio de terminado:** un cajero con turno ve solo sus ventas; sin turno, y en las tiendas sin cajas, las de hoy
(día argentino) de toda la tienda, como antes; ambas listas se actualizan solas; el ticket trae todo lo de S12.

**Tests de la etapa**
- Unitarios: el filtro del cajón según haya turno o no (sin turno: toda la tienda, sin filtro de sucursal) y el día argentino; la recarga después de una venta; el ticket con los datos de S12 (render con `render-with-intl`).
- `__tests__/features/cash-registers/drawer-scope.dbtest.ts`: con turno, solo ventas con pagos de ese turno o creadas por el cajero desde la apertura; sin turno, las ventas de todas las sucursales desde la medianoche argentina (una de las 23:30 del día anterior no aparece).
- Siguen pasando: `__tests__/features/sales/actions/get-last-orders-for-drawer.action.test.ts` (actualizado).

**Prueba manual**
1. En la tienda de prueba, con dos cajeros en dos cajas, vender en cada una: cada uno ve solo sus ventas.
2. Sin turno, vender en dos sucursales distintas: el cajón muestra las dos, como antes.
3. Vender y mirar el widget de últimas órdenes: aparece sin recargar la página (también en una tienda real).
4. Después de las 21 h (o con la hora del sistema cambiada), revisar que "hoy" es el día argentino.
5. Cerrar un turno e imprimir el ticket: revisar cada dato de S12.

---

## Etapa 13. Historial y detalle de turnos

Estado: hecha (2026-11-15, `947270d92`+`3e8cc71cb`). Prueba manual aprobada por Horacio. PR #543 mergeado a `dev` (`5ea9689f7`); bump `v0.107.14` y tag publicados. Antes: lista para QA manual (rama `feature/cash-shifts-history`, desde `dev` v0.107.12; la toma Horacio). Tests vuelta 1 (`reviews/stage-13-tests-1.md`, 2026-11-15): `LISTO`; `cash-shift-history.dbtest.ts` 24/24 contra la base de pruebas, regresión de base de cajas 12/12 archivos (210 tests), unitarios de cajas 41/41 archivos (617 tests), `tsc` en 0; tres menores (uno ajeno, ya conocido). Antes: en tests. Implementación 2026-11-14, sin commits todavía. Revisión de código 1: `LISTO` (`reviews/stage-13-code-review-1.md`), siete menores y una pregunta. Decisiones de Horacio (2026-11-14): solo el dueño y quien supervisa cajas ven el detalle de un turno, también el abierto (opción (c)); los menores 1 (nombre del hook) y 2 (props requeridas) se corrigieron, los 3 a 6 quedan anotados en `HALLAZGOS.md`. Revisión de código 2: `LISTO` (`reviews/stage-13-code-review-2.md`); `tsc` en 0 y ESLint limpio. Las casillas marcadas están verificadas contra el código. Diferencias con el plan en "Lo que cambió al implementar", etapa 13, del spec.

**Depende de:** 6, 8a y 10 (cerrar un turno ajeno usa el diálogo de cierre de la 10).

**Objetivo:** ver el historial y el detalle de los turnos, cerrar turnos ajenos y corregir conteos.

**Tareas**
- [x] `services/` + `actions/`: `correct-cash-shift-count` (4.6, con `notifyCashEvent`), `list-cash-shifts` (filtros), `get-cash-shift-detail` (con los movimientos entre turnos, retiros y aportes con la caja libre, y el primer conteo); cerrar turno ajeno con `close-cash-shift`. (Sin acción `get-cash-shift-detail`: la página de servidor llama a `getCashShiftDetailService` directo, para no dejar una acción sin consumidor; cerrar un turno ajeno lee el turno con `getCashShiftForCloseAction`, nueva. Ver el spec.)
- [x] `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/shifts/[shiftId]/page.tsx` (bandera y permiso).
  - **Heredado de la etapa 6** (`reviews/stage-6-code-review-1.md`): el `loading.tsx` de `operations/cash-registers/` (esqueleto de la lista de cajas) también se aplica a esta ruta hija; agregarle un `loading.tsx` propio con la forma del detalle. Además, `useStorePageHeaderData` trata todo lo que cuelga de `operations/cash-registers` como la subpágina "Cajas" (título y migas): decidir si el detalle del turno usa ese encabezado o el suyo, como hace el detalle de sucursal (`isBranchDetail`). (Hecho: `loading.tsx` propio con `CashShiftDetailSkeleton` y encabezado propio, `isCashShiftDetail` en `use-store-page-header-data.ts`.)
- [x] `features/cash-registers/components/admin/`: `cash-shifts-history.tsx`, `cash-shift-detail.tsx`, `correct-count-dialog.tsx`, `stale-shifts-card.tsx` (en la pantalla de cajas, dueño y supervisores).
- [x] `features/cash-registers/utils/compute-explained-difference.ts` (puro).
- [x] `messages/*.json`.

**Criterio de terminado:** 6.3 completo salvo el balance; el cajero sin "Supervisar cajas" solo ve su turno.

**Tests de la etapa**
- Unitarios: `computeExplainedDifference` (con ajustes de efectivo, con MP que no cuenta, con corrección); el detalle muestra "Primer conteo" solo si difiere.
- `.../lock-order/close-shift-lock-order.test.ts`: suma el caso de corregir (tienda → turno `NO KEY UPDATE` → insert).
- `__tests__/features/cash-registers/cash-shift-history.dbtest.ts`: filtros; la corrección guarda original y corregido; un cajero no puede leer un turno ajeno.

**Prueba manual**
1. Como supervisor, cerrar el turno de otro desde Cajas: ve el esperado y cuenta.
2. Abrir el detalle de un turno cerrado: ver los tres números; corregir el conteo y ver original y corregido.
3. En un cierre ciego en el que el cajero recontó después de ver el esperado, el detalle muestra el primer conteo.
4. Como cajero sin supervisar, entrar a la URL del historial: "no encontrado" o "sin acceso".

---

## Etapa 14a. Empleados: bajas, quitar "Operar caja" e invitaciones

Estado: hecha (2026-11-13, `057c8e136`). Revisión de código 1: `CON OBSERVACIONES` (`reviews/stage-14a-code-review-1.md`), un hallazgo importante (falta el `revalidatePath` de la pantalla de cajas en las tres acciones de empleados) corregido; revisión 2: `LISTO` (`reviews/stage-14a-code-review-2.md`). Tests: `LISTO` (`reviews/stage-14a-tests-1.md`): 19 + 11 unitarios y 23 `dbtest` contra la base de pruebas. Prueba manual de Arturo (`reviews/stage-14a-manual-1.md`): pasó todo lo que se podía ver sin cajas (invitar, aceptar siendo activo, reingreso, editar, quitar, renunciar). **Pendientes de ver a mano, para la prueba de la etapa 14b** (con `dev` ya trayendo las etapas 9 y 10 y una tienda con cajas prendidas): los puntos 1 y 2 de la prueba manual (turno abierto al quitar o sacarle "Operar caja"), renunciar con turno abierto y que la pantalla de Cajas ya abierta deje de mostrar el turno.

**Depende de:** 4. Para la prueba manual, también de 9 (abrir caja desde el POS) y 13 (historial de turnos). **Avisar a
Arturo** (empleados, aceptar invitaciones). **Ventana de cuidado.**

**Objetivo:** que ninguna baja de empleado deje un turno abierto (4.12, filas de empleados), con el orden de bloqueos de
4.0, y que aceptar una invitación no cambie los permisos de un empleado activo ni deje una invitación inservible ocupando
un lugar del límite (T27).

**Tareas**
- [x] `features/cash-registers/data/cash-locks.data.ts`: `lockStoreEmployeeForCashData` (si no se agregó antes), `lockEmployeeAcceptanceAdvisoryData` y `lockStoreEmployeeByUserForCashData` (4.0).
- [x] `features/employees/data/update-store-employee.data.ts` y `get-employee-diff-snapshot.data.ts`: `tx` opcional.
- [x] `features/employees/services/employee-management.service.ts`: transacción en `editEmployeeService` (S8) y `removeEmployeeService`: tienda → empleado `NO KEY UPDATE` → turno (lectura) → `autoCloseCashShift` → update; `notifyCashEvent` (`SHIFT_AUTO_CLOSED`).
- [x] `features/employees/actions/leave-store.action.ts` (y `edit-employee.action.ts` si cambia la firma): igual.
- [x] `features/employees/actions/remove-employee.action.ts`, `edit-employee.action.ts` y `leave-store.action.ts`: `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` después del servicio, al lado del `revalidatePath` de Empleados (sumada en la revisión de código 1: es "la etapa que los conecta" de la nota de la etapa 6 en `spec.md`; sin esto la pantalla de Cajas sigue mostrando abierto el turno que la baja cerró).
- [x] `features/employees/data/update-store-invitation.data.ts`: `cancelPendingStoreInvitationData(id)`, un `updateMany` con `where: { id, status: PENDING }` que devuelve cuántas filas cambió (4.12). `cancelStoreInvitationData` no se toca.
- [x] `features/employees/services/invitation-acceptance.service.ts`: adentro de la transacción, antes del `upsert`, tienda `KEY SHARE` → `lockEmployeeAcceptanceAdvisoryData` → `lockStoreEmployeeByUserForCashData` → si la fila está activa, `errors.employees.alreadyMember` (4.12, T27). Una fila inactiva o la falta de fila siguen como hoy. Afuera de la transacción, solo si el error es `alreadyMember`: `cancelPendingStoreInvitationData(invitation.id)` en una sentencia aparte (si falla, `console.error` y se sigue) y se relanza `alreadyMember`. Clave en `messages/*.json`, al lado de `errors.employees.cannotInviteSelf`. **Avisar a Arturo en forma explícita:** cambia lo que pasa en todas las tiendas, sin bandera.
- [x] `messages/*.json`: los textos nuevos de empleados.

**Criterio de terminado:** las filas de empleados y de aceptar invitaciones de la tabla de 4.12 se cumplen; los `dbtest`
corren contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- `.../lock-order/lifecycle-lock-order.test.ts` (9.1): los casos de quitar empleado, renunciar, quitar "Operar caja" y aceptar una invitación (tienda → advisory → empleado, con el advisory antes del `SELECT`).
- Unitarios de `acceptInvitationService` (con `tx` falso): empleado activo → rechazo sin `upsert` ni `acceptStoreInvitationData`, y `cancelPendingStoreInvitationData` llamada una vez, después de la transacción; fila inactiva o sin fila → `upsert` y ninguna cancelación; si la cancelación falla, el error que sale sigue siendo `alreadyMember`; cualquier otro error de la transacción no cancela la invitación.
- `__tests__/features/cash-registers/employee-lifecycle-blockers.dbtest.ts`:
  - quitar empleado, renunciar y quitar "Operar caja" cierran el turno sin conteo (`lastClosedCash` = esperado);
  - apertura y baja a la vez: una de las dos gana y nunca queda un turno abierto de alguien dado de baja;
  - un empleado activo que acepta otra invitación de la misma tienda recibe `alreadyMember`, conserva sus permisos y la invitación queda `CANCELLED`; con el límite del plan justo, el dueño puede invitar a otra persona después;
  - uno inactivo vuelve con los permisos de la invitación;
  - **dos invitaciones `PENDING` al mismo mail de alguien que nunca fue empleado, aceptadas a la vez** (hallazgo 3 de la revisión 3): una entra, la otra recibe `alreadyMember` y queda `CANCELLED`, y los permisos son los de la que entró;
  - **la misma invitación aceptada dos veces a la vez:** termina `ACCEPTED`; la cancelación condicionada a `PENDING` no la pisa.
- Siguen pasando: `features/employees/__tests__/*.test.ts`.

**Prueba manual** (en la tienda de prueba)
1. Con un empleado con un turno abierto desde el POS, quitarlo del equipo: en el historial de Cajas, su turno aparece "cerrado al desactivar, sin conteo". Abrir la caja: el monto anterior es el esperado.
2. Sacarle "Operar caja" a otro con turno: igual.
3. En una tienda real: quitar un empleado funciona como antes.
4. Invitar al mail de un empleado de prueba que ya está activo y aceptar con su cuenta: aparece "Ya sos parte del equipo de esta tienda…" y sus permisos siguen iguales. Como dueño, en Empleados, esa invitación ya no figura como pendiente. Quitar a ese empleado, invitarlo de nuevo y aceptar: vuelve a entrar.

---

## Etapa 14b. Sucursales y tienda: archivar, cerrar y cierre automático

Estado: hecha (QA manual: `reviews/stage-14b-manual-1.md`; tests vuelta 1: `reviews/stage-14b-tests-1.md`; revisión de código 2: `LISTO`)

**Depende de:** 5. Para la prueba manual, también de 6 ("Retirar efectivo" desde la pantalla de cajas) y 9 (abrir un turno
desde el POS). **Avisar a Arturo** (sucursales, cierre de tienda). **Ventana de cuidado.**

**Objetivo:** que ningún archivo de sucursal ni cierre de tienda deje un turno abierto, efectivo o pagos pendientes
colgados (4.12, filas de sucursal y tienda), con el orden de bloqueos de 4.0.

**Tareas**
- [x] `features/cash-registers/data/has-open-cash-shifts.data.ts`, `get-branch-cash-blockers.data.ts`, `archive-branch-cash-registers.data.ts`, `get-store-cash-leftovers.data.ts`.
- [x] `features/stores/services/delete-branch.service.ts`, `transfer-main-and-delete-branch.service.ts`: tienda `KEY SHARE` al empezar (T26), bloqueos de S7 y archivado de las cajas.
- [x] `features/stores/services/delete-store.service.ts` y `actions/delete-store.action.ts`: rechazo con turnos abiertos; efectivo y pendientes en la `metadata` (Q3).
- [x] `features/stores/services/force-close-abandoned-stores.service.ts`: cierre de turnos en transacciones propias antes de la de la tienda; relectura adentro (T16); efectivo en la `metadata`.
- [x] `features/stores/constants/messages.ts` y `messages/*.json`: errores nuevos (con cómo se resuelven).
- [x] Donde la pantalla de sucursal avisa antes de archivar (`get-branch-has-open-orders.action.ts` y su diálogo): sumar los bloqueos de caja para avisar antes de confirmar. *(Revisión 1: quedó como una acción hermana nueva, `features/stores/actions/get-branch-cash-blockers.action.ts`, y un paso nuevo en `delete-branch-dialog.tsx`; `get-branch-has-open-orders.action.ts` no se tocó.)*
- [x] **Agregada el 2026-11-13 (Horacio dijo que sí):** `features/global/utils/action-wrapper.ts` (zona compartida, ya en `spec.md` §11.1 desde la etapa 3): en `normalizePrismaError`, traducir el vencimiento de un bloqueo (`lock_timeout`, SQLSTATE `55P03`) a `errors.cashRegisters.busy`, en vez de dejar pasar el error crudo de Postgres. Hoy nadie lo dispara (hallazgos de las etapas 3 y 14a) y la 14b suma más caminos con bloqueos: archivar sucursal, cerrar tienda y cierre automático. **Primero averiguar cómo llega ese error** (puede ser `P2010` de Prisma o un error del adaptador `pg`): provocarlo en un `dbtest` con dos transacciones y un `SET LOCAL lock_timeout` corto. El texto actual de la clave ("Hay una venta en curso en esta caja…") no sirve para empleados, sucursales ni tienda: dejarlo neutro, en `messages/es.json` y `messages/en.json` (propuesta: "Hay otra operación en curso. Probá de nuevo en unos segundos."). Avisar a Horacio por el archivo compartido. *(Revisión 1: la traducción quedó en `actionWrapper`, antes de las ramas de Prisma y no adentro de `normalizePrismaError`, porque una consulta de modelo recibe el error del adaptador tal cual, que no es un `PrismaClientKnownRequestError`; la detección está en `features/global/utils/lock-timeout-error.ts`. La forma del error se dedujo leyendo el cliente y el adaptador 7.2.0: el `dbtest` que la confirma lo escribe el tester.)*
- [x] **Corrección de la revisión de código 1 (hallazgo 1, importante):** `features/stores/actions/delete-branch.action.ts` y `transfer-main-and-delete-branch.action.ts`: agregar `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` al lado del `revalidatePath` que ya está, sin condición (ahora archivan cajas). Los menores, en `reviews/stage-14b-code-review-1.md`.

**Criterio de terminado:** las filas de sucursal y tienda de la tabla de 4.12 se cumplen; los mensajes dicen cómo
resolver; los `dbtest` corren contra la base de pruebas y pasan; tsc y lint limpios.

**Tests de la etapa**
- `.../lock-order/lifecycle-lock-order.test.ts` (9.1): los casos de archivar sucursal, cerrar tienda y cierre automático.
- `__tests__/features/cash-registers/branch-store-lifecycle-blockers.dbtest.ts`: archivar sucursal rechaza con turno, con efectivo y con pendientes; cerrar tienda rechaza con turno y, sin turnos, cierra y anota efectivo y pendientes; el cierre automático cierra los turnos y la tienda.
- Unitario de `action-wrapper` (agregado el 2026-11-13): un error de bloqueo vencido devuelve `errors.cashRegisters.busy`; los demás errores de Prisma y los no-Prisma siguen como antes.
- `dbtest` (agregado el 2026-11-13): un `lock_timeout` real, con una transacción que retiene la fila de la tienda y otra que espera, llega al wrapper como el error que el unitario simula; sirve para confirmar la forma real del error.
- Siguen pasando: `delete-store-service.test.ts`, `delete-store-action.test.ts`, `branch-limits.dbtest.ts`, `branch.data.dbtest.ts`.

**Prueba manual** (en la tienda de prueba)
1. Intentar archivar una sucursal con una caja con efectivo: lo impide y dice qué hacer. Retirar el efectivo desde Cajas y volver a intentar.
2. Intentar cerrar una tienda de prueba con un turno abierto: lo impide. (Cerrar la tienda sin turnos solo si es una tienda de prueba descartable.)
3. En una tienda real: archivar una sucursal funciona como antes.

---

## Etapa 15. Avisos y comprobante por mail

Estado: hecha (2026-11-15, `9ed2d2e10`+`c10aecf81`). Prueba manual de Arturo aprobada (`reviews/stage-15-manual-1.md`): pasos 1 a 5, 7 y 8; el 6 (turno abierto más de 24 h) queda cubierto por `stale-shift-alert.dbtest.ts` (4/4 contra la base local) y se verifica de verdad pasando un día; el 9 (fallo del mail) queda cubierto por tests. Revisión de código 2: `LISTO` (`reviews/stage-15-code-review-1.md` y `-2.md`). Tests: `LISTO` (`reviews/stage-15-tests-1.md` y `-2.md`: 110 unitarios nuevos y 4 de base de datos).

**Depende de:** 10, 13, 14a y 14b. **Avisar a Arturo** (notificaciones, inicio del dueño). Se despliega apenas se mergea
(riesgo del enum, `spec.md` 3.6). Mientras no esté desplegada, nadie prueba avisos con una tienda real.

**Objetivo:** que el dueño y los supervisores se enteren de todo lo de §12 y reciban el comprobante.

**Tareas**
- [x] `features/cash-registers/services/notify-cash-event.service.ts`: `fireNotification` con `CASH_REGISTER_ALERT` y cada `kind`. No se tocan los servicios que ya lo llaman.
- [x] `features/notifications/constants/notification-display.constants.ts`, `utils/format-notification-message.ts`, `messages/*.json` (`notifications.CASH_REGISTER_ALERT.<kind>`).
- [x] `features/global/components/email-templates/CashShiftClosedEmail.tsx` (con `EmailLayout`) y `features/cash-registers/services/send-cash-shift-closed-email.service.ts`; enganchar en `notifyCashEvent` para el cierre.
- [x] `features/cash-registers/services/notify-stale-cash-shifts.service.ts` (recibe `now` y `staleAfterMs`; `STALE_CASH_SHIFT_AFTER_MS` en `constants/`) y `app/api/sales/expire-reservations/route.ts` (pasa `Date.now()` y las 24 h).
- [x] Tarjeta de turnos abiertos hace más de 24 h en `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx` (dueño, con la bandera).

**Criterio de terminado:** cada aviso llega una sola vez a quien corresponde; el mail sale al cerrar; el cron no repite.

**Tests de la etapa**
- Unitarios: texto de cada `kind`; destinatarios (`permission: 'can_supervise_cash_registers'`, sin el actor); el mail con los datos de S12.
- `__tests__/features/cash-registers/stale-shift-alert.dbtest.ts`: con un umbral corto (o un `now` adelantado), dos corridas, un solo aviso; un turno más nuevo que el umbral no avisa. Nada de cambiar `opened_at` a mano.
- Siguen pasando: `features/notifications/__tests__/fire-notification.test.ts`.

**Prueba manual** (en la tienda de prueba)
1. Cerrar con una diferencia mayor a la tolerancia: llega el aviso y el mail.
2. Cargar un egreso mayor al umbral: llega el aviso.
3. Abrir con diferencia: avisa al dueño y al cajero anterior.
4. Como supervisor, cambiar el método de un pago de un turno cerrado: llega el aviso de ajuste.
5. Abrir un turno de prueba y dejarlo abierto de un día para el otro (más de 24 h). Al día siguiente, después de una corrida del cron: llega un aviso, uno solo, y la tarjeta aparece en el inicio del dueño y en Cajas. (Nada de scripts ni SQL sobre la base: es la de producción.)

---

## Etapa 16. Pagos a proveedor con plata asignada

Estado: hecha (2026-11-17, `e67d60d45`+`8ffad3d90`). Prueba manual de Arturo aprobada (`reviews/stage-16-manual-1.md`): los 9 pasos y el 8b; lo no probado a mano (anular con la caja archivada, las carreras, pagar con un turno `CONFLICT`) está cubierto por `supplier-payments.dbtest.ts` (39/39 contra la base local). Revisión del plan: `reviews/plan-review-4.md` y `-5.md`. Revisión de código 1: `LISTO` (`reviews/stage-16-code-review-1.md`). Tests: `LISTO` (`reviews/stage-16-tests-1.md`: 238 unitarios nuevos más 16 ampliados, 18 de orden de bloqueos y 39 de base de datos).

Plan aprobado: 2026-11-17 (Arturo, con la revisión de plan 5 resuelta: `reviews/plan-review-4.md` y `reviews/plan-review-5.md`). La implementa Arturo con el flujo de agentes, en dos partes (datos, servicios y acciones; después componentes).

**Depende de:** 5 (aportar efectivo), 10, 12 (los pendientes van en su ticket), 13 y 14b (el archivado de sucursales bloquea por pendientes).

**Objetivo:** asignar plata a un proveedor en una caja y resolverla en cualquier turno (4.8).

**Avisar a Arturo:** `features/global/constants/activity-log.constants.ts` (cuatro acciones nuevas), `features/notifications/utils/format-cash-register-alert-message.ts` y `features/notifications/types/notification.types.ts` (un parámetro `supplier` aditivo). Avisar a Horacio: `features/sales/components/pos-page-content.tsx` (zona del POS, atajos).

**Decisiones de producto de esta etapa** (Arturo: P1 a P4 el 2026-11-15, `reviews/plan-review-4.md`; P5 el 2026-11-17, `reviews/plan-review-5.md`): pagar un pendiente lo puede hacer el cajero del turno abierto de esa caja, el dueño o un supervisor (P1); anular el egreso de un pendiente pagado lo devuelve a `PENDING` y desvincula el movimiento (P2); en "Sin cajas" con la bandera prendida se rechaza toda asignación y el botón no aparece (P3); pagar un pendiente no avisa por "egreso grande", solo avisa si el monto pagado difiere del asignado (P4); no se deja anular el egreso de un pago a proveedor si la caja ya está archivada: error `SUPPLIER_PAYMENT_REGISTER_ARCHIVED`, "la caja está archivada; corregilo con un movimiento contrario" (P5).

**Tareas**
- [x] `constants/messages.ts` (`SUPPLIER_PAYMENT_NOT_FOUND`, `SUPPLIER_PAYMENT_NOT_PENDING`, `SUPPLIER_PAYMENT_SHIFT_REQUIRED`, `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` y cuatro éxitos), `constants/cash-registers.constants.ts` (`SUPPLIER_PAYMENT_PAID_REASON`, junto a `CLOSING_WITHDRAWAL_REASON`; y el comentario de `:36-41`: `SUPPLIER_PAYMENT_DIFFERENCE` se emite desde la etapa 16), `utils/build-supplier-contribution-reason.ts`, tipos en `types/cash-registers.types.ts`.
- [x] `schemas/supplier-payment.schema.ts`: asignar, corregir, pagar, cancelar y los esquemas de formulario.
- [x] `data/supplier-payment.data.ts` (`getSupplierPaymentLockTargetsData`, crear, corregir, marcar pagado, cancelar, reabrir), `data/get-open-cash-shift-id-of-register.data.ts` (copia la forma de `get-open-cash-shift-id-of-user.data.ts`, con `where: { registerId, status: CashShiftStatus.OPEN }` **solamente**: nunca `STILL_OPEN_CASH_SHIFT_WHERE`, porque un `CONFLICT` sin cerrar no ocupa la caja (4.16); decirlo en el comentario); `isCashRegisterArchivedData(tx, registerId)` (`deletedAt != null`; lectura simple, P5); `lockSupplierPaymentData` devuelve además `status`, `assignedAmount` y `supplierName`; `createCashMovementData` acepta `supplierPaymentId` opcional; `lockCashMovementData` devuelve `supplierPaymentId`; `unlinkCashMovementSupplierPaymentData(tx, movementId)` en `data/cash-movement.data.ts`, con el comentario "cambia una columna con índice único: Postgres toma `FOR UPDATE` sobre esta fila de `cash_movements`; ninguna clave foránea apunta a esa tabla, así que no choca con nadie (spec 4.0)".
- [x] JSDoc de `data/cash-locks.data.ts:45-49`: las cuatro filas de pagos a proveedor dicen lo mismo que `spec.md` 4.0 (anular con el pendiente y la lectura de `deletedAt` de la caja; asignar con la lectura del modo; pagar con la lectura del turno abierto de la caja, solo `OPEN`, y el update del pago).
- [x] `services/` + `actions/`: `assign-supplier-payment`, `update-supplier-payment`, `pay-supplier-payment`, `cancel-supplier-payment` (orden de 4.0; `revalidatePath` de la pantalla de cajas en las cuatro acciones). Los cuatro servicios empiezan con `isCashRegistersAvailable(storeId)` → `CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE`, como `archive-cash-register.service.ts:28`. Pagar lee el turno abierto de la caja con `status = 'OPEN'` y, bajo el `SHARE`, revalida estricto: `status === 'OPEN'` (no `isCashShiftStillOpen`) y `shift.registerId` igual al del pendiente; si no, `SHIFT_NOT_OPEN`. El permiso se chequea como `create-cash-movement.service.ts:47-50`. No se crea `list-pending-supplier-payments` (no tiene quién la use).
- [x] `services/void-cash-movement.service.ts`: anular un egreso con `supplierPaymentId` devuelve el pendiente a `PENDING` y desvincula el movimiento (4.8). Después de tomar el pendiente (`lockSupplierPaymentData`) y **antes** de anular (`voidCashMovementData`, `:73`), si `isCashRegisterArchivedData` da verdadero para la caja del pendiente, rechaza con `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` (P5; no cambia el orden de bloqueos; queda una carrera teórica con un archivado simultáneo, aceptada). Actualizar el JSDoc (`:16-35`) con el orden nuevo. `actions/void-cash-movement.action.ts` suma `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` (vale para toda anulación).
- [x] Eventos: `SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED` en `CashEvent`; `notifyCashEvent` (un `fireLog` cada uno, acciones nuevas en `activity-log.constants.ts`); `dispatchCashAlertService` emite `SUPPLIER_PAYMENT_DIFFERENCE` desde `SUPPLIER_PAYMENT_PAID` (los otros tres eventos, junto a `MOVEMENT_VOIDED` y `REGISTER_CONTRIBUTION`, `:174-175`; actualizar el comentario "sin emisor" de `dispatch-cash-alert.service.ts:52`).
- [x] `data/list-store-cash-registers.data.ts`: cada caja trae sus pendientes solo si quien mira supervisa.
- [x] `features/cash-registers/components/supplier-payments/`: `pending-supplier-payments-list.tsx` (panel del POS y paso 1 del cierre, con "Pagar"), `pay-supplier-payment-dialog.tsx`, `supplier-payment-form-dialog.tsx` (asignar y corregir), `cancel-supplier-payment-dialog.tsx`, `supplier-payments-table.tsx` (pantalla de cajas, por sucursal). Botón "Asignar pago a proveedor" en `cash-register-row.tsx`. "Pagar" aparece solo en un turno del servidor (`!shift.clientReferenceId`) y, en el paso 1 del cierre (`close-step-checklist.tsx`), solo en el POS (`useCloseCashShiftSource().isPos`); desde la pantalla de cajas se paga desde la tabla de pendientes, no desde el cierre de un turno ajeno o en conflicto. Cancelar **no** es `ConfirmDialog`: lleva un motivo obligatorio.
- [x] `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/page.tsx` (`:73`) pasa también `canRecordMovements={actor.canRecordMovements}` (se suma a `CashRegistersScreenPermissions`); el "Pagar" de `supplier-payments-table.tsx` exige eso y la caja `IN_USE`.
- [x] `features/sales/components/pos-page-content.tsx`: monta el diálogo de pagar y apaga los atajos del POS con cualquier diálogo de cajas abierto (cierra el hallazgo de `HALLAZGOS.md:345-349`): toma `supplierPaymentToPay` del contexto de diálogos (junto a `:85-90`), monta `PaySupplierPaymentDialog` junto a `CashMovementDialog` (`:612`) y suma `supplierPaymentToPay !== null` al `disabled` de los atajos (`:294`), al lado de `cashMovementDialogType !== null` (la variable se llama así, `:89`). No se toca `use-keyboard-shortcuts.ts`.
- [x] `messages/es.json` y `messages/en.json`: `store.cashRegisters.supplierPayments.*`, `errors.cashRegisters.*`, `success.cashRegisters.*`, `activityLog.actions.*`, y el texto de `SUPPLIER_PAYMENT_DIFFERENCE` con la diferencia y el proveedor (reemplaza el de `es.json:4749` y `en.json:4745`). Entre los errores, `errors.cashRegisters.supplierPaymentRegisterArchived`.
- [x] Al cerrar la etapa: reescribir `HANDOFF.md:124` (`SUPPLIER_PAYMENT_DIFFERENCE` se emite desde la etapa 16; `OFFLINE_OPEN_CONFLICT`, desde la 19) y, en `spec.md`, "Lo que cambió al implementar", etapa 16: lo que difiera.

**Criterio de terminado:** 4.8 completo; el archivado de cajas y sucursales ya bloquea por pendientes (etapas 5 y 14b); los pendientes ya salen en el ticket y en el mail (etapas 12 y 15).

**Tests de la etapa**
- Unitarios: esquemas; permisos de las cuatro acciones; `dispatch-cash-alert` (monto igual no avisa, distinto avisa con la diferencia, nunca al actor, sin `LARGE_EXPENSE`); `notifyCashEvent` registra las cuatro acciones; lista, diálogos y tabla con `render-with-intl`; escribir "que" y "www" en el motivo del diálogo de pagar con el POS montado. Las cuatro acciones, sin bandera, devuelven `NOT_AVAILABLE`. "Pagar" no se ofrece en un turno local (`clientReferenceId`), ni en el cierre desde la pantalla de cajas (`isPos` falso), ni sin "Movimientos de caja". Siguen pasando `cash-registers-screen.test.tsx` y `pos-cash-shift-components.test.tsx` con las props nuevas.
- `.../lock-order/supplier-payments-lock-order.test.ts` (9.1): asignar sin aporte, con aporte y turno, con aporte y caja libre (los tres leen el modo después de la tienda); corregir; cancelar; pagar; anular un egreso vinculado; ninguna consulta con `FOR UPDATE`.
- `__tests__/features/cash-registers/supplier-payments.dbtest.ts`: asignar con aporte con turno abierto (ingreso en el turno) y con la caja libre (ingreso sin turno, `lastClosedCash` sube; el próximo turno abre sin diferencia); asignar en "Sin cajas" rechazado, con y sin aporte; caja bloqueada por el plan o archivada, rechazo; asignar y archivar la caja a la vez (nunca queda un pendiente en una caja archivada); pagar dos veces a la vez (uno solo); pagar y cancelar a la vez (uno solo); pagar sin turno abierto en la caja, rechazo; pagar después de "Ver diferencia" marca `recordedAfterReveal`; monto distinto guarda `paidAmount`; corregir y cancelar solo en `PENDING` (corregir un pendiente pagado o cancelado, y cancelar uno pagado, se rechazan); anular el egreso devuelve el pendiente y deja pagarlo otra vez; con un `CONFLICT` sin cerrar y un `OPEN` en la misma caja, pagar y asignar con aporte van al `OPEN`; con solo un `CONFLICT` sin cerrar, la caja es `FREE` y el aporte sube `lastClosedCash` (el `offline-shifts.dbtest.ts` de la etapa 19 ya tiene cómo crear un `CONFLICT`); anular el egreso de un pendiente pagado cuya caja ya está archivada se rechaza con `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` y no cambia nada (P5).

**Prueba manual** (en la tienda de prueba `test` de Arturo, con `CASH_REGISTERS_RELEASED = true` solo en la copia local, sin commitear, y modo "Opcional"; no se prueba en `lo-de-mauri`, que es una tienda real de Horacio en la base compartida; un dueño y un cajero, que tiene que ser empleado de `test` con "Operar caja" y "Movimientos de caja", sin "Supervisar cajas". Nada de SQL ni scripts sobre la base: es la de producción; el modo se cambia desde la pantalla de cajas)
1. Como dueño, en Cajas, con la Caja principal **libre**, "Asignar pago a proveedor": $90.000 a "Arcor", con "La plata entra ahora". El efectivo de la caja sube $90.000 y la fila dice "$90.000 reservados".
2. Corregir ese pendiente a $91.000 y volver a $90.000: la tabla muestra $91.000 y después $90.000; el Historial de actividad tiene las dos correcciones con antes y después.
3. Como cajero, abrir esa caja: "En el cierre anterior quedaron $X" ya incluye los $90.000; contar eso no pide motivo. El panel lista "Arcor · $90.000" con el botón "Pagar". El cajero no ve "Asignar" en ningún lado.
4. Como cajero, "Pagar" por $92.000, escribiendo en el motivo una frase con "q" y "w": el texto queda completo, aparece el egreso en los movimientos y el pendiente sale de la lista. Como dueño: llega el aviso con "+$ 2.000,00".
5. Como cajero, anular ese egreso: el pendiente vuelve a la lista. Pagarlo por $90.000: no llega ningún aviso.
6. Como dueño, con el turno del cajero abierto, asignar $10.000 a "Quilmes" con "La plata entra ahora": aparece un ingreso "Aporte del dueño" en el turno del cajero.
7. Como dueño, asignar otro sin aporte y cancelarlo con motivo: deja de figurar.
8. Cerrar el turno con un pendiente vivo: el ticket y el mail lo listan (los pendientes ya salían en el ticket desde la etapa 12 y en el mail desde la 15; acá se verifica con un pendiente creado por la acción nueva).
8b. Como dueño, con el turno cerrado, "Retirar efectivo" todo lo que quedó en la Caja principal. Con "Quilmes" todavía pendiente, "Archivar" esa caja se rechaza con "Resolvé o cancelá los pagos pendientes a proveedor de esta caja".
9. Como dueño, pasar la tienda a "Sin cajas" (sin turnos abiertos): el botón "Asignar" no aparece; cancelar un pendiente sigue funcionando. Volver a "Opcional".

---

## Etapa 17. Balance general

Estado: hecha (2026-11-15, `88762d0c6`+`22a16af92`). Prueba manual aprobada por Horacio. PR #544 mergeado a `dev` por Horacio (`8dd466e60`); bump `v0.107.15` y tag publicados. Antes: lista para QA manual. Tests vuelta 2 (`reviews/stage-17-tests-2.md`, 2026-11-15): `LISTO`; el test del `-0` ahora pasa por `computeBalanceResult` + la vista, `toBe(0)` en "Reembolsos" y "Costo de lo vendido" y las celdas vacías del CSV sin conteo fijadas; unitarios de cajas 47/47 archivos (741 tests), `balance.dbtest.ts` 27/27 contra la base de pruebas, `tsc` en 0 y ESLint limpio. Antes: en tests (revisión de código 3, `reviews/stage-17-code-review-3.md`, 2026-11-15: `LISTO`; la corrección de los tests vuelta 1 está verificada, ningún otro camino de la pantalla lleva `-0` a `formatSignedCash`; el test de `balance-components.test.tsx:200-215` le pasa `-0` literal a la vista y lo tiene que ajustar el tester; `tsc` en 0 y ESLint limpio). Antes: en revisión (corrección de los tests vuelta 1 hecha 2026-11-15: hallazgo 1, `round2` de `compute-balance-result.ts` y `summarize-balance-flow.ts` normaliza `-0` a `0`; menor 2, el CSV deja vacías las dos diferencias de una fila sin conteo, resuelto en `HALLAZGOS.md`; el test del hallazgo 1 le pasa `-0` directo a la vista y sigue fallando hasta que el tester lo ajuste). Tests vuelta 1 (`reviews/stage-17-tests-1.md`, 2026-11-15): `CON OBSERVACIONES`, un bloqueante de una línea ("Reembolsos" y "Costo de lo vendido" en cero se ven "-$ 0,00", `compute-balance-result.ts:50,56`), vuelve al implementador; 97 unitarios nuevos (falla solo el del hallazgo), `balance.dbtest.ts` 27/27 y `cash-shift-history.dbtest.ts` 24/24 contra la base de pruebas, `tsc` en 0. Antes: en tests (revisión de código 2, `reviews/stage-17-code-review-2.md`, 2026-11-15: `LISTO`; la corrección de la revisión 1 está verificada, `tsc` en 0 y ESLint limpio; cuatro menores nuevos anotados en `HALLAZGOS.md`. Corrección de la revisión 1 hecha 2026-11-15: hallazgos 1, 2, 3, 4 y 6 corregidos; 5 y 7 anotados en `HALLAZGOS.md`; pregunta 1 resuelta, opción (a). Implementada 2026-11-15, Horacio, rama `feature/cash-balance-report` desde `dev` v0.107.14). Revisión de código 1 (`reviews/stage-17-code-review-1.md`, 2026-11-15): `CON OBSERVACIONES`, un importante (el CSV no dice qué filtros tiene ni lleva los avisos del resultado) y siete menores; `tsc` en 0 y ESLint limpio; las seis casillas marcadas están verificadas contra el código. Pregunta de Horacio resuelta (2026-11-15): el resultado sigue siendo el de la tienda o la sucursal, con la aclaración en pantalla y en el CSV. Se adelanta a las etapas 15 y 16 con el OK de Horacio: no depende de ninguna de las dos (los pagos a proveedor ya son una categoría de movimiento y `store_expenses` existe desde la etapa 1, vacía hasta la 18).

**Depende de:** 8b y 13. **Avisar a Arturo** (botón en Analíticas).

**Objetivo:** la ruta del balance con flujo y resultado discriminado, filtros y CSV (4.14).

**Tareas**
- [x] `features/cash-registers/data/balance/`: cobros por método y grupo, devoluciones por medio, movimientos (con los retiros sin turno), diferencias, gastos fuera de caja, costo de lo vendido.
- [x] `utils/compute-balance-result.ts` (P4 (a), una línea por concepto y el bloque "Información (no resta)"), `utils/group-by-argentina-day.ts`, `utils/build-balance-csv.ts` (puros).
- [x] `app/[locale]/(private)/stores/[subdomain]/analytics/balance/page.tsx` + `loading.tsx` (bandera; si no, `notFound()`).
- [x] `features/cash-registers/components/balance/`.
- [x] `app/[locale]/(private)/stores/[subdomain]/analytics/page.tsx`: botón "Balance" (con la bandera).
- [x] `messages/*.json`.

**Criterio de terminado:** 4.14 completo; los números cierran con los del historial de turnos.

**Tests de la etapa**
- Unitarios: `computeBalanceResult` (con y sin costos; restan gastos del local, adelanto de sueldo y otro; no restan pago a proveedor ni retiros, que salen en el bloque de información; costos estimados), agrupación por día argentino (un pago a las 23:30 cuenta en ese día), CSV.
- `__tests__/features/cash-registers/balance.dbtest.ts`: pagos de varios días, sucursales y grupos (caja, sin caja, online).

**Prueba manual** (en la tienda de prueba)
1. Desde Analíticas, entrar a Balance. Filtrar por una sucursal y una semana.
2. Comparar "cobrado en efectivo" con la suma de los turnos de esa semana.
3. Cambiar a "Resultado": ver una línea por concepto, y los pagos a proveedor y retiros aparte con su aclaración. Ver el aviso de costos estimados si hay productos sin costo.
4. Exportar CSV y abrirlo.
5. En una tienda real: no aparece el botón y la URL da "no encontrado".

---

## Etapa 18. Gastos fuera de caja

Estado: hecha (2026-11-15, `2863fc22c`+`7872f2623`). Prueba manual aprobada por Horacio. PR #546 mergeado a `dev` por Horacio (`82d69528b`); bump `v0.107.16` y tag publicados. Antes: lista para QA manual. Tests vuelta 2 (`reviews/stage-18-tests-2.md`, 2026-11-15): `LISTO`; `store-expenses.dbtest.ts` 14/14 contra la base de pruebas (las 4 fallas de la primera corrida eran del test: con bun 1.2.2 el describe anidado "anular" corría antes que los tests del balance; pasó a primer nivel), `balance.dbtest.ts` 27/27, unitarios del área en verde, `tsc` en 0 y ESLint limpio. Tests vuelta 1 (`reviews/stage-18-tests-1.md`): `BLOQUEADO` solo por la base apagada. Antes: en tests (revisión de código 2 sin bloqueantes ni importantes, 2026-11-15: `reviews/stage-18-code-review-2.md`. Antes: corrección de `reviews/stage-18-code-review-1.md`, menores 1, 2 y 4, y decisiones de Horacio del 2026-11-15: fechas futuras rechazadas, bucket `receipts` público; menores 3 y 5 en `HALLAZGOS.md`. Antes: revisión de código 1 sin bloqueantes ni importantes, 2026-11-15: `reviews/stage-18-code-review-1.md`; implementada 2026-11-15; Horacio, rama `feature/cash-store-expenses` desde `dev` v0.107.15). El chequeo de acceso de `receipt` faltaba y se sumó en `features/global/constants/media.constants.ts` (no en las dos acciones de media, que ya leen esa regla); **avisar a Arturo**, junto con las dos acciones nuevas del historial de actividad. Diferencias en `spec.md`, "Lo que cambió al implementar", etapa 18.

**Depende de:** 17.

**Objetivo:** registrar y anular gastos pagados fuera de la caja, con foto del comprobante (4.15).

**Tareas**
- [x] Revisar `features/global/actions/media/upload-media.action.ts` y `delete-media.action.ts` para el tipo `receipt` con `entityId = storeId`; si falta el chequeo de acceso, sumarlo (**avisar a Arturo**).
- [x] `services/` + `actions/`: `create-store-expense`, `void-store-expense` (bandera; orden de bloqueos de 4.0: tienda → sucursal `KEY SHARE` si viene).
- [x] `features/cash-registers/components/balance/store-expense-dialog.tsx` (con `MediaField`) y la lista en el balance.
- [x] `messages/*.json`.

**Criterio de terminado:** el gasto entra en el resultado según su categoría y se ve con su foto.

**Tests de la etapa**
- Unitarios: esquema del gasto (sin `CLOSING_WITHDRAWAL`, monto > 0).
- `.../lock-order/store-expense-lock-order.test.ts` (9.1).
- `__tests__/features/cash-registers/store-expenses.dbtest.ts`: con y sin sucursal; en una sucursal archivada (rechazo); anulado fuera del balance.

**Prueba manual** (en la tienda de prueba)
1. En Balance, "Nuevo gasto": alquiler, $300.000, sin sucursal, con foto. Aparece en el resultado.
2. Anularlo con motivo: deja de restar.

---

## Etapa 19. Turnos sin conexión

Estado: hecha (2026-11-15, `a1be60da0`+`5bf65dec5`). Prueba manual aprobada por Horacio. PR #548 mergeado a `dev` por Horacio (`5c951a7de`); bump `v0.107.19` y tag publicados. Antes: lista para QA manual (2026-11-15; `reviews/stage-19-tests-1.md`: LISTO, 22 casos nuevos de base y 6 archivos de unitarios nuevos o ampliados, los dos tests rotos a propósito actualizados, regresión de cajas y ventas en verde; antes `reviews/stage-19-code-review-3.md`: LISTO, quedan 2 menores anotados en `HALLAZGOS.md`; rama `feature/cash-offline-shifts` desde `dev` v0.107.17). Decisiones de Horacio al arrancar: en 4.16 del spec. Lo que cambió al implementar: spec, "Lo que cambió al implementar", etapa 19.

**Depende de:** 10 y 15.

**Objetivo:** abrir y cerrar turnos sin conexión, con la regla del choque (4.16, P2 (a)).

**Tareas**
- [x] `features/sales/data/pending-orders-queue.data.ts`, `types/offline-queue.types.ts`, `hooks/use-offline-order-sync.ts`: operaciones de turno en la cola, subidas antes que las ventas.
- [x] `features/cash-registers/services/open-cash-shift.service.ts`, `close-cash-shift.service.ts`: `clientReferenceId`, idempotencia y estado `CONFLICT`, con el mismo orden de bloqueos.
- [x] Traducción de `clientReferenceId` a id de turno en `resolvePaymentCashShift`.
- [x] Panel de la cola: operaciones de turno pendientes.
- [x] Aviso `OFFLINE_OPEN_CONFLICT`.
- [x] Corrección de la revisión 1 (2026-11-15): cerrar desde Cajas un `CONFLICT` sin cerrar (decisión (a) de Horacio, con la carrera del cierre encolado); el POS oculta el turno con un cierre en la cola; hallazgos 1 y 2; menores 4, 5, 6 y 9. Menores 3, 7 y 8 a `HALLAZGOS.md`.
- [x] Corrección de la revisión 2 (2026-11-15): confirmar con conexión el turno local (hallazgo 1); `CONFLICT` cerrado en historial y balance (hallazgo 2); la apertura espera el cierre anterior y el diálogo avisa (hallazgo 3); cierre `closedElsewhere` en revisión (hallazgo 4, opción (b) de Horacio); menores 5, 6 y 7.

**Criterio de terminado:** se puede abrir, vender y cerrar sin conexión; al volver, todo queda en su turno; un choque
queda como dice P2 (a).

**Tests de la etapa**
- Unitarios: selección de la cola con operaciones de turno (orden, usuario y tienda).
- `.../lock-order/open-shift-lock-order.test.ts`: suma la apertura con `clientReferenceId`.
- `__tests__/features/cash-registers/offline-shifts.dbtest.ts`: apertura repetida (idempotente); choque por caja y por persona.

**Prueba manual** (en la tienda de prueba)
1. Sin conexión, abrir caja, vender dos veces, cerrar. Volver la conexión: todo aparece en un turno.
2. Con dos dispositivos sin conexión, abrir la misma caja en los dos. Volver la conexión: uno queda normal y el otro como choque, con aviso.

---

## Etapa 20. Encendido

Estado: pendiente

**Depende de:** 1 a 19 (con 8a, 8b, 14a y 14b), todas `hechas`.

**Objetivo:** encender la bandera para todas las tiendas.

**Tareas**
- [ ] Prueba manual completa en la tienda de prueba, de punta a punta, en los tres modos, con dueño, supervisor y cajero (una lista que junte las pruebas manuales de las etapas 3 a 19).
- [ ] En cada tienda que se vaya a sacar de la lista de prueba: cerrar sus turnos, retirar el efectivo de sus cajas con "Retirar efectivo" y resolver o cancelar sus pagos pendientes a proveedor (spec, sección 8). Fuera de la bandera esas acciones se rechazan y las reglas de S7 le impedirían archivar sus sucursales.
- [x] **(Hecho el 2026-11-18)** confirmar una vez, contra la conexión real de producción, que el `lock_timeout` de 10 s se aplica detrás del pooler de Supabase (`PRISMA_DATABASE_URL` es un pooler en modo transacción; `lib/prisma.ts` lo pasa como opción de arranque, que un pooler puede ignorar). Cajas no depende de eso porque cada transacción hace `SET LOCAL`, pero conviene saberlo (ver `HALLAZGOS.md`, 2026-11-15). Resultado: el pooler ignora la opción de arranque (`lock_timeout` = 0); `SET LOCAL` sí vale. Corregido en `fix/store-lifecycle-lock-timeout` (ver `HALLAZGOS.md`).
- [ ] `features/cash-registers/constants/cash-registers-release.constants.ts`: `CASH_REGISTERS_RELEASED = true`; vaciar `CASH_REGISTERS_PREVIEW_STORE_IDS`.
- [ ] Avisar a Arturo (cambia lo que ven todas las tiendas: entrada "Cajas", casillas de permisos, botón "Balance").
- [ ] Marcar R-16 / D2 en la hoja de ruta, si Horacio lo decide.

**Criterio de terminado:** en una tienda real, el dueño ve "Cajas" y la tienda sigue en "Sin cajas" hasta que la cambie.

**Tests de la etapa**
- Unitarios: `isCashRegistersAvailable` con `RELEASED = true` para cualquier tienda.

**Prueba manual**
1. En una tienda real: aparece "Cajas"; el POS sigue igual ("Sin cajas").
2. Pasarla a "Opcional": aparece "Sin turno" en el POS.
3. Volver a "Sin cajas".

---

## Estimación

En días de trabajo de una persona con Claude, incluyendo revisión y tests (no la prueba manual del usuario).

| Etapa | Días |
|---|---|
| 1. Esquema, migración, bandera, "Caja principal", límites | 1 |
| 2. Permisos de caja | 1 |
| 3. Servidor: abrir y ver | 1,5 |
| 4. Servidor: cerrar y movimientos | 2 |
| 5. Servidor: ajustes, cajas, retirar y aportar efectivo | 1,5 |
| 6. Pantalla de cajas | 1,5 |
| 7. Venta del POS y cobro posterior | 2 |
| 8a. Cambios, anulaciones y reembolsos locales | 1,5 |
| 8b. Reembolsos y contracargos de MP | 2 |
| 9. POS: abrir y vender | 2 |
| 10. POS: cerrar y movimientos | 2 |
| 11. Detalle de la orden | 1,5 |
| 12. Últimas órdenes y ticket | 1,5 |
| 13. Historial y detalle de turnos | 1,5 |
| 14a. Empleados: bajas, quitar "Operar caja" e invitaciones | 1,25 |
| 14b. Sucursales y tienda: archivar, cerrar y cierre automático | 1,25 |
| 15. Avisos y mail | 2 |
| 16. Proveedor con plata asignada | 2 |
| 17. Balance general | 3,5 |
| 18. Gastos fuera de caja | 1,5 |
| 19. Turnos sin conexión | 3 |
| 20. Encendido | 0,5 |
| **Total** | **37,5** |

La revisión 2 sumó 3,5 días sobre los 34 anteriores: la etapa 8 partida en dos (+1), el aporte sin turno en la 5 (+0,5)
y medio día de corrida y arreglos de `dbtest` en las etapas 4, 7, 8b y 14 (hoy 14a y 14b) (+2), que antes quedaba fuera porque no había
base de pruebas.

**Orden:** de la 1 a la 20 (con 8a antes de 8b y 14a antes de 14b), una por vez. Las etapas 1, 2, 3, 6, 14a, 14b, 15, 17 y 18 tocan zonas de
Arturo: avisarle antes de empezar cada una. La 14a además cambia la aceptación de invitaciones en todas las tiendas.

**Supuestos:**
- Unos 3 días por semana para cajas hasta el lanzamiento (el resto va a la beta y al lanzamiento) y unos 4 después;
  merges el mismo día. Así entran las etapas 1 a 8a antes del ~10/12; la 8b y la 9 se mergean después del 18/12, y el
  encendido queda hacia la primera quincena de febrero de 2027 (sección 12 de `spec.md`).
- Las etapas 7, 8a, 8b, 9, 11, 12, 14a y 14b no se mergean entre el ~10/12 y el ~18/12.
- Si el lanzamiento necesita R-11 o R-12 antes de que lleguen las etapas 12 y 9, las tareas marcadas como "no depende de
  la bandera" se sacan como PR chico propio (medio día cada uno), sin adelantar el resto, y se mergean antes del ~10/12.
- **La base de pruebas ya existe** (Supabase en local, `feature-pipeline.md` §4 y §5) y se usa desde la etapa 1. Aplicarle
  la migración y correr el `dbtest` de la etapa 1 entra en el día de esa etapa. Como el plan ya suponía la base lista en
  la etapa 3, los hitos de `spec.md` 12 no cambian. Si un día no conecta, se levanta con `start-test-db.ps1`: es una
  demora de minutos, no de etapas. Ninguna prueba escribe en la base de producción.
- La revisión 3 partió la etapa 14 en 14a y 14b (1,25 días cada una): el total sigue en 37,5.
- La migración se aplica sin sorpresas en `migrate status`.
- No quedan preguntas abiertas (`planning/requirements.md` §13.3 y §13.4).
- La prueba manual de cada etapa la hace el usuario el mismo día, en la tienda de prueba.
