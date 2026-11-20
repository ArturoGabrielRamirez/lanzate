# Etapa 2: revisión de código, vuelta 1

Fecha: 2026-11-11. Revisó: `feature-code-reviewer`.

Alcance: los archivos sin commitear que informó el implementador (constantes, tipos, esquema, capa de datos y
servicio de empleados, diálogos de invitar/editar, `activity-diff-fields.constants.ts`, `messages/*.json` y
`tasks.md`), comparados contra `spec.md` (secciones 3.3, 4.0 y 7) y la etapa 2 de `tasks.md`.

## Resultado

**CON OBSERVACIONES.** Un hallazgo importante (tsc con errores nuevos, contra una regla no negociable y contra el
propio criterio de terminado de la etapa) y dos menores sin relación con esta etapa. La etapa queda `en revisión`.

## Verificación

- `bunx tsc --noEmit`: limpio en todos los archivos que tocó la etapa. Aparecen **errores nuevos** (`TS2739`, falta
  `can_operate_cash_register` / `can_record_cash_movements` / `can_supervise_cash_registers`) en siete archivos de
  `__tests__/` que no informó el implementador como tocados — ver hallazgo 1. Los cinco `TS2307` de
  `.next/dev/types/validator.ts` son del servidor de desarrollo (páginas que no existen), no tienen que ver con esta
  etapa, igual que en la revisión de la etapa 1.
- `bunx eslint` sobre los 13 archivos de código de la etapa: dos errores en `get-store-access-context.data.ts`
  (confirmados preexistentes, hallazgo del implementador #2) y un warning preexistente de React Compiler en
  `invite-employee-dialog.tsx` (mismo patrón `watch()` que ya estaba, solo cambió el nombre de la constante). Sin
  errores nuevos.
- `bun run test employees`: 6/6 archivos, 42/42 tests, verde (criterio "Siguen pasando:
  `features/employees/__tests__/*.test.ts`" cumplido en runtime).
- `bun run test analytics-top-products`: 3/4 tests fallan — confirmado preexistente, ver hallazgo 3.

## Lo que se miró

- **Fidelidad al plan.** Las ocho tareas de la etapa están, tal cual las describe `tasks.md`: las tres claves con sus
  labels y `CASH_PERMISSION_KEYS` en `employee-permissions.constants.ts`; los preajustes de rol en
  `employee-defaults.constants.ts` (Encargado los tres en `true`; Empleado con operar y movimientos en `true` y
  supervisar en `false`, P5 (a)); las tres claves en `StoreEmployeePermissions`, `InviteEmployeePayload` y
  `EditEmployeePayload`; `employeeBaseSchema` con los tres `yup.boolean().required().default(...)`.
- **Todos los caminos de escritura de los tres permisos.** Grep por `can_operate_cash_register` /
  `can_record_cash_movements` / `can_supervise_cash_registers` y por cada `storeEmployee.create|update|upsert` y
  `storeInvitation.create|update|upsert` del repo (fuera de `__tests__/`): los dos `create`/`update` del `upsert` de
  `insertStoreEmployeeData`, las dos funciones de `insert-store-invitation.data.ts` (`insertInvitationAtomicData` e
  `insertStoreInvitationData` — de paso corrige el bug fuera de alcance del hallazgo 4 del relevamiento, que no copiaba
  `can_approve_batch_adjustments` en la primera), `updateStoreEmployeeData`, `getEmployeeDiffSnapshotData`,
  `acceptInvitationService` y `EMPLOYEE_PERMISSIONS_SELECT` tienen las tres claves. `softDeleteStoreEmployeeData` (baja)
  y las funciones de `update-store-invitation.data.ts` (cancelar, aceptar, reenviar) correctamente no las tocan: no
  cambian permisos. No quedó ningún camino de escritura sin actualizar.
- **`getStoreEmployeesData`** usa `include: { user: true }` sin `select`: trae las tres columnas nuevas sin cambios.
  `getStoreEmployeeByIdData` tiene `select` explícito sin permisos, pero es para la pantalla de confirmación de baja,
  no para los diálogos de esta etapa.
- **Ocultar las casillas.** Los dos diálogos filtran `CASH_PERMISSION_KEYS` con `isCashRegistersAvailable(storeId)`
  (`invite-employee-dialog.tsx:66-69`, `edit-employee-dialog.tsx:86-90`) — función pura de la etapa 1, correcta para
  usarse en cliente. "Marcar todos" recorre solo `visiblePermissionKeys`. Los valores ocultos se siguen mandando: en
  "invitar", `defaultValues` parte de `EMPLOYEE_PERMISSION_DEFAULTS[EMPLOYEE]` y el preajuste por rol
  (`useEffect` en `:80-87`) fija **las 15 claves**, visibles o no; en "editar", `defaultValues` lee las 15 claves
  directamente de `employee[key]` (`:61-63`), así que un guardado sin tocar nada reenvía los mismos valores — probado
  con el criterio de terminado ("editar sin tocar nada no cambia ningún permiso").
- **Seguridad.** Ninguna de las tres claves necesita un chequeo de permiso propio en esta etapa: viajan bajo el mismo
  gate que ya protege todas las demás columnas de `StoreEmployeePermissions` (`can_manage_employees`, en
  `editEmployeeAction` e `inviteEmployeeAction`, sin cambios). "Configurar cajas" y "Ver el balance" no son columnas
  (quedan en `can_manage_branches` / `can_view_reports`, spec 3.3) y no corresponden a esta etapa.
- **Textos.** `activityLog.fields` en `es.json` y `en.json` con las tres claves, al lado de `can_manage_promotions`.
  `PERMISSION_LABELS` sigue el patrón existente de strings en español hardcodeados en la constante (no por
  `next-intl`), igual que las 12 claves previas: no es una convención nueva ni una regresión de esta etapa.
- **Transacciones y bloqueos.** No aplica: la etapa no toca ningún camino que lea-y-después-escriba cajas ni empleados
  bajo bloqueo (eso es de la etapa 14a, `removeEmployeeService` / `editEmployeeService` todavía sin transacción).
- **UI global.** No se creó ni se reemplazó ningún componente; se reusa `CheckboxField` ya usado antes. Sin fila nueva
  en `agent-os/refactor-log.md`.
- **Hallazgos del implementador.**
  1. **Confirmado, pero la causa y el alcance son más amplios de lo que dice el informe.** No son solo "fixtures de
     tests" en abstracto: son **7 archivos** con `TS2739` nuevos —
     `features/employees/__tests__/data-layer.test.ts`, `features/employees/__tests__/integration-gaps.test.ts` (estos
     dos están **adentro** del criterio explícito de la etapa, "Siguen pasando:
     `features/employees/__tests__/*.test.ts`"), `features/analytics/__tests__/page.test.ts` y tres literales en
     `features/product-expiry/__tests__/batch-approval-first-layer-gate.test.ts`,
     `batch-approval-permission.test.ts` y `batch-product-list-fetcher-default.test.ts`. Ver hallazgo 1 abajo: no se
     puede dejar así.
  2. **Confirmado, sin relación con esta etapa.** `get-store-access-context.data.ts:53,59` tiene el mismo
     `const { employees: _, ...storeData } = store;` en `HEAD`, antes de que esta etapa tocara el archivo (solo
     agregó tres líneas a `EMPLOYEE_PERMISSIONS_SELECT`, más arriba). Pasa a `HALLAZGOS.md`.
  3. **Confirmado, sin relación con esta etapa.** `analytics-top-products.test.tsx` falla por una búsqueda de DOM con
     `testing-library` (no encuentra un `<li>`), sin ninguna mención de `StoreEmployeePermissions` ni de empleados.
     Pasa a `HALLAZGOS.md`.

## Hallazgos

1. **importante** · `features/employees/__tests__/data-layer.test.ts`, `integration-gaps.test.ts`,
   `features/analytics/__tests__/page.test.ts`,
   `features/product-expiry/__tests__/batch-approval-first-layer-gate.test.ts` (×3),
   `batch-approval-permission.test.ts` (×3), `batch-product-list-fetcher-default.test.ts` (×2).
   Al agregar las tres claves `required` a `StoreEmployeePermissions`, estos fixtores (objetos literales tipados o
   castéados a ese tipo, sin las tres claves nuevas) rompen `bunx tsc --noEmit` con `TS2739`. Esto viola la regla no
   negociable de `AGENTS.md` ("hay errores de tipos preexistentes en `__tests__/`: no se arreglan, pero no se suman
   nuevos") y el propio **criterio de terminado** de esta etapa ("tsc y lint limpios"). No es solo cosmético: no
   rompe runtime (`bun run test employees` da 42/42 verde), pero deja la base de tipos de otras tres features menos
   segura — cualquiera que lea esos fixtures y confíe en el tipo para agregar un campo nuevo no va a notar que faltan
   las claves de caja.
   **Por qué no es bloqueante de producto:** no es un bug del feature de cajas; es una consecuencia mecánica de
   ensanchar un tipo compartido.
   **Propuesta:** el implementador agrega las tres claves (con el valor que corresponda al caso de cada test —
   generalmente `false`, salvo donde el test ya fija expresamente otros permisos en `true`) a los diez objetos
   literales de esos siete archivos. No hace falta escribir tests nuevos ni tocar lógica: son líneas sueltas en
   fixtures ya existentes. Esto queda en el implementador (según el flujo, ni el revisor ni el `feature-tester`
   corrigen código de la app, y los fixtures de test también son "código" a estos fines).

   **Cierre (vuelta 2, 2026-11-11):** resuelto. Ver `reviews/stage-2-code-review-2.md`.

2. **menor** · `features/stores/data/get-store-access-context.data.ts:53,59`. Ya en `HALLAZGOS.md`. No se corrige en
   esta etapa.

3. **menor** · `__tests__/features/analytics/analytics-top-products.test.tsx`. Ya en `HALLAZGOS.md`. No se corrige en
   esta etapa.

## Preguntas para el usuario

Ninguna: todo lo revisado se resuelve leyendo el código y el plan.

## Documentación actualizada

- `tasks.md`: las ocho casillas de la etapa y el `Estado: en revisión` ya los había puesto el implementador; se
  verificaron contra el diff real y están correctas. No se cambia el estado a `en tests` porque hay un hallazgo
  importante pendiente.
- `spec.md`: sin cambios. La implementación sigue el plan al pie de la letra; no hay nada que anotar en "Lo que
  cambió al implementar".
- `HALLAZGOS.md`: dos entradas nuevas (2026-11-11, etapa 2, menores), para los hallazgos 2 y 3 del implementador,
  confirmados y sin relación con cajas.
- `agent-os/refactor-log.md`: sin cambios (no hay componentes de UI nuevos ni reemplazados).
- `docs/*.md` y `agent-os/audits/*.md`: revisé `pos-point-13-later-payments.md` (ya anotado en `spec.md` §2.1 como
  resuelto por etapas 7/8a, no por esta) y `employee-lifecycle.md` (cuenta "11 permisos" como foto histórica de su
  fecha de auditoría, 2026-10-13, no como una nota "cuando exista X" pendiente de esta etapa). Ninguno queda cerrado
  ni necesita actualizarse por esta etapa.

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md` (dos entradas nuevas)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-2-code-review-1.md` (este informe)
