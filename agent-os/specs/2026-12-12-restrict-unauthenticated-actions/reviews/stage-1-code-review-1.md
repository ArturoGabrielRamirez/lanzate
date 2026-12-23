# Etapa 1 (Navi, conversaciones): revisión de código, vuelta 1

Fecha: 2026-12-12. Resultado: **LISTO**. La etapa pasa a `en tests`.

## Verificado

- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre schemas, data, las dos acciones y las dos vistas: sin errores.
- `listConversationsAction`: `requireAuth` primero, `userId` solo de `dbUser.id` (el cliente solo manda `storeId`), validación Yup, `getNaviStoreAccessData` (dueño o empleado activo, tienda no borrada) y `STORE_ERROR_MESSAGES.NOT_FOUND` si es `null`. La data filtra `where: { storeId, userId }` y `userId` es obligatorio en el tipo.
- `loadConversationHistoryAction`: `requireAuth`, Yup, `findConversationForUserData(id, dbUser.id)` con `findFirst({ id, userId })`; ajena e inexistente dan el mismo `NOT_FOUND`. Después se vuelve a comprobar el acceso a la tienda de la conversación (empleado dado de baja o tienda cerrada: error). Solo entonces lee mensajes.
- `getConversationMessagesData` sin cambios (`git diff` vacío); el chat (`app/api/ai/chat/route.ts:159,183`) sigue llamándola igual.
- Llamadores (Grep): `listConversationsForStore` solo la usa la acción; `listConversationsAction` y `loadConversationHistoryAction` solo las vistas, que pasan `{ storeId }` y `{ conversationId }`. No hay otro camino que lea `AiConversation` por tienda o por id desde el cliente.
- Vistas: ante `hasError` muestran `t('history.loadError')` y no `result.message`; ya no se pinta ninguna clave cruda. Clave presente en es y en en, junto a las hermanas de `aiAssistant`. Imports con `@/`, componentes globales `Text` y `Spinner`.

## Hallazgos

1. **menor** `features/ai-assistant/data/list-conversations-for-store.data.ts:10`: el comentario `@param params.limit   -` quedó con un espacio de menos respecto de `params.storeId` y `params.userId`. Cosmético; arreglarlo si se toca el archivo otra vez.
2. **menor** (informativo, sin acción) Los mensajes de Yup de los dos schemas están en español fijo, igual que el vecino `ai-chat-request.schema.ts:24,30`. Como las vistas ya no muestran `result.message`, no se filtran a la pantalla.

## Pendiente para el tester

Los tests de la etapa (`navi-conversations-auth.test.ts`, `conversation-data-where.test.ts` obligatorio, tests de vistas con `render-with-intl`) todavía no existen; los escribe `feature-tester`. Casos a cubrir: sin sesión, tienda sin acceso, conversación ajena igual a inexistente, empleado que perdió acceso, `where` con `storeId` y `userId`.

## Preguntas para el usuario

Ninguna.

## Documentación

- `tasks.md`: estado de la etapa 1 en `en tests`; las casillas ya estaban marcadas y se verificaron.
- `spec.md`: sin diferencias respecto del plan, no se agrega «Lo que cambió al implementar».
- `refactor-log.md`: la etapa no agrega ni reemplaza componentes de UI, sin fila.
- `audits/` y `docs/`: sin notas que dependan de esta etapa que pidan actualización (el registro de `legal/06` se hace en la etapa 8, según el plan).

## Archivos tocados por la revisión

- `agent-os/specs/2026-12-12-restrict-unauthenticated-actions/tasks.md`
- `agent-os/specs/2026-12-12-restrict-unauthenticated-actions/reviews/stage-1-code-review-1.md`
