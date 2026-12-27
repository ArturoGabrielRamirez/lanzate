# Etapa 2 (Navi, lista de tiendas y cuota): revisión de código, vuelta 1

Fecha: 2026-12-12. Resultado: **LISTO**. La etapa pasa a `en tests`.

## Verificado

- `bunx tsc --noEmit`: sin errores fuera de `__tests__/`. Único error nuevo en tests: `navi-offline-rejections.test.tsx:54` (`planType` ya no existe en `UseNaviChatParams`), previsto en la tarea; lo adapta el tester.
- `bunx eslint` sobre `features/ai-assistant`, `private-shell.tsx` y `stores-grid.tsx`: un solo error, `react-hooks/refs` en `ai-assistant-panel.tsx:112`. Es preexistente: `git blame` lo atribuye al commit `f41989061f` del 2026-10-03; la etapa no tocó esa línea.
- `getNaviStoreListAction()`: sin parámetros, `requireAuth()` dentro de `actionWrapper`, `findUserStoresData(dbUser.id)`. El cliente ya no puede pedir la lista de otra persona.
- `getQuotaStatusAction()`: sin parámetros, `userId` de `dbUser.id`, plan de `getSubscriptionByUserIdData` con `FREE` por defecto; es la misma lógica de `app/api/ai/chat/route.ts:140-141`, así que la pantalla y la ruta coinciden.
- Llamadores (Grep en `features`, `app`, `__tests__`): `use-navi-chat.ts:105`, `use-navi-stores.ts:19` y `navi-chat-card.tsx:67` llaman sin argumentos; no queda ninguno con la firma vieja en código de la app. `GetQuotaStatusParams` borrado del tipo y del barrel, sin usos.
- `planType` quitado de `UseNaviChatParams`, `AiAssistantPanelProps`, `NaviChatCardProps` (y el import `AccountType` sin uso), `ai-assistant-panel.tsx`, `navi-chat-card.tsx`, `private-shell.tsx` y `stores-grid.tsx`. `accountType` sigue en uso en ambos (`private-shell.tsx:124,131`; `stores-grid.tsx:87,116`), no queda variable huérfana.
- `use-navi-chat.ts`: `userIdRef` y `planTypeRef` fuera; `fetchQuota` ya no depende de refs (`useCallback` sin dependencias, correcto). El efecto de montaje sigue en `userId` (`:119-124`), así que la cuota se carga al montar igual que antes; `userId` se conserva solo como disparador.
- Caminos de escritura: la etapa no escribe datos; solo lecturas.

## Hallazgos

1. **menor** `features/ai-assistant/hooks/use-navi-stores.ts:14`: el parámetro `userId` ya no se usa para llamar a la acción, solo como dependencia del `useEffect` (`:35`). Sigue siendo válido (recarga si cambia la persona) y la tarea no pedía quitarlo; se deja anotado.
2. **menor** (informativo) `features/ai-assistant/actions/get-quota-status.action.ts`: dos lecturas (suscripción y cuota) en serie; igual que la ruta. Sin acción.

## Pendiente para el tester

- Nuevo `__tests__/features/ai-assistant/navi-store-quota-auth.test.ts`: sin sesión da error; usa el `dbUser.id` de la sesión aunque se pasen argumentos; plan desde la suscripción (FREE si no hay).
- Adaptar `navi-offline-rejections.test.tsx:54` (`planType` en `useNaviChat`), `:129` (props de `NaviChatCard`) y `panel.test.tsx:144` (props del panel); el mock `getNaviStoreListAction = mock(async (_userId?: string)` en `:17` puede quedar sin parámetro.
- Siguen pasando: `panel.test.tsx`, `navi-offline-rejections.test.tsx`, `private-shell.test.tsx`.

## Preguntas para el usuario

Ninguna.

## Documentación

- `tasks.md`: etapa 2 en `en tests`; casillas verificadas.
- `spec.md`: sin diferencias respecto del plan.
- `refactor-log.md`: no se agregan ni reemplazan componentes de UI; sin fila.
- `audits/` y `docs/`: sin notas por actualizar; el registro de `legal/06` va en la etapa 8.
