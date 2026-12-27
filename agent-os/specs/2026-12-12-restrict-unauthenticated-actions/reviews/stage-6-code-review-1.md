# Etapa 6, revisión de código, vuelta 1

Veredicto: LISTO (sin bloqueantes ni importantes). Estado de la etapa sugerido: `en tests`.

## Verificado
- `bunx tsc --noEmit` y `bunx eslint` sobre analytics/billing: sin errores. `bun run test features/analytics`: 96 pasan.
- Las 4 acciones de analítica: `requireAuth` → `getAnalyticsSchema.validate` → `requireStoreAccessForAction(storeId, dbUser.id, 'can_view_reports')` → cálculo. Orden correcto (§4.7, 10.14-A). Dueño pasa siempre; empleado sin permiso da `NO_PERMISSION`; tienda ajena da `NOT_FOUND`; cerrada da `closed`.
- Los `where` de las 4 `data` de analítica filtran por `storeId` (chart con `store_id = ${storeId}` en SQL crudo). No hay hallazgo que corregir.
- Facturación: `requireAuth(NOT_AUTHENTICATED)` → validar id → `getSubscriptionByUserIdData(dbUser.id)` → si no hay o el id no coincide, `SUBSCRIPTION_NOT_FOUND`. Es el mismo mensaje que cuando el service no encuentra la suscripción inexistente, así que una ajena y una inexistente son indistinguibles. FREE (sin suscripción) también da `SUBSCRIPTION_NOT_FOUND`, como dice la fila del §5.
- Firmas sin cambios. La página `profile/billing/(history)/page.tsx` ya no llama a la acción sin suscripción (rama FREE) y pasa el `subscription.id` de la sesión, así que sigue funcionando. No se tocó la página.
- Borrado de `logPlanChangeAction`: Grep (excluyendo `.claude`) no encuentra uso en código ni en tests; solo quedan menciones en docs históricas y specs. `planChangeInputSchema`, `PlanChangeInput` y los imports `AccountType`/`InitiatorType` se quitaron sin dejar referencias.
- `__tests__/features/billing/server-actions.dbtest.ts` ya mockea `requireAuth` con `sessionUserId` y tiene casos con otro usuario (líneas 356-366). No hace falta tocarlo.

## Menores (no bloquean)
1. `features/billing/actions/get-subscription-status.action.ts`, comentario de flujo: queda "3. ... / 3. Validate subscription was found / 4." con el número 3 repetido. Renumerar a 3, 4, 5.
2. `features/billing/constants/messages.ts:52-57`: `PREVIOUS_PLAN_*`, `NEW_PLAN_*` e `INITIATOR_TYPE_*` quedaron sin uso tras borrar el schema (y sus claves en `messages/*.json`). Código muerto inocuo; se puede limpiar luego, no es parte de la etapa.
3. Los tests nuevos de la etapa (`features/analytics/__tests__/actions-auth.test.ts`, `__tests__/features/billing/actions-auth.test.ts`) no existen todavía; corresponden a la fase de tests, no al implementador.

## Tareas pendientes de marcar (lo hace el coordinador; no se editó `tasks.md` por pedido)
Casillas de código de la etapa 6 cumplidas: 4 acciones de analítica, revisión de `where`, 2 acciones de facturación, borrado de `logPlanChangeAction`, adaptación del dbtest (ya estaba), Grep final. Quedan los tests nuevos y la prueba manual.
