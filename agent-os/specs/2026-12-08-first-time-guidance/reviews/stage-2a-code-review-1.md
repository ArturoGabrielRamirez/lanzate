# Revisión de código, etapa 2A, vuelta 1 (2026-12-12)

Resultado: **LISTO** (0 bloqueantes, 0 importantes, 3 menores). Estado de la etapa: `en tests`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__`; `bunx eslint` sobre `features/dashboard`, `features/onboarding`, `first-store-cta.tsx`, `store-cards-skeleton.tsx` y `private-shell.tsx` limpio.

## Casos recorridos

- **`loadFailed`:** el contenedor lo pasa solo en la rama de error o sin `payload`; `StoreStats` evalúa primero `loadFailed` y pinta `ErrorState` con `dashboard.errors.loadingError`. El hero (y con él el diálogo, que vive dentro) no se monta. Cuenta con tiendas y error de carga: nunca ve «Empecemos por tu tienda».
- **Empleado sin tienda propia:** `getUserStoresAction` devuelve tiendas propias y de empleado (`get-user-stores.data.ts:41-80`), así que un empleado con puesto tiene `stores.length > 0` y no ve hero ni diálogo. La página decide el esqueleto con `countUserStores`, que también cuenta empleados: consistente. `startTour` usa `hasAnyStore` (propia o puesto), así que un empleado no es llevado a `/dashboard` ni se le borra ninguna marca.
- **FREE en el límite:** el hero pasa `currentStoreCount={0}`, que nunca alcanza el límite; el botón sale habilitado. La acción sigue validando el límite en el servidor.
- **Diálogo y marca:** `GuideDialog` llama a `onDismiss` en Esc, X, clic afuera y ambos botones; `useFirstTimeGuide` escribe la marca solo en `dismiss`. «Crear mi tienda»: `onDismiss` primero, el `click()` corre ya cerrado (`onCloseAutoFocus` + respaldo de 400 ms).
- **Menor de la etapa 1 (el `onClick` diferido verifica que el botón exista):** cumplido, `document.getElementById(...)?.click()`. Con el botón deshabilitado (sin conexión, límite) el `click()` no hace nada, como pide §8.
- **`startTour` sin tienda:** limpia la marca del diálogo y navega a `/dashboard` solo si no está ahí. No deja ninguna marca puesta; si la carga de tiendas falló no hay diálogo y no pasa nada (inocuo). Con tienda: navega y arranca como hoy; el primer paso reintenta el selector.
- **Claves huérfanas:** `onboarding.intro` y `onboarding.firstStore` salieron de es y en; no hay usos en `features/`, `app/` ni `__tests__/`. `introAnchor` se conserva (spec).
- **Convenciones:** imports con `@/`, sin Prisma, sin `<button>` a mano (el hero usa `Item` y `CreateStoreButtonGate`; el diálogo, `GuideDialog`), textos en es/en, sin CSS propio salvo layout.

## Los 3 tests rotos de `private-shell.test.tsx`

Causa confirmada: el mock de `buildOnboardingSteps` (líneas 53 y 94) lee `args.hasAnyStore`, que el shell ya no pasa (el spec §5 lo pide). Las tres aserciones (313, 322, 331) reciben `undefined`. Es la adaptación que le toca a `feature-tester` (verificar que el shell pasa `hasAnyStore`, `hasOwnStore` e `isRecentAccount` a `OnboardingProvider`). No es hallazgo de código.

## Hallazgos menores (no bloquean)

1. **`welcome.title` sin `{name}`** (`messages/es.json:73`, `en.json`). El spec §6 lo escribe con nombre, pero dice que son textos base y que los fija el implementador; el contexto de onboarding solo lleva `userId`. No lo exige el spec: decisión de producto, no defecto. Queda anotado en «Lo que cambió al implementar». Si Arturo lo quiere, hay que pasar el nombre del usuario por el shell.
2. **`features/layout/components/private-shell.tsx:~108-111`.** El comentario sigue diciendo que `hasAnyStore` es la señal que «gates the auto-start and the create your first store step»; ya no hay ninguno de los dos. Actualizar el comentario (hoy el dato lo usa `startTour`). Cosmético.
3. **`dashboard-welcome-dialog.tsx`.** `onCloseAutoFocus` hace `preventDefault()` también al cerrar con «Ahora no» o Esc, así que el foco queda en `body`. Como el diálogo se abre solo y no hay un disparador al que devolverlo, es lo mismo que haría Radix. Sin cambio.

## Pendiente para tests (de `tasks.md`)

La casilla del test de `private-shell.test.tsx` queda sin marcar a propósito. Además de los tests listados en la etapa, conviene uno de «`startTour` sin tienda en `/dashboard` no navega y limpia la marca» y uno de `FirstStoreCTA` sin `opacity-50` en el `Item` ni en el botón.

## Documentación puesta al día

- `tasks.md`: `Estado: en tests`; todas las casillas verificadas salvo la del test del shell (de `feature-tester`).
- `spec.md`: «Lo que cambió al implementar», bloque de la etapa 2A.
- `agent-os/refactor-log.md`: fila de la etapa 2A (hero, diálogo, `FirstStoreCTA` sin opacidad, esqueleto).
- `audits/` y `docs/`: sin notas que cambien con esta etapa. Fila legal: sin cambios (no se agregan datos ni almacenamiento nuevos).

## Archivos tocados por esta revisión

`agent-os/specs/2026-12-08-first-time-guidance/spec.md`, `tasks.md`, `reviews/stage-2a-code-review-1.md`, `agent-os/refactor-log.md`.
