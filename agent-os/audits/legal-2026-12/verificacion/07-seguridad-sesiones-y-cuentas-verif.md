# Verificación cruzada: área 07 Seguridad, sesiones y cuentas

| Campo | Valor |
|---|---|
| Área | 07 Seguridad, sesiones y cuentas |
| Informe verificado | `agent-os/audits/legal-2026-12/07-seguridad-sesiones-y-cuentas.md` |
| Versión auditada | v0.116.0 (commit c9ce2b8bf de `dev`) |
| Fecha | 2026-12-12 |
| Verificador | V7 (etapa 6, ola A) |
| Método | Solo lectura (Read, Grep, Glob). No se corrió la app ni Prisma, no se leyó `.env`, no se probó nada contra ningún endpoint. Evidencia propia: cada fila se abrió en el código; en las negativas se repitió la búsqueda con otros patrones y carpetas. |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Todas las rutas son relativas a la raíz del repo. Este informe no valora severidad ni interpretación jurídica.

## 1. Las cinco brechas «bloquea lanzar» o «bloquea cobrar» (muestra del 100%)

Confirmado en la sección 3 del informe: L-07-01, L-07-02, L-07-03, L-07-11 (bloquea lanzar) y L-07-05 (bloquea cobrar). Son las cinco que cita el encargo.

### L-07-01 (cuatro acciones de Navi sin sesión): confirmada, el hueco es real

Flujo completo seguido para cada acción:

| Acción | Chequeo en la acción | Wrapper | Capa de servicio o datos | Resultado |
|---|---|---|---|---|
| `listConversationsAction` | ninguno (`features/ai-assistant/actions/list-conversations.action.ts:31-40`) | `actionWrapper` no pide sesión (`features/global/utils/action-wrapper.ts:51-100`: solo captura errores) | `features/ai-assistant/data/list-conversations-for-store.data.ts:26-30` filtra solo por `storeId` | hueco real |
| `loadConversationHistoryAction` | ninguno (`load-conversation-history.action.ts:29-40`) | ídem | `features/ai-assistant/data/get-conversation-messages.data.ts:24-31` filtra solo por `conversationId` | hueco real |
| `getNaviStoreListAction(userId)` | ninguno (`get-navi-store-list.action.ts:21-33`); el `userId` es argumento | ídem | `features/stores/data/find-user-stores.data.ts:15-34` busca tiendas del `userId` recibido | hueco real |
| `getQuotaStatusAction({userId, planType})` | ninguno (`get-quota-status.action.ts:31-41`) | ídem | `features/ai-assistant/services/check-quota.service.ts:25-41` y `get-ai-usage.data.ts:16-30` (`upsert` por `userId`; además crea la fila si no existe) | hueco real |

- Las cuatro tienen `'use server'` en la primera línea y están exportadas en `features/ai-assistant/actions/index.ts:9-13`.
- Proxy: el `matcher` (`proxy.ts:213`) no excluye estas rutas de página, pero el proxy solo mira el camino de la página. Las acciones se invocan por POST con su id; `PROTECTED_ROUTES` (`features/auth/constants/routes.ts:19`) es un filtro por ruta y no por acción. La documentación de Next de este repo lo dice: `node_modules/next/dist/docs/01-app/02-guides/data-security.md:281` y `:291`, `03-file-conventions/proxy.md:253` ("Always verify authentication and authorization inside each Server Function rather than relying on Proxy alone"). Con eso queda resuelto el punto 11 de «No verificado» del informe (comportamiento general de Next).
- Contraste que el informe cita bien: `app/api/ai/chat/route.ts:85` (`requireAuth`) y `:127-134` (`getNaviStoreAccessData`, 403 si no hay acceso).
- Llamadas de cliente: confirmadas en `conversation-list-view.tsx:88`, `conversation-read-view.tsx:42`, `navi-chat-card.tsx:68`, `use-navi-chat.ts:111` (el informe cita `:38`, que es el import; la llamada está en `:111`) y también `hooks/use-navi-stores.ts:19` (no citada).
- Matiz: que el `storeId` sea público en el checkout se apoya en `create-guest-storefront-order.action.ts:75` (lo recibe como dato del cliente: `validated.storeId`). No verifiqué qué componentes del storefront lo muestran en el navegador. `AiConversation` tiene `id` cuid (`prisma/schema.prisma:2162`), de modo que `conversationId` solo se obtiene listando por `storeId`.

### L-07-02 (`sendSupportReplyAction` sin sesión): confirmada, el hueco es real

- `features/landing/actions/send-support-reply.action.ts:11-37`: valida el esquema y manda el mail. No hay `requireAuth`, ni lista de agentes, ni límite. Búsqueda propia de `requireAuth|LANZATE_AGENTS|getUser` en `features/landing`: sin coincidencias.
- Lo único que limita es la página: `app/[locale]/(private)/reply/page.tsx:26-27` (`requireAuth` + `LANZATE_AGENTS.includes(dbUser.email)` → `notFound()`). `/reply` está en `PROTECTED_ROUTES` (`routes.ts:19`), pero valen las mismas razones que arriba: la acción se invoca por POST, así que el guard de página y el del proxy no la cubren.
- Contraste correcto: `features/legal/actions/publish-legal-content.action.ts:18-21` sí valida sesión y lista en la acción.
- El formulario cliente la usa (`features/landing/components/support-reply-form.tsx:8` y `:24`).

### L-07-03 / A-07-21 (lecturas de pedidos sin permiso fino): imprecisa (núcleo confirmado, alcance sobrado)

Confirmado:
- `features/sales/actions/get-store-orders.action.ts:12-13`: `requireAuth` + `requireStoreAccessForAction(filters.storeId, dbUser.id)` sin tercer argumento. En `features/stores/services/require-store-access.service.ts:128`, si no hay permiso pedido, un empleado activo pasa (solo exige `requiredPermission` cuando viene).
- Devuelve `customerPhone` y `customerEmail`: `features/sales/data/get-store-orders-paginated.data.ts:90-91`.
- `get-order-detail.action.ts:13-15`: igual, sin permiso fino; `serializeOrderDetail` (`features/sales/utils/serialize-order-detail.ts:19-20`) hace `...order` y `getOrderDetailData` usa `include` sobre `order` (`get-order-detail.data.ts:9-11`), o sea todos los campos escalares.
- Impresión: `app/[locale]/(print)/stores/[subdomain]/orders/[orderId]/print/page.tsx:14-19` (sesión + pertenencia, sin permiso) y `features/sales/components/print/order-receipt.tsx:83-96` imprime nombre, mail y teléfono.
- Las pantallas sí exigen `can_create_orders` o `can_update_orders`: `orders/(list)/page.tsx:51-55` y `orders/[orderId]/page.tsx:46-50`. El informe lo describe bien.

Imprecisiones:
- `get-last-orders.action.ts` y `get-last-orders-for-drawer.action.ts` (líneas 15 y 20) no exponen mail ni teléfono: `features/sales/data/get-last-orders-by-store.data.ts:23` y `:37` seleccionan solo `customerName`. Además acotan con `getPosOrdersScopeData(storeId, dbUser.id)` (por turno propio salvo supervisión; no leí esa función). La frase de L-07-03 "nombre, mail y teléfono ... por las acciones de lista, detalle, últimos pedidos" sobra en "últimos pedidos".
- `get-order-detail-cash-context.action.ts:27` devuelve contexto de caja (`isOwner`, `isSupervisor` y la fila de `getOrderDetailCashContextData`), no datos de contacto del comprador; no pertenece a la lista de lecturas de datos de compradores.

### L-07-05 / A-07-26 (comprobante sin dueño): confirmada

- `app/api/billing/invoice/[paymentId]/route.ts:33` llama `requireAuth()` y descarta el resultado; `:46` llama `getPaymentWithInvoiceData(paymentId)` y no compara el pago con el usuario.
- `features/billing/data/getPaymentWithInvoice.data.ts:22-27`: `findUnique({ where: { id: paymentId }, include: { invoice: true } })`, sin filtro por usuario ni suscripción. `generate-invoice-pdf.service.ts` no tiene chequeo (grep de `getUser|requireAuth|session|user` sin coincidencias).
- El encabezado del archivo dice "validates user access to the payment" (`route.ts:7`) y no ocurre: el comentario es falso, como dice el informe.
- Ninguna capa intermedia lo cubre: el `matcher` excluye `api` (`proxy.ts:213`), así que el proxy ni corre.
- `downloadInvoiceAction` (`features/billing/actions/download-invoice.action.ts:39-58`, `'use server'` en `:1`): sin sesión ni dueño. Búsqueda propia de `downloadInvoiceAction`: solo su definición, el índice de acciones y un `dbtest`; ningún componente. La ruta sí se usa (`features/billing/constants/invoice.constants.ts:8`).
- Contexto (no es valoración): `Payment.id` es cuid (`prisma/schema.prisma:1171`), así que hace falta conocer el id.

### L-07-11 / A-07-33 (sin copias de seguridad ni recuperación): imprecisa en la cita, afirmación respaldada

- Confirmado: `agent-os/audits/launch-roadmap-2026-11.md:81` (R-02: "backups y recuperación a un punto en el tiempo en producción", "Necesita Supabase Pro"), `:149` (D8: plan Pro antes de la beta), `:180` (riesgo: una sola base para desarrollo, pruebas y producción hasta que exista R-02). También `:33` (no citada: "el plan gratuito no [da backups]").
- Imprecisa: `agent-os/refactor-log.md:485` no habla de copias de seguridad; trata de una columna sin uso (`default_fulfillment_type`) y solo nombra R-02 de pasada ("cuando exista R-02"). Debe citarse `launch-roadmap-2026-11.md:33` en su lugar o quitarse esa cita.
- Negativa "el repo no tiene ni script ni documento que las describa": repetí con `backup|respaldo|pg_dump|PITR` sobre todo el repo salvo `node_modules`, `.next`, `agent-os/audits`, `agent-os/specs`, `.git`: ningún script ni documento de respaldo de base de datos (los hits son CSS, `docs/webhooks-and-crons.md` con "respaldo diario" de un cron y un `backup/` viejo de webhook). Confirmada.
- Sigue `no verificado` el estado real en la consola de Supabase (correcto).

## 2. Tabla de filas verificadas (muestra restante)

Resultados: `confirmada` (C), `imprecisa` (I), `errónea` (E). Las filas elegidas por "una de cada cuatro" son A-07-01, 05, 09, 13, 17, 29 y 37 (las 21, 25 y 33 ya están en el 100%); las negativas están marcadas con (neg).

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-07-01 (cambio de contraseña) | C | `features/auth/actions/handle-change-password.action.ts:66-79` (`requireAuth`, `signInWithPassword` con la actual), `:81-93`, `:97` (`closeOtherSessionsService`), `:109-113` (mensaje corto si falla); `features/auth/services/close-other-sessions.service.ts:10` (`scope: 'others'`), `:17` (`getUser`) | ninguna |
| A-07-05 (paso `issue`) | C | `app/auth/store-session/issue/route.ts:17-32`; `features/auth/services/issue-store-session.service.ts:89-98` (sesión), `:124-126` (términos), `:128-132` (límite por cuenta), `:150-163` (sellado, `exp`); `features/auth/utils/store-session-code.ts:32-53` (HKDF, AES-256-GCM); `features/auth/constants/store-session.constants.ts:14` (60 s) y `:61` (30) | ninguna |
| A-07-09 (Google) | C (parcial: acción leída; callback no reabierto) | `features/auth/actions/handle-google-login.action.ts:55` (`safeAuthRedirectValue`), `:60-65` (`signInWithOAuth`) | ninguna |
| A-07-13 (cambio de email) | C | `features/auth/services/request-email-change.service.ts:31-39` (reautentica), `:45-48` (un pedido activo), `:59-62`, `:76-81` (bitácora); `app/api/email-change-confirm/route.ts:20-37` sin sesión, solo marca | ninguna |
| A-07-17 (rutas con secreto) | C (parcial: lista de crons y secretos leídos; no reabrí las 9 rutas una por una) | `vercel.json:3-9` (7 crons exactos); `app/api/mercadopago/route.ts` y `verify-cron-request.ts` no reabiertos | ninguna |
| A-07-29 (`oauth-photo`) | C | `app/api/oauth-photo/route.ts:13-45` (sin sesión, sin tope de tamaño `:35`, `Cache-Control` público de 3600 `:39`); `features/profile/constants/oauth-photo.constants.ts:1-5` (tres hosts: Google y Meta) | ninguna |
| A-07-37 (sin cabeceras propias) (neg) | I | Búsqueda propia de `Content-Security-Policy|Strict-Transport|X-Frame-Options|frame-ancestors|X-Content-Type|Referrer-Policy|Permissions-Policy|async headers` sobre todo el repo salvo `node_modules`, `.next`, `agent-os`, `docs`: CSP, HSTS y X-Frame-Options no existen; `next.config.ts` y `vercel.json` sin `headers`. Pero `features/auth/utils/store-session-response.ts:69` pone `Referrer-Policy: no-referrer` en las respuestas del traspaso de sesión | Cambiar "sin cabeceras de seguridad propias (CSP, HSTS, X-Frame-Options, Referrer-Policy)" por "sin cabeceras de seguridad globales (CSP, HSTS, X-Frame-Options); solo las respuestas del traspaso de sesión fijan `Referrer-Policy: no-referrer` (`store-session-response.ts:69`)". Citar también `store-session-response.ts` en la columna Evidencia |
| A-07-32 / L-07-10 (sin plan de incidentes ni `security.txt`) (neg) | C | `Glob` `**/{security.txt,SECURITY.md,*incident*,*incidente*,*breach*,*brecha*}` en el repo: solo `SECURITY.md` de paquetes en `node_modules`; `Glob` `public/**/*` (logos, fuentes, marca, meta) y `public/.well-known/**`: sin `security.txt` ni carpeta `.well-known`; no hay plantilla de aviso en `features/auth` ni `features/profile` (los únicos `sendEmail(` son los de A-07-34) | ninguna |
| A-07-34 (mails de seguridad) (neg) | C | `sendEmail(` en `features/auth`: `claim-anonymous-orders.action.ts:38`, `claim-selected-orders.action.ts:45`, `handle-reset-password-request.action.ts:87`, `send-otp.action.ts:28`, `services/ensure-db-user.service.ts:74` (coincide con el informe); búsqueda propia de `PASSWORD_CHANGE|passwordChanged|SecurityAlert` fuera de tests: solo el log de actividad (`handle-change-password.action.ts:102`) y el mensaje en pantalla, ningún mail; `supabase/email-templates/` tiene 6 `.html`, y la frase de advertencia aparece en 4 (`confirm-signup`, `magic-link`, `reauthentication`, `reset-password`) | ninguna |
| A-07-35 (reclamo sin `email_confirmed_at`) (neg) | C | Búsqueda propia de `email_confirmed_at|emailConfirmed|confirmed_at|email_verified|emailVerified` en todo el repo (sin `node_modules`, `agent-os`, `docs`, tests): solo pantallas de perfil y columnas de `EmailChangeRequest`; `claim-anonymous-orders.action.ts:32-34` pasa `authUser.email` sin comprobar | ninguna |
| A-07-27 (buckets y URLs públicas) (neg) | C | `features/global/utils/media/storage-paths.ts:9-18` (8 buckets), `:70` (`svg`); `upload-media.action.ts:27` (sesión), `:45` (`canManageMedia`), `:53` (`upload`), `:64` (`getPublicUrl`); sin validación de tipo ni tamaño en la acción; búsqueda propia de `createSignedUrl|createBucket|storage\.buckets|createSignedUploadUrl|\.upload\(` en todo el repo: solo `upload-media.action.ts:53` | ninguna |
| A-07-22 / L-07-04 (sin tope al delegar) (neg) | C | `invite-employee.action.ts:28` (solo `can_manage_employees`), `features/employees/schemas/employee.schema.ts:12` (rol válido `MANAGER` o `EMPLOYEE`), `invitation.service.ts:64` (el rol llega tal cual); `edit-employee.action.ts:42-51` (no a sí mismo ni a MANAGER), `remove-employee.action.ts:30-34`. Búsqueda propia de `canGrant|subset|escalat|delegat|accessContext\.permissions` en `features/employees` (sin tests): solo `get-can-manage-employees.service.ts:13`. `employee-management.service.ts`: patrón `can_|permissions|role` solo coincide en `:132` (caja), así que ese servicio tampoco topa permisos | ninguna |
| A-07-11 / L-07-06 (OTP) (neg) | C | `features/auth/utils/generate-otp-code.ts:4-5` y `:10` (`Math.random`, comentario sobre "rate-limiting"); `send-otp.action.ts:18-37` (sin límite de envío); `verify-otp.action.ts`: sin límite ni intentos (búsqueda de `rate|limit|attempt|BotId`: sin coincidencias); `consume-otp-code.data.ts:13-41` (compara `email` y `code` en claro, sin contador). No reabrí la RLS de `add_otp_codes.sql` | ninguna |
| A-07-39 / L-07-19 (`'use server'` en servicios y datas) | I | `Grep` `^'use server'` en `features/**/{services,data}`: 14 archivos, coincide la cantidad, pero son `sales/services` (7: `cancel-order`, `create-order-refund`, `create-order-transaction`, `create-pos-order`, `void-order-payment`, `change-order-payment-method`, `add-order-payment`), `products/data` (2: `transfer-inventory`, `get-variant-with-store`), `global/data/insert-activity-log`, `subscriptions/data` (3: `upsert-ai-usage`, `get-ai-usage`, `getUserSubscription`), `stores/data/get-branch-with-store`. No hay ninguno de expiry. Además la frase "riesgo latente, no endpoint expuesto" choca con `node_modules/next/dist/docs/01-app/02-guides/data-security.md:281` ("even if a Server Action ... is not imported elsewhere ... it can still be called externally"); lo que lo atenúa es la eliminación de código muerto (`:286`) | Corregir la lista de áreas (ventas, productos, global, suscripciones, tiendas; sin expiry). Reformular: "ningún componente de cliente los importa (búsqueda por nombre); Next puede quitar de la publicación las acciones sin referencia, pero la guía lo trata como alcanzable por POST; no probado" y mantenerlo `no verificado` |
| A-07-03 / L-07-07 (reseteo sin límite) | C | `handle-reset-password-request.action.ts:62-106`: sin `requireAuth`, sin `checkBotId` (los únicos `checkBotId` del repo están en pedido de invitado, `guard-storefront-mp-action.service.ts:30` y `create-withdrawal-request.action.ts:30`), manda `sendEmail` propio en `:87` además del de Supabase y responde igual haya o no usuario `:104-106`. No reabrí `send-contact-message.action.ts` (la parte "la acción de contacto tampoco tiene límite" queda sin verificar por mí) | ninguna |
| A-07-15 / L-07-09 (BotID y arrepentimiento) | C | `instrumentation-client.ts:14-25` lista solo `/checkout` y `/orders/*` (4 formas cada una); `features/withdrawal-requests/actions/create-withdrawal-request.action.ts:30` llama `checkBotId()`; `next.config.ts:1` y `:90` (`withBotId`) | ninguna |
| A-07-16 / L-07-15 (hash de IP) | C | `features/storefront/orders/utils/client-ip-hash.ts:10-19` (HMAC; `null` sin secreto o sin IP); `guard-store-session-rate.service.ts:34-35` (`if (!key) return 'ok'`) | ninguna |
| A-07-18 (tokens de Mercado Pago) | C | `features/marketplace/utils/token-encryption.ts:19-21`, `:23-35` (32 bytes), `:37-46` (IV aleatorio y etiqueta) | ninguna |
| A-07-14 (`PublicRateLimit`) | C | `features/global/data/hit-public-rate-limit.data.ts:20-33` (upsert atómico, borra ventanas de más de un día); `guard-store-session-rate.service.ts:33-42` (`catch` devuelve `'ok'`: deja pasar) | ninguna |
| A-07-30 (`test-only/set-session`) | C | `app/api/test-only/set-session/route.ts:9-11` (403 en `production`), `:13-20` (abre sesión fuera de producción) | ninguna |
| A-07-10 (Facebook solo visual) | C (parcial: lado servidor; no reabrí el botón) | `features/auth/actions/handle-facebook-login.action.ts:45-79`: sin ninguna bandera; usa `FACEBOOK_OAUTH_PROVIDER` y el mismo callback | ninguna |
| A-07-36 (seguimiento sin sesión) | C | `features/storefront/orders/actions/get-storefront-order-tracking.action.ts:10-21` ("Public on purpose", sin límite); `get-storefront-order-tracking.data.ts:20-21` (`id`, `channel: 'STOREFRONT'`, `subdomain`), `:129-146` (sin `userId` ni mail; `canClaimAccount`), `:166-174` | ninguna |
| A-07-38 (rutas protegidas) | C | `features/auth/utils/supabaseProxy.ts:58-72` (`getClaims`); `features/auth/utils/require-auth.ts:30-58` (`getUser`); `routes.ts:19` sin `/notifications`; la página existe en `app/[locale]/(private)/notifications/page.tsx`; `proxy.ts:213` (`.` sin escapar en `.*\.(?:svg|...)`) | ninguna |
| A-07-20 (mutaciones con permiso fino) | C | `features/sales/actions/`: 23 archivos llaman `requireStoreAccessForAction(..., 'can_...')` (5 nombrados + 18 = 23, coincide); `require-store-access.service.ts:87-94` y `:139-142` (tienda cerrada) | ninguna |
| A-07-23 (invitaciones) | C (parcial) | `features/employees/actions/cancel-invitation.action.ts:14` y `:20` (`can_manage_employees`); `decline-invitation.action.ts:10` (`requireAuth`). No reabrí `invitation-acceptance.service.ts` | ninguna |
| A-07-28 (descargas digitales) | C | `app/api/storefront/downloads/[token]/route.ts:17-33` (POST cuenta, GET no); `features/storefront/orders/services/start-digital-download.service.ts:39-40` (`https:` o `http:`) | ninguna |
| 2.2 «Mis pedidos» ya no acepta `userId` | C | `features/storefront/orders/actions/get-buyer-orders.action.ts:29-31` (usuario de la sesión, `stripUnknown`); `data/get-buyer-orders.data.ts:20` (`channel: 'STOREFRONT'`); `data/get-buyer-store-orders-summary.data.ts:21` | ninguna |
| 2.2 Seguimiento por pedido, canal y tienda | C | `get-storefront-order-tracking.data.ts:21` | ninguna |
| 2.2 Sin `userId` ni `customerEmail`; `canClaimAccount` | C | `get-storefront-order-tracking.data.ts:129-146` | ninguna |
| 2.2 Solo eventos visibles y recortados | C | `get-storefront-order-tracking.data.ts:166-174` (`BUYER_VISIBLE_EVENT_TYPES`, `pickBuyerEventState`) | ninguna |
| 2.2 La ficha no manda costo, código de barras ni stock por sucursal | C | `features/storefront/utils/to-storefront-variant.ts:9-11` (comentario) y `:18-28` (solo `id`, `productId`, `sku`, `price`, atributos y disponibilidad) | ninguna |
| 2.2 Sin `'use server'` en los servicios de pedido de la tienda | C | Búsqueda propia de `use server` en `features/storefront/orders/services`: 0 coincidencias | ninguna |
| 2.2 A1: productos con props de permiso | C | `app/[locale]/(private)/stores/[subdomain]/products/(list)/page.tsx:51`, `:63`, `:66` | ninguna |
| 2.2 A2: reembolso y agregar pago según permiso | C | `app/[locale]/(private)/stores/[subdomain]/orders/[orderId]/page.tsx:94-95` y `:96-100` | ninguna |
| 2.2 M1: expiry usa `can_approve_batch_adjustments` | C | `features/product-expiry/utils/get-expiry-permissions.ts:12-13` | ninguna |
| 2.2 M2: un no dueño no edita ni quita MANAGERs | C | `edit-employee.action.ts:42-51`; `remove-employee.action.ts:30-34` | ninguna |
| 2.1 `branch-plan.md:62` (`declineInvitationAction` sin sesión) | C | `decline-invitation.action.ts:10` (`requireAuth`) | ninguna |
| 2.1 `branch-plan.md:683` (M1 `lookupBarcodeAction`) | C | `features/products/actions/lookup-barcode.action.ts:11`; el plan lo lista en `agent-os/branch-plan.md:683` | ninguna |
| 2.1 `branch-plan.md:685` (M3 `cancelInvitationAction`) | C | `cancel-invitation.action.ts:20` | ninguna |
| 2.1 `branch-plan.md:723` (S3 marca sin secreto) | C | `features/auth/services/start-store-session.service.ts:121-133` (`clearLogoutMark: true` en `:131`); `branch-plan.md:723` dice "Resuelta" | ninguna |
| 2.1 `branch-plan.md:725` (S5 cierre de sesiones) | C | `handle-change-password.action.ts:97`; `branch-plan.md:725` ("faltan tests, prueba manual con dos navegadores y la revisión de Horacio") coincide | ninguna |
| 2.1 `branch-plan.md:202-204` (`matcher` sin escapar) | C | `proxy.ts:213` | ninguna |
| 2.1 `branch-plan.md:721` (S1 pantalla «Continuar como…») | C | `app/[locale]/(public)/store-session/continue/page.tsx` existe; `issue-store-session.service.ts:112-114` | ninguna |
| 2.1 `refactor-log.md:328` (proxy arrastra la query a `/dashboard`) | C | `proxy.ts:130-132` (`// query kept as today`) | ninguna |
| 2.1 / L-07-14 (A1 pendiente) | C | `agent-os/specs/2026-11-26-store-session-handoff/spec.md:476`: "Valor anotado: _pendiente_." | ninguna |
| 2.3 `SUPABASE_SERVICE_ROLE_KEY` sin guarda `server-only` | C | `lib/supabase/admin.ts:1-33`: solo importa `@supabase/supabase-js`, sin `server-only`; el comentario pide no usarlo en cliente | ninguna |
| 2.3 `ORDER_IP_HASH_SECRET` | C | `client-ip-hash.ts:10-19` | ninguna |
| 2.3 `MP_TOKEN_ENCRYPTION_KEY` | C | `token-encryption.ts:23-35` | ninguna |

## 3. Filas `no verificado`: intento de resolver por lectura de código

| Punto de la sección 6 | Resultado de mi intento |
|---|---|
| 11. Si las acciones de servidor quedan alcanzables por POST sin la interfaz | Resuelto por documentación de Next del propio repo: `node_modules/next/dist/docs/01-app/02-guides/data-security.md:281-291`, `01-app/01-getting-started/07-mutating-data.md:32`, `03-file-conventions/proxy.md:253`. Las acciones exportadas son alcanzables por POST; el proxy no sustituye el chequeo dentro de la acción. Se puede actualizar la fila del informe |
| 10. `checkBotId()` en una ruta no listada en `initBotId.protect` | Resuelto solo a medias: en `node_modules/botid/dist/server/index.js` (minificado, línea 1) hay un `console.error` "Possible misconfiguration of Vercel BotId. Ensure that the client-side protection is properly configured for '<método> <ruta>'" que se dispara cuando la ruta no figura, pero solo si `NODE_ENV` o `VERCEL_ENV` no son producción; en producción el código no avisa y no pude leer qué devuelve. Sigue `no verificado` para producción, pero hay señal de que la ruta no listada es una configuración incorrecta que la biblioteca detecta |
| 12. Lectura completa de `employee-management.service.ts` | Parcial: el patrón `can_|permissions|role` solo coincide en `:132` (`can_operate_cash_register`). No hay lógica de tope de permisos en ese servicio. La lectura completa sigue pendiente |
| 1 a 9, 13 a 15 | Dependen de consolas de Supabase y Vercel o de procesos humanos: no resolubles por código |

## 4. Referencias normativas

Ninguna figura como «comprobada». Secciones 4 y 5 del informe: todas `a confirmar`; la tabla de la sección 5 (`07-...md`, líneas 221-225) cita cinco normas, cada una con "a confirmar" y sin fuente ni fecha. Confirmado, no hay nada que reabrir.

## 5. Resumen

| Concepto | Valor |
|---|---|
| Filas del 100% (bloquea lanzar o cobrar) | 5 (L-07-01, L-07-02, L-07-03, L-07-05, L-07-11) |
| Filas de la muestra restante | 48 |
| Total de filas verificadas | 53 (población restante estimada: unas 105 filas de las secciones 2 y 3 fuera del 100%; 53 supera el 25% y el mínimo de 12) |
| Reparto de la muestra restante | 7 por "una de cada cuatro" (A-07-01, 05, 09, 13, 17, 29, 37), 8 negativas explícitas (A-07-32, 34, 35, 27, 22, 11, 37, 39), el resto son filas de las subsecciones 2.1, 2.2 y 2.3 y filas de A-07 leídas en el mismo flujo |
| Confirmadas | 49 |
| Imprecisas | 4 (L-07-03, L-07-11, A-07-37, A-07-39) |
| Erróneas | 0 |
| % erróneas | 0% (umbral 15%) |
| % erróneas + imprecisas | 7,5% (umbral 30%) |
| Normas «comprobadas» | 0 (confirmado) |
| **Decisión** | **Aprobada con correcciones** |

Las cinco brechas del 100% quedan sostenidas: L-07-01, L-07-02 y L-07-05 son huecos reales sin ninguna capa que los cubra (ni acción, ni `actionWrapper`, ni proxy, ni consulta de datos con filtro por usuario); L-07-03 es real en lista, detalle e impresión; L-07-11 se apoya en la hoja de ruta, no en código. Ninguna afirmación del informe era falsa. Las limitaciones de mi propia verificación: A-07-09, A-07-10, A-07-17, A-07-23 y A-07-03 (parte de la acción de contacto) se leyeron en parte, y no volví a abrir las 9 rutas de cron ni el callback de Google.

## 6. Lista de correcciones para el autor

1. **L-07-03 y A-07-21: acotar el alcance a las acciones que sí devuelven contacto de compradores.** Dejar lista (`get-store-orders.action.ts:13`, datos `get-store-orders-paginated.data.ts:90-91`), detalle (`get-order-detail.action.ts:15`) e impresión (`print/page.tsx:14-19`, `order-receipt.tsx:83-96`). Quitar de esa lista `get-last-orders.action.ts:15`, `get-last-orders-for-drawer.action.ts:20` (solo devuelven `customerName`, `get-last-orders-by-store.data.ts:23`, `:37`, y acotan por `getPosOrdersScopeData`) y `get-order-detail-cash-context.action.ts:27` (contexto de caja). Si querés mantenerlas, anotar que son un hallazgo distinto (sin permiso fino, sin mail ni teléfono). Ajustar en la sección 8 la fila de L-07-03 (`get-last-orders*.action.ts`, `get-order-detail-cash-context.action.ts`).
2. **L-07-11 y A-07-33: cambiar la cita de `agent-os/refactor-log.md:485`** (no habla de copias de seguridad) por `agent-os/audits/launch-roadmap-2026-11.md:33` (plan gratuito sin backups diarios), y aclarar que la hoja de ruta lo pone como pendiente de R-02, no con la palabra "falta".
3. **A-07-37 y L-07-16: matizar la negativa.** CSP, HSTS y X-Frame-Options siguen sin existir (confirmado con otros patrones y carpetas), pero `features/auth/utils/store-session-response.ts:69` fija `Referrer-Policy: no-referrer` en las respuestas del traspaso de sesión; no escribir "sin Referrer-Policy" sin esa excepción.
4. **A-07-39 y L-07-19: corregir la lista de carpetas** (ventas, productos, global, suscripciones y tiendas; no hay archivos de expiry) y **la conclusión "no endpoint expuesto"**: la guía de Next del repo (`data-security.md:281-291`) dice que una acción exportada es alcanzable por POST aunque nadie la importe; solo atenúa la eliminación de código muerto. Dejarlo como riesgo no probado, sin afirmar que no hay endpoint.
5. **Sección 6, punto 11: marcarlo resuelto** citando `node_modules/next/dist/docs/01-app/02-guides/data-security.md:281-291` y `proxy.md:253`; **punto 10: agregar** que `node_modules/botid/dist/server/index.js` solo avisa de "Possible misconfiguration" fuera de producción (sin concluir qué pasa en producción).
6. **A-07-24 (detalle menor): `use-navi-chat.ts`.** La llamada a `getQuotaStatusAction` está en `features/ai-assistant/hooks/use-navi-chat.ts:111`; el informe cita `:38` (el import). Agregar también `features/ai-assistant/hooks/use-navi-stores.ts:19` como llamador de `getNaviStoreListAction`.
7. **Opcional, claridad en L-07-01 y L-07-02:** aclarar que el proxy no cubre estas acciones aunque `/reply` esté en `PROTECTED_ROUTES` y que `app/api/billing/invoice/[paymentId]` queda fuera del `matcher` (`proxy.ts:213`), para que no se lea como que el proxy mitiga el hueco.

Tras aplicar las correcciones 1 a 4, re-chequear solo esas filas (spec.md §8, punto 4).
