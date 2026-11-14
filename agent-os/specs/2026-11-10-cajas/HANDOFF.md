# Cajas: por dónde va el trabajo (para retomar)

Este archivo se actualiza en cada paso. Si una IA nueva retoma, que lea esto primero y después siga las instrucciones de "Cómo retomar".

## Estado actual

- **Fecha:** 2026-11-12.
- **Fase:** plan **aprobado** por Horacio. **Etapas 1 a 12, 14a y 14b hechas** (la 14a, de Arturo, ya en `dev` por el PR #538, `v0.107.9`); la etapa 6 incluye revisión de código, tests focalizados y prueba manual aprobada por Horacio. PR #532 mergeado en `dev`; versión `v0.107.3` y tag publicados. PR #536 (etapa 9) mergeado en `dev`; versión `v0.107.7` y tag publicados. PR #537 (etapa 10) mergeado en `dev`; versión `v0.107.8` y tag publicados. PR #540 (etapa 11) mergeado en `dev`; versión `v0.107.11` y tag publicados. PR #541 (etapa 12) mergeado en `dev`; versión `v0.107.12` y tag publicados. PR #542 (etapa 14b, de Arturo) mergeado en `dev`; versión `v0.107.13` y tag publicados. Después sigue la etapa 13 de `tasks.md`.
- **Etapa 1 — hecha (2026-11-11).** Esquema, migración, bandera, "Caja principal" y límites por plan.
  - Commits: `51cc12412` (docs del plan), `e8316551f` (esquema + migración), `9b2985f7` (código), `14ce5874` (tests), `9ad1d77a` (docs).
  - Migración aplicada a la base real y a `lanzate_test`. Tienda de prueba: `lo-de-mauri` (`cmva86xjc001hbsj6uowcj0t2`).
  - Revisión de código: LISTO. Tests: LISTO (28 unitarios + 6 de base). Prueba manual aprobada por Horacio.
  - **Aparte, fuera de cajas:** 3 dbtests de tiendas viejos (`branch-limits`, `data-and-services`, `branch-store.service`) fallan desde antes de esta etapa. Se arreglaron en la rama aparte `fix/stale-db-tests-stores` (2026-11-13, Arturo): ahora pasan los tres y leen los límites de `ACCOUNT_LIMITS`. Quedan otros 5 dbtests de tiendas viejos, anotados en `HALLAZGOS.md`.
- **Etapa 2 — hecha (2026-11-11).** Permisos de caja (`can_operate_cash_register`, `can_record_cash_movements`, `can_supervise_cash_registers`), con preajustes por rol, ocultos sin la bandera.
  - Commits: `37e64742` (código), `6f4560f8` (tests), `449dd53fe` (docs).
  - Revisión de código: 2 vueltas — la 1 encontró un hallazgo **importante** (ensanchar `StoreEmployeePermissions` rompía `tsc` en 10 fixtures de employees/analytics/product-expiry), el implementador lo corrigió y la vuelta 2 confirmó LISTO. Tests: LISTO. Prueba manual aprobada por Horacio.
- **Etapa 3 — hecha (2026-11-11).** Servidor: abrir y ver el turno (spec 4.0, 4.3 y 4.4): bloqueos en orden, apertura de turno con el monto heredado del cierre anterior, resumen del turno propio con cierre ciego, listado de cajas abribles, P2002 del índice de un turno por persona traducido a error legible.
  - Rama: `feature/cash-shift-open-and-view`, creada desde `dev` (con las etapas 1 y 2 ya integradas por el PR #524).
  - Commits: `e264e5c64` (código), `6c2cac1d2` (tests). Falta el commit de documentación de esta vuelta (este mismo commit).
  - Revisión de código: LISTO, 1 vuelta (`reviews/stage-3-code-review-1.md`). Hallazgo menor: `features/global/utils/action-wrapper.ts` es zona compartida con Arturo y no estaba en `spec.md` §11.1 — corregido en la doc; **falta avisarle a Arturo** por ese archivo y por `activity-log.constants.ts` (agrega `CASH_SHIFT_OPENED`). Tests: LISTO (`reviews/stage-3-tests-1.md`, 90/90 unitarios + 18/18 contra la base de pruebas local). Prueba manual aprobada por Horacio, junto con las de las etapas 1 y 2 (confirmó que las casillas de caja solo aparecen en `lo-de-mauri`, no en tiendas reales).
  - **Hallazgos menores de las tres etapas:** en `HALLAZGOS.md`, en esta misma carpeta — no se repiten acá.
- **Rama real: `feature/v-checkout-counter`, no `refactor/sales-general`.** Esta sección decía antes "rama `refactor/sales-general`, sin push" — era un error: el checkout de la máquina de Horacio tenía (y tiene) `feature/v-checkout-counter` activa desde antes de que empezara cajas, y los 7 commits de cajas (`51cc12412` a `449dd53fe`) quedaron arriba de esa rama, no de `refactor/sales-general`. `feature/v-checkout-counter` tiene, además de cajas, otros 45 commits ajenos (PRs ya mergeados de otro trabajo: variantes, auditoría de sucursal implícita, etc.) por encima de `refactor/sales-general`. Nunca se había pusheado antes. **Decisión del usuario (2026-11-11):** pushearla tal cual, con todo ese historial incluido, en vez de mover los commits de cajas a otra rama.
- **Push:** `feature/v-checkout-counter` pusheada a origin el 2026-11-11 (primera vez).
- **Integrado a `dev`:** PR #524 (`feature/v-checkout-counter` → `dev`) mergeado el 2026-11-11T14:57:59Z. Merge limpio, verificado: `git diff` entre la punta de la rama y `dev` después del merge, vacío. Las etapas 1 y 2 de cajas ya están en `dev`.
- **Decidido (2026-11-11):** Horacio dio el "sí" para arrancar la etapa 3, en una rama nueva desde `dev`: `feature/cash-shift-open-and-view`. Las preguntas de `REPARTO.md` quedan sin resolver por ahora, a pedido de Horacio.
- **Integrado a `dev`:** PR #525 (`feature/cash-shift-open-and-view` → `dev`) mergeado y aprobado manualmente por Horacio el 2026-11-11T18:18:06Z. Merge limpio, verificado. Bump `v0.106.1` (commit `5d4d345c0`) y tag `v0.106.1` pusheados a `origin/dev`. La etapa 3 de cajas ya está en `dev`.
- **Decidido (2026-11-11):** Horacio dio el "sí" para arrancar la etapa 4 (servidor: cerrar y movimientos), en una rama nueva desde `dev` (ya con la etapa 3 integrada): `feature/cash-shift-close-and-movements`.
- **Etapa 4 — hecha (2026-11-11).** Servidor: cerrar y movimientos (spec 4.0, 4.5 y 4.7): revelar, cerrar (con y sin conteo), movimientos de efectivo y su anulación.
  - Rama: `feature/cash-shift-close-and-movements`, creada desde `dev` (con la etapa 3 ya integrada por el PR #525).
  - Commits: `ba990b5ef` (código), `318b86048` (tests). Falta el commit de documentación de esta vuelta (este mismo commit).
  - Revisión de código: 2 vueltas (`reviews/stage-4-code-review-1.md` y `-2.md`) — la 1 encontró un hallazgo **bloqueante** (orden de bloqueos invertido en `void-cash-movement.service.ts`: bloqueaba el movimiento antes que el turno, al revés de spec §4.0), el implementador lo corrigió (sumó `shiftId` a `VoidCashMovementInput`) y la vuelta 2 confirmó LISTO. Tests: LISTO (`reviews/stage-4-tests-1.md`, 86/86 unitarios + 29/29 contra la base de pruebas local, incluido un test de carrera real). Prueba manual aprobada por Horacio.
  - **Zona compartida con Arturo:** agregó `CASH_SHIFT_CLOSED`, `CASH_MOVEMENT_CREATED`, `CASH_MOVEMENT_VOIDED` a `activity-log.constants.ts` — **falta avisarle**, junto con `CASH_SHIFT_OPENED` de la etapa 3.
  - **Incidente (2026-11-11, ya resuelto):** mientras el `feature-tester` depuraba un test de concurrencia, corrió por error un script suelto con `bun run <script>.ts` (no `bun run test:db`) y escribió un `User`+`Subscription` de prueba (`diag-race-owner@test.com`) en la base real, no en `lanzate_test` — causa: los `import` estáticos de ES modules evalúan `.env` antes de que corra cualquier reasignación de `process.env` dentro del script. El agente lo detectó y borró; el coordinador lo verificó de forma independiente con una consulta de solo lectura contra la base real (`users`/`stores`/`subscriptions`): sin rastro. Horacio decidió no investigar más y, en cambio, agregar una regla explícita a `agent-os/standards/feature-pipeline.md` §4 prohibiendo scripts sueltos (solo `*.dbtest.ts` con `bun run test:db`).
- **Integrado a `dev`:** PR #526 (`feature/cash-shift-close-and-movements` → `dev`) mergeado y aprobado manualmente por Horacio el 2026-11-11T21:09:42Z. Merge limpio, verificado. Bump `v0.106.2` (commit `794a6eca6`) y tag `v0.106.2` pusheados a `origin/dev`. La etapa 4 de cajas ya está en `dev`.
- **Decidido (2026-11-11):** Horacio dio el "sí" para arrancar la etapa 5 (servidor: ajustes de la tienda, cajas, retirar y aportar efectivo), en una rama nueva desde `dev` (ya con la etapa 4 integrada): `feature/cash-store-settings-registers-admin`.
- **Etapa 5 — hecha (2026-11-11).** Servidor: ajustes de la tienda, cajas, retirar y aportar efectivo (spec 4.0, 4.1, 4.2 y 4.17): modo/tolerancia/cierre ciego/umbral, crear/renombrar/archivar cajas, retirar y aportar con la caja libre.
  - Rama: `feature/cash-store-settings-registers-admin`, creada desde `dev` (con la etapa 4 ya integrada por el PR #526).
  - Commits: `b5b9837a3` (código), `ce601c767` (tests). Falta el commit de documentación de esta vuelta (este mismo commit).
  - Revisión de código: 2 vueltas (`reviews/stage-5-code-review-1.md` y `-2.md`) — 1 hallazgo **importante** (`CASH_REGISTER_IN_USE` reutilizaba el mismo mensaje genérico para retirar y aportar, cuando spec §4.17 da texto distinto para cada uno), corregido con dos claves nuevas (`WITHDRAWAL_REGISTER_IN_USE`, `CONTRIBUTION_REGISTER_IN_USE`) y confirmado en la vuelta 2. Tests: LISTO (`reviews/stage-5-tests-1.md`, 91/91 unitarios/componente + 46/46 contra la base de pruebas local, sin incidentes). Prueba manual aprobada por Horacio.
  - **Zona compartida con Arturo:** agregó `CASH_SETTINGS_UPDATED`, `CASH_REGISTER_CREATED`, `CASH_REGISTER_RENAMED`, `CASH_REGISTER_ARCHIVED`, `CASH_REGISTER_WITHDRAWAL`, `CASH_REGISTER_CONTRIBUTION` y la entidad `CASH_REGISTER` a `activity-log.constants.ts` — **falta avisarle**, junto con las de las etapas 3 y 4.
- **Integrado a `dev`:** PR #528 (`feature/cash-store-settings-registers-admin` → `dev`) mergeado y aprobado manualmente por Horacio el 2026-11-11T22:51:18Z. Merge limpio, verificado. En el medio, otro trabajo en paralelo (`feature/product-import-parser`, R-17) se mergeó y bumpeó a `v0.106.3` antes que este — el `dev` traído al hacer `pull` ya venía con esos commits. Bump de esta etapa: `v0.106.4` (commit `abaa4dfdc`) y tag `v0.106.4` pusheados a `origin/dev`. La etapa 5 de cajas ya está en `dev`.
- **Etapa 6 — hecha (2026-11-12).** Pantalla de cajas, ajustes y acciones de administración.
  - Revisión de código: dos vueltas; las observaciones quedaron resueltas (incluida la eliminación de la acción de listado sin consumidor). Ver `reviews/stage-6-code-review-1.md` y `-2.md`.
  - Tests: LISTO (`reviews/stage-6-tests-1.md`), 122/122 unitarios focalizados y regresiones; TypeScript y ESLint focalizado pasan. No se ejecutaron dbtests ni integration tests.
  - Prueba manual completada y aprobada por Horacio: "todo funciona".
  - Commits locales: `c7fbb0023` (código), `20682ffec` (tests), `3290cdee6` (documentación y cierre de etapa).
  - **Integrado a `dev`:** PR #532 (`feature/cash-registers-settings-screen` → `dev`) mergeado el 2026-11-12. Bump `v0.107.3` (commit `78708a7f0`) y tag anotado `v0.107.3` publicados a `origin/dev`.
- **Etapa 7 — hecha (2026-11-12).** Servidor: venta del POS y cobro posterior vinculados al turno (spec 4.0, 4.9 y filas 1 a 6 de 5.1): `resolvePaymentCashShift`, ajustes `LATE_OFFLINE_SALE`, `cashShiftId`/`cashActor`/`paidAt` y los avisos `CASH_SHIFT_UNKNOWN` y `CASH_SHIFT_MISSING`. Con la bandera apagada o en "Sin cajas" nada cambia, salvo `paidAt` sin conexión.
  - Rama: `feature/cash-sales-to-shift`, creada desde `dev` (con la etapa 6 ya integrada por el PR #532).
  - Commits: `1228a5a5e` (código), `10515d3a9` (tests). Documentación: `349654012`. PR #533 mergeado a `dev` (`564206ca1`); bump `v0.107.4` (`62125e329`) y tag `v0.107.4` publicados.
  - Revisión de código: LISTO, 1 vuelta (`reviews/stage-7-code-review-1.md`). Tests: LISTO (`reviews/stage-7-tests-1.md`): 18/18 archivos de cajas, 28/28 `sale-to-shift.dbtest.ts` y los dbtests de regresión contra la base de pruebas. Prueba manual aprobada por Horacio.
  - Decisión: las claves de error de turno quedan en `errors.cashRegisters.*` (no `errors.order.*`), para que `classifySyncError` las mande a "reintentar".
  - **Para la etapa 9:** la pantalla del POS tiene que mandar siempre `cashShiftId` como `string | null`; `undefined` no compara. **Para la 8a:** sumar `SET LOCAL lock_timeout = '10s'` en `add-order-payment.service.ts`.
  - **Incidente (2026-11-12, ya verificado):** el tester corrió por error `order-replay-alias-snapshot.integration.test.ts` contra la base real (el filtro `order-replay` lo agarró). Consulta de solo lectura del coordinador: sin filas de ese test, nada que borrar.
- **Etapa 8a — hecha (2026-11-12).** Servidor: cambiar método, anular pago, reembolso local y seña con turno (spec 4.9 y 4.10, filas 7 a 10 de 5.1): R6, ajustes `PAYMENT_METHOD_CHANGED` / `PAYMENT_VOIDED` / `MOVEMENT_VOIDED`, `cashSource` en reembolsos y seña, anular movimiento de un turno cerrado solo para supervisor, y `lock_timeout` en el cobro posterior.
  - Rama: `feature/cash-adjustments-refunds-local`, creada desde `dev` (con la etapa 7 ya integrada por el PR #533).
  - Commits: `0c0fb6ce2` (código), `b1c2ca1a2` (tests) y `d61bb6f34` (fix de Historial, aparte). Documentación: `219c3097c`. PR #534 mergeado a `dev` (`d799cfe86`); bump `v0.107.5` (`8dbed9a60`) y tag `v0.107.5` publicados.
  - Revisión de código: LISTO, 1 vuelta. Tests: LISTO: 22/22 archivos de cajas (263 tests) y los dbtests de cajas 7/7 (37 nuevos) contra la base de pruebas. Prueba manual aprobada por Horacio.
  - **Lo que no se puede ver a mano todavía:** no hay pantalla que abra o cierre turnos ni que registre movimientos (llegan con las etapas 9 y 10), ni diálogos de reembolso con `cashSource` o de motivo (etapa 11). Esos casos se verifican solo con tests. En `lo-de-mauri` con modo distinto de "Sin cajas", reembolsar o devolver la seña da "Elegí de dónde sale el dinero" hasta la etapa 11 (aceptado por el revisor).
  - **Hallado en la prueba manual:** faltaban los textos de Historial de `CASH_REGISTER` y de nueve acciones de las etapas 4 y 5 (error en cualquier tienda). Resuelto en `d61bb6f34`. Otros dos errores (`errors.positiveAmount` y `Decimal` en el detalle de la orden) no son de cajas; quedaron en `HALLAZGOS.md`.
  - **Para la 8b y la 11:** la 11 tiene que mandar `cashSource` y el motivo desde los diálogos. Test viejos fuera de cajas: `order-cancel-refund.service.dbtest.ts` y `fire-notification.test.ts` (candidatos a una rama aparte).
- **Etapa 8b — hecha (2026-11-12).** Servidor: reembolsos y contracargos de Mercado Pago de pagos con turno (spec 4.11, filas 12a a 13b de 5.1): `recordMpReversalAdjustmentData` escribe un solo ajuste `MP_REVERSAL` por reembolso de un pago de un turno cerrado, llegue por el webhook (pasos 1 y 2), por Lanzate (tres ramas del paso 3) o por "ya reembolsado".
  - Rama: `feature/cash-mp-refunds-chargebacks`, creada desde `dev` (con la 8a ya integrada por el PR #534).
  - Commits: `39eab34e3` (código), `4215b5cac` (tests). Documentación: `5b861117c`. PR #535 mergeado a `dev` (`fb3ef0ba9`); bump `v0.107.6` (`8cd82d105`) y tag `v0.107.6` publicados.
  - Revisión de código: LISTO, 1 vuelta (`reviews/stage-8b-code-review-1.md`). Tests: LISTO (`reviews/stage-8b-tests-1.md`): 23/23 archivos de cajas (300 tests), 21/21 `mp-reversal-adjustment.dbtest.ts` (cuatro órdenes de llegada, contracargo y carreras reales) y la regresión 11/11 contra la base de pruebas. Prueba manual aprobada por Horacio.
  - **Diferencias con el plan (anotadas en `spec.md`):** una sola llamada al helper en el paso 3 (cubre las tres ramas); el helper ignora reembolsos que no están en `SUCCEEDED`; sin `lock_timeout` en los caminos de MP (la plata ya salió de MP; el revisor lo considera defendible); `CONFLICT` no recibe ajuste (la etapa 19 decide).
  - **Para la etapa 19:** decidir qué ajuste corresponde a un turno `CONFLICT`.
  - **Observación fuera de cajas:** en `process-mp-refund.service.ts:244-248` (código anterior) la rama que adopta la fila del webhook borra la reserva aunque ya esté `SUCCEEDED`; muy improbable (dos reembolsos del mismo monto con ids cruzados).

- **Etapa 9 — hecha (2026-11-12).** POS: abrir caja y vender con turno (spec 4.3, 4.4 y 6.1): `PosCashShiftProvider` (montado una vez en `pos-page-content`), barra del turno, diálogo de apertura, estado obligatorio, sucursal fija con turno y recordada por persona y tienda sin turno (R-12), `cashShiftId` siempre `string | null` (también en la cola), y manejo de `CASH_SHIFT_CHANGED` / `CASH_SHIFT_OTHER_BRANCH` / `CASH_SHIFT_REQUIRED` en el cobro. `getMyCashShiftAction` suma `isOwner`.
  - Rama: `feature/cash-pos-open-shift`, creada desde `dev` (con la 8b ya integrada por el PR #535).
  - Commits: `5eedcb5fa` (código), `7604586de` (tests). Documentación: `2b25fa858`. PR #536 mergeado a `dev` (`464b6cd56`); bump `v0.107.7` (`709ce5308`) y tag `v0.107.7` publicados.
  - Revisión de código: LISTO en 2 vueltas (`reviews/stage-9-code-review-1.md` y `-2.md`); los 4 menores de la vuelta 1 se corrigieron antes de los tests. Tests: LISTO (`reviews/stage-9-tests-1.md`, 81 nuevos; `tsc` en 0). Sin dbtests (no hay caminos nuevos en la base). Prueba manual aprobada por Horacio.
  - **Para la etapa 19:** un POS que arranca sin conexión no conoce el turno y encola con `cashShiftId: null` (en `HALLAZGOS.md`).
  - **Abierto (menor):** con `CASH_SHIFT_REQUIRED` y la recarga fallida, `requestOpenDialog(null)` puede decir "no tenés permiso" a quien sí lo tiene (revisión 2).

- **Etapa 10 — hecha (2026-11-13).** POS: cerrar caja y movimientos (spec 4.5, 4.7 y 6.1): panel del turno, cierre en cinco pasos (cierre ciego revela solo después de contar; dueño y supervisores ven el esperado en vivo y nunca revelan), diálogos de movimiento y de anular con autocompletado de proveedor, lista de movimientos ("registrado al cierre", anulados tachados).
  - Rama: `feature/cash-pos-close-and-movements`, creada desde `dev` (con la 9 ya integrada, `v0.107.7`).
  - Commits: `c7635b86f` (código), `3016b2d50` (tests). Documentación: `dd0e4a5bf`. PR #537 mergeado a `dev` (`4f54dbe79`); bump `v0.107.8` (`c6b29ef66`) y tag `v0.107.8` publicados.
  - Decisiones de Horacio: el cajero con cierre ciego declara los otros métodos con la lista del turno **sin montos** (`paidMethods`); un retiro mayor al conteo queda como se escribió, con el error a la vista (sin tope en el campo).
  - Revisión de código: 4 vueltas (`reviews/stage-10-code-review-1.md` a `-4.md`). La 1 encontró un hallazgo **importante** de la etapa 4: anular un movimiento de un turno abierto no exigía `can_record_cash_movements` (§7); corregido en `void-cash-movement.service.ts`. Tests: 3 vueltas (`reviews/stage-10-tests-1.md` a `-3.md`); la 2 encontró un **bloqueante** (después de un error en un `NumberField` del cierre, corregir el valor no dejaba enviar por la validación nativa), corregido con `noValidate` y revalidación al cambiar. 504 tests unitarios y los dbtests de cajas contra la base local; `tsc` en 0. Prueba manual aprobada por Horacio.
  - Incluye el arreglo pendiente de la etapa 9 (`requestOpenDialog` sin datos no avisa "sin permiso").
  - **Abiertos (menores, en `HALLAZGOS.md`):** permiso quitado con el diálogo de movimiento abierto muestra "tienda no encontrada"; cierre con el cuerpo vacío si otro cierra el turno durante el paso 1; observación sobre `validationBehavior` del `NumberField` global; "Imprimir ticket" y mail del paso 5 (etapas 12 y 15).

- **Etapa 11 — hecha (2026-11-13).** Detalle de la orden con cajas (spec 4.9, 4.10, filas 7 a 10 de 5.1 y 6.2): reembolso y devolución de la seña con "¿De dónde sale el dinero?" (`cashSource`; caja deshabilitada sin turno salvo el dueño; aviso R4), "Registrar pago" sin efectivo para un empleado sin turno en "Obligatorio", "Cambiar método" y "Anular" según R6 con motivo y aviso en turno cerrado, y la línea de caja de cada pago (oculta en `DISABLED`). Fuera de la bandera el detalle queda igual que antes.
  - Rama: `feature/cash-order-detail-refunds`, creada desde `dev` (con la 10 ya integrada, `v0.107.8`).
  - Commits: `11a0ebbbb` (código), `72632c1f6` (tests), `8468fe0e4` (documentación) y, después de la prueba manual, `a12f1a0fc` (línea de caja solo en pagos `CAPTURED`, con chequeo manual aprobado). Merge de `dev` en la rama por conflictos de documentación con la 14a: `05528a74e`. PR #540 mergeado a `dev` (`0dfba2b04`); bump `v0.107.11` (`ec836a409`) y tag `v0.107.11` publicados.
  - Decisión de Horacio: el selector arranca en "Efectivo de la caja" solo si quien mira tiene turno abierto y lo que queda por devolver se cobró en efectivo (`pickDefaultRefundCashSource`).
  - Revisión de código: LISTO, 1 vuelta (`reviews/stage-11-code-review-1.md`), 3 menores. Tests: LISTO (`reviews/stage-11-tests-1.md`, 80 nuevos; 574 en la regresión; `order-detail-cash-context.dbtest.ts` 6/6 contra la base local, corrido por el coordinador después de que se cayó y se levantó Docker). Prueba manual aprobada por Horacio.
  - ✅ **Resuelto (2026-11-13):** "Sin caja" aparecía también en pagos `PENDING` (link de MP sin pagar) y `CANCELLED`. Horacio decidió mostrar la línea de caja solo en pagos `CAPTURED` (`payment-card-row.tsx`).
  - **Menores abiertos:** "Efectivo no disponible…" aparece aunque la sucursal no tenga efectivo (y el select puede quedar vacío); props en línea en `order-refund-dialog.tsx`. Test viejo fuera de cajas: `features/sales/__tests__/refund-cancelled-order.test.ts` usa vitest.
- **Etapa 14a — hecha (2026-11-13).** Empleados: bajas, quitar "Operar caja" e invitaciones (spec 4.0 y 4.12, T27, S8): quitar, renunciar y editar permisos corren en una transacción (tienda `KEY SHARE`, empleado `NO KEY UPDATE`, lectura del turno, `autoCloseCashShiftService`) y cierran sin conteo el turno abierto; aceptar una invitación siendo ya empleado activo da `alreadyMember`, conserva los permisos y cancela la invitación (advisory + `cancelPendingStoreInvitationData` fuera de la transacción). Las tres acciones revalidan la pantalla de Cajas.
  - Rama: `feature/cash-employee-lifecycle`, creada desde `dev` v0.107.5. Hecha por Arturo (zona de empleados), con el flujo de agentes. Commits: `057c8e136` (código), `2a03cb485` (tests).
  - Revisión de código: 2 vueltas (`reviews/stage-14a-code-review-1.md` y `-2.md`). Tests: LISTO (`reviews/stage-14a-tests-1.md`), 23/23 `dbtest` con carreras. Prueba manual: `reviews/stage-14a-manual-1.md`.
  - **Cambia lo que pasa en todas las tiendas, con y sin bandera:** las bajas y la edición de empleados usan bloqueos y `notFound` si el empleado no existe. **Avisar a Horacio** al mergear.
  - **Para quien siga:** los casos con turno abierto (quitar, sacar "Operar caja", renunciar, y la pantalla de Cajas ya abierta) se ven a mano recién con la etapa 9 y una tienda con cajas prendidas; quedaron para la prueba manual de la 14b.
  - **Hallazgos nuevos** (ninguno de cajas): un empleado sin "Gestionar empleados" no puede renunciar desde la interfaz; el encabezado público muestra "Access" con sesión iniciada. Ver `HALLAZGOS.md`.

- **Etapa 12 — hecha (2026-11-14).** POS: últimas órdenes y ticket de cierre (spec 6.1, S1, S12, 6.3; requisitos §13.4): con turno abierto, el cajón y el widget muestran solo las ventas del turno (lo decide el servidor, `getPosOrdersScopeData`); sin turno y fuera de la bandera, toda la tienda como antes. **R-11, para todas las tiendas:** "hoy" desde la medianoche argentina y recarga después de cada venta (`POS_SALE_COMPLETED_EVENT`, también al sincronizar la cola). Ticket de cierre en `(print)/stores/[subdomain]/cash-shifts/[shiftId]/print` y botón "Imprimir ticket" en el paso 5.
  - Rama: `feature/cash-pos-last-orders-and-ticket`, creada desde `dev` (`v0.107.11`).
  - Commits: `04699f27a` (código), `777fa4a34` (tests). Documentación: `bd5fd0d74`. PR #541 mergeado a `dev` (`5f5cb3a1b`); bump `v0.107.12` (`036b1ccc2`) y tag `v0.107.12` publicados.
  - **Causa de R-11:** el widget solo cargaba al cambiar de tienda (`router.refresh()` no reejecuta hooks de cliente) y el "hoy" del cajón era `setHours(0,0,0,0)` en el servidor UTC (de 21 a 24 h desaparecían las ventas del día).
  - Decisiones de Horacio: el ticket de un turno cerrado con cierre ciego le muestra todo al propio cajero; el ticket no muestra la cantidad de ventas.
  - Revisión de código: 2 vueltas. La 1 encontró un **bloqueante**: una venta sin conexión disparaba la recarga sin `catch` y el error boundary tapaba el POS (todas las tiendas); corregido (`.catch` en los hooks y el evento solo con resultado del servidor). Tests: 2 vueltas; 628 unitarios, `drawer-scope.dbtest.ts` 21/21 y `later-payments.dbtest.ts` 22/22 contra la base local. La vuelta 1 del dbtest fallaba y se colgaba por `beforeAll` anidados por `describe` (con bun corren fuera de orden): era el test, no el código. Prueba manual aprobada por Horacio, incluidos los casos con turno abierto que dejó pendientes la etapa 14a.
  - **Abierto (criterio):** con dos POS abiertos a la vez, cada uno se actualiza solo con sus propias ventas (el otro, con "Actualizar" o su próxima venta). Recomendado dejarlo así; avisar entre pestañas o dispositivos es trabajo aparte.
  - **Menores abiertos (en `HALLAZGOS.md`):** `fmtReceiptDate` de los comprobantes de orden no fija la zona horaria (imprime hora UTC en producción, fuera de cajas); `SHIFT_DATE_TIME_OPTIONS` vive en `utils/` en vez de `constants/`; el cajón dice "No hay ventas hoy" si su primera carga falla sin conexión.
- **Etapa 14b — hecha (2026-11-14).** Archivar sucursales y cerrar tiendas con la caja al día (hecha por Arturo, con el flujo de agentes). Borrar una sucursal bloquea por turnos abiertos, efectivo en las cajas y pagos a proveedores pendientes, y archiva sus cajas; cerrar una tienda bloquea solo por turno abierto y registra el efectivo que quedó; el cierre automático de tiendas abandonadas cierra los turnos.
  - Rama: `feature/cash-branch-store-lifecycle`, creada desde `dev` (`v0.107.10`). Commits: `9dac32af1` (código), `46507e04d` (tests), `c3abb5c78` (documentación), merge de `dev` por conflictos de documentación con la 12: `d778a1ad3`, y `65b345592` (`StockChoice` derivado de `BranchStockResolutionInput`). PR #542 mergeado a `dev` (`ab3bc51b5`); bump `v0.107.13` (`cb8dddd02`) y tag `v0.107.13` publicados.
  - Revisión de código: 2 vueltas. Tests: LISTO (`reviews/stage-14b-tests-1.md`). Prueba manual en Chrome, 2 rondas, aprobada (`reviews/stage-14b-manual-1.md`): bloqueos de sucursal y tienda, y los tres casos de empleado de la 14a.
  - **Cambia lo que pasa en todas las tiendas:** `actionWrapper` traduce el bloqueo vencido de Postgres (`55P03`) a `errors.cashRegisters.busy` en **todas** las acciones. Horacio fue avisado en la descripción del PR.
  - **Hallazgos nuevos** (en `HALLAZGOS.md`): 28 tests unitarios que ya fallaban en `dev` (fuera de cajas), `/stores/new` da 404 desde el POS de una cuenta sin tiendas, aviso de `next-themes` con React 19, y la renuncia sin `can_manage_employees` confirmada a mano.

## Cómo retomar

1. Leer, en este orden:
   - `planning/requirements.md`: las decisiones de producto, cerradas;
   - `agent-os/standards/feature-pipeline.md`: las reglas del flujo y de la base;
   - `tasks.md`: la etapa siguiente es la primera que no dice `hecha`;
   - `HALLAZGOS.md`: los hallazgos menores acumulados de todas las etapas (no bloquean, pero conviene saber qué hay pendiente y qué ya se decidió).
2. **Si la herramienta tiene los agentes del proyecto** (Claude Code con `.claude/agents/feature-*.md` y el skill `.claude/skills/feature-pipeline/SKILL.md`; ojo, `.claude/` está en `.gitignore` y solo existe en la máquina de Horacio): correr `/feature-pipeline agent-os/specs/2026-11-10-cajas next`.
3. **Si no los tiene**, seguir el mismo orden a mano para cada etapa:
   1. implementar la etapa (sin tests);
   2. revisar el diff contra `spec.md` y actualizar la documentación;
   3. escribir y correr los tests;
   4. pasarle al usuario los pasos de prueba manual;
   5. commitear con su OK.
   
   Los informes se guardan en `reviews/stage-<k>-*.md`.
4. **Reglas que no se negocian:**
   - La base de desarrollo **es la de producción**. Las migraciones se crean con `--create-only`, el usuario revisa el SQL y recién después se aplican con `migrate deploy`. Nunca `migrate dev` ni `reset`.
   - **Nunca** correr `*.integration.test.ts`.
   - Los `*.dbtest.ts` se corren solo contra la base local: `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db <filtro>`. Se levanta con `E:\personal-dev\lanzate-testdb\start-test-db.ps1`.
   - Los commits se hacen con un índice de git propio (ver el skill o la sección de commits de `.claude/agents/sales-audit-point.md`), porque otras sesiones comparten este checkout.
   - No levantar el servidor de desarrollo ni manejar el navegador: la prueba manual la hace Horacio.

## Historial

| Fecha | Qué pasó |
|---|---|
| 2026-11-10 | Requisitos cerrados (4 rondas de preguntas). Se crearon los agentes `feature-*` y el skill coordinador |
| 2026-11-10 | Plan escrito y revisado 3 veces (`reviews/plan-review-1.md` a `-3.md`), con 21 etapas y unos 37,5 días |
| 2026-11-10 | Base de pruebas local armada (Supabase en Docker, `lanzate_test`, 100 migraciones aplicadas) |
| 2026-11-10 | Plan aprobado por Horacio |
| 2026-11-11 | Etapa 1 hecha: revisión de código y tests LISTO, prueba manual aprobada, commits `9b2985f7` (código) y `14ce5874` (tests). Se creó `HALLAZGOS.md` para registrar hallazgos menores de todas las etapas |
| 2026-11-11 | Etapa 2 hecha: 1 hallazgo importante en la revisión (corregido), tests LISTO, prueba manual aprobada, commits `37e64742` (código) y `6f4560f8` (tests) |
| 2026-11-11 | Se detectó que el trabajo está commiteado sobre `feature/v-checkout-counter` (nunca pusheada), no sobre `refactor/sales-general`. Horacio decidió pushear esa rama tal cual |
| 2026-11-11 | `feature/v-checkout-counter` pusheada a origin por primera vez, con las etapas 1 y 2 de cajas |
| 2026-11-11 | Horacio confirmó el "sí" para la etapa 3; rama nueva desde `dev`: `feature/cash-shift-open-and-view` |
| 2026-11-11 | Etapa 3 hecha: revisión de código y tests LISTO, prueba manual aprobada (junto con las de 1 y 2), commits `e264e5c64` (código) y `6c2cac1d2` (tests) |
| 2026-11-11 | PR #525 pusheado, aprobado manualmente y mergeado a `dev`; bump `v0.106.1` y tag pusheados |
| 2026-11-11 | Horacio confirmó el "sí" para la etapa 4; rama nueva desde `dev`: `feature/cash-shift-close-and-movements` |
| 2026-11-11 | Etapa 4 hecha: revisión de código 2 vueltas (1 hallazgo bloqueante, corregido), tests LISTO, prueba manual aprobada, commits `ba990b5ef` (código) y `318b86048` (tests) |
| 2026-11-11 | Incidente: escritura accidental en la base real por un script suelto del tester; verificado y limpio, regla nueva agregada a `feature-pipeline.md` §4 |
| 2026-11-11 | PR #526 aprobado manualmente y mergeado a `dev`; bump `v0.106.2` y tag pusheados |
| 2026-11-11 | Horacio confirmó el "sí" para la etapa 5; rama nueva desde `dev`: `feature/cash-store-settings-registers-admin`. El primer intento del implementador falló por un límite de sesión del proveedor, el segundo lo cortó el coordinador a pedido de Horacio (ninguno llegó a escribir código); el tercero sí avanzó |
| 2026-11-11 | Etapa 5 hecha: revisión de código 2 vueltas (1 hallazgo importante, corregido), tests LISTO sin incidentes, prueba manual aprobada, commits `b5b9837a3` (código) y `ce601c767` (tests) |
| 2026-11-11 | PR #528 aprobado manualmente y mergeado a `dev`; bump `v0.106.4` y tag pusheados (en el medio se integró `feature/product-import-parser` con su propio bump `v0.106.3`). Horacio pidió no arrancar la etapa 6 todavía |
| 2026-11-12 | Etapa 6 completada: revisión de código y tests focalizados LISTO; prueba manual aprobada por Horacio. Commits `c7fbb0023`, `20682ffec`, `3290cdee6`, `6d646097e`. PR #532 mergeado a `dev`; bump `v0.107.3` y tag publicados. Vercel no pudo crear preview por permisos |
| 2026-11-12 | Etapa 7 hecha: revisión de código LISTO, tests LISTO, prueba manual aprobada, commits `1228a5a5e` (código) y `10515d3a9` (tests). Incidente: corrida accidental de un `*.integration.test.ts` contra la base real, verificada limpia |
| 2026-11-12 | PR #533 mergeado a `dev` por Horacio; bump `v0.107.4` y tag publicados. Vercel no pudo crear preview (permisos, igual que en la etapa 6) |
| 2026-11-12 | Etapa 8a hecha: revisión de código LISTO, tests LISTO, prueba manual aprobada, commits `0c0fb6ce2` (código), `b1c2ca1a2` (tests) y `d61bb6f34` (fix de textos de Historial). Se corrigió la prueba manual: sin UI de turnos todavía, los casos con turno van solo por tests |
| 2026-11-12 | PR #534 mergeado a `dev` por Horacio; bump `v0.107.5` y tag publicados. Vercel no pudo crear preview (permisos, igual que en las etapas 6 y 7) |
| 2026-11-12 | Etapa 8b hecha: revisión de código LISTO, tests LISTO, prueba manual aprobada, commits `39eab34e3` (código) y `4215b5cac` (tests) |
| 2026-11-12 | PR #535 mergeado a `dev` por Horacio; bump `v0.107.6` y tag publicados. Vercel no pudo crear preview (permisos, igual que en las etapas 6, 7 y 8a) |
| 2026-11-12 | Etapa 9 hecha: revisión de código LISTO (2 vueltas), tests LISTO, prueba manual aprobada, commits `5eedcb5fa` (código) y `7604586de` (tests), en `feature/cash-pos-open-shift` |
| 2026-11-12 | PR #536 mergeado a `dev` por Horacio; bump `v0.107.7` y tag publicados. Vercel no pudo crear preview (permisos, igual que en las etapas 6 a 8b) |
| 2026-11-13 | Etapa 10 hecha: revisión de código 4 vueltas (1 importante, corregido), tests 3 vueltas (1 bloqueante, corregido), prueba manual aprobada, commits `c7635b86f` (código) y `3016b2d50` (tests), en `feature/cash-pos-close-and-movements` |
| 2026-11-13 | PR #537 mergeado a `dev` por Horacio; bump `v0.107.8` y tag publicados. Vercel no pudo crear preview (permisos, igual que en las etapas 6 a 9) |
| 2026-11-13 | Etapa 11 hecha: revisión de código LISTO, tests LISTO (el dbtest se corrió después de levantar Docker), prueba manual aprobada, commits `11a0ebbbb` (código) y `72632c1f6` (tests), en `feature/cash-order-detail-refunds` |
| 2026-11-13 | PR #540 mergeado a `dev` por Horacio (antes se trajo `dev` a la rama: conflictos solo en `HANDOFF.md` y `spec.md` con la etapa 14a de Arturo, resueltos conservando las dos); bump `v0.107.11` y tag publicados |
| 2026-11-14 | Etapa 12 hecha: revisión de código 2 vueltas (1 bloqueante, corregido), tests 2 vueltas (dbtest con `beforeAll` anidados corregido), prueba manual aprobada (incluye los pendientes de la 14a), commits `04699f27a` (código) y `777fa4a34` (tests), en `feature/cash-pos-last-orders-and-ticket` |
| 2026-11-14 | PR #541 mergeado a `dev` por Horacio; bump `v0.107.12` y tag publicados |
