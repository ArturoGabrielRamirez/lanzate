# Revisión del plan, vuelta 4 (acotada)

Carpeta: `agent-os/specs/2026-12-08-first-time-guidance/`. Revisado: `spec.md` y `tasks.md` (commit 2439958b2) contra `reviews/plan-review-3.md`. Vuelta pedida por el usuario solo para dar revisión independiente a la última corrección. No se reabre la cobertura de requisitos: no cambió desde la vuelta 3 (todo ✅ de `requirements.md` sigue con sección del spec y etapa; D1 a D4 respetadas).

## Resultado: CON OBSERVACIONES (0 bloqueantes, 0 importantes, 4 menores)

## 1. Los 5 hallazgos de la vuelta 3

| # | Hallazgo | Estado | Dónde |
|---|---|---|---|
| 1 | Orden 1 → 2A → 3 → 2B | Resuelto. Orden en cabecera del spec, §11, `tasks.md` "Orden y dependencias", bloques en ese orden, "Depende de" de 3 y 2B, estimación. Regla de corte «2B no se mergea sin la 3». La 3 no necesita el tour real (su criterio y sus tests son a nivel gestor) | spec cabecera, §9, §11; tasks 16, 117, 163, 302 |
| 2 | 10 s libera siempre; ruta de referencia | Resuelto: compara contra la ruta del pedido (cubre `/stores`), temporizador cancelado al liberar y al desmontar; con test | spec §4.3; tasks 3 (tarea y tests) |
| 3 | Pedido de repetición se consume al arrancar | Resuelto con test | spec §4.2; tasks 2B |
| 4 | Dos efectos y fuente de "tour corriendo" | Resuelto. Verifiqué la cita: `nextstepjs/dist/types/index.d.ts:5` (`currentTour`) y `:9` (`isNextStepVisible`) existen. Ver observación 1 de esta vuelta | spec §4.3; tasks 2B |
| 5 | Test de `OnboardingTourHost` en una sola etapa | Resuelto: solo etapa 1; la fila 2B de §9 y los tests de 2B lo aclaran | spec §9; tasks 51, 186 |

## 2. Consistencia del nuevo orden

Recorrí todas las referencias. Consistentes: cabecera del spec, §8 (fila del layout → prueba manual de 2B), §9 (filas 3 y 2B reordenadas, pruebas del tour real en 2B), §11 (corte «1 + 2A; 2B solo con la 3», lista "Después: 3, luego 2B, 4, 5", último párrafo), `tasks.md` orden y dependencias, "Depende de" de 3 y 2B (5 depende de 4; 4 de 1 con 3 opcional), estimación (suma 6 + 3 = 9 correcta), nota de corte. La prueba manual de la 3 no exige el tour (paso 1 y 3 lo remiten a la 2B). La 2B absorbió lo correcto (`replayRequested`, dos efectos, auto-inicio y operaciones por el gestor, `startTour` con tienda, re-montaje en el shell, pruebas 5 y 6). No quedó ninguna referencia al orden viejo.

## 3. Hallazgos

1. **menor** — `tasks.md` etapa 2B (efecto de reclamo) y `spec.md` §4.3. Con `replayRequested` en la condición del reclamo y consumido al arrancar, en una cuenta no reciente (o con la marca puesta) la condición pasa a falsa en el mismo render en que arranca el tour; el cleanup corre ahí y solo no suelta el reclamo si el ref de "tour corriendo" ya está al día. Si el ref se asigna en un `useEffect`, estará desactualizado y el reclamo se suelta con el tour recién abierto (el tour sigue, pero otra guía podría tomar el turno). **Propone:** una línea en la tarea: el ref se asigna en el cuerpo del render (no en un efecto) o se consume el pedido recién cuando `isNextStepVisible` es verdadero, y un test «repetición en cuenta no reciente: el reclamo no se suelta al consumirse el pedido».

2. **menor** — `spec.md` §4.3 (10 s) y `tasks.md` etapa 3. Si «Ir a mi tienda» tarda más de 10 s en navegar (primera carga en frío), la red de seguridad libera, el tour arranca en `/dashboard` y la navegación luego cambia la ruta: el cleanup no libera porque el tour corre y queda un tour con destinos que ya no existen. Aceptable (el plan ya lo describe como comportamiento de quien se quedó), pero conviene anotarlo para el implementador de la 2B: al cambiar `pathname` con `dashboard-tour` corriendo, llamar a `closeNextStep()` (existe en el mismo hook, `index.d.ts:7`). Un renglón.

3. **menor** — `tasks.md` etapa 2A, criterio (líneas 91 y 82) y 2B. «Ningún tour arranca solo en esta etapa» es inexacto: el tour de operaciones sigue arrancando solo en 2A (no se toca hasta 2B, línea 83). **Propone:** decir «ningún tour del dashboard». Además, la 2A dice «dejar `OnboardingAutoStart` desactivado / sin efecto» y la 2B «volver a montar `OnboardingAutoStart` activo»: unificar el término (sin efecto pero montado, o desmontado). Y el test de `use-onboarding-tour.test.tsx` de 2B dice «agregar al caso de 2A», pero en 2B el comportamiento de «desde otra ruta» cambia (navega y deja el pedido en vez de arrancar): debe decir «reemplaza la aserción de 2A».

4. **menor** — `spec.md` §4.3, efecto de arranque. Con React Strict Mode en desarrollo, un efecto que llama a `startNextStep` cuando `activeId === 'dashboard-tour'` puede correr dos veces antes de que `isNextStepVisible` se actualice. El plan ya dice «y el tour no corre»; agregar que se guarda un ref de «ya arrancado» o se comprueba `currentTour` por ref. Un renglón; no bloquea.

### Verificado sin problema
- Temporizador de 10 s: cancelado en los tres caminos más el desmontaje; compara contra la ruta del pedido y `usePathname` viene de `@/i18n/navigation` (sin prefijo de idioma), así que `'/dashboard'` es válido.
- Consumo de `replayRequested`: solo con `activeId === 'dashboard-tour'`, conservado mientras otra guía tiene el turno (con test).
- Los dos efectos resuelven el problema del cleanup sobre el reclamo recién ganado (salvo la precisión del hallazgo 1).
- Sin servidor, base, migración, permisos ni concurrencia nuevos; zonas ajenas listadas en §11.

## Preguntas para el usuario
Ninguna.

## Archivos tocados
- `C:\dev\lanzate\agent-os\specs\2026-12-08-first-time-guidance\reviews\plan-review-4.md` (creado). No se editaron `spec.md`, `tasks.md` ni código.

## Conclusión: CON OBSERVACIONES
Sin bloqueantes ni importantes. El plan se puede implementar; los cuatro menores son de un renglón y pueden pasarse como notas al implementador de las etapas 2A, 2B y 3.
