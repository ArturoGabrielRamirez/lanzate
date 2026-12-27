# Revisión del plan, vuelta 1

Resultado: **CON OBSERVACIONES** (sin bloqueantes; 3 importantes y varios menores, ninguno contradice una decisión de Arturo).

Se releyó cada archivo:línea citado contra el código de hoy y se buscó con Grep a todos los llamadores de lo que cambia. Las líneas del spec coinciden con el código.

## Cobertura de requisitos

| Requisito (requirements.md) | Spec | Etapa |
|---|---|---|
| 2.1 Sesión + pertenencia en cada acción de la lista | 4.1 a 4.9, 7 | 1 a 4 |
| 2.2 `userId` de la sesión, no del cliente | 4.3, 4.4, 4.9 (parámetros eliminados) | 1, 4 |
| 2.3 Navi: tienda con acceso + solo conversaciones propias (H-C-04) | 4.1, 4.2, decisión 10.2 | 1 |
| 2.4 `getQuotaStatusAction` y `getNaviStoreListAction` solo de la persona | 4.3, 4.4 | 1 |
| 2.5 `sendSupportReplyAction`: sesión + `LANZATE_AGENTS` en la acción | 4.5 | 2 |
| 2.6 Comprobante: ruta y acción, mismo 404/error | 4.6, decisión 10.7 | 3 |
| 2.7 Las 8 acciones de L-07-19, listadas antes | tabla "Las 8 acciones" y 4.7 a 4.9 | 3 (#8) y 4 (#1 a #7) |
| 2.8 `oauth-photo` con tope | 4.10, decisión 10.3 | 5 |
| 4. Mismo error de siempre, sin mensajes nuevos que filtren existencia | 4 (convenciones comunes) | todas (ver hallazgo 6) |
| 4. Tests por acción (sin sesión / otra tienda u otro usuario / correcto) | 9 | cada etapa (ver hallazgo 2) |
| 4. Fila en `legal/06` y marcar sección 16 | 5 (última fila) | 5 |
| 4. Prueba manual en Chrome local | tasks.md, cada etapa | 1 a 5 |
| 4. Revisión de Horacio antes de mergear | 11, tasks.md cabecera | rama |
| 3. Fuera de alcance (sin DB, sin `proxy.ts`, sin Prisma nuevo) | 3, 12 | todas |

Todos los ✅ están cubiertos. No hay contradicciones con las decisiones del usuario: la decisión 10.2 (cada persona ve solo lo suyo, también el dueño) es el valor por defecto que pide el requisito 3.

## Lo que se verificó y está bien

- Punto 1 (acciones sin sesión): el Grep de `requireAuth`/`requireStoreAccess` en `features/{ai-assistant,landing,billing,analytics}/actions` da exactamente: Navi 4 (las del plan), landing `send-support-reply` (en el plan) y `send-contact-message` (formulario público de contacto, intencional), billing 4 (`download-invoice`, `get-billing-history`, `get-subscription-status`, `log-plan-change`), analytics 4. `reset-conversation.action.ts` ya pide sesión y busca por `(dbUser.id, storeId)`, así que solo toca conversaciones propias. Las rutas `app/api/ai/evict` y `app/api/billing/cancel-anonymized-subscriptions` exigen `CRON_SECRET`. `app/api/ai/chat` ya verifica sesión y acceso. El único hueco que el plan no cubre está en el hallazgo 1.
- Punto 2 (mismo error): en el comprobante es una sola consulta con `subscription: { userId }`, así que "ajeno" e "inexistente" son el mismo `null` y el mismo camino (mismo tiempo). En Navi, tienda sin acceso e inexistente pasan por el mismo `getNaviStoreAccessData` (`null`); conversación ajena e inexistente pasan por la misma `findFirst({ id, userId })`. En facturación, un id ajeno y uno inexistente dan el mismo `SUBSCRIPTION_NOT_FOUND`. La única diferencia de tiempo (una consulta más cuando la conversación es propia) solo la ve quien ya es dueño de ese dato. En analítica, el desconocido recibe `notFound` y el miembro sin permiso `noPermission`: no filtra nada a un extraño.
- Punto 3 (firmas): llamadores reales de lo que cambia, por Grep en `app/`, `features/`, `__tests__/`: `getQuotaStatusAction` (solo `use-navi-chat.ts:112`), `getNaviStoreListAction` (`use-navi-stores.ts:19`, `navi-chat-card.tsx:68`), `listConversationsAction`, `loadConversationHistoryAction`, `getPaymentWithInvoiceData` (ruta y acción), `logPlanChangeAction` (nadie), `getBillingHistoryAction` (la página, firma conservada). `GetQuotaStatusParams` solo está en la acción, `ai-assistant.types.ts:273` y `types/index.ts:38` (hay que quitarlo también del barrel). Los mocks de `navi-offline-rejections.test.tsx` aceptan argumentos opcionales y siguen compilando.
- Punto 4: `getConversationMessagesData` queda intacta y el chat la sigue usando igual (`route.ts` la llama con la conversación que `findOrCreateConversationData(dbUserId, storeId)` ya filtra por usuario).
- Punto 5: el chat ya crea una conversación por `(userId, storeId)` (`find-open-conversation.data.ts:8`), así que filtrar por `userId` en el listado no le quita al dueño nada que él haya creado; solo deja de ver las de sus empleados (decisión 10.2, ya declarada).
- Modelo de datos: sin cambios; `AiConversation` tiene `@@index([userId])` y `@@index([storeId])`; `Subscription.userId` es único. No hay dinero ni `deletedAt` nuevos que cuidar.
- Concurrencia: lecturas, sin bloqueos que agregar. Correcto.

## Hallazgos

1. **importante.** `features/subscriptions/data/upsert-ai-usage.data.ts:1` (`incrementAiUsageData`), `get-ai-usage.data.ts:1` (`getAiUsageData`) y `getUserSubscription.data.ts:1` (`getUserSubscriptionData`) tienen `"use server"` y reciben `userId` del llamador, sin sesión. Son alcanzables por POST igual que las acciones del plan: `incrementAiUsageData` permite **sumar** llamadas y tokens a la cuota de Navi de cualquier persona (agotarle el cupo), y las otras dos leen el uso y la suscripción de cualquier `userId`. El spec los deja afuera (§12, "los 14 archivos de A-07-39") con el argumento de que caen en `features/sales`, pero estos tres no están en ventas y uno escribe, justo sobre la cuota que esta rama protege en Navi. Qué proponer: no se necesita sesión sino quitarles `'use server'` (los importan servicios y datas del servidor; confirmar con Grep que ningún componente de cliente los importe). Meterlo en la etapa 1 como tarea chica con su test (que el archivo no empiece con la directiva) o, si Arturo prefiere, anotarlo como pendiente explícito en `legal/06` y en el cierre. Ver pregunta 1.

2. **importante.** El filtro que cierra H-C-04 (`where: { storeId, userId }` en `list-conversations-for-store.data.ts`) y el del comprobante (`subscription: { userId }` en `getPaymentWithInvoice.data.ts`) solo se prueban con data mockeada (spec §9: "data → `null`") o con un `*.dbtest.ts` opcional/que corre Horacio. Los tests de acción prueban que se llama a la data, no que la consulta filtre. Si alguien borra el `userId` del `where`, todo pasa en verde. Propone: un test unitario con `prisma` mockeado que mire el `where` recibido por `aiConversation.findMany`, `aiConversation.findFirst` (la data nueva) y `payment.findFirst`, obligatorio en las etapas 1 y 3; el `dbtest` queda como extra.

3. **importante.** Etapa 1 demasiado grande para revisar sola: unos 17 archivos de código más 2 vistas, 2 mensajes y los tests (`tasks.md` ya admite que ronda los 15 y propone partirla "si se pasa"). Es la etapa que más pesa en seguridad. Propone partirla desde ahora, las dos dejan la app andando: **1a** conversaciones (los 2 esquemas, data nueva, cambio de `list-conversations-for-store`, tipos de `ListConversationsForStoreParams`, las 2 acciones, las 2 vistas, clave `history.loadError`) y **1b** lista de tiendas y cuota (2 acciones, 3 llamadores, borrar `GetQuotaStatusParams` también del barrel `types/index.ts:38`). Cada una con su prueba manual (la 1a, pasos 1, 2, 4, 5; la 1b, paso 3).

4. **menor.** `spec.md` §5 (fila de `use-navi-chat.ts`) dice que `userId`/`planType` "siguen como props (se usan en `:84` y `:130-133`)". Falso para `planType`: en `use-navi-chat.ts:84,96,98,114` solo alimenta la llamada que se elimina; `userIdRef` también queda sin uso (`:95,97,113`). Tras el cambio, `planType`, `planTypeRef` y `userIdRef` quedan sin leer y `bun lint` marca error. Propone: la etapa 1b quita `planTypeRef`, `userIdRef` y el parámetro `planType` del hook, y ajusta el componente que lo pasa (Grep de `planType=` en quienes llaman a `useNaviChat`), o el spec dice explícitamente que se deja como prop ignorada.

5. **menor.** `spec.md` §4.7 y la fila de analítica: "tienda cerrada o inexistente da `errors.store.notFound`". En el código (`require-store-access.service.ts:56-73`, `get-store-access-context.data.ts`) una tienda cerrada con dueño o empleado da `errors.store.closed`; solo el extraño y la tienda inexistente dan `notFound`. Además el helper rechaza a un empleado con tienda deshabilitada y al propio dueño con tienda cerrada, mientras la página los deja leer (el requisito pedía "el permiso que ya usa su pantalla"; "el dueño siempre puede todo"). Hoy es inocuo porque ninguna pantalla llama a estas acciones, pero si alguna vez se usan, el dueño de una tienda cerrada no vería sus propias analíticas. Propone: corregir la frase del spec y dejar escrito el motivo; si se quiere el mismo criterio que la pantalla, usar `getStoreAccessContextByIdData` + chequeo de `can_view_reports` (lo que hace la página) en lugar del helper de acciones.

6. **menor.** Requisito 4 pide "mensajes existentes" y "sin mensajes nuevos". El spec agrega `landing.errors.notAgent` (decisión 10.6) y `aiAssistant.history.loadError`. El segundo es de interfaz y razonable. Para el primero ya existe `auth.errors.unauthorized` ("No tenés autorización para realizar esta acción", `messages/es.json:571`, `AUTH_ERROR_MESSAGES.UNAUTHORIZED`, `features/auth/constants/messages.ts:43`): usarlo evita la clave nueva, el archivo de constantes nuevo en landing, la decisión 10.6 y cumple el requisito al pie de la letra. Propone eso.

7. **menor.** `spec.md` §4.9 / decisión 10.1: `logPlanChangeAction` no tiene llamadores y los registros reales los escriben los webhooks por la data. Protegerla agrega código (sesión, comparar suscripción, tocar `billing.schema.ts`, tests) para una acción que nadie usa; el informe 07 dice "borrar o proteger". Recomendación de simplicidad: borrarla (archivo y línea de `actions/index.ts`; `planChangeInputSchema` queda para quien lo use, Grep antes). Es decisión de Arturo; ver pregunta 2.

8. **menor.** `oauth-photo` (§4.10 y §12): `fetch(src)` sigue redirecciones por defecto, así que el chequeo de host solo vale para la primera URL, y se devuelve el `Content-Type` que mande el origen con caché pública. El requisito solo pide el tope, pero ya se toca ese `GET`: `redirect: 'manual'` y exigir `Content-Type` `image/*` son dos líneas. Propone sumarlos (o dejar escrito en `legal/06` que quedan pendientes). Ver pregunta 3.

9. **menor.** Zonas ajenas (§11): la lista está casi completa. Faltan, solo para que Horacio vea todo lo que se mueve: `features/profile/` y `app/api/oauth-photo/route.ts` (etapa 5), `features/landing/` (etapa 2), `features/ai-assistant/` (etapa 1), la lectura de `features/stores/data/find-user-stores.data.ts`, y `features/subscriptions/data/*` si se acepta el hallazgo 1. La sección dice que facturación "no es POS ni tienda pública" pero no que `§4` de la guía llama zona compartida a "todo lo que no sea POS ni tienda pública": conviene decirlo en una línea para que no parezca que lo no listado es seguro de no avisar.

10. **menor.** Pruebas: la etapa 5 mezcla `oauth-photo` con el cierre de documentos (`legal/06`, sección 16, repaso del spec). Está bien chica, pero el cierre depende de las 5 etapas; conviene separarlo como tarea final "5b" (sin código) para no bloquear el merge de `oauth-photo` esperando al resto. Además, los tests de las vistas (error → texto fijo) hay que escribirlos con `__tests__/helpers/render-with-intl.tsx`; `panel.test.tsx:74` ya mockea `next-intl`, lo que `AGENTS.md` prohíbe: no copiar ese patrón en tests nuevos.

## Preguntas para el usuario

1. Los tres datas con `'use server'` de `features/subscriptions/data` (hallazgo 1): ¿entran en esta rama?
   - A: sí, quitarles la directiva en la etapa 1b con su test (recomendado: es una rama de seguridad y uno escribe en la cuota de Navi).
   - B: no, rama aparte con los otros 11 de A-07-39, dejándolo anotado en el cierre.
2. `logPlanChangeAction` (decisión 10.1): proteger o borrar. Recomendación: borrar (sin llamadores, menos superficie, menos código); si se prefiere conservar la API, proteger como dice el spec.
3. `oauth-photo`: ¿sumar `redirect: 'manual'` y exigir `image/*` junto con el tope (hallazgo 8)? Recomendación: sí, cambia dos líneas del mismo archivo.

## Conclusión

CON OBSERVACIONES. El diseño es correcto y cubre todos los requisitos; los hallazgos 1 a 3 se resuelven en el plan (una tarea más, un test más, partir la etapa 1) sin rehacerlo. Con eso resuelto, queda LISTO.

## Archivos tocados

- `agent-os/specs/2026-12-12-restrict-unauthenticated-actions/reviews/plan-review-1.md` (nuevo). No se tocó código ni el plan.
