# Revisión de código — Etapa 5, vuelta 1

Servidor: ajustes de la tienda, cajas, retirar y aportar efectivo (spec §4.0, §4.1, §4.2, §4.17).

## Resultado

**CON OBSERVACIONES** — 1 hallazgo importante, 0 bloqueantes. El resto de la implementación es fiel al spec, con
buena cobertura de bloqueos, permisos y casos borde. Queda **en revisión** hasta que se corrija el hallazgo.

## Qué verifiqué

- Releí §4.0 (piezas comunes, orden de bloqueos), §4.1, §4.2, §4.17 completos, y la etapa 5 de `tasks.md`.
- Comparé cada acción/servicio/data nuevo contra el texto del spec, línea por línea: permisos, orden de bloqueos,
  validaciones, mensajes de error, efectos (`fireLog` / `notifyCashEvent`).
- `git diff` sobre los 10 archivos modificados y lectura completa de los 20 archivos nuevos.
- Corrí de nuevo lo que reportó el implementador:
  - `bunx tsc --noEmit` → limpio.
  - `bunx eslint` sobre los 27 archivos → limpio.
  - `bun run test cash-registers` → 11/11 archivos, 86/86 tests.
  - `bun run test activity-log` → 6/6 archivos, 31/31 tests.
  - Confirmé que no hay `*.integration.test.ts` ni `*.dbtest.ts` nuevos de esta etapa (el `dbtest` de la etapa,
    `cash-registers-admin.dbtest.ts`, todavía no existe — es tarea del `feature-tester`, no de esta etapa).

## Las 4 confirmaciones que pidió el implementador

1. **Lista plana en `listStoreCashRegistersData`, no agrupada "por sucursal".** Confirmado razonable: no hay
   pantalla todavía (etapa 6), `tasks.md` no exige un formato de agrupación en el servidor, y agrupar una lista
   plana por `branchId` en el cliente es trivial y no cambia ningún invariante. §4.2 "Listar" describe qué datos
   trae cada fila (estado, efectivo, cajero, hora), no el formato JSON de la respuesta. **No requiere cambios.**
   Anotado en `spec.md` → "Lo que cambió al implementar".

2. **`fireLog` directo (no `notifyCashEvent`) en crear/renombrar/archivar caja.** Confirmado correcto contra §4.13:
   "Cada etapa que agrega un punto de **4.3 a 4.12** lo llama ahí mismo" — 4.2 queda explícitamente fuera de ese
   rango, igual que 4.1 (que también usa `fireLog` directo, ver su línea "Efectos"). `notifyCashEvent` sí se usa en
   retirar y aportar (4.17), porque esa sección lo pide en su propia línea "Efectos: `notifyCashEvent`: `fireLog`
   (...)". **No requiere cambios.**

3. **`CASH_REGISTER_IN_USE` con un solo mensaje para los tres contextos — hallazgo 1 abajo.** No es aceptable tal
   como está: ver el hallazgo.

4. **"Ajustes" solo cuenta turnos abiertos al pasar a `DISABLED`.** Confirmado correcto. La tabla de bloqueos de 4.0
   lista "cuenta turnos" sin condicional, pero es la misma elipsis que ya tiene la columna del mismo renglón ("store
   `FOR UPDATE` si pasa a `DISABLED`, si no `NO KEY UPDATE`"); la validación `CASH_SETTINGS_OPEN_SHIFTS` solo tiene
   sentido al pasar a "Sin cajas" — si contara siempre, cualquier guardado de `closeTolerance` con un turno abierto
   se rechazaría, rompiendo el uso normal de la pantalla de ajustes. El código (`countOpenCashShiftsForStoreData`
   solo se llama dentro de `if (movingToDisabled)`) ya tiene la lectura correcta. **No afecta** el
   `admin-lock-order.test.ts` que escriba el `feature-tester`: ese test solo necesita ejercitar el conteo en el
   escenario `DISABLED`, que es el único donde la fila ocurre. **No requiere cambios.**

## Hallazgos

1. **importante** · `features/cash-registers/constants/messages.ts:17`, `features/cash-registers/services/withdraw-register-cash.service.ts:43`, `features/cash-registers/services/contribute-register-cash.service.ts:63`, `messages/es.json:815`, `messages/en.json:811`.

   `CASH_REGISTER_IN_USE` ("Esta caja ya tiene un turno abierto") se reutiliza igual para abrir turno (4.3, sin
   texto sugerido en el spec), retirar efectivo y aportar efectivo. Pero §4.17 da **textos distintos y
   explícitos** entre paréntesis para cada uno de los dos últimos, con guía de acción distinta:
   - Retirar: `CASH_REGISTER_IN_USE`: *"Cerrá el turno y retirá al cerrar"*.
   - Aportar: `CASH_REGISTER_IN_USE`: *"Hay un turno abierto en esta caja: registrá el ingreso en ese turno"*.

   No es una ambigüedad de interpretación: es el mismo patrón de texto citado literalmente que el implementador sí
   siguió al pie de la letra para `REGISTER_HAS_CASH`, `REGISTER_HAS_SUPPLIER_PAYMENTS`, `REGISTER_LAST`, etc. en el
   mismo archivo. Perder la redacción específica no rompe nada hoy (no hay pantalla), pero sí pierde la guía de
   acción que el spec decidió dar a cada caso, para cuando la etapa 6 muestre el mensaje.

   **Propone:** agregar dos claves nuevas (p.ej. `WITHDRAWAL_REGISTER_IN_USE` /
   `CONTRIBUTION_REGISTER_IN_USE`, o los nombres que el implementador prefiera) con el texto literal de §4.17 en
   `es.json`/`en.json`, y usarlas en `withdraw-register-cash.service.ts` y `contribute-register-cash.service.ts`
   en vez de la clave genérica `REGISTER_IN_USE`. Esta última queda como está para `openCashShiftService` (4.3), que
   no tiene texto sugerido en el spec.

## Lo que verifiqué y está bien (sin hallazgo)

- **Permisos y pertenencia a la tienda.** Las 7 acciones nuevas verifican acceso server-side con
  `requireStoreAccessForAction` (o, en `listStoreCashRegistersAction`, con el chequeo manual `isSupervisor ||
  can_manage_branches` que exige la combinación OR de §7, ya que `requireStoreAccessForAction` solo admite un
  permiso). Las acciones que reciben solo `registerId` (`renameCashRegisterAction`, `archiveCashRegisterAction`,
  `withdrawRegisterCashAction`, `contributeRegisterCashAction`) resuelven primero `storeId`/`branchId` con
  `getCashRegisterLockTargetsData` (lectura sin bloqueo, columnas inmutables) y **después** verifican el permiso
  contra esa tienda — no hay forma de operar una caja de otra tienda ni de otro cajero.
- **La bandera (4.18).** Las 6 acciones mutantes chequean `isCashRegistersAvailable(storeId)` antes de abrir
  transacción (salvo cuando el chequeo depende del modo, como en ajustes con `mode ≠ DISABLED`, que es exactamente
  lo que pide §4.1). Retirar no mira el modo (como pide §4.17: "funciona con la tienda en 'Sin cajas'"); aportar sí
  lo mira, dentro de la transacción, después de la tienda.
- **Orden de bloqueos.** Verifiqué cada camino contra la tabla de §4.0 línea por línea:
  - Ajustes: `lockStoreForCashSettingsData` (`FOR UPDATE` si pasa a `DISABLED`, si no `FOR NO KEY UPDATE`) → cuenta
    turnos (condicional) → upsert. Coincide con el JSDoc nuevo en `cash-locks.data.ts`, que es exactamente el que
    describe el spec (confirmé con `git diff` que es una adición pura, sin tocar las funciones existentes).
  - Crear/renombrar/archivar caja: tienda `KEY SHARE` → sucursal `KEY SHARE` (`lockOpenBranchForStockData`) →
    advisory de la sucursal → (caja `NO KEY UPDATE` en renombrar/archivar) → chequeos → insert/update.
  - Retirar: tienda `KEY SHARE` → caja `NO KEY UPDATE` → relectura de `deletedAt` y turno abierto (lecturas simples,
    sin bloqueo nuevo) → insert. **No toma la sucursal**, como pide el spec explícitamente.
  - Aportar: tienda `KEY SHARE` → `getStoreCashSettingsData(tx)` → sucursal `KEY SHARE` → caja `NO KEY UPDATE` →
    revalidación vía `listOpenableRegistersData(tx)` (reusa la misma función que valida la caja elegida al abrir
    turno, evitando duplicar la lógica de "libre / en uso / bloqueada por el plan") → insert. **Sí toma la
    sucursal**, como pide el spec.
  - Todas usan `SET LOCAL lock_timeout = '10s'` + `STOCK_TRANSACTION_OPTIONS`.
- **Casos borde.** Monto 0 o negativo rechazado en el esquema (`moreThan(0)`); más de 2 decimales rechazado; monto
  mayor a `CASH_AMOUNT_MAX` rechazado; retiro mayor al efectivo disponible rechazado
  (`WITHDRAWAL_EXCEEDS_AVAILABLE_CASH`); caja archivada rechazada (`deletedAt` chequeado explícitamente en retirar,
  implícito vía el filtro `deletedAt: null` de `listOpenableRegistersData` en aportar); caja con turno abierto
  rechazada en los dos; caja bloqueada por el plan rechazada solo en aportar (retirar no lo necesita: solo baja
  efectivo, nunca habilita abrir un turno); dueño siempre pasa el permiso; dos primeros guardados de ajustes a la
  vez no terminan en `P2002` gracias al bloqueo de la tienda antes del `upsert`.
- **Todos los caminos de escritura.** Grep de `CashRegister`, `CashMovement`, `StoreCashSettings` en `features/`:
  los únicos escritores son los de esta etapa más los de las etapas 3/4 ya revisadas; no quedó un camino nuevo sin
  actualizar.
- **Convenciones.** Imports con `@/`; sufijos correctos; es/en en paridad (confirmé clave por clave con `git diff`
  de los dos archivos); `Record<NotificationType, …>` no se tocó (no hay tipo nuevo en esta etapa). Prisma crudo
  queda dentro de `*.data.ts` en todos los archivos nuevos, **salvo** `create-cash-register.service.ts`, que hace
  `tx.branch.findFirst` / `tx.store.findUnique` / `tx.subscription.findUnique` / `tx.cashRegister.count`
  directamente — confirmé que esto **no es nuevo**: `create-branch.service.ts:75-99` (código preexistente, ajeno a
  esta feature) hace exactamente lo mismo para el mismo chequeo de límite por plan, y el propio spec le dice al
  implementador que siga "el mismo patrón" (§4.2: "como `create-branch.service.ts:97`"). No es un hallazgo de esta
  etapa.
- **Zona compartida con Arturo.** Las 6 claves nuevas en `activity-log.constants.ts` son aditivas (nuevas entradas
  en los `as const`, sin tocar las existentes) y ya estaban anticipadas en la tabla de §11.1 del spec ("Historial
  de actividad ... 3 (y 4, 5)"). No hace falta una fila nueva ni un aviso adicional a Arturo más allá del que ya
  junta `activity-log.constants.ts` de las etapas 3-5 (ya anotado en `HALLAZGOS.md`, etapa 3).
- **Duplicación.** `cashRegisterNameExistsData` sigue el mismo patrón que `branchNameExistsData` (ya existente),
  sin reinventar la normalización trim + case-insensitive. `contributeRegisterCashService` reusa
  `listOpenableRegistersData` (de la etapa 3) en vez de reimplementar "libre / en uso / bloqueada por el plan".

## Documentación actualizada en esta revisión

- `agent-os/specs/2026-11-10-cajas/spec.md`: sección "Lo que cambió al implementar" — entrada nueva para la etapa 5
  con las 4 confirmaciones (lista plana, `fireLog` vs `notifyCashEvent`, archivo nuevo sin listar en `tasks.md`,
  conteo condicional de turnos). El hallazgo del mensaje `CASH_REGISTER_IN_USE` **no** se anotó ahí porque no es
  una decisión aceptada: vuelve al implementador.
- `tasks.md`: casillas y `Estado` ya los dejó el implementador correctamente (`en revisión`, verificado contra el
  trabajo real) — no hizo falta tocarlos; la etapa no pasa a "en tests" porque queda un hallazgo importante.
- No hizo falta tocar `agent-os/audits/*.md` ni `docs/*.md`: no encontré ninguna nota de la forma "cuando exista
  tal cosa de cajas…" que esta etapa resuelva (son todas de etapas posteriores — balance, gastos fuera de caja,
  pantalla).
- No se agregó entrada a `HALLAZGOS.md`: el único hallazgo real de esta vuelta vuelve directo al implementador
  para corregirlo ahora, no es algo que se decida diferir.

## Archivos tocados en esta revisión

- `agent-os/specs/2026-11-10-cajas/spec.md` (sección "Lo que cambió al implementar")
- `agent-os/specs/2026-11-10-cajas/reviews/stage-5-code-review-1.md` (este informe)
