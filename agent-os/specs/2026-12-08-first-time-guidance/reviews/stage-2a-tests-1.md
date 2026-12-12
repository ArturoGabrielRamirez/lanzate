# Tests, etapa 2A, vuelta 1 (2026-12-12)

Resultado: **LISTO** (0 bloqueantes). Estado de la etapa: `lista para QA manual`.

## Tests escritos

| Archivo | Casos |
|---|---|
| `__tests__/features/layout/private-shell.test.tsx` (adaptado) | El mock de `OnboardingProvider` ahora es un componente identificable y los tests leen sus props del árbol que devuelve el shell. Con tienda propia: `hasAnyStore` y `hasOwnStore` true. Cuenta nueva: ambos false. Empleado con puesto y sin tienda propia: `hasAnyStore` true, `hasOwnStore` false. `isRecentAccount` según `createdAt` (2 días: true; 30 días: false; sin fecha: false). `buildOnboardingSteps` recibe solo `naviCard`, `newSaleLink` y `shortcuts` (sin `intro`, `firstStore` ni `hasAnyStore`). Se mantiene el caso de lectura del puesto después de las compuertas. 17 casos en el archivo, los 3 rotos reemplazados. |
| `__tests__/features/dashboard/store-stats-first-step.test.tsx` (nuevo) | `loadFailed`: `ErrorState` con «Error al cargar el panel», sin hero, sin diálogo, sin grilla. `loadFailed` gana aunque lleguen tiendas. 0 tiendas: hero y diálogo, sin grilla. Con tienda propia: grilla, sin hero ni diálogo. Empleado con puesto (solo tienda `EMPLOYEE`): grilla, sin hero ni diálogo. `StoresGrid` se simula con `mockBarrelExports`. |
| `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx` (nuevo) | Hero: título, 3 pasos y botón «Crear tienda» habilitado, sin ningún ancestro con `opacity-50`. Diálogo: se abre solo y no escribe la marca por mostrarse; con la marca puesta no se muestra; «Ahora no», Esc y X lo cierran y marcan; «Crear mi tienda» cierra, marca y hace click en `#onboarding-first-store-button` una sola vez, con el diálogo ya cerrado; sin botón en el DOM no falla; con el botón deshabilitado no dispara click. |
| `__tests__/features/onboarding/build-onboarding-steps.test.ts` (nuevo) | Dos tours; escritorio: Navi, nueva venta, atajos; celular: Navi, nueva venta; sin paso `introAnchor` ni `firstStoreButton`; primer paso de cada tour con `selectorRetryAttempts: 5` y `selectorRetryDelay: 250`; la salida no depende de un argumento de tienda. |
| `__tests__/features/onboarding/use-onboarding-tour.test.tsx` (nuevo) | Sin tienda en `/dashboard`: no navega, no arranca el tour, borra la marca del diálogo. Sin tienda desde otra ruta: navega a `/dashboard`, no arranca, borra la marca. No toca la marca del tour `dashboard`. Con tienda en `/dashboard`: no navega, arranca el tour de escritorio y no toca la marca del diálogo. Con tienda desde otra ruta: navega y arranca. Ancho 400: tour de celular. El `push` se observa con un `AppRouterContext` propio (sin simular `@/i18n/navigation`); `nextstepjs` sí se simula. |
| `__tests__/features/stores/components/first-store-cta.test.tsx` (nuevo) | Muestra el título y el botón habilitado; ningún elemento de la tarjeta tiene la clase `opacity-50` ni `group-hover:opacity-100`. |

Nota para quien escriba más tests de guías: la marca también vive en memoria (`memoryDismissed` en `onboarding-storage`), así que `localStorage.clear()` no alcanza entre tests; hay que llamar a `clearOnboardingCompleted` (se hace en `dashboard-welcome-dialog.test.tsx`).

## Corridas

Se corrió cada archivo con `bun test <archivo>` (ningún filtro, ningún `*.integration.test.ts`).

| Archivo | Resultado |
|---|---|
| `private-shell.test.tsx` | 17 pass, 0 fail |
| `store-stats-first-step.test.tsx` | 5 pass, 0 fail |
| `dashboard-welcome-dialog.test.tsx` | 10 pass, 0 fail |
| `build-onboarding-steps.test.ts` | 6 pass, 0 fail |
| `use-onboarding-tour.test.tsx` | 6 pass, 0 fail |
| `first-store-cta.test.tsx` | 2 pass, 0 fail |
| Que tienen que seguir pasando: los 6 de `onboarding/guides/` (guide-dialog 11, guide-manager-provider 12, is-recent-account 7, onboarding-provider 9, onboarding-storage 10, use-first-time-guide 15), `user-avatar-menu-logout` 7, `store-card-links` 9, `new-store-card.offline` 7 | todos pass |

- `bunx eslint` sobre los 6 archivos: limpio (se aplicó `--fix` al orden de imports de dos archivos nuevos).
- `bunx tsc --noEmit`: sin errores en los archivos tocados.
- dbtests: no hay tests de base en esta etapa. `TEST_DATABASE_URL` no está definida y no se corrió `test:db`.
- `__tests__/features/dashboard/integration.test.tsx` no se tocó (sus casos son `it.todo`, no usa Prisma).

## Hallazgos

Ninguno bloqueante ni importante. Observaciones de pura lectura (sin cambios de código):

1. Menor, ya anotado en la revisión: `welcome.title` sin `{name}`; el comentario de `private-shell.tsx` ya fue actualizado.
2. Menor: el diálogo de bienvenida y `startTour` sin tienda dependen de que la marca en memoria y la de `localStorage` se borren juntas (`clearOnboardingCompleted` lo hace). Cubierto por el test de `startTour`.

## Pasos de prueba manual

Servidor ya levantado. Idiomas: probá cada caso en `/es` y en `/en`. Para repetir un caso con la misma cuenta, borrá la marca: en la consola del navegador, `Object.keys(localStorage).filter(k => k.startsWith('onboarding-tour-completed')).forEach(k => localStorage.removeItem(k))` y recargá.

**A. Cuenta nueva sin tienda (dueño), escritorio**
1. Creá una cuenta nueva (o usá una sin tiendas) y entrá a `/es/dashboard`.
2. Tiene que verse: la tarjeta «Empecemos por tu tienda» con 3 pasos numerados y el botón «Crear tienda» a opacidad plena (no atenuado), y encima un diálogo «Bienvenido a Lanzate». No tiene que aparecer el recorrido de NextStep ni la tarjeta Navi.
3. Cerrá el diálogo con cada una de estas vías, en recargas distintas (borrá la marca entre una y otra): Esc, la X, click afuera, «Ahora no». Tras cada una, el diálogo no vuelve al recargar y la tarjeta hero sigue ahí.
4. Borrá la marca, recargá y apretá «Crear mi tienda»: el diálogo se cierra y se abre el formulario de crear tienda, sin que los dos queden apilados.
5. Probá con la ventana en modo avión del navegador (DevTools, Network, Offline) y diálogo visible: «Crear mi tienda» cierra el diálogo y no abre nada (el botón del hero está deshabilitado con «Necesita conexión»).
6. Creá la tienda: el dashboard pasa a la grilla con tu tienda y la tarjeta Navi; el hero desaparece.

**B. Cuenta nueva sin tienda, celular** (DevTools en modo móvil, o un teléfono real)
1. Mismo `/es/dashboard`: el diálogo sale como cajón inferior (drawer), el hero ocupa el ancho y no se corta, el botón es tocable.
2. «Ahora no», arrastrar hacia abajo y tocar afuera cierran y no vuelve a salir al recargar.
3. «Crear mi tienda» cierra el cajón y abre el formulario (esperá hasta medio segundo).
4. Mientras carga la página (recargá con la red lenta, Slow 3G) el esqueleto tiene la forma del hero (título, 3 filas, botón), sin tarjeta Navi.

**C. Cuenta con tienda propia: no tiene que aparecer nada**
1. Entrá a `/es/dashboard` con una cuenta con al menos una tienda y sin ninguna marca.
2. Ni diálogo, ni hero, ni recorrido que arranque solo. Se ve la grilla con tus tiendas, la tarjeta «Crear tienda» y la tarjeta Navi.
3. Con tienda creada hace menos de 14 días tampoco debería arrancar el recorrido solo en esta etapa (vuelve en la 2B).

**D. Cuenta empleado (con puesto, sin tienda propia)**
1. Entrá con un empleado con puesto activo en una tienda ajena, a `/es/dashboard`.
2. Ni hero ni diálogo; se ve la grilla con la tienda donde trabaja. «Repetir recorrido» (menú del avatar): arranca el recorrido (no lo manda a ningún lado distinto de `/dashboard` y no borra marcas).

**E. Error de carga (si se puede simular)**
1. Con la cuenta que tiene tiendas, cortá la base o hacé fallar `getUserStoresAction`, por ejemplo bloqueando en DevTools la petición de datos del dashboard o apagando temporalmente la conexión a la base de desarrollo. Si no es práctico, saltalo: está cubierto por `store-stats-first-step.test.tsx`.
2. Tiene que verse el estado de error «Error al cargar el panel» con el botón de reintentar, y **nunca** «Empecemos por tu tienda» ni el diálogo de bienvenida.

**F. Repetir recorrido**
1. Sin tienda (cuenta del caso A, con el diálogo ya cerrado): menú del avatar, «Repetir recorrido».
   - Desde `/es/dashboard`: no navega, no arranca ningún recorrido, el diálogo de bienvenida vuelve a abrirse.
   - Desde otra ruta (por ejemplo `/es/profile`): te lleva a `/es/dashboard` y se abre el diálogo.
2. Con tienda (cuenta del caso C):
   - Desde `/es/dashboard`: arranca el recorrido: Navi, nueva venta y atajos (escritorio) o Navi y nueva venta (celular). No hay paso de bienvenida ni «Creá tu primera tienda».
   - Desde otra ruta: navega a `/es/dashboard` y arranca; el primer paso (Navi) tiene que encontrar su tarjeta aunque la página tarde un poco (reintenta unos instantes) y no quedar colgado.

**G. Visual**
1. Compará con una cuenta con tienda y sin tiendas, escritorio y celular: la tarjeta «Crear tu primera tienda» del lugar donde ya se mostraba (si queda alguna) no debe verse atenuada ni cambiar de opacidad al pasar el mouse.
2. Modo oscuro y claro: el hero y el diálogo se leen bien.
3. Con «reducir movimiento» activado en el sistema, el hero aparece sin animación.

Lo que los tests no cubren y vale la pena mirar: impresión del ticket y mail no aplican a esta etapa; varios dispositivos y pestañas: abrí la misma cuenta en dos pestañas, cerrá el diálogo en una y recargá la otra (no vuelve a salir).

## Archivos tocados

- `__tests__/features/layout/private-shell.test.tsx` (modificado)
- `__tests__/features/dashboard/store-stats-first-step.test.tsx` (nuevo)
- `__tests__/features/dashboard/dashboard-welcome-dialog.test.tsx` (nuevo)
- `__tests__/features/onboarding/build-onboarding-steps.test.ts` (nuevo)
- `__tests__/features/onboarding/use-onboarding-tour.test.tsx` (nuevo)
- `__tests__/features/stores/components/first-store-cta.test.tsx` (nuevo)
- `agent-os/specs/2026-12-08-first-time-guidance/reviews/stage-2a-tests-1.md` (este informe)
