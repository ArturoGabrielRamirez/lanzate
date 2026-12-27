# Revisión del plan, vuelta 3

Carpeta: `agent-os/specs/2026-12-08-first-time-guidance/`. Revisado: `spec.md` (completo), `tasks.md` (completo), `planning/requirements.md` y `reviews/plan-review-2.md`, contra el código de `feature/first-time-guidance`.

## Resultado: BLOQUEADO (1 hallazgo importante, 3 menores)

Los seis hallazgos de la vuelta 2 están resueltos en el texto. El importante nuevo es de orden de etapas (2B sin la 3 reabre el problema que la reserva resolvía) y se arregla con un renglón en `tasks.md` y en `spec.md` §11. Con eso el plan queda `CON OBSERVACIONES`.

## Verificación de los hallazgos de la vuelta 2

| # | Hallazgo anterior | Estado | Dónde |
|---|---|---|---|
| 1 | «Ir a mi tienda» libera el gestor antes de navegar | Resuelto en el diseño: `releaseOnNavigation`, libera cuando `usePathname()` deja de ser `/dashboard`, red de seguridad de 10 s, liberación inmediata solo con Esc/X/clic afuera. Hay tres precisiones menores (hallazgos 2 y 3 de esta vuelta) | spec §4.3, §4.4, §8; tasks 3 (tarea, test y prueba manual 1) |
| 2 | `finish` no puede leer el gestor de su propio componente | Resuelto: externo con `GuideManagerProvider` y `StoreCreatedGuideProvider` + `OnboardingTourHost` interno. Verificado contra `onboarding-provider.tsx:22-59`: `NextStepProvider` y `NextStep` pasan al host y los hijos (`OnboardingAutoStart`, menú) siguen dentro, así que `useNextStep` sigue andando | spec §4.3, §5; tasks 1 y su test |
| 3 | Primera tienda con la marca puesta | Resuelto: reserva siempre que `!hasOwnStore`, camino corto con `releaseOnNavigation` | spec §4.4, §8; tasks 3 |
| 4 | 2A deja «Repetir recorrido» con tienda sin reintentos | Resuelto: `selectorRetryAttempts: 5` y `selectorRetryDelay: 250` en el primer paso desde 2A, con test. Hoy están en `build-onboarding-steps.ts:61-62` (firstStoreStep) | tasks 2A; spec §5, §9 |
| 5 | Reclamo huérfano de `dashboard-tour` | Resuelto en el texto: efecto con cleanup que libera al dejar de cumplirse la condición. Falta nombrar cómo se sabe que el tour corre (hallazgo 4 de esta vuelta) | spec §4.3; tasks 2B y su test |
| 6 | Re-render del layout tras la revalidación sin verificar | Resuelto: marcado «a verificar», con qué mirar en la prueba manual 3 de la etapa 3 y el arreglo previsto (`router.refresh()`) | spec §4.4, §8; tasks 3 |

## Cobertura de requisitos

Sin cambios respecto de la vuelta 2: todo ✅ de `requirements.md` (§3, §5, §7 puntos 1 a 11 y decisiones 12 a 15) tiene sección en el spec y etapa en `tasks.md`. Las decisiones 12 a 15 (D1 a D4) se respetan sin reinterpretarlas: D1 en §4.2 y `isRecentAccount`, D2 sin tocar `store-header-toolbar` ni `getStoreLayoutDataAction`, D3 con la acción del toast, D4 sin forma de repetir. No hay contradicciones con decisiones del usuario.

## Hallazgos

1. **importante**: `tasks.md` "Orden y dependencias" y etapa 2B; `spec.md` §11 ("Mínimo para el lanzamiento"). El orden es 1 → 2A → 2B y la etapa 3 viene después; y §11 dice explícitamente que la 2B «entra si hay tiempo» y que la 3 es «después». La 2B vuelve a activar el auto-inicio del tour para cuentas recientes con tienda propia. **Sin la etapa 3**, `create-store-form-content.tsx` sigue haciendo hoy `setRedirecting(true)` + `router.push` de inmediato (spec §2, fila de "Crear tienda"), y no reserva el gestor. Cuenta nueva que crea su primera tienda: la revalidación (`create-store.action.ts:63-64`) deja `hasOwnStore` en verdadero en `/dashboard`, la cuenta es reciente y no hay marca, el auto-inicio reclama y arranca el tour, y un instante después `router.push` cambia la ruta: el cleanup no libera porque el tour está corriendo, y queda un tour sobre Operaciones con destinos (`#naviCardDesktop`, etc.) que no existen. Es exactamente el hallazgo 1 de las vueltas 1 y 2, en la combinación "2B sí, 3 no", que el propio plan declara como corte posible. Contradice "cada etapa deja la app andando". **Propone:** una de dos. (a) Cambiar el orden a 1 → 2A → 3 → 2B (la 3 no necesita la 2B para andar; solo la necesita para probar que el tour espera, y esa prueba pasa a hacerse en la 2B) y ajustar el corte de §11 a «1 + 2A; 2B solo si ya está la 3». (b) Sumar a la 2B una guarda mínima: el auto-inicio no arranca si el gestor tiene reserva de `store-created`, y mover a la 2B la reserva y `releaseOnNavigation` del formulario. Recomiendo (a): es solo un cambio de orden y de la línea de dependencias de la etapa 3 y de la 2B.

2. **menor**: `spec.md` §4.3 ("Liberación") y `tasks.md` etapa 3 (proveedor). La red de seguridad dice «si a los 10 s la ruta sigue siendo `/dashboard`, libera». La primera tienda también se puede crear desde `/stores` (`FirstStoreCTA` sigue ahí, `stores-grid.tsx`), con `pathname` distinto de `/dashboard` al pedir la liberación. Si el `router.push` falla desde ahí, la condición "sigue siendo `/dashboard`" es falsa y la reserva queda colgada (bloquea la prioridad 30 del tour de operaciones hasta recargar). **Propone:** escribir que a los 10 s se libera **siempre** (sin mirar la ruta) y que el temporizador se cancela al liberar y al desmontar el proveedor; y que si al pedir `releaseOnNavigation` la ruta ya no es `/dashboard`, el efecto compara contra la ruta del momento del pedido (cualquier cambio libera), no contra el literal `/dashboard`.

3. **menor**: `spec.md` §4.2 y `tasks.md` etapa 2B (efecto de repetición). «Arranca el tour y consume el pedido»: no dice qué pasa si el gestor no le da el turno (por ejemplo `store-created` o la bienvenida activas). **Propone:** el pedido se consume solo cuando el tour efectivamente arranca (`activeId === 'dashboard-tour'`); mientras no, se conserva. Un test alcanza.

4. **menor**: `spec.md` §4.3 ("Sin cola persistente") y `tasks.md` etapa 2B. Dos precisiones de implementación que, mal resueltas, rompen la regla del cleanup: (a) si el mismo `useEffect` reclama y arranca, al cambiar `activeId` a `dashboard-tour` el cleanup corre y suelta el reclamo que acaba de ganar; hacen falta dos efectos (reclamo: depende de la condición; arranque: depende de `activeId`). (b) "salvo mientras el tour corre" necesita una fuente: `useNextStep()` de `nextstepjs` ya expone `isNextStepVisible` y `currentTour` (`node_modules/nextstepjs/dist/types/index.d.ts:5,9`). **Propone:** una línea en la tarea de 2B con ambas cosas.

5. **menor** (consistencia): `spec.md` §9 fila 2B lista «`OnboardingTourHost` libera la guía en `onComplete` y `onSkip`», pero `tasks.md` lo pone en los tests de la etapa 1 (`onboarding-provider.test.tsx`), donde se crea. **Propone:** sacarlo de la fila 2B del spec (o dejar una sola ubicación). No bloquea.

### Verificado y correcto en el código

- `useOnboardingTour` (`use-onboarding-tour.ts:25-41`) hoy navega y arranca a la vez, lo que confirma que la mejora por `replayRequested` y los reintentos de 2A son necesarios y suficientes para esa ruta.
- `useOnboardingTour` y `OnboardingAutoStart` dependen de `useNextStep`, por lo que tienen que quedar bajo `NextStepProvider`: el split del spec lo respeta (hijos dentro del host).
- Citas de `build-onboarding-steps.ts:61-62` correctas. Sin servidor, base, migración, permisos ni concurrencia nuevos; zonas ajenas listadas en §11; sin tocar tienda pública, ventas ni cajas.
- Tests y pruebas manuales de la etapa 3 cubren el caso «Ir a mi tienda» y los 10 s.

## Preguntas para el usuario

Ninguna. Todo se resuelve en el plan.

## Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\reviews\plan-review-3.md` (creado). No se editaron `spec.md`, `tasks.md` ni código.

## Conclusión: BLOQUEADO

Por el hallazgo 1 (importante), que es un cambio de orden de etapas y de §11. Resuelto ese, y con los menores 2 a 5 anotados en la misma pasada (son de un renglón cada uno), el plan queda `CON OBSERVACIONES` y se puede pasar a implementar. Esta es la última vuelta permitida: si el coordinador aplica el cambio de orden, recomiendo no abrir otra vuelta y dejar el resto como notas para el implementador.
