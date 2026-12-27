# Etapa 2B, revisión de código, vuelta 1

Fecha: 2026-12-12. Resultado: **LISTO** (0 bloqueantes, 0 importantes, 4 menores). La etapa pasa a `en tests`.

Verificado: `bunx tsc --noEmit` sin errores en `features/onboarding` ni `features/layout`; `bunx eslint features/onboarding` limpio. No se tocó nada fuera de `features/onboarding` (`private-shell.tsx` ya no pasaba `hasAnyStore` a `OnboardingAutoStart`; la tarea queda cumplida sin cambios).

## Puntos críticos

1. **Condiciones del auto-inicio: bien.** `isDashboard` (`/dashboard` exacto), `userId !== ''`, `hasOwnStore`, `isRecentAccount` y marca `dashboard` no puesta; snapshot del servidor `true` («ya visto»), así que no se reclama nada antes de hidratar. Nunca navega.
2. **Tres efectos: bien.** El reclamo depende solo de `shouldClaim`; el arranque, de `activeId`; el tercero, de `pathname`. El cleanup del reclamo no suelta el turno con el tour corriendo (`runningRef`), y `finish` en `OnboardingTourHost` lo libera al terminar. Confirmé en `nextstepjs` que `startNextStep` y `closeNextStep` son `setState` del mismo proveedor: `isNextStepVisible`/`currentTour` cambian en el mismo render en que se consume `replayRequested`, así que el ref asignado en el cuerpo ya está al día cuando corre el cleanup. Sobre el `eslint-disable react-hooks/refs`: está justificado y comentado; la alternativa limpia sería asignar el ref en un `useLayoutEffect` (los efectos de layout corren antes que los cleanups pasivos del mismo commit), que evita escribir un ref durante el render. Ver menor 4.
3. **Strict Mode: bien.** `startedRef` se pone antes de `startNextStep` y se limpia cuando `activeId` deja de ser `dashboard-tour` (también lo hace el release de `finish` y el de la navegación tardía). El doble montaje del reclamo (claim, release, claim) es inocuo.
4. **`replayRequested`: bien salvo un borde (menor 1).** Se consume solo cuando el tour arranca o ya estaba abierto; mientras otra guía tiene el turno se conserva. Una repetición en cuenta no reciente no suelta el reclamo al consumirse (por el ref del cuerpo del render).
5. **Prioridades: bien.** El tour (20) espera a «tienda lista» (5) y a la bienvenida (10), y arranca al cerrar «tienda lista» sin navegar. Con «Administrar mi tienda» el reclamo se suelta en el cleanup al cambiar `pathname`, en el mismo commit en que el proveedor de la etapa 3 libera su reserva, así que `activeId` no pasa por `dashboard-tour`.
6. **`startTour` con tienda: correcto.** Desde otra ruta deja el pedido y navega; desde `/dashboard` solo lo pide. La repetición también sirve a un empleado con puesto sin tienda propia (`hasAnyStore`): es lo que ya hacía antes de la etapa (el menú no distinguía) y lo dice el spec §4.2 («con tienda arranca el tour»); es una acción explícita y el auto-inicio sigue exigiendo `hasOwnStore`. Riesgo: si el dashboard del empleado no pinta `#naviCardDesktop`/`#newSaleDesktopLink`/atajos, solo el primer paso reintenta el selector. Se deja a la prueba manual (menor 2).
7. **Tour de operaciones: bien.** Reclama con prioridad 30, `startedRef` contra Strict Mode, y retira el reclamo al desmontarse o al completarse (`isCompleted` pasa a verdadero).
8. **Release adicional de la navegación tardía: correcto.** `closeNextStep()` solo hace `setNextStepVisible(false)` y `setCurrentTour(null)`: no llama a `onComplete` ni a `onSkip` (esos se llaman en `NextStepReact.js:508` y `:558`, antes de cerrar), así que ni marca la guía ni libera el reclamo; el release explícito es necesario. El cleanup del reclamo, que corre en el mismo commit con `runningRef` todavía verdadero, no lo suelta: no hay doble release dañino (`release` es idempotente).
9. **Fugas: ninguna.** No hay temporizadores ni listeners propios; la suscripción de `useSyncExternalStore` se limpia sola.
10. **Zonas de Arturo: no se tocó nada ajeno.**

## Hallazgos

1. **menor**, `features/onboarding/components/onboarding-auto-start.tsx:67-88` y `onboarding-provider.tsx:92`. Un pedido de repetición que nunca consigue turno o cuya página se abandona queda colgado en el estado del proveedor (por ejemplo: «Repetir recorrido» desde `/stores`, el usuario navega a otra pantalla antes de llegar a `/dashboard`, y minutos después entra al dashboard: el tour arranca solo, aunque ya no lo pidió). Propone: limpiar `replayRequested` cuando `pathname` pasa a ser distinto de `/dashboard` después de haber estado en `/dashboard` con el pedido pendiente, o aceptarlo y anotarlo. Que lo decida el coordinador; no bloquea.
2. **menor**, `features/onboarding/hooks/use-onboarding-tour.ts:41`. La repetición para empleados sin tienda propia depende de que sus destinos existan en el dashboard. Propone: sumar al paso 3 de la prueba manual «con empleado sin tienda propia, menú del avatar, “Repetir recorrido”: el tour no queda mudo» (hoy el paso 3 solo mira que no aparezca solo).
3. **menor**, `features/onboarding/contexts/onboarding-replay-context.ts:19`. `useOnboardingReplay()` no se usa en ningún lado; los consumidores hacen `useContext(OnboardingReplayContext)`. Propone: usar el hook en `use-onboarding-tour.ts` y `onboarding-auto-start.tsx` (como el repo suele hacer) o quitarlo.
4. **menor**, `features/onboarding/components/onboarding-auto-start.tsx:49-50`. Escribir el ref en el cuerpo del render obliga a un `eslint-disable`; en renderizados concurrentes descartados el ref podría quedar con un valor de un render que no se confirmó. Propone (opcional): `useLayoutEffect(() => { runningRef.current = dashboardTourRunning; })` sin dependencias, que corre antes de los cleanups pasivos del mismo commit, y quitar el disable. Si se cambia, tiene que seguir pasando el test «repetición en cuenta no reciente: el reclamo no se suelta».

Observaciones sin acción: (a) el tour de operaciones, si el usuario sale de Operaciones a mitad de recorrido, queda abierto sin destino y su reclamo se suelta; ya era así antes de la etapa (fuera de alcance). (b) El efecto de arranque no vuelve a comprobar `isDashboard`: no hay un camino real donde `activeId === 'dashboard-tour'` sin estar en `/dashboard` y sin tour corriendo, pero la guarda costaría una línea.

## Tests

Los 3 tests de `__tests__/features/onboarding/use-onboarding-tour.test.tsx` del bloque «startTour with a store» (en `/dashboard`, desde otra ruta, viewport angosto) fallan con «not called». Causa confirmada: el test mockea `useNextStep` con solo `{ startNextStep }` y `startTour` ya no llama a `startNextStep`; ahora solo deja `setReplayRequested(true)` (y navega si hace falta) y lo arranca `OnboardingAutoStart`. No es un defecto del código: el feature-tester los reescribe (revisión 4, hallazgo 3 del plan). Los 3 tests del bloque sin tienda pasan.

## Documentación

- `tasks.md`: casillas de la 2B verificadas; `Estado: en tests`.
- `spec.md`: sección «Lo que cambió al implementar», entrada de la etapa 2B.
- `refactor-log.md`: sin fila (no se agregó ni reemplazó UI). `agent-os/audits` y `docs`: sin notas que dependan de esta etapa.

## Archivos tocados por la revisión

`agent-os/specs/2026-12-08-first-time-guidance/tasks.md`, `spec.md`, `reviews/stage-2b-code-review-1.md`.
