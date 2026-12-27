# Cerrar acciones sin sesión o sin dueño: diseño técnico

Estado: **revisión 2 aplicada (`reviews/plan-review-2.md`, ver «Cambios por revisión 2» al final; las etapas pasan a ser 8: la nueva 3 es `"use server"` de suscripciones y las siguientes se corren un lugar) sobre la revisión 1 (`reviews/plan-review-1.md`), para el punto de control**. Todo lo que cambió por la revisión está marcado 💡 (propuesta a confirmar con Arturo) y listado al final en «Cambios por revisión 1». Las etapas se renumeraron: la antigua etapa 1 pasa a ser la **1 (conversaciones, "1a")** y la **2 (tiendas y cuota, "1b")**. Base: `dev` v0.118.0, rama `fix/restrict-unauthenticated-actions`. Requisitos: `planning/requirements.md`. Origen: auditoría legal 2026-12, informe 07 y `99-plan-de-ramas.md`, rama 1. **Toca auth y permisos: revisa Horacio antes de mergear.**

Las líneas citadas se releyeron contra el código de hoy (v0.118.0). Las que cambian respecto de los requisitos (v0.116.0) se marcan.

## 1. Resumen

- Se cierran **4 acciones de Navi** (historial, conversación, lista de tiendas, cuota), la **acción del mail de soporte**, el **comprobante de suscripción** (ruta y acción), **8 acciones de analítica y facturación** (💡 una de ellas, `logPlanChangeAction`, se borra en vez de protegerse) y se pone **tope de tamaño, redirecciones seguidas a mano y validadas, y solo `image/*` a `oauth-photo`** (💡).
- 💡 Se quita la directiva `"use server"` de 3 archivos de `features/subscriptions/data` que hoy se pueden llamar por POST con un `userId` ajeno (uno escribe en la cuota de Navi).
- Cada acción pide sesión (`requireAuth`), saca el `userId` de la sesión y comprueba pertenencia o dueño antes de leer o escribir. Se usan los helpers que ya existen; no se inventa ninguno nuevo de permisos.
- Navi: cada persona ve **solo sus conversaciones** en una tienda a la que todavía tiene acceso (H-C-04).
- Sin cambios de base de datos, sin migraciones, sin tocar `proxy.ts`, sin textos legales.
- No se construye: límite de consultas del seguimiento de pedidos, confirmación de correo del reclamo, permisos de empleados sobre lecturas de pedidos, quitar `'use server'` de los otros 11 servicios y datas de A-07-39 (ver sección 12).

## 2. Estado del código de partida

| Qué | Dónde (hoy) | Estado | Qué cambia |
|---|---|---|---|
| `listConversationsAction({storeId})` | `features/ai-assistant/actions/list-conversations.action.ts:31-41` | Sin sesión; pasa `storeId` directo a la data | `requireAuth` + `getNaviStoreAccessData`; la data filtra por `userId` |
| `listConversationsForStore` | `features/ai-assistant/data/list-conversations-for-store.data.ts:20-30` | `where: { storeId }`, sin `userId` (H-C-04) | Recibe `userId`; `where: { storeId, userId }` |
| `loadConversationHistoryAction({conversationId})` | `features/ai-assistant/actions/load-conversation-history.action.ts:29-41` | Sin sesión; lee mensajes de cualquier `conversationId` | `requireAuth` + comprobar que la conversación es de la sesión y que sigue habiendo acceso a su tienda |
| `getConversationMessagesData` | `features/ai-assistant/data/get-conversation-messages.data.ts:16-45` | Sin filtro de dueño. **También la usa el chat** (`app/api/ai/chat/route.ts:159` y `:183`) con la conversación que el propio servidor eligió | **No se toca**: el dueño se comprueba antes, en una data nueva |
| `getNaviStoreListAction(userId)` | `features/ai-assistant/actions/get-navi-store-list.action.ts:21-34` | Sin sesión; toma `userId` del cliente (H-C-05) | Sin parámetro; `userId` de la sesión |
| `getQuotaStatusAction({userId, planType})` | `features/ai-assistant/actions/get-quota-status.action.ts:31-42` | Sin sesión; toma `userId` y `planType` del cliente (H-C-05) | Sin parámetros; `userId` de la sesión y `planType` de su suscripción (como `route.ts:140-141`) |
| Llamadores de las 4 | `use-navi-chat.ts:112-115` (cuota), `use-navi-stores.ts:19` y `navi-chat-card.tsx:68` (tiendas), `conversation-list-view.tsx:88`, `conversation-read-view.tsx:42` | Pasan `userId`/`planType` | Se adaptan a las firmas nuevas |
| `planType` en el hook y sus padres (💡 revisión 1) | `use-navi-chat.ts:84` (parámetro), `:96` y `:98` (`planTypeRef`), `:114` (única lectura); `userIdRef` `:95,97,113` (única lectura, también en la llamada que se elimina); `ai-assistant-panel.tsx:63,95`; `navi-chat-card.tsx:52,112`; pasan el valor `private-shell.tsx:188` (`planType={accountType}`) y `stores-grid.tsx:107` | Tras el cambio, `planType`, `planTypeRef` y `userIdRef` quedan sin leer (`bun lint` falla). `userId` **sí** se sigue leyendo (`:131-134`: dispara la cuota al montar) | Ver 4.4 y decisión 10.13 |
| `GetQuotaStatusParams` | Definida en `ai-assistant.types.ts:273`; usada en `get-quota-status.action.ts:26,32`; re-exportada en el barrel `features/ai-assistant/types/index.ts:38` | Sin otros usos (Grep) | Se borra de los tres lugares |
| 3 `data` con `"use server"` (💡 hallazgo 1) | `features/subscriptions/data/upsert-ai-usage.data.ts:1` (`incrementAiUsageData`), `get-ai-usage.data.ts:1` (`getAiUsageData`), `getUserSubscription.data.ts:1` (`getUserSubscriptionData`) | Con la directiva, cualquier cliente las puede llamar por POST con un `userId` ajeno: `incrementAiUsageData` **suma** llamadas y tokens a la cuota de Navi de otra persona; las otras dos leen uso y suscripción ajenos | Se les quita la directiva (4.11). Importadores (Grep): todos servidores, ver 4.11 |
| Chat de Navi (modelo a copiar) | `app/api/ai/chat/route.ts:85-92` (`requireAuth`), `:127-134` (`getNaviStoreAccessData`, 403) | Correcto | Sin cambios |
| `getNaviStoreAccessData` | `features/ai-assistant/data/get-navi-store-access.data.ts:21-66` | Dueño o empleado activo, tienda no borrada | Sin cambios (se reutiliza) |
| `sendSupportReplyAction` | `features/landing/actions/send-support-reply.action.ts:11-41` | Sin sesión ni lista | `requireAuth` + `LANZATE_AGENTS.includes(dbUser.email)` dentro de la acción |
| Modelo del chequeo de agente | `features/legal/actions/publish-legal-content.action.ts:18-21`; página `app/[locale]/(private)/reply/page.tsx:26-27` | La acción de legales ya lo valida | Misma lógica |
| Comprobante: ruta | `app/api/billing/invoice/[paymentId]/route.ts:27-85` | `requireAuth()` pero no compara dueño; un fallo de sesión cae en el `catch` general y devuelve **500** (`:79-85`) | Dueño del pago; 401 sin sesión; 404 idéntico si no existe o no es tuyo |
| Comprobante: acción | `features/billing/actions/download-invoice.action.ts:39-59` | Sin sesión | `requireAuth` + dueño del pago |
| `getPaymentWithInvoiceData` | `features/billing/data/getPaymentWithInvoice.data.ts:19-30` (`findUnique` por `id`) | Sin dueño. Solo lo llaman la ruta (`:46`) y la acción (`:45`) | Pasa a recibir `userId` y filtra por `subscription: { userId }` |
| Analítica (4 acciones) | `features/analytics/actions/get-analytics-{kpis,chart,top-products,channel-breakdown}.action.ts` | Sin sesión; `storeId` del cliente. **Ningún componente ni página las llama**: la página `app/[locale]/(private)/stores/[subdomain]/analytics/page.tsx:12-15,87-108` usa las `data` directo, tras `can_view_reports` (`:57`) | `requireAuth` + `requireStoreAccessForAction(storeId, dbUser.id, 'can_view_reports')` |
| Facturación (4 acciones) | `get-billing-history.action.ts`, `get-subscription-status.action.ts`, `log-plan-change.action.ts`, `download-invoice.action.ts` (todas en `features/billing/actions/`) | Sin sesión. `getBillingHistoryAction` **sí tiene un llamador**: `app/[locale]/(private)/profile/billing/(history)/page.tsx:95`, con el `subscription.id` de la sesión. Las otras dos no tienen llamadores (solo `*.dbtest.ts`) | `requireAuth` + la suscripción tiene que ser la de la sesión |
| `oauth-photo` | `app/api/oauth-photo/route.ts:13-45` | Sin tope: `await response.arrayBuffer()` (`:35`) | Tope de bytes y 413 |
| Llamadores de `oauth-photo` | `features/profile/components/profile-header-visual.tsx:79`, `features/user-profile/components/user-profile-header.tsx:86` | 💡 (rev. 2, hallazgo 4) Solo se llama desde el selector de avatar, dentro de componentes que ya hicieron `getCurrentUserAction()` y leyeron las `identities` de la sesión (`profile-header-visual.tsx:66-79` y `user-profile-header.tsx:76-86`; el valor es `identity_data.avatar_url` que guarda Supabase): lo usa la persona logueada que cambia su avatar, no un visitante | Pedir sesión queda como pregunta a Arturo (decisión 10.9); por defecto solo tope y endurecimientos |
| Helpers de sesión y pertenencia | `features/auth/utils/require-auth.ts:30-60`; `features/stores/services/require-store-access.service.ts:87-93` (`requireStoreAccessForAction`) | Usados en decenas de acciones | Se reutilizan |

### Las 8 acciones de L-07-19 (A-07-39), enumeradas con Grep

Criterio: acciones de `features/analytics/actions/` y `features/billing/actions/` que no llaman a `requireAuth`.

| # | Acción | Archivo | Llamadores hoy |
|---|---|---|---|
| 1 | `getAnalyticsKpisAction` | `features/analytics/actions/get-analytics-kpis.action.ts` | ninguno |
| 2 | `getAnalyticsChartAction` | `features/analytics/actions/get-analytics-chart.action.ts` | ninguno |
| 3 | `getAnalyticsTopProductsAction` | `features/analytics/actions/get-analytics-top-products.action.ts` | ninguno |
| 4 | `getAnalyticsChannelBreakdownAction` | `features/analytics/actions/get-analytics-channel-breakdown.action.ts` | ninguno |
| 5 | `getBillingHistoryAction` | `features/billing/actions/get-billing-history.action.ts` | la página de historial de facturación |
| 6 | `getSubscriptionStatusAction` | `features/billing/actions/get-subscription-status.action.ts` | ninguno (solo `__tests__/features/billing/server-actions.dbtest.ts:231-264`) |
| 7 | `logPlanChangeAction` | `features/billing/actions/log-plan-change.action.ts` | ninguno (Grep: solo su archivo, `actions/index.ts:6` y docs viejas) |
| 8 | `downloadInvoiceAction` | `features/billing/actions/download-invoice.action.ts` | ninguno (solo `server-actions.dbtest.ts:278-337`) |

Las demás de esas carpetas ya piden sesión: `createSubscriptionCheckoutAction` (`requireAuth`), `getUserSubscriptionStatusAction` (`requireAuth`), `getAiQuotaStatusAction` (`requireAuth`). La #8 es la misma de L-07-05 y entra en la etapa 5 (comprobantes), no en la 6.

Nota: el informe 07 dice que "ningún componente de cliente las importa". Es cierto para 7 de las 8; la #5 la llama una página del servidor, y por eso la etapa 6 tiene que mantener su firma.

## 3. Modelo de datos

**Sin cambios.** Ni `schema.prisma`, ni migración, ni `onDelete`, ni índices. Las consultas nuevas usan lo que ya existe:

- `AiConversation` tiene `userId` y `storeId` con `@@index([userId])` y `@@index([storeId])` (`prisma/schema.prisma:2161-2178`).
- `Payment.subscriptionId` con `@@index([subscriptionId])` y `Subscription.userId @unique` (`schema.prisma:474-494`, `:1170-1192`): el filtro `payment.subscription.userId` se resuelve con esos índices.
- `InitiatorType` ya tiene `OWNER` (`schema.prisma:36-40`); solo haría falta si se **protege** `logPlanChangeAction` en vez de borrarla (decisión 10.1).

## 4. Reglas del servidor

Convenciones comunes (valen para todas las subsecciones):

- Todas van dentro de `actionWrapper`. Sin sesión, `requireAuth` lanza `AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED` (`auth.errors.notAuthenticated`) o el mensaje que se le pase; el `actionWrapper` lo convierte en `hasError: true`.
- Sin permiso o sin pertenencia: `STORE_ERROR_MESSAGES.NOT_FOUND` (`errors.store.notFound`) en lo de tienda, `BILLING_ERROR_MESSAGES.*_NOT_FOUND` en facturación. **No se crean mensajes nuevos** y no se distingue "no existe" de "no es tuyo".
- Ninguna acción nueva escribe en base ni necesita transacción ni bloqueo: son lecturas, salvo el mail (y `logPlanChangeAction`, una sola inserción sin carrera, solo si se decide protegerla en lugar de borrarla). Donde se compone "comprobar y después leer" en dos consultas (Navi), el riesgo de carrera es solo que se revoque el acceso entre una consulta y la otra; el resultado es una lectura de una conversación propia hecha un instante antes, sin impacto. No se agrega bloqueo.
- Efectos (eventos, notificaciones, registro de actividad): ninguno nuevo.

### 4.1 `listConversationsAction`

- **Entrada** (`ListConversationsParams`, `ai-assistant.types.ts:529`): `{ storeId: string }`. Se agrega validación Yup mínima: `storeId` string no vacío (hoy no hay). Sin esquema nuevo de archivo: un `yup.object({ storeId: yup.string().trim().required() })` dentro del archivo `features/ai-assistant/schemas/` si hay uno hermano (`ai-chat-request.schema.ts` es el vecino; se agrega `list-conversations.schema.ts`).
- **Permisos**: sesión + `getNaviStoreAccessData(dbUser.id, storeId)` distinto de `null` (dueño o empleado activo, tienda no borrada). No pide un permiso `can_*`: igual que el chat, cualquier miembro puede usar Navi.
- **Pasos**: `requireAuth()` → validar → `getNaviStoreAccessData` (si `null`, `throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND)`) → `listConversationsForStore({ storeId, userId: dbUser.id })`.
- **Data**: `ListConversationsForStoreParams` suma `userId: string` (obligatorio, para que no se pueda olvidar). `where: { storeId, userId }`. El resto (previews, límite 20) igual.
- **Errores**: `auth.errors.notAuthenticated`, `errors.store.notFound`, mensaje de Yup.

### 4.2 `loadConversationHistoryAction`

- **Entrada**: `{ conversationId: string }`, Yup `string().trim().required()`.
- **Pasos**: `requireAuth()` → validar → `findConversationForUserData(conversationId, dbUser.id)` (data nueva, `findFirst({ where: { id, userId }, select: { id, storeId } })`; si `null`, `NOT_FOUND`) → `getNaviStoreAccessData(dbUser.id, conversation.storeId)` (si `null`, `NOT_FOUND`: la persona salió de la tienda o la tienda se cerró) → `getConversationMessagesData(conversationId, { limit: CONTEXT_WINDOW_SIZE })`.
- **Por qué dos pasos y no filtrar `getConversationMessagesData`**: esa función es compartida con el chat (`route.ts:159`, `:183`), que ya sabe que la conversación es del usuario. Se deja intacta para no cambiar el chat.
- **Data nueva**: `features/ai-assistant/data/find-conversation-for-user.data.ts`, se exporta en `data/index.ts`. Va como `*.data.ts` (Prisma solo ahí).
- **Errores**: igual que 4.1. Una conversación ajena y una inexistente dan el mismo error.

### 4.3 `getNaviStoreListAction`

- **Entrada**: ninguna. Se elimina el parámetro `userId`.
- **Pasos**: `requireAuth()` → `findUserStoresData(dbUser.id)` (`features/stores/data/find-user-stores.data.ts:15`, dueño o empleado activo, tienda no borrada) → mismo mapeo a `NaviStoreOption`.
- **Errores**: `auth.errors.notAuthenticated`.

### 4.4 `getQuotaStatusAction`

- **Entrada**: ninguna. Se eliminan `userId` y `planType`. `GetQuotaStatusParams` se borra de `ai-assistant.types.ts:273`, del import de la acción (`get-quota-status.action.ts:26`) **y del barrel `features/ai-assistant/types/index.ts:38`** (Grep: no tiene otros usos).
- **Pasos**: `requireAuth()` → `getSubscriptionByUserIdData(dbUser.id)` → `planType = subscription?.accountType ?? 'FREE'` (igual que `route.ts:140-141`, así la pantalla y el chat dan el mismo resultado) → `checkQuotaService({ userId: dbUser.id, planType })`.
- **Errores**: `auth.errors.notAuthenticated`.
- **Nota**: `planType` deja de venir del cliente: hoy un cliente podía pedir "ENTERPRISE" y ver un límite que no es el suyo (solo visual; el chat siempre lo recalcula).
- **Limpieza del hook (💡 corrige el texto anterior del spec)**: en `use-navi-chat.ts`, `planType` (`:84`), `planTypeRef` (`:96,98`) y `userIdRef` (`:95,97,113`) solo alimentaban la llamada que se elimina; tras el cambio quedan sin leer y `bun lint` marca error. `userId` **sí** se sigue usando (`:131-134` decide si se pide la cuota al montar y está en las dependencias del efecto), así que se queda como parámetro. Se quitan `planTypeRef`, `userIdRef` y el parámetro `planType` (y `UseNaviChatParams.planType`, `ai-assistant.types.ts:131`). Como el hook ya no lo recibe, `planType` también se quita de `AiAssistantPanel` (`ai-assistant-panel.tsx:63,95`, `AiAssistantPanelProps` `:242`), de `NaviChatCard` (`navi-chat-card.tsx:52,112`, `NaviChatCardProps` `:470`) y de quienes lo pasan (`private-shell.tsx:188`, `stores-grid.tsx:107`). Es la opción recomendada; la alternativa (dejar `planType` como prop ignorada) obliga a no desestructurarlo y deja un prop muerto. Decisión 10.13.

### 4.5 `sendSupportReplyAction`

- **Entrada**: `SupportReplyInput` (sin cambios).
- **Permisos**: sesión **y** `LANZATE_AGENTS.includes(dbUser.email)` (`features/layout/constants/lanzate-agents.ts:9`).
- **Orden**: `requireAuth()` → chequeo de agente → recién entonces `supportReplySchema.validate` y el envío. La validación va después para no dar pistas a quien no es agente.
- **Error sin ser agente (💡 revisión 1, hallazgo 6)**: se usa el mensaje que ya existe, `AUTH_ERROR_MESSAGES.UNAUTHORIZED` (`features/auth/constants/messages.ts:43` = `auth.errors.unauthorized`). Verificado: la clave existe en `messages/es.json:571` ("No tenés autorizacion para realizar esta accion") y en `messages/en.json:199`; el `Form` global la traduce con `translateMessageKey` (`Form.tsx:133-139,156-160`). Así **no se crea ninguna clave ni constante nueva en landing** y se cumple "sin mensajes nuevos" del requisito 4. Reemplaza la clave `landing.errors.notAgent` y el archivo de constantes que proponía la primera vuelta (decisión 10.6). Por que no `errors.store.noPermission`: no es de tienda.
- **Efectos**: mismo envío de mail "fire and forget" que hoy. El `agentName` sigue viniendo del formulario (ver 12).
- **Errores**: `auth.errors.notAuthenticated`, el mensaje de "no es agente", mensajes de Yup.

### 4.6 Comprobante de suscripción: ruta y `downloadInvoiceAction`

Regla común: **el pago tiene que ser de la suscripción del usuario de la sesión**.

- **Data** (`features/billing/data/getPaymentWithInvoice.data.ts`): la firma pasa a `getPaymentWithInvoiceData(paymentId, userId)` y la consulta a `prisma.payment.findFirst({ where: { id: paymentId, subscription: { userId } }, include: { invoice: true } })`. Si no es del usuario, devuelve `null`: es indistinguible de "no existe". Una sola consulta, sin carrera. Se actualiza el comentario de cabecera.
- **Acción**: `requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED)` → `paymentIdSchema.validate` → `getPaymentWithInvoiceData(id, dbUser.id)` → `PAYMENT_NOT_FOUND` si `null` → `INVOICE_NOT_FOUND` si no hay factura → PDF. Misma regla que la ruta.
- **Ruta**: hoy el `requireAuth()` está dentro del `try` general y un fallo de sesión termina en **500** (`route.ts:79-85`). Se separa: `requireAuth` en su propio `try`; si falla, `401 { error: 'Autenticación requerida' }` (el chat hace lo mismo en `route.ts:87-92`). Después 404 `'Pago no encontrado'` cuando la data da `null` (ya existe, `:48-53`) y 404 `'Este pago no tiene una factura asociada'` cuando no hay factura (ya existe, `:56-61`). Los dos 404 solo se alcanzan para un pago propio.
- **Otros llamadores de `getPaymentWithInvoiceData`**: solo estos dos (Grep). No hay que tocar webhooks (`handle-payment-*.service.ts` usan otras datas).
- **Estado**: hoy no hay filas `Invoice`; el cambio queda listo para cuando se creen.

### 4.7 Cuatro acciones de analítica

Para las cuatro (`getAnalyticsKpisAction`, `getAnalyticsChartAction`, `getAnalyticsTopProductsAction`, `getAnalyticsChannelBreakdownAction`):

- **Entrada**: la misma (`getAnalyticsSchema`, `features/analytics/schemas/get-analytics.schema.ts`), que ya incluye `storeId` y `branchId` opcional.
- **Permisos**: sesión + `requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_view_reports')`. Es el mismo permiso que pide la página de analítica (`analytics/page.tsx:57`) y el que usan `export-activity-log-csv.action.ts:36` y `create-store-expense.action.ts:26`. El dueño pasa siempre; un empleado necesita `can_view_reports`. Errores reales del helper (`require-store-access.service.ts:114-142`, corrige el texto anterior): extraño o tienda inexistente → `errors.store.notFound`; empleado sin permiso → `errors.store.noPermission`; **tienda cerrada** (`deletedAt`) para dueño o empleado → `errors.store.closed`; empleado con tienda deshabilitada → `errors.store.disabled`.
- **Orden**: `requireAuth()` → validar → `requireStoreAccessForAction` → data.
- **`branchId`**: las `data` de analítica ya filtran por `storeId` y `branchId` juntos (se verifica al implementar, leyendo cada `where`). Si alguna usara `branchId` sin `storeId`, se agrega el `storeId` en esa consulta (hallazgo, no se amplía el alcance).
- **Errores**: los de arriba.
- **Diferencia con la página (💡 hallazgo 5, ver decisión 10.14)**: la página (`checkStoreAccess`, `require-store-access.service.ts:61-75`) también da 404 si la tienda está cerrada (`:69`), así que en tienda cerrada helper y página coinciden (ambos niegan, incluso al dueño). La diferencia real es solo el **empleado con tienda deshabilitada**: el helper lo rechaza (`:121`) y la página lo deja leer. Hoy es inocuo (ninguna pantalla llama a estas acciones). Si se quiere el mismo criterio que la pantalla, la alternativa es `getStoreAccessContextByIdData` + chequeo de `can_view_reports` (lo que hace la página) en lugar del helper. Recomendación: usar el helper (patrón existente) y dejar escrito el motivo.

### 4.8 `getBillingHistoryAction` y `getSubscriptionStatusAction`

- **Entrada**: se conserva la firma (`subscriptionId`, y `filters` opcional en la primera), porque la página de historial la llama así (`profile/billing/(history)/page.tsx:95`).
- **Pasos** (las dos): `requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED)` → validar → `getSubscriptionByUserIdData(dbUser.id)` (`features/billing/data/getSubscriptionByUserId.data.ts:19`) → si es `null` o `subscription.id !== subscriptionId`, `throw new Error(BILLING_ERROR_MESSAGES.SUBSCRIPTION_NOT_FOUND)` → seguir como hoy.
- **Por qué comparar el id y no ignorarlo**: la página ya pasa el id de la suscripción de la sesión; comparar mantiene la firma, no cambia la página y rechaza cualquier id ajeno. `Subscription.userId` es único, así que no hay ambigüedad.
- **Errores**: `billing.errors.notAuthenticated`, `billing.errors.subscriptionNotFound`.

### 4.9 `logPlanChangeAction`

Hoy cualquiera puede insertar un registro de cambio de plan sobre cualquier suscripción, con el iniciador que quiera. Nadie la llama; los registros reales los escriben los webhooks y servicios directo por la data (`handle-subscription-preapproval-updated.service.ts:91,147`, `cancel-anonymized-subscriptions.service.ts:52`).

- **Propuesta (💡 revisión 1, hallazgo 7, decisión 10.1): borrarla.** Grep confirmado: no tiene llamadores (solo su archivo, `features/billing/actions/index.ts:6`, `billing.schema.ts` y la spec vieja de 2026-01-10). Se borra `log-plan-change.action.ts` y su línea de `actions/index.ts`. `planChangeInputSchema` (`billing.schema.ts:119`) y `PlanChangeInput` (`:149`) solo la usaban a ella (Grep): se borran también, salvo que un `export *` de barrel o un test lo pida (se verifica al implementar). `createPlanChangeLogData` **se queda**: la usan los webhooks y `cancel-anonymized-subscriptions.service.ts:52`. Menos superficie, menos código y cero tests nuevos para una acción que nadie usa; el informe 07 dice "borrar o proteger".
- **Alternativa (la propuesta de la primera vuelta)**: protegerla. `requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED)` → validar → suscripción de la sesión con el chequeo de 4.8 → `createPlanChangeLogData({ ..., initiatorType: 'OWNER', initiatorId: dbUser.id })`; la firma pierde `initiatorType` e `initiatorId` y se ajusta `planChangeInputSchema`. Aun así sería un registro que su propio dueño puede falsificar (`previousPlan`/`newPlan`).

### 4.10 `oauth-photo`

- **Entrada**: `?src=` (sin cambios), ya restringida a `OAUTH_PHOTO_ALLOWED_HOSTS` (`features/profile/constants/oauth-photo.constants.ts:1-5`).
- **Tope**: constante nueva `OAUTH_PHOTO_MAX_BYTES = 2 * 1024 * 1024` (2 MiB) en `features/profile/constants/oauth-photo.constants.ts`. Una foto de perfil de Google o Facebook pesa decenas de KB; 2 MiB deja margen amplio y corta cualquier cosa grande.
- **Cómo se aplica**: (1) si la respuesta trae `Content-Length` mayor al tope, se corta antes de leer el cuerpo; (2) se lee el cuerpo en streaming (`response.body.getReader()`) sumando bytes y se aborta al pasar el tope, porque `Content-Length` puede faltar o mentir. Si supera el tope, `413 { error: 'Image too large' }`. Sin `body`, se cae al `502` ya existente.
- **Sin sesión por defecto** (💡 rev. 2, hallazgo 4; pedir sesión es la pregunta 10.9). Corrección de la razón anterior: la ruta no la carga un visitante del perfil público; solo se llama desde el selector de avatar, tras `getCurrentUserAction()` (ver sección 2). Por eso pedir sesión **no rompería** el perfil público. Se deja sin pedir (el requisito solo pide el tope) y se pregunta. Los demás efectos (host permitido) no cambian. **Lo que cambió al implementar (etapa 7):** el `Cache-Control` pasó de `public` a `private, max-age=3600, stale-while-revalidate=86400`, porque ahora la ruta pide sesión y una caché compartida no debe servirla sin sesión; y no se creó la clase `UpstreamError` (el proyecto no usa clases).
- **De dónde sale la URL (verificado, 💡 rev. 2, hallazgo 1)**: no se guarda en nuestra base. La construyen los dos componentes del selector con `identity_data.avatar_url` de la identidad de Supabase y la pasan como `?src=` (`profile-header-visual.tsx:75-79`, `user-profile-header.tsx:85-86`). El único dato del repo sobre cómo luce es el fixture de `features/profile/__tests__/media-selector-multi-provider.test.ts:84,140`: Google `https://lh3.googleusercontent.com/a/...` y Facebook `https://graph.facebook.com/<id>/picture?type=large`. Una URL `graph.facebook.com/<id>/picture` es el endpoint de Graph, que por diseño responde con una redirección (302) a la imagen en el CDN de Meta (`scontent-*.fbcdn.net`), host que **no** está en `OAUTH_PHOTO_ALLOWED_HOSTS` (`oauth-photo.constants.ts:1-5`). Desde el código no se puede probar qué responde Meta hoy: se supone que redirige y se confirma en la prueba manual de la etapa 7 (con un caso de Facebook). `platform-lookaside.fbsbx.com` también puede redirigir. Google (`lh3.googleusercontent.com/a/...`) sirve la imagen directo.
  - **Por eso `redirect: 'manual'` plano con "3xx → 502" rompería la foto de Facebook** (hoy anda porque `fetch` sigue la redirección). No se asume que Meta no redirige.
- **💡 Endurecimientos en el mismo `GET` (rev. 1, hallazgo 8; rev. 2, hallazgo 1; decisión 10.12)**: hoy `fetch(src)` sigue redirecciones por defecto, así que el chequeo de host solo vale para la primera URL (un host permitido que redirija a otro, por ejemplo uno interno, sería seguido), y se devuelve (`route.ts:38`) el `Content-Type` que mande el origen con caché pública.
  - **Opción A (recomendada): seguir hasta 3 redirecciones a mano.** `fetch(url, { redirect: 'manual', headers: { Referer: '' } })` en un bucle de como máximo 3 saltos. En cada respuesta 301/302/303/307/308: leer `Location`, resolverlo contra la URL actual (`new URL(location, actual)`) y pasarlo por la **función única de validación** (abajo); si no pasa, `502` (el existente) sin hacer esa petición. Más de 3 saltos o sin `Location`, `502`. El tope de bytes y el tipo de contenido se aplican a la respuesta final.
  - **Una sola función de validación de URL** (💡 rev. 3, hallazgo 1), p. ej. `isAllowedOauthPhotoUrl(url, { allowRedirectHosts })` en `oauth-photo.constants.ts` o un helper al lado, aplicada al `src` inicial **y** a cada salto, para que no haya dos versiones del chequeo. Exige: `protocol === 'https:'`, `port === ''` (sin puerto explícito), `username === ''` y `password === ''` (sin credenciales en la URL) y compara `url.hostname` (nunca `host`, que incluye el puerto). El `src` inicial acepta solo `OAUTH_PHOTO_ALLOWED_HOSTS`; los saltos aceptan además `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES`.
  - **Tiempo máximo y liberación de conexiones** (💡 rev. 3, hallazgo 2): cada `fetch` lleva `signal: AbortSignal.timeout(OAUTH_PHOTO_FETCH_TIMEOUT_MS)` (constante nueva, 5000 ms propuestos; vale por salto). En una 3xx intermedia y en las respuestas 413 y 415 se llama `response.body?.cancel()` antes de devolver o de seguir, para no dejar conexiones colgadas. Un timeout o error de red cae al `502` existente.
  - **Hosts de destino permitidos solo como redirección** (constante nueva `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES` en `oauth-photo.constants.ts`, se comparan con `host === s || host.endsWith('.' + s)`, nunca con `includes`):
    - `fbcdn.net`: el CDN de imágenes de Meta (`scontent-*.fbcdn.net`), adonde apunta la redirección de `graph.facebook.com/<id>/picture`. Sin este sufijo la foto de Facebook se rompe.
    - `fbsbx.com`: por si `graph.facebook.com` o `platform-lookaside.fbsbx.com` redirigen a otro host de ese dominio (`platform-lookaside.fbsbx.com` ya está permitido como origen directo). Se incluye solo si la prueba manual lo muestra; si no hace falta, se saca.
    - `googleusercontent.com`: Google puede entregar fotos desde otro `lh*.googleusercontent.com` además de `lh3`; hoy la lista solo permite `lh3`. Se incluye solo si la prueba manual lo muestra; si no hace falta, se saca.
    - Se mantiene el principio de menor privilegio: la lista parte de `fbcdn.net` y suma los otros dos únicamente si la prueba manual (Google y Facebook) los necesita; cada alta se justifica por escrito en el PR. (💡 rev. 3, hallazgo 4) Si la prueba manual pide uno de los dos, **se prefiere el host exacto observado** (por ejemplo `lh4.googleusercontent.com`) antes que el sufijo completo; el sufijo solo si se observan varios hosts del mismo dominio. La función de validación acepta hosts exactos y sufijos en la misma lista. Una redirección **a un host de origen** (`OAUTH_PHOTO_ALLOWED_HOSTS`) también vale.
  - **Opción B**: `redirect: 'follow'` como hoy (la foto de Facebook sigue andando) y anotar «`oauth-photo` sigue redirecciones sin revalidar el host» como pendiente en `legal/06` y en el cierre. Queda el riesgo de que un host permitido redirija a otro no permitido; en la práctica los tres hosts son de Google y Meta y no aceptan redirecciones abiertas, pero la protección dependería de ellos.
  - **Recomendación: A.** Es la salida más segura que además mantiene la foto de Facebook; cuesta un bucle corto y una constante. Si en la prueba manual no hay cuenta con Facebook conectado para confirmar, se implementa A igual (permite `fbcdn.net` desde el principio) y se anota que la rama de Facebook quedó sin probar.
  - **Tipos permitidos** (💡 rev. 3, hallazgo 3): lista corta `OAUTH_PHOTO_ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']` (se compara el tipo sin parámetros, en minúsculas). Cualquier otro valor, incluido `image/svg+xml` (puede llevar scripts), o su ausencia, da `415 { error: 'Unsupported media type' }`. Se quita el `?? 'image/jpeg'` como respaldo para no servir como imagen algo que el origen no declaró. La respuesta 200 suma `X-Content-Type-Options: nosniff`.
  - Si Arturo prefiere dejar los endurecimientos afuera, se anota como pendiente en `legal/06` y en el cierre.

### 4.11 Quitar `"use server"` de 3 `data` de suscripciones (💡 revisión 1, hallazgo 1, decisión 10.11)

- **Qué**: `features/subscriptions/data/upsert-ai-usage.data.ts:1` (`incrementAiUsageData`), `get-ai-usage.data.ts:1` (`getAiUsageData`) y `getUserSubscription.data.ts:1` (`getUserSubscriptionData`) empiezan con `"use server"`; cada export es un endpoint POST invocable con cualquier `userId`. No necesitan sesión (los llaman servicios del servidor con el `userId` ya validado): se les **quita la directiva**.
- **Quiénes las importan (Grep, `incrementAiUsageData|getAiUsageData|getUserSubscriptionData`)**, todos código de servidor, ninguno con `"use client"`:
  - `incrementAiUsageData`: `features/subscriptions/services/charge-ai-usage.service.ts:7`; test `__tests__/features/subscriptions/ai-usage.dbtest.ts:4`.
  - `getAiUsageData` (la de subscriptions): `subscriptions/services/check-ai-quota.service.ts:9`, `subscriptions/actions/get-ai-quota-status.action.ts:9`. (La `getAiUsageData` de `features/ai-assistant/data/get-ai-usage.data.ts` es otro archivo, sin directiva: no se toca.)
  - `getUserSubscriptionData`: `dashboard/actions/get-dashboard-data.action.ts:11`, `employees/services/invitation.service.ts:24`, `layout/components/private-shell.tsx:35` (componente de servidor, sin `"use client"`), `marketplace/services/resolve-seller-checkout-credentials.service.ts:20`, `product-import/services/get-product-import-context.service.ts:6`, `products/services/{ai-create-product,create-product,scan-product,update-product}.service.ts`, `subscriptions/actions/get-ai-quota-status.action.ts:10`; el test `__tests__/features/layout/private-shell.test.tsx:105` solo mockea el barrel.
- **Riesgo**: sin directiva, si algún día un componente de cliente las importara (directo o a través de un barrel), se rompería el build (arrastraría Prisma), lo cual es lo deseable, pero un build que hoy funciona no debe pasar a fallar por esta rama.
- **Cadena transitiva (💡 rev. 2, hallazgo 3)**: el chequeo no es solo sobre importadores directos. Ya se verificó (revisión 2) que hoy ningún archivo con `"use client"` importa los 9 módulos de servidor de la lista ni los barrels `features/products/services/index.ts` y `features/marketplace/services/index.ts`; `private-shell.tsx` solo lo importa `app/[locale]/(private)/layout.tsx`. Al implementar se repite: Grep de `"use client"` que importe, directa o transitivamente (por los barrels), cualquiera de los 9 módulos o de los dos barrels. Como este error aparece al **empaquetar** y no al chequear tipos, la confirmación exige `bunx tsc --noEmit` **más** `bun run build` o, como mínimo, cargar `/products` (y `/dashboard`) en local; `tsc` solo no alcanza.
- **Etapa propia (💡 rev. 2, hallazgo 2)**: no es de Navi y toca módulos que usan dashboard, empleados, productos y marketplace, así que va en la **etapa 3**, separada de las acciones de Navi (etapa 2): si algo falla en `/products`, no queda enredado con el cambio de Navi.
- **Sin cambios de firma ni de comportamiento**. Los 11 archivos restantes de A-07-39 siguen fuera (sección 12).
- **Zona ajena**: toca `features/subscriptions/data/*` (compartida) y no toca `features/sales`.

## 5. Cambios en código existente

Todos los caminos que escriben pagos, reembolsos y órdenes quedan **sin tocar**: este trabajo no modifica `features/sales`, `features/storefront` ni ningún servicio de ventas. Los únicos "pagos" que toca son lecturas de `Payment` de suscripciones y una escritura de `PlanChangeLog`.

| Archivo | Qué cambia | Por qué |
|---|---|---|
| `features/ai-assistant/actions/list-conversations.action.ts` | `requireAuth`, `getNaviStoreAccessData`, esquema Yup, pasa `userId` | 4.1 |
| `features/ai-assistant/data/list-conversations-for-store.data.ts` | recibe `userId` y lo usa en el `where` | H-C-04 |
| `features/ai-assistant/types/ai-assistant.types.ts` | etapa 1: `ListConversationsForStoreParams` suma `userId`. Etapa 2 (se mergea después de la 1: ambas editan este archivo y `data/index.ts`): se borra `GetQuotaStatusParams` (`:273`) y, si se acepta 10.13, `planType` de `UseNaviChatParams` (`:131`), `AiAssistantPanelProps` (`:242`) y `NaviChatCardProps` (`:470`) | 4.1, 4.4 |
| `features/ai-assistant/types/index.ts:38` | se quita `GetQuotaStatusParams` del barrel (hallazgo 4) | 4.4 |
| `features/ai-assistant/schemas/list-conversations.schema.ts` y `load-conversation-history.schema.ts` (nuevos) | Yup de entrada | 4.1, 4.2 |
| `features/ai-assistant/actions/load-conversation-history.action.ts` | sesión + dueño de la conversación + acceso a la tienda | 4.2 |
| `features/ai-assistant/data/find-conversation-for-user.data.ts` (nuevo) y `data/index.ts` | busca la conversación por `id` y `userId` | 4.2 |
| `features/ai-assistant/actions/get-navi-store-list.action.ts` | sin parámetro; sesión | 4.3 |
| `features/ai-assistant/actions/get-quota-status.action.ts` | sin parámetros; sesión y plan de la suscripción | 4.4 |
| `features/ai-assistant/hooks/use-navi-chat.ts:81-98,112-115` | llama `getQuotaStatusAction()` sin argumentos. Se quitan `planTypeRef`, `userIdRef` y el parámetro `planType` (quedarían sin leer y `bun lint` falla). `userId` se queda (se usa en `:131-134`) | firma nueva; corrige el texto de la primera vuelta |
| `features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel.tsx:63,95`, `components/lanzatito-chat-card/navi-chat-card.tsx:52,112`, `features/layout/components/private-shell.tsx:188`, `features/stores/components/stores-grid.tsx:107` | dejan de recibir y de pasar `planType` (💡 decisión 10.13) | el hook ya no lo usa |
| `features/ai-assistant/hooks/use-navi-stores.ts:19` y `components/lanzatito-chat-card/navi-chat-card.tsx:68` | llaman `getNaviStoreListAction()` sin argumento. `userId` se queda en las dependencias del efecto para que se vuelva a pedir al cambiar de persona | firma nueva |
| `.../panel-views/conversation-list-view.tsx:88-92` y `conversation-read-view.tsx:42-46` | cuando `result.hasError`, muestran un texto fijo traducido en vez de `result.message` (que ahora puede ser una clave como `errors.store.notFound`, hoy se pintaría tal cual en `Text`) | 6 |
| `features/landing/actions/send-support-reply.action.ts` | sesión + lista de agentes | 4.5 |
| `features/landing/actions/send-support-reply.action.ts` (mismo archivo) | el error de "no es agente" es `AUTH_ERROR_MESSAGES.UNAUTHORIZED` (ya existe): **no hay constante nueva ni clave nueva en landing** (💡 hallazgo 6) | 4.5 |
| `features/subscriptions/data/{upsert-ai-usage,get-ai-usage,getUserSubscription}.data.ts` | se quita `"use server"` de la primera línea (💡 hallazgo 1) | 4.11 |
| `app/api/billing/invoice/[paymentId]/route.ts` | `requireAuth` en su propio `try` (401), pasa `dbUser.id` a la data | 4.6 |
| `features/billing/data/getPaymentWithInvoice.data.ts` | `userId` obligatorio, `findFirst` con `subscription: { userId }` | 4.6 |
| `features/billing/actions/download-invoice.action.ts` | sesión y dueño | 4.6 |
| `features/billing/actions/get-billing-history.action.ts`, `get-subscription-status.action.ts` | sesión y suscripción propia | 4.8 |
| `features/billing/actions/log-plan-change.action.ts`, su línea en `features/billing/actions/index.ts:6`, y `planChangeInputSchema`/`PlanChangeInput` en `features/billing/schemas/billing.schema.ts:119,149` | 💡 se borran (sin llamadores). Si se decide proteger: sesión, suscripción propia, iniciador desde la sesión | 4.9 |
| `features/analytics/actions/get-analytics-*.action.ts` (4) | sesión + `requireStoreAccessForAction(..., 'can_view_reports')` | 4.7 |
| `app/api/oauth-photo/route.ts` y `features/profile/constants/oauth-photo.constants.ts` | tope de bytes y 413; 💡 redirecciones a mano (hasta 3, host de cada `Location` validado; constante nueva de sufijos de destino) y solo `image/*` (415) | 4.10 |
| `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` | una fila en el Registro y marcar en la sección 16 L-07-01, L-07-02, L-07-05, L-07-19 y L-07-20 (parte) como hechas | pedido en los requisitos; es seguridad y acceso a datos |

**Tests existentes que hay que adaptar** (porque la acción ahora pide sesión):

- `__tests__/features/landing/send-support-reply-action.test.ts` (`:26-76`) y `__tests__/features/landing/contact-support-integration.test.ts` (`:32`, `:155`): solo mockean `resend`. Hay que mockear `@/features/auth/utils` (`requireAuth`) y que el mail esté en `LANZATE_AGENTS`. Son `*.test.ts`, no `*.integration.test.ts`.
- `__tests__/features/billing/server-actions.dbtest.ts` (`:160-340`): llama `getBillingHistoryAction`, `getSubscriptionStatusAction` y `downloadInvoiceAction` sin sesión. Hay que mockear `requireAuth` con el usuario de prueba, como hace `__tests__/features/stores/branch-payment-methods-read-ownership.test.ts:27-29`. Lo corre el implementador/tester con `test:db`, nunca con el filtro `billing` a ciegas.
- `__tests__/features/ai-assistant/navi-offline-rejections.test.tsx:16-17`: los mocks de `getQuotaStatusAction` y `getNaviStoreListAction` aceptan argumentos opcionales; siguen compilando y pasando. Se revisa que ninguna aserción mire los argumentos. Si se acepta 10.13, hay que sacar `planType` de `:54` y `:129` (si no, error de tipos por propiedad sobrante).
- `__tests__/features/ai-assistant/panel.test.tsx:118`: mock de `getQuotaStatusAction` sin argumentos. Con 10.13 hay que sacar `planType: 'FREE'` de `defaultProps` (`:144`).
- `__tests__/features/layout/private-shell.test.tsx:105`: mockea el barrel `@/features/subscriptions/data`; no cambia con 4.11.
- `features/analytics/__tests__/actions.test.ts`: solo simula la derivación de fechas; no llama a las acciones. Sin cambios.
- `__tests__/features/ai-assistant/data.dbtest.ts:118-170`: usa `getConversationMessagesData`, que no cambia.

## 6. Interfaz

No hay pantallas nuevas. Un solo cambio visible:

- **Historial y lectura de conversación de Navi** (`conversation-list-view.tsx`, `conversation-read-view.tsx`): hoy, ante `hasError`, muestran `result.message` tal cual con `Text size="caption" tone="destructive"`. Con esta rama el mensaje puede ser una clave (`errors.store.notFound`). Se reemplaza por un texto fijo traducido con `useTranslations('aiAssistant')`, como ya hacen `conversation-full-view.tsx:19` y `quota-exhausted-view.tsx:19`. Texto nuevo (es/en, al lado de las claves hermanas de `aiAssistant`): `history.loadError` ("No se pudo cargar. Probá de nuevo más tarde." / "Couldn't load. Please try again later."). Se mantienen los estados de cargando (Spinner) y vacío tal como están.
- Sin atajos de teclado nuevos. Sin componentes globales nuevos (los dos que ya se usan son `Text`, `Spinner`, `Button` globales; `agent-os/refactor-log.md` no exige cambios).
- La página `/reply` y el formulario `SupportReplyForm` no cambian. Si una persona no agente llegara a enviarlo (por POST), el `Form` global muestra el mensaje traducido (`Form.tsx:91,137`): el mensaje es `auth.errors.unauthorized`, que ya existe en ambos idiomas: no hay clave nueva (💡 hallazgo 6).
- Los tests de vistas (error de acción → texto fijo `history.loadError`) se escriben con `__tests__/helpers/render-with-intl.tsx`. **No** se copia el patrón de `__tests__/features/ai-assistant/panel.test.tsx:74`, que mockea `next-intl` (lo prohíbe `AGENTS.md`).

## 7. Permisos

| Acción o pantalla | Qué pide |
|---|---|
| `listConversationsAction` | Sesión + acceso a la tienda (dueño o empleado activo); solo sus conversaciones |
| `loadConversationHistoryAction` | Sesión + conversación propia + acceso vigente a su tienda |
| `getNaviStoreListAction`, `getQuotaStatusAction` | Sesión; datos de la propia persona |
| `sendSupportReplyAction` | Sesión + mail en `LANZATE_AGENTS` |
| `/api/billing/invoice/[paymentId]`, `downloadInvoiceAction` | Sesión + pago de la propia suscripción |
| 4 acciones de analítica | Sesión + `can_view_reports` (el dueño siempre) |
| `getBillingHistoryAction`, `getSubscriptionStatusAction` (y `logPlanChangeAction` solo si se la protege en vez de borrarla) | Sesión + suscripción propia |
| `incrementAiUsageData`, `getAiUsageData`, `getUserSubscriptionData` | Ya no son endpoints: sin directiva, solo las llama código de servidor |
| `/api/oauth-photo` | Hoy sin sesión (💡 pedirla es la pregunta 10.9); host permitido, redirecciones validadas, solo `image/*` y tope |

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Sin conexión al abrir Navi | Igual que hoy: `use-navi-chat.ts:119-121`, `use-navi-stores.ts:30-32` y `navi-chat-card.tsx:89-92` ya capturan el rechazo; las firmas nuevas no cambian eso | Tests `navi-offline-rejections.test.tsx` siguen pasando |
| Sesión vencida con el panel de Navi abierto | La acción devuelve `hasError` con `auth.errors.notAuthenticated`; la cuota y la lista quedan como estaban (los hooks ya ignoran `hasError`); el historial muestra el texto fijo de error | Hooks y vistas |
| Empleado dado de baja con el panel abierto | Lista: error. Conversación vieja: error. El chat ya devuelve 403 | 4.1, 4.2 |
| Tienda cerrada después de abrir el panel | `getNaviStoreAccessData` filtra `deletedAt`; error en lista y conversación | 4.1, 4.2 |
| Conversaciones viejas de otro miembro de la misma tienda | Dejan de aparecer para el dueño y los demás. Se pierde esa vista (decisión 10.2) | 4.1 |
| Conversaciones de un empleado que ya no está | Siguen en base; nadie con otra sesión las ve | 4.1 |
| Pasar el `conversationId` de otra persona de la misma tienda | `findConversationForUserData` da `null`: `errors.store.notFound` | 4.2 |
| Cliente manda otro `userId` o `planType` | Ya no hay parámetros; la sesión manda | 4.3, 4.4 |
| Dos pestañas, cambio de cuenta en una | La sesión es la de la cookie vigente; la pestaña vieja ve datos de la nueva cuenta hasta recargar (comportamiento de todas las acciones del proyecto) | `requireAuth` |
| Mail de soporte desde una cuenta cuyo mail cambió | Se compara el mail de la base (`dbUser.email`), igual que la página y legales | 4.5 |
| Mismo mail con mayúsculas distintas | `LANZATE_AGENTS.includes(dbUser.email)` es exacto, como en la página y en legales; no se normaliza en esta rama (L-07-21 queda aparte) | 4.5 |
| Comprobante de un pago ajeno o inexistente | Ruta 404 `Pago no encontrado`; acción `billing.errors.paymentNotFound`; misma respuesta | 4.6 |
| Comprobante sin sesión | Ruta 401 (hoy 500); acción `billing.errors.notAuthenticated` | 4.6 |
| Usuario FREE (sin suscripción) llama facturación | `getBillingHistoryAction` y `getSubscriptionStatusAction` dan `subscriptionNotFound`; la página de historial ya no llama a la acción sin suscripción (`page.tsx:62-72`) | 4.8 |
| Foto de perfil enorme o sin `Content-Length` | 413 al pasar el tope, aun con streaming; la imagen no se muestra y el avatar cae al estado sin foto de los componentes | 4.10 |
| Foto de OAuth normal (decenas de KB) | Igual que hoy | 4.10 |
| `src` de un host permitido que redirige a un host permitido o a `fbcdn.net` (foto de Facebook) (💡) | Se sigue a mano, hasta 3 saltos, la imagen se sirve igual | 4.10 |
| `src` que redirige a un host no permitido, a `http:`, sin `Location` o a más de 3 saltos (💡) | `502`; no se hace la petición al destino | 4.10 |
| Origen que responde algo que no es `image/*` o sin `Content-Type` (💡) | 415; no se sirve con caché pública | 4.10 |
| Empleado con tienda deshabilitada llama analítica | Rechazado (`errors.store.disabled`); la página sí deja entrar. Diferencia sin impacto (sin llamadores), decisión 10.14 | 4.7 |
| Tienda cerrada llama analítica (dueño o empleado) | `errors.store.closed`; la página también da 404 | 4.7 |
| Alguien llama por POST a `incrementAiUsageData` y compañía (💡) | Ya no existe como endpoint (sin `"use server"`) | 4.11 |
| Dos llamadas simultáneas a las lecturas | Sin estado compartido ni escritura: no hay carrera | n/a |

## 9. Tests

Siempre `bun run test <filtro>` con filtro de archivo y revisando antes qué archivos agarra (regla de `feature-pipeline.md`); nunca la suite completa ni `*.integration.test.ts`. Unitarios con `mock.module` de `@/features/auth/utils` y de las `data`; sin base. Mockear barrels con `__tests__/helpers/mock-barrel-exports.ts` cuando haga falta.

Cada acción lleva el trío pedido: **sin sesión → error; con sesión de otra tienda u otro usuario → error; con sesión y acceso → datos**.

**Tests de consulta obligatorios (💡 hallazgo 2)**: los filtros que cierran H-C-04 y el comprobante no pueden probarse solo con la `data` mockeada: si alguien borra el `userId` del `where`, todo seguiría en verde. En las etapas 1 y 5 hay un test unitario (`*.test.ts`, no toca base) con `@/lib/prisma` mockeado (`mock.module`) que **mira el `where` recibido** por cada consulta. El `*.dbtest.ts` queda como extra, no como sustituto.

- **Etapa 1 (Navi: conversaciones)**:
  - `__tests__/features/ai-assistant/navi-conversations-auth.test.ts` (nuevo): las 2 acciones sin sesión (`requireAuth` rechaza) → `hasError` y la `data` no se llama; `listConversationsAction` con tienda sin acceso (`getNaviStoreAccessData` → `null`) → error, con acceso → la data se llama con el `userId` de la sesión (no uno del cliente); `loadConversationHistoryAction` con conversación de otro usuario (data → `null`) → error, propia de tienda sin acceso → error, propia con acceso → mensajes.
  - **`__tests__/features/ai-assistant/conversation-data-where.test.ts` (nuevo, obligatorio)**: con `prisma` mockeado, `listConversationsForStore({ storeId, userId })` llama a `aiConversation.findMany` con `where` que contiene **`storeId` y `userId`**; `findConversationForUserData(id, userId)` llama a `aiConversation.findFirst` con `where: { id, userId }`.
  - Vistas (con `render-with-intl`, sin mockear `next-intl`): error de acción → texto fijo `history.loadError`; sigue andando `panel.test.tsx`.
  - `*.dbtest.ts` opcional: dos usuarios en la misma tienda, cada uno ve solo lo suyo (`test:db`).
- **Etapa 2 (Navi: tiendas y cuota)**:
  - `__tests__/features/ai-assistant/navi-store-quota-auth.test.ts` (nuevo): `getNaviStoreListAction` sin sesión → error y sin consulta, y usa el `dbUser.id` de la sesión aunque se le pasen argumentos; `getQuotaStatusAction` sin sesión → error, toma el plan de la suscripción de la sesión (FREE si no hay) y no del argumento.
  - Siguen pasando (adaptados si 10.13): `navi-offline-rejections.test.tsx`, `panel.test.tsx`, `private-shell.test.tsx`.
- **Etapa 3 (`"use server"` de las 3 `data` de suscripciones; 💡 rev. 2, hallazgo 2)**:
  - `__tests__/features/subscriptions/data-no-use-server.test.ts` (nuevo): lee el texto de los 3 archivos y comprueba que ninguno empieza con `"use server"`/`'use server'` (rev. 1, hallazgo 1).
  - Confirmación fuera del test unitario (no se puede cubrir con él): `bunx tsc --noEmit` **más** `bun run build` o carga de `/products` y `/dashboard` (4.11).
  - Siguen pasando: `private-shell.test.tsx` y los tests de `subscriptions` y `products` que ya existen (revisar qué agarra el filtro).
- **Etapa 4 (mail de soporte)** — adaptar los dos tests de landing y sumar: sin sesión → error y `mockSend` no se llama; sesión con mail que no está en `LANZATE_AGENTS` → error `auth.errors.unauthorized` y sin envío; agente → envía al destinatario (el caso que ya existe).
- **Etapa 5 (comprobantes)**:
  - `__tests__/features/billing/invoice-access.test.ts` (nuevo): acción y ruta con sesión inexistente, con pago de otra suscripción (data → `null` → `paymentNotFound` / 404, igual que "no existe"), con pago propio sin factura, con pago propio con factura (PDF mockeado). La ruta se prueba importando `GET`.
  - **`__tests__/features/billing/payment-with-invoice-where.test.ts` (nuevo, obligatorio)**: con `prisma` mockeado, `getPaymentWithInvoiceData(paymentId, userId)` llama a `payment.findFirst` con `where: { id: paymentId, subscription: { userId } }`.
  - Se adapta `server-actions.dbtest.ts` y se suma un caso de pago ajeno.
- **Etapa 6 (analítica y facturación)** — `features/analytics/__tests__/actions-auth.test.ts` y `__tests__/features/billing/actions-auth.test.ts` (nuevos): las 4 de analítica (sin sesión; empleado sin `can_view_reports`; tienda ajena; dueño y empleado con permiso → datos) y las 2 de facturación (sin sesión; suscripción ajena; propia). Si se borra `logPlanChangeAction` no lleva test: se comprueba con Grep que no quedan referencias. Si se la protege: el iniciador guardado es `OWNER` con el `id` de la sesión aunque el cliente mande otro.
- **Etapa 7 (`oauth-photo`)** — `__tests__/app/api/oauth-photo-route.test.ts` (nuevo): `fetch` mockeado; con `Content-Length` sobre el tope → 413 sin leer el cuerpo; sin `Content-Length` y cuerpo mayor al tope → 413; imagen chica `image/*` → 200 con los mismos encabezados; 💡 `fetch` llamado con `redirect: 'manual'` y con `signal`; 💡 `src` inicial con puerto (`https://lh3.googleusercontent.com:8443/...`) o con usuario/contraseña → 403 y sin petición (misma función que los saltos); 💡 `body.cancel()` llamado en una 3xx intermedia y en 413 y 415; 💡 `Content-Type: image/svg+xml` → 415, y una imagen válida responde con `X-Content-Type-Options: nosniff`; 💡 `graph.facebook.com/<id>/picture` que responde 302 con `Location` a `https://scontent-xxx.xx.fbcdn.net/...` → se hace la segunda petición y se sirve la imagen (200); 💡 302 a un host no permitido (por ejemplo `evil.example` o `169.254.169.254`), a `http:`, o a un dominio que solo *contiene* el sufijo (`fbcdn.net.evil.example`) → 502 y **sin** segunda petición; 💡 más de 3 redirecciones en cadena → 502; 💡 `Content-Type` no imagen o ausente → 415; host no permitido en `src` → 403 (ya existe).
- **Etapa 8 (cierre de documentos)**: sin código ni tests; solo Grep final de que no quedan acciones sin `requireAuth`.
- **Tienen que seguir pasando**: `__tests__/features/ai-assistant/*.test.ts(x)` (`panel`, `navi-offline-rejections`, `route-handler`, `ai-tools.service`), `features/analytics/__tests__/*`, `__tests__/features/landing/*`, `__tests__/features/billing/pdf-generation.test.ts` y `components/`, `__tests__/features/billing/pages/`.

## 10. Decisiones técnicas

Los 💡 se confirman en el punto de control (ninguno está marcado ✅ todavía; los de la revisión 1 se señalan «rev. 1»). Los ✅ son decisiones técnicas tomadas del plan.

1. 💡 **`logPlanChangeAction` (rev. 1, hallazgo 7). ❓ para el usuario.** Opciones: **A) borrarla** con su línea de `actions/index.ts:6` y `planChangeInputSchema`/`PlanChangeInput` (sin llamadores; menos código y cero tests); **B) protegerla** (sesión, suscripción propia, iniciador `OWNER`/sesión; cuatro cambios y tests, para una acción que nadie usa). Recomendación: **A**. Cambia respecto de la primera vuelta, que proponía B.
2. 💡 **Navi: cada persona ve solo las suyas, también el dueño** (por defecto del requisito 3). Se pierde que el dueño vea las conversaciones de sus empleados; hoy ninguna pantalla lo ofrece de forma explícita (la lista es la misma para todos por accidente de la consulta). Confirmar.
3. 💡 **Tope de `oauth-photo`: 2 MiB**, aplicado con `Content-Length` y lectura en streaming; responde 413. Confirmar el valor.
4. ✅ **Helpers**: Navi usa `requireAuth` + `getNaviStoreAccessData` (los del chat); analítica usa `requireAuth` + `requireStoreAccessForAction(..., 'can_view_reports')` (los de `export-activity-log-csv`, `create-store-expense`); facturación usa `requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED)` + la suscripción de la sesión por `getSubscriptionByUserIdData`. Razón: no inventar patrones nuevos.
5. ✅ **Quitar los parámetros `userId`/`planType` de las dos acciones de Navi** en vez de ignorarlos o compararlos. Razón: es más claro, el requisito lo permite, y no hay otros llamadores (Grep). Costo: tres llamadores adaptados.
6. 💡 **Mensaje de "no es agente" (rev. 1, hallazgo 6). ❓ para el usuario.** Opciones: **A) `auth.errors.unauthorized`** (ya existe en es/en y el `Form` la traduce; sin clave ni archivo nuevos); B) clave nueva `landing.errors.notAgent` (la primera vuelta); C) el literal en español de `publish-legal-content.action.ts:21`. Recomendación: **A** (cumple "sin mensajes nuevos" del requisito 4).
7. ✅ **El dueño del pago se filtra en la consulta** (`findFirst` con `subscription: { userId }`) y no con una comparación posterior: así "no es tuyo" y "no existe" son literalmente el mismo `null`.
8. ✅ **`getConversationMessagesData` no se modifica**: la usa el chat con una conversación que el servidor ya validó. El dueño se comprueba en una data nueva antes de llamarla.
9. 💡 **`oauth-photo`: ¿pedir sesión? (rev. 2, hallazgo 4). ❓ para Arturo.** Corrección: la razón anterior («lo carga el perfil público de un visitante») era falsa; la ruta solo se llama desde el selector de avatar, después de `getCurrentUserAction()` (`profile-header-visual.tsx:66-79`, `user-profile-header.tsx:76-86`), o sea la usa la persona logueada. Opciones: **A) pedir sesión** (`requireAuth`, 401 sin sesión; una línea más y un caso de test; no rompe ninguna pantalla y evita que cualquiera use el servidor como proxy de imágenes de esos tres hosts); **B) dejarla sin sesión** (como hoy; solo tope y endurecimientos). Recomendación: **A**, por ser más barata que el tope y cerrar el uso anónimo; no se implementa hasta que Arturo responda (el requisito solo pide el tope). Si se acepta A, la etapa 7 suma un `401` y el criterio «sin sesión → 401».
10. ✅ **No se agrega límite de consultas** (rama aparte, requisitos sección 3).
11. 💡 **Quitar `"use server"` de las 3 `data` de `features/subscriptions/data` (rev. 1, hallazgo 1). ❓ para el usuario.** Opciones: **A) sí, en su propia etapa 3** (rev. 2; una línea por archivo y un test; `incrementAiUsageData` escribe en la cuota de Navi de cualquiera, justo lo que esta rama protege); B) no, rama aparte con los otros 11 de A-07-39 y dejarlo anotado en `legal/06` y el cierre. Recomendación: **A**. Importadores verificados con Grep en 4.11: todos de servidor.
12. 💡 **`oauth-photo`: redirecciones y tipo de contenido (rev. 1, hallazgo 8; reescrita en rev. 2, hallazgo 1). ❓ para el usuario.** Se verificó en el código que la URL de Facebook es `https://graph.facebook.com/<id>/picture?type=large` (`media-selector-multi-provider.test.ts:84,140`, viene de `identity_data.avatar_url` de Supabase) y que ese endpoint redirige al CDN de Meta (`*.fbcdn.net`), que no está en la lista permitida; por eso `redirect: 'manual'` con «3xx → 502» **rompería la foto de Facebook** y se descartó. Opciones: **A) seguir hasta 3 redirecciones a mano**, validando el `src` y cada `Location` con una sola función (https, sin puerto ni credenciales, `hostname` en `OAUTH_PHOTO_ALLOWED_HOSTS` o sufijo `fbcdn.net` de `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES`; `fbsbx.com` y `googleusercontent.com` solo si la prueba manual los necesita, preferiendo el host exacto observado, cada uno justificado en 4.10), `AbortSignal.timeout` y `body.cancel()` donde corresponde, lista corta de tipos de imagen (SVG → 415) con `nosniff`, y el tope; **B) dejar `redirect: 'follow'`** (como hoy), solo con tope y `image/*`, y anotar «sigue redirecciones sin revalidar» como pendiente en `legal/06` y el cierre. Recomendación: **A** (la más segura sin perder la foto de Facebook). Si el implementador no tiene cuenta con Facebook para confirmar, igual implementa A con `fbcdn.net` y lo deja anotado. No lo decide el implementador.
13. 💡 **`planType` del hook y los padres (rev. 1, hallazgo 4). ❓ para el usuario.** Opciones: **A) quitarlo** de `useNaviChat`, `AiAssistantPanel`, `NaviChatCard`, sus tipos y los dos que lo pasan (`private-shell.tsx:188`, `stores-grid.tsx:107`), y adaptar 3 líneas de tests; B) dejarlo como prop que se ignora (sin desestructurarlo; prop muerto). Recomendación: **A**. Toca `stores-grid.tsx` y `private-shell.tsx`: avisar a Horacio.
14. 💡 **Analítica: criterio de acceso (rev. 1, hallazgo 5). ❓ para el usuario.** Opciones: **A) `requireStoreAccessForAction`** (patrón existente; rechaza al empleado con tienda deshabilitada, que la página sí deja leer; hoy inocuo por no haber llamadores); B) `getStoreAccessContextByIdData` + chequeo de `can_view_reports`, idéntico al de la página. Recomendación: **A** y dejar escrito el motivo (spec 4.7).

## 11. Coordinación con la hoja de ruta

Ítems de `agent-os/audits/launch-roadmap-2026-11.md`:

- **R-11, R-12, R-15 y R-16** (POS, últimas órdenes, sucursal, Link de pago, caja): **no se tocan**. Ningún archivo de `features/sales`, `features/cash-registers` ni `features/marketplace` cambia. R-15 (Link de pago) comparte con este trabajo solo la idea de "comprobante", sin código común.
- **R-19** (auditoría de cierre: "permisos que se ven en la pantalla"): este trabajo la cumple en parte para acciones; no cambia pantallas.
- **R-14** (eliminar cuenta): no choca. `AiConversation` y `Subscription` se borran en cascada (`onDelete: Cascade`), sin cambios.
- **Zonas ajenas / compartidas que se modifican** (**avisar a Horacio antes**). Según `feature-pipeline.md` §4, zona compartida es "todo lo que no sea POS ni tienda pública": **lo que no figure en esta lista tampoco es seguro de no avisar**; la lista es lo que se mueve hoy (💡 completada en la revisión 1):
  - **Analítica**: `features/analytics/actions/get-analytics-{kpis,chart,top-products,channel-breakdown}.action.ts` (4 archivos).
  - **Facturación y suscripciones** (toca pagos de la suscripción): `features/billing/actions/{download-invoice,get-billing-history,get-subscription-status}.action.ts`, `log-plan-change.action.ts` (se borra, o se protege) y su línea en `features/billing/actions/index.ts`, `features/billing/data/getPaymentWithInvoice.data.ts`, `features/billing/schemas/billing.schema.ts`, `app/api/billing/invoice/[paymentId]/route.ts`.
  - **Suscripciones (datas)**: `features/subscriptions/data/{upsert-ai-usage,get-ai-usage,getUserSubscription}.data.ts` (etapa 3, solo quitar `"use server"`). Las importan dashboard, empleados, marketplace, importación de productos y productos, que **no se editan**.
  - **Asistente Navi**: `features/ai-assistant/` (acciones, datas, esquemas, hooks, componentes, tipos), etapas 1 y 2.
  - **Tiendas, layout y empleados**: `features/stores/components/stores-grid.tsx` y `features/layout/components/private-shell.tsx` (solo dejar de pasar `planType`, si se acepta 10.13). Se **lee** `features/stores/data/find-user-stores.data.ts` (lo llama `getNaviStoreListAction`), sin modificarlo.
  - **Landing**: `features/landing/actions/send-support-reply.action.ts` (etapa 4).
  - **Perfil**: `app/api/oauth-photo/route.ts` y `features/profile/constants/oauth-photo.constants.ts` (etapa 7); el perfil público (`features/profile`, `features/user-profile`) lo consume, sin cambios.
  - **Permisos de empleados** (se **leen**, no se modifican): `features/stores/services/require-store-access.service.ts` y `features/employees/types/employee.types.ts`.
  - **Mensajes**: `messages/es.json` y `messages/en.json` (una sola clave nueva: `aiAssistant.history.loadError`; `landing.errors.notAgent` ya no hace falta si se acepta 10.6).
  - **No se toca** nada de la tienda pública (`features/storefront`, `app/[locale]/s/`), ni `features/sales`, ni `proxy.ts`, ni `prisma/`, ni variables de entorno.
- **Estimación y fechas** (💡 rev. 2, hallazgo 5; cifra única, la misma que `tasks.md`): **unos 2,8 a 3,4 días de trabajo, más 0,5 día de revisión de Horacio y prueba manual aparte**. Los dos hitos de la hoja de ruta (beta ~30/11, ya pasado; lanzamiento público ~14 al 18/12) caen a días de hoy (12/12). **Etapas mínimas para el lanzamiento público**: **1 y 2 (Navi: conversaciones, tiendas y cuota)**, **3 (`"use server"` de las 3 `data` de suscripciones)** y **4 (mail de soporte)**, porque son lecturas, escrituras y envíos explotables hoy con solo conocer un id o llamar a la acción (la 3 cierra `incrementAiUsageData`, que escribe en la cuota de otra persona). Las etapas **5** (comprobantes) y **6** (analítica y facturación) son inertes hoy (no hay filas `Invoice`; sin llamadores en 7 de 8) y pueden ir justo después; la **7** (`oauth-photo`) es un tope de abuso de bajo riesgo y la **8** es solo documentos. Recomendación: entran 1 a 4 (y la 5 si hay sesión) antes del 14/12 con una sesión por etapa; 5, 6, 7 y 8 en la semana siguiente.

## 12. Fuera de alcance

- Seguimiento público de pedidos con límite de consultas y confirmación de correo del reclamo de pedidos (otras ramas).
- Permisos de empleados sobre lecturas de pedidos y la fila completa de `User` hacia el navegador (rama 2).
- **Quitar `'use server'` de los otros 11 archivos `services/` y `data/` de A-07-39** (7 de `features/sales/services`, `products/data/transfer-inventory`, `get-variant-with-store`, `global/data/insert-activity-log`, `stores/data/get-branch-with-store`). Los 3 de `subscriptions/data` **entran** en esta rama (💡 4.11). El resto cae en gran parte en `features/sales` (zona de Horacio) y los requisitos no lo piden. Se anota para una rama aparte.
- `agentName` de `sendSupportReplyAction` sigue viniendo del formulario (podría tomarse de la sesión); L-07-21 (lista de mails en el código) queda aparte.
- `oauth-photo`: pedir sesión **no** entra salvo que Arturo acepte 10.9-A (corrección rev. 2: no rompería el perfil público). Validar `Content-Type` y revalidar el host de las redirecciones **entran** si se acepta 10.12-A; si no, quedan pendientes y se anotan.
- BotID, CSP y cabeceras, `proxy.ts` (incluido el `matcher`), Supabase, migraciones y `schema.prisma`. Prisma queda en 7.2.0.
- Textos legales (`01` a `05`, `provisional/`, `propuesta-2026-12/`); solo se agrega la fila del Registro de `legal/06`.
- Las acciones del resto del proyecto que ya piden sesión.

## Cambios por revisión 1

Todo lo de abajo está como propuesta 💡 a confirmar en el punto de control (informe: `reviews/plan-review-1.md`).

1. **Hallazgo 1 (3 `data` con `"use server"`)**: nueva sección 4.11 con los importadores verificados por Grep (todos de servidor), fila en 2 y 5, test `data-no-use-server.test.ts`, decisión 10.11 y la etapa 2.
2. **Hallazgo 2 (filtros sin test real)**: sección 9, tests obligatorios con `prisma` mockeado que miran el `where` de `aiConversation.findMany`, `aiConversation.findFirst` y `payment.findFirst` (etapas 1 y 4); el `dbtest` queda como extra.
3. **Hallazgo 3 (etapa 1 grande)**: partida en la etapa 1 (conversaciones, "1a") y la 2 (tiendas, cuota y `"use server"`, "1b"); las demás se renumeran 3 (mail), 4 (comprobantes), 5 (analítica y facturación), 6 (`oauth-photo`), 7 (cierre). Ajustados 2, 5, 9, 11 y 12.
4. **Hallazgo 4 (`planType`, `userIdRef`, `planTypeRef`, barrel)**: texto corregido en 2, 4.4 y 5; se quitan los refs y el parámetro, `userId` se queda; `GetQuotaStatusParams` sale también de `types/index.ts:38`; decisión 10.13 (quitar `planType` de panel, tarjeta, tipos y los dos que lo pasan).
5. **Hallazgo 5 (texto de tienda cerrada)**: 4.7 corregido (cerrada → `errors.store.closed`, deshabilitada → `errors.store.disabled`). Matiz respecto del informe: la página también da 404 con tienda cerrada (`require-store-access.service.ts:69`), así que la única diferencia real con la pantalla es el empleado con tienda deshabilitada; decisión 10.14.
6. **Hallazgo 6 (`landing.errors.notAgent`)**: se usa `auth.errors.unauthorized` (existe en es `:571` y en `:199`, el `Form` la traduce); se retira la clave y el archivo de constantes; decisión 10.6 reescrita.
7. **Hallazgo 7 (`logPlanChangeAction`)**: Grep sin llamadores; se propone borrarla junto con `planChangeInputSchema` y `PlanChangeInput`; la protección queda como alternativa; decisión 10.1.
8. **Hallazgo 8 (`oauth-photo`)**: 4.10 suma `redirect: 'manual'` (3xx → 502) y `image/*` (415), filas en 8, test en 9, decisión 10.12.
9. **Hallazgo 9 (zonas ajenas)**: sección 11 completada (`features/profile`, `app/api/oauth-photo`, `features/landing`, `features/ai-assistant`, `find-user-stores.data.ts` en lectura, `features/subscriptions/data`, `stores-grid.tsx`, `private-shell.tsx`) y dicho que lo no listado tampoco es seguro de no avisar.
10. **Hallazgo 10 (cierre y tests de vistas)**: el cierre de documentos pasa a la etapa 7, sin código; los tests de vistas se escriben con `render-with-intl` y no se copia el patrón de `panel.test.tsx:74` (sección 6 y 9).

## Cambios por revisión 2

Todo está como propuesta 💡 (informe: `reviews/plan-review-2.md`). Las etapas pasan a ser 8; las referencias de arriba a la revisión 1 conservan la numeración de entonces (la antigua 3 es hoy la 4, y así hasta la antigua 7, hoy 8).

1. **Hallazgo 1 (importante, `oauth-photo` y Meta)**: se verificó de dónde sale la URL (`identity_data.avatar_url` de Supabase; el fixture de tests muestra `graph.facebook.com/<id>/picture?type=large`) y se retiró la afirmación de que Meta no redirige. 4.10 reescrita: opción A recomendada (hasta 3 redirecciones a mano, host de cada `Location` contra la lista permitida más sufijo `fbcdn.net`, con `fbsbx.com` y `googleusercontent.com` solo si la prueba manual los necesita, cada host justificado) y opción B (`follow` y pendiente en `legal/06`). Decisión 10.12 reescrita; filas de 8 y tests de 9 (etapa 7) con el caso Facebook→`fbcdn.net` y los de host no permitido, `http:`, sufijo falso y más de 3 saltos. Caso de Facebook agregado a la prueba manual de la etapa 7.
2. **Hallazgo 2 (etapa 2 pesada)**: `"use server"` de las 3 `data` pasa a la etapa 3, propia y chica; se renumera (mail 4, comprobantes 5, analítica y facturación 6, `oauth-photo` 7, cierre 8) en secciones 2, 5, 9, 10, 11 y 12. Etapas 1 y 2 se mergean en orden (editan `ai-assistant.types.ts` y `data/index.ts`); se quitó «en paralelo». La confirmación exige `bunx tsc --noEmit` más `bun run build` o carga de `/products`, y queda anotado que la cadena transitiva ya se verificó (4.11).
3. **Hallazgo 3 (cadena transitiva)**: 4.11 pide el Grep de `"use client"` que importe, directa o por los barrels `features/products/services/index.ts` y `features/marketplace/services/index.ts`, cualquiera de los 9 módulos; escrito también en la tarea de la etapa 3.
4. **Hallazgo 4 (razón falsa de `oauth-photo`)**: corregida en secciones 2, 4.10 y 7; decisión 10.9 pasa de ✅ a 💡 ❓ para Arturo (pedir sesión: sí o no), recomendación A, sin implementarla. Fuera de alcance ajustado.
5. **Hallazgo 5 (estimación)**: una sola cifra en spec 11 y `tasks.md`: 2,8 a 3,4 días más 0,5 de revisión aparte.

## Cambios por revisión 3

Todos los cambios son 💡 y caen en 4.10, 9 (etapa 7) y 10.12; los hallazgos son menores y no bloquean las etapas 1 a 6.

1. **Hallazgo 1 (validación de URL)**: una sola función de validación (https, puerto vacío, sin usuario ni contraseña, compara `hostname`) para el `src` inicial y cada salto (4.10, tests, 10.12).
2. **Hallazgo 2 (tiempo y conexiones)**: `AbortSignal.timeout` en cada `fetch` y `body.cancel()` en 3xx intermedias, 413 y 415 (4.10, tests).
3. **Hallazgo 3 (tipos)**: lista corta jpeg, png, webp, gif, avif; SVG → 415; `X-Content-Type-Options: nosniff`; caso de test (4.10, tests, 10.12).
4. **Hallazgo 4 (sufijos amplios)**: si hace falta `fbsbx.com` o `googleusercontent.com`, se prefiere el host exacto observado (4.10, tasks etapa 7).
5. **Hallazgo 5 (nombre)**: unificado a `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES` en 4.10.
