# Etapa 6, tests, vuelta 1

Veredicto: todo pasa. Estado sugerido: `lista para QA manual`.

## Tests escritos
- `features/analytics/__tests__/actions-auth.test.ts`: 4 acciones x 8 casos (32). Sin sesión; tienda ajena; tienda inexistente (mismo `errors.store.notFound`); empleado sin `can_view_reports` (`noPermission`); empleado con permiso (datos); dueño (datos); tienda cerrada (rechaza hasta al dueño); entrada inválida (no consulta acceso). En todos los rechazos la `data` no se llama. Corre el `requireStoreAccessForAction` real sobre un lookup de acceso simulado.
- `__tests__/features/billing/actions-auth.test.ts` (10): para `getBillingHistoryAction` y `getSubscriptionStatusAction`: sin sesión (NOT_AUTHENTICATED, nada leído); suscripción ajena = inexistente (mismo SUBSCRIPTION_NOT_FOUND, sin leer pagos/estado); usuario sin suscripción (FREE); propia (datos, busca por el usuario de la sesión); id vacío. Más: el barril `features/billing/actions` ya no exporta `logPlanChangeAction` y sí las lecturas.
- `server-actions.dbtest.ts` verificado sin ejecutar: `sessionUserId = testUserId` (línea 79) y la suscripción `testSubscriptionId` se crea con `userId: testUserId` (82-90), así que los casos de `getBillingHistoryAction` y `getSubscriptionStatusAction` (167-271) corren como su dueño. Hay además un caso con otro usuario (356-366, para `downloadInvoiceAction`). No hace falta tocarlo.

## Corridas
- `bun run test actions-auth`: 3 archivos, 45 tests, 0 fallas (incluye otro `actions-auth` previo).
- `bun run test features/analytics`: 9 archivos, 128 tests, 0 fallas.
- `bun run test billing`: 8 archivos, 47 tests, 0 fallas. No hay `*.integration.test.ts` en analytics ni billing; no se corrió ninguno.
- `bun run test:db`: no ejecutado, falta TEST_DATABASE_URL (dbtests escritos/adaptados, no ejecutados).
- `bunx tsc --noEmit` y `bunx eslint` sobre los 2 tests nuevos: sin errores.

## Hallazgos
Ninguno bloqueante. Los menores de la revisión de código siguen (numeración repetida en el comentario de `get-subscription-status.action.ts`; constantes de mensajes de plan sin uso).

## Prueba manual (Arturo, Chrome, servidor ya levantado)
1. Dueño de una tienda: `/stores/<tienda>/analytics`. Cambiar el período (7d, 30d, personalizado) y, si hay sucursales, filtrar. KPIs, gráfico, top productos y canales cargan igual que antes.
2. Empleado con `can_view_reports` (misma cuenta con el permiso activado; cerrar y reabrir sesión si no se refleja): misma ruta, ve los datos y cambia el período sin error.
3. Empleado sin `can_view_reports`: la página muestra "Sin acceso" como hoy (no datos ni errores raros).
4. Usuario con plan PRO: `/profile/billing` (Mi plan) y el historial de facturación. Carga, pagina y filtra por estado; el estado de la suscripción se ve.
5. Usuario FREE: mismo historial; lista vacía como hoy, sin error visible.
6. Sin conexión (modo avión) en analytics: cambiar período muestra el error de red habitual, sin pantalla rota.
7. Sesión vencida: con la pestaña de analytics abierta, cerrar sesión desde otra pestaña y cambiar el período: debe aparecer un error y no datos.
8. Visual/mail/ticket: no aplican a esta etapa.
