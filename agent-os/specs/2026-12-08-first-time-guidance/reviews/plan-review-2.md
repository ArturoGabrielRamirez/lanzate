# Revisión del plan, vuelta 2

Carpeta: `agent-os/specs/2026-12-08-first-time-guidance/`. Revisado: `spec.md` (completo), `tasks.md` (completo), `planning/requirements.md` (con las decisiones 12 a 15) y `reviews/plan-review-1.md`, contra el código de `feature/first-time-guidance`.

## Resultado: BLOQUEADO (1 hallazgo importante, 5 menores)

Los tres importantes de la vuelta 1 están bien resueltos en el diseño. Pero la solución del hallazgo 1 (el gestor con `reserveStoreCreated`) deja un hueco nuevo en el botón «Ir a mi tienda» (hallazgo 1 de esta vuelta).

## Verificación de los hallazgos de la vuelta 1

| # | Hallazgo anterior | Estado | Dónde |
|---|---|---|---|
| 1 | Tour sobre "tienda lista" | Resuelto en el caso de cierre con Esc/X/clic afuera (reserva antes de la acción, prioridad 5, ningún tour arranca si no es la guía activa). **Queda un hueco en «Ir a mi tienda»**, ver hallazgo 1 de esta vuelta | spec §4.3, §4.4, §8; tasks 3 |
| 2 | Error de carga pintado como "0 tiendas" | Resuelto: `loadFailed` desde `StoreStatsContainer` (código real en `store-stats-container.tsx:16-24`), hero y diálogo solo con carga correcta | spec §4.5; tasks 2A |
| 3 | «Repetir recorrido» desde otra ruta | Resuelto: `replayRequested` + efecto en `OnboardingAutoStart` + reintentos de selector en el primer paso | spec §4.2; tasks 2B |
| 4 | D1 a D4 abiertas | Resuelto: cerradas en `requirements.md` §7 (12 a 15) y en spec §10. D1 declarada como reinterpretación del punto 1 | requirements §7 |
| 5 | G3-D sin ventana de recencia | Aceptado y escrito (§4.6-D y §8) | spec |
| 6 | Dependencias del `useCallback` | Anotado en §4.4, §5 y tasks 3 (`create-store-form-content.tsx:127` confirma que hoy no incluye el contexto) | spec/tasks |
| 7 | Auditoría manual | Reducida y no condiciona el cierre de la etapa 1 | tasks 1 |
| 8 | Markdown en `storeBranch.note` | Resuelto con `t.rich` y `<b>` | spec §6 |
| 9 | Etapa 2 grande | Partida en 2A y 2B (ver hallazgo 4 por la consistencia intermedia) | tasks |
| 10 | `ConceptExplainer` sin consumidor | Se crea en la etapa 3 | spec §4.6 |

## Cobertura de requisitos (requirements.md, línea por línea)

| Requisito | Spec | Etapa |
|---|---|---|
| §3 Persistencia en `localStorage`, sin tabla ni migración | §3, T1 | 1 |
| §3 Formato y frecuencia caso por caso | §1, §3, §4.1 | 1 a 4 |
| §3 Se reutilizan tour, storage, checklist, «Repetir recorrido» | §2, §5 | 1, 2A, 2B |
| §7.1 Tour partido (reinterpretado por D1 / decisión 12) | §4.2, §4.5, D1 | 2A, 2B |
| §7.2 Primera entrega G1 a G4 (G7 dentro de G2) | §1 | 2A a 5 |
| §7.3 a §7.5 Fuera (Comprar, empleados invitados, Docs) | §12 | n/a |
| §7.6 Sin analítica, prueba manual con cuenta nueva y con datos | §9 | pruebas manuales 2A a 5 |
| §7.7 Cada guía se repite desde su lugar | §4.2 (menú, G1), §4.4 (D4: G2 por el "?" del paso 1), §4.6-C (G3) | 2A, 3, 4 |
| §7.8 G1 se marca al cerrar | §4.1, T2 | 1, 2A |
| §7.9 G2 no redirige sola | §4.4 | 3 |
| §7.10 G3 = B + C + D + E, un solo diagrama; A descartada | §4.6 | 4 |
| §7.11 Fila legal en `agent-os/legal/06` | §5, §11 | 1 |
| Decisión 12 (D1) cuenta de menos de 14 días con tienda propia | §4.2, §5 (`isRecentAccount`), T-D1 | 1 (dato), 2B |
| Decisión 13 (D2) sin tarjeta en la barra de la tienda | §4.6-B, §11 | 4 (tarea "No tocar") |
| Decisión 14 (D3) acción «Ver producto» en el toast | §4.6-D3 | 4 |
| Decisión 15 (D4) sin forma de volver a ver "tienda lista" | §4.4 | 3 |
| §5.1 a §5.7 No bloquear, una cosa a la vez, sin red, es/en, globales, accesibilidad, tienda pública | §4.3, §6, §8 | todas |
| RF-1, RF-4, RF-5 | Enviados al historial de git (aceptado en la vuelta 1) | n/a |

Todo ✅ tiene sección y etapa. No hay contradicciones con decisiones del usuario.

## Hallazgos

1. **importante**: `spec.md` §4.3 (liberación) y §4.4 (cerrar / «Ir a mi tienda»); `tasks.md` etapa 3 (provider); `features/onboarding/components/operations-onboarding-auto-start.tsx`. «Ir a mi tienda» marca el guía, **libera el gestor** y navega a `/{locale}/stores/{subdomain}`. La liberación es inmediata y la navegación es asíncrona: durante ese intervalo la persona sigue en `/dashboard`, el shell ya tiene `hasOwnStore` en verdadero (la revalidación de `create-store.action.ts:63-64`), la cuenta es reciente y la marca `dashboard` no está. El auto-inicio reescrito (spec §4.2) reclama el gestor (`activeId` libre) y arranca el tour de Navi / Nueva venta / atajos justo cuando se está yendo a Operaciones: queda un tour colgado o con destinos inexistentes sobre otra pantalla, y encima el tour de operaciones (prioridad 30) pelea por el turno. Es la misma superposición del hallazgo 1 de la vuelta 1, por el otro camino de cierre. **Propone:** que «Ir a mi tienda» no libere el gestor al hacer clic: marca el guía, hace `router.push` y el proveedor libera cuando `pathname` deja de ser `/dashboard` (efecto sobre `usePathname`), o que el auto-inicio no arranque si hay una navegación saliente pedida por el proveedor. Mantener la liberación inmediata solo para Esc/X/clic afuera (D1 buscado). Agregar el caso a §4.4, a la tabla de §8 y a los tests de la etapa 3 («Ir a mi tienda» no deja arrancar el tour de Navi) y a la prueba manual 1 de la etapa 3.

2. **menor**: `spec.md` §4.3 ("`GuideManagerProvider` dentro de `OnboardingProvider`") y §5 / `tasks.md` etapa 1 ("`finish` libera la guía del tour en el gestor"). `finish` está definido en `onboarding-provider.tsx:23-30`, es decir, en el mismo componente que monta el gestor: no puede leer un contexto que él mismo provee. **Propone:** escribir en el plan cómo se resuelve (por ejemplo, el proveedor del gestor envuelve a `NextStep` y `onComplete`/`onSkip` salen de un componente interno hijo del gestor, o `OnboardingProvider` guarda el gestor en un `ref` expuesto). Un renglón en la tarea de la etapa 1 alcanza.

3. **menor**: `spec.md` §4.4 ("primera tienda y marca no puesta"). Si es la primera tienda pero la marca `storeCreated` ya está puesta (cuenta que borró su tienda, o marca de otro uso), no se reserva el gestor y se toma el camino corto (`router.push`). Entre la revalidación y la navegación vale lo mismo que en el hallazgo 1: una cuenta reciente sin marca del tour puede recibir el tour en ese intervalo. Es raro, pero se arregla con la misma regla. **Propone:** reservar siempre que `!hasOwnStore`, y en el camino corto liberar cuando cambie la ruta (igual que el hallazgo 1).

4. **menor**: `tasks.md` etapa 2A, tarea de `use-onboarding-tour.ts` ("con tienda: como hoy"). Al quitar `intro` en 2A, «Repetir recorrido» con tienda desde otra ruta vuelve a navegar y arrancar a la vez con `naviCard` como primer paso, sin reintentos de selector: justo el problema del hallazgo 3 de la vuelta 1, hasta que llegue la 2B. Si 2A se desplegara sola, queda un menú roto para toda cuenta con tienda. **Propone:** mover a 2A la línea de `selectorRetryAttempts: 5` / `selectorRetryDelay: 250` del primer paso (es una línea), o que en 2A `startTour` con tienda solo arranque si ya está en `/dashboard`. Así "cada etapa deja la app andando" vale de verdad.

5. **menor**: `spec.md` §4.3 ("Sin cola persistente: ... se desmonta"). `OnboardingAutoStart` está montado en el shell y **no se desmonta** al navegar (el propio spec lo usa para el pedido de repetición), así que "deja de reclamar al desmontarse" no aplica a él. **Propone:** especificar que el reclamo de `dashboard-tour` vive en un efecto cuyo cleanup libera cuando deja de cumplirse la condición (`pathname !== '/dashboard'`, etc.), salvo mientras el tour esté corriendo (en ese caso lo libera `finish`). Sin esto, un reclamo huérfano bloquea a las demás guías.

6. **menor**: `spec.md` §4.3-§4.4 y T12. Toda la lógica de "el tour arranca al cerrar `tienda lista`" depende de que, tras `revalidatePath('/[locale]/dashboard')` sin `type` (`features/stores/constants/routes.ts:1`), el **layout** del shell se vuelva a renderizar y `hasOwnStore` pase a verdadero. El plan lo da por hecho; no lo verifiqué en un navegador. Si el shell no se re-renderiza, el tour no arranca hasta recargar (no rompe nada, pero contradice el criterio de la etapa 3). **Propone:** marcarlo "a verificar" y que el paso 3 de la prueba manual de la etapa 3 diga explícitamente qué mirar; si falla, el contexto de `hasOwnStore` se puede refrescar con `router.refresh()` al cerrar.

### Verificado y correcto en el código

- `createStoreAction` y `createProductAction` siguen con un solo llamador; el flujo corre dentro de `startTransition(async …)` (`create-store-form-content.tsx:68`), y la continuación tras el `await` no depende de que el formulario siga montado (las funciones del proveedor viven en el shell). La reserva antes de la acción llega a tiempo.
- `hasOwnStore = !!defaultStoreId` es coherente con `getUserStoresData` (ambos filtran `deletedAt: null`; las tiendas de empleado entran en `stores`, así que un empleado con puesto no ve el hero) y con `getFirstStoreIdData`.
- El dashboard ya maneja el error de `getDashboardDataAction` a nivel de página (`dashboard/page.tsx:57-72`); el `loadFailed` del contenedor cubre solo el hueco de la grilla. `StoreStats` solo lo usan el contenedor y el skeleton.
- `OnboardingAutoStart` y `useOnboardingTour` los consumen solo el shell, el menú del avatar y tests ya listados (`user-avatar-menu-logout.test.tsx`, `private-shell.test.tsx`, `stale-shifts-home-card.test.tsx`).
- Sin servidor, base, migración, permisos ni concurrencia nueva: nada más que revisar en esos puntos. Zonas ajenas listadas en §11; no se toca `features/storefront`, `app/[locale]/s/`, `features/sales`, `features/cash-registers`.
- Etapas: dependencias 1 → 2A → 2B, 3 y 4 reordenables, 5 después de 4. Tests y pruebas manuales proporcionados. Fuera de los hallazgos 4 y 1 (caso de test), la partición 2A/2B está bien.

## Preguntas para el usuario

Ninguna. Todo se resuelve en el plan.

## Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\reviews\plan-review-2.md` (creado). No se editaron `spec.md`, `tasks.md` ni código.

## Conclusión: BLOQUEADO

Por el hallazgo 1 (importante). Los menores 2 a 6 conviene corregirlos en la misma pasada del redactor. Resuelto el 1, el plan queda `CON OBSERVACIONES` o `LISTO`.
