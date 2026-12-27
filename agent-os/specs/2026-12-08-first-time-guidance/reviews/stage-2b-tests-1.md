# Etapa 2B, tests, vuelta 1

Fecha: 2026-12-12. Resultado: **LISTO** (0 hallazgos bloqueantes). Estado de la etapa: `lista para QA manual`.

## Tests escritos

| Archivo | Casos |
|---|---|
| `__tests__/features/onboarding/onboarding-auto-start.test.tsx` (nuevo, 39) | Auto-inicio: arranca en `/dashboard` con tienda propia + cuenta reciente + sin marca (escritorio y móvil), sin navegar; no arranca sin tienda propia, en cuenta vieja, con la marca, con `userId` vacío, en otra ruta ni en `/dashboard/x`; arranca al llegar a `/dashboard` y al borrar la marca. Turno: espera a «tienda lista» (5) y a la bienvenida (10) y arranca al liberarse sin navegar; operaciones (30) no le quita el turno; el cleanup no suelta el turno con el tour corriendo; reclamo huérfano (marca puesta o salida de `/dashboard` mientras espera). Strict Mode (automático y repetición): `startNextStep` una sola vez. Repetición: cuenta vieja con marca, reclamo no se suelta al consumirse, pedido posterior en `/dashboard`, se conserva si otra guía tiene el turno y se consume al arrancar, con el tour abierto se consume sin segundo tour. Navegación tardía: `closeNextStep` + libera, sin marcar; sin tour no cierra nada. Pedido colgado: `/stores` → `/products` limpia; `/stores` → `/dashboard` no limpia y arranca; `/stores` → `/products` → `/dashboard` no arranca; pedido en `/dashboard` con otra guía y → `/stores` limpia; con el tour corriendo el cambio de ruta no lo limpia por ese efecto; con `replayRequested=false` nunca se llama. `OperationsOnboardingAutoStart` (6): prioridad 30 y arranque (escritorio/móvil), espera al tour del dashboard (20), con la marca no reclama, Strict Mode, retira el reclamo al desmontarse y al completarse la marca. |
| `__tests__/features/onboarding/use-onboarding-tour.test.tsx` (reescrito, 9) | Los 3 de «sin tienda» siguen. «Con tienda» reescritos: en `/dashboard` solo `setReplayRequested(true)`, sin navegar; desde otra ruta pide y navega a `/dashboard`; en viewport angosto solo pide (la elección de tour la hace `OnboardingAutoStart`); empleado con puesto y sin tienda propia también pide; no toca la marca `dashboard`. Fuera del proveedor el contexto es inerte. |
| `__tests__/features/onboarding/guides/onboarding-provider.test.tsx` (+2, total 11) | El proveedor expone `replayRequested` (false) y un setter que lo cambia; fuera del proveedor el contexto es inerte. Los 9 anteriores (finish marca y libera) siguen pasando. |

Técnica: gestor de turnos real, marcas reales (usuario único por test), ruta con `NavigationHarness`; solo se reemplaza `nextstepjs` por un almacén mínimo que cambia `isNextStepVisible` / `currentTour` en el mismo render, como el real. No se mockeó `next-intl`, `nuqs` ni `@/i18n/navigation`.

## Corridas

- Archivo por archivo con `bun test <archivo>` (21 archivos de etapas 1, 2A, 2B y 3: onboarding, dashboard, `stores/create-store-*`, `branches-list`, `first-store-cta`, `layout/private-shell`, `user-avatar-menu-logout`): **todos pasan, 0 fallas**. Nunca se usó `bun run test` con filtro ni `*.integration.test.ts`.
- `bunx tsc --noEmit`: sin errores en los archivos de test nuevos o tocados.
- `bunx eslint --fix` sobre los 3 archivos: limpio.
- dbtests: no aplican (la etapa no toca base).

## Hallazgos

Ninguno bloqueante. Observaciones de la revisión de código (menores 2, 3 y 4) siguen abiertas y no afectan a los tests: el menor 2 (empleado sin tienda propia) queda en la prueba manual g.

## Prueba manual

Servidor ya levantado. Probá en `/es` y en `/en`. Cuentas: prefijo `qa_` / `qa-offline-` (base sin lanzar; borrar solo eso).

**Borrar solo las marcas de localStorage** (consola del navegador, en la pestaña de la app) para repetir un caso con la misma cuenta:
`Object.keys(localStorage).filter(k => k.startsWith('onboarding-tour-completed')).forEach(k => localStorage.removeItem(k))` y recargar. Para una sola: `localStorage.removeItem('onboarding-tour-completed-dashboard-<userId>')` (otras: `-operations-`, `-guide-welcome-dialog-`, `-guide-store-created-`). Si localStorage está bloqueado la marca vive en memoria hasta recargar.

**Cuenta reciente** = creada hace menos de 14 días (cualquier cuenta `qa_` nueva). **Cuenta vieja** = `createdAt` de más de 14 días: no se toca la fila de producción; usar una cuenta `qa_` y mirar su `createdAt` (en la tabla de usuarios o en Auth) o pedir que se retroceda esa fecha solo en esa fila `qa_`. Para volver a «sin tienda»: borrar de la base solo lo que cuelga de la tienda `qa_` creada (filas con ese `storeId` en `Branch`, `CashRegister` y demás, y al final la `Store`, identificada por subdominio); nunca un `where` sin `storeId`. Si hay dudas, preguntar antes de borrar.

a. **Primera tienda, cerrar sin recargar** (cuenta `qa_` nueva, reciente, sin tienda, sin marcas; dueña). En `/dashboard` crear la tienda solo con el nombre. Sale «Tu tienda está lista». Cerrarla con Esc; repetir (otra cuenta o borrando marcas y filas) con X y con clic afuera. Ver: mientras está abierta (y mientras está la bienvenida) NO aparece el tour; al cerrar, SIN recargar, el tour arranca solo (Navi, Nueva venta, atajos) y el primer paso encuentra su tarjeta; el dashboard muestra la tienda nueva. **Es la comprobación pendiente del re-render del layout**: si el tour NO arranca tras cerrar (porque `hasOwnStore` no se actualizó), reportarlo; el arreglo previsto es `router.refresh()` en `store-created-guide-provider.tsx`.
b. **«Administrar mi tienda»** (mismo preparado). Ver: no aparece ningún tour durante la navegación a la tienda; al volver a `/dashboard` el tour arranca (cuenta reciente, sin marca `dashboard`).
c. **Cuenta con tienda y vieja (más de 14 días)**, sin marca `dashboard`: entrar a `/dashboard`: no arranca solo.
d. **Cuenta reciente con la marca `dashboard` puesta** (terminar o saltar el tour una vez): recargar y volver a `/dashboard`: no arranca.
e. **Repetir recorrido con tienda**: menú del avatar → «Repetir recorrido», (1) estando en `/dashboard`, (2) estando en `/stores` o `/profile`. Ver: va a `/dashboard` si hace falta y el tour arranca (primer paso con su tarjeta); también con cuenta vieja y con la marca puesta; en ancho angosto (móvil) arranca el tour móvil. Si hay «tienda lista» o bienvenida abiertas, el tour espera a que se cierren.
f. **Repetir recorrido sin tienda** (cuenta sin tienda): reabre la bienvenida (2A); no arranca el tour.
g. **Empleado con puesto y sin tienda propia**: entrar a `/dashboard` recién creada la cuenta: el tour NO arranca solo. Menú del avatar → «Repetir recorrido»: no queda mudo (el tour abre; si el dashboard del empleado no tiene Navi / Nueva venta / atajos, anotar qué paso falla).
h. **Operaciones**: dueña con tienda, sin marca `operations`, ir a `/operations` de una tienda: el tour de operaciones arranca solo una vez; terminarlo/saltarlo y volver: no repite. Con otra guía abierta (bienvenida o tour del dashboard pendiente) arranca solo después de ella, nunca encima.
i. **Pedido colgado**: desde `/stores` (o `/profile`) tocar «Repetir recorrido» y, antes de que cargue el dashboard, ir a otra pantalla (por ejemplo `/products`). Después de un rato entrar a `/dashboard` (cuenta vieja o con marca): el tour NO arranca solo.
j. **Cerrar sesión y volver a entrar**: con la marca puesta no arranca; con otra cuenta en el mismo navegador las marcas son por usuario. **Dos pestañas**: con el tour abierto en una, terminarlo; la otra (sin tour abierto) no debe arrancarlo al volver a `/dashboard` porque la marca es compartida.
k. **Visual / otros**: el tour no tapa ni queda debajo de otra pantalla; en móvil, tarjeta legible; modo avión con el tour abierto: sigue funcionando (todo es del navegador); cambiar de ruta con el tour abierto lo cierra sin marcarlo como visto.
