# Cerrar acciones sin sesión o sin dueño: etapas

Diseño en `spec.md` (las referencias `§` apuntan a sus secciones). Cada etapa se mergea sola y deja la app funcionando. Regla de tests: `bun run test <archivo>`, revisando antes qué archivos agarra el filtro; nunca la suite completa ni un `*.integration.test.ts`. Los `*.dbtest.ts` solo con `bun run test:db` y `TEST_DATABASE_URL`. Los tests de vistas se escriben con `__tests__/helpers/render-with-intl.tsx` (no mockear `next-intl`; no copiar `panel.test.tsx:74`).

**Plan aprobado: 2026-12-12 (Arturo).** Aceptó todas las propuestas 💡 de la revisión de plan: Navi muestra solo las conversaciones propias (10.2), se borra `logPlanChangeAction` (10.1), tope de 2 MiB en `oauth-photo` (10.3), mensaje `auth.errors.unauthorized` (10.6), `oauth-photo` pide sesión (10.9), se quita `"use server"` de las 3 data de suscripciones en la etapa 3 (10.11), `oauth-photo` sigue hasta 3 redirecciones validando cada destino (10.12-A), se quita `planType` de raíz (10.13-A, avisar a Horacio) y analítica con `requireStoreAccessForAction` (10.14-A). Donde el spec dice 💡 en esas decisiones, leer ✅.

**Toca auth y permisos: revisa Horacio antes de mergear la rama** (spec §11).

**Revisión 1 aplicada (💡, a confirmar en el punto de control):** la antigua etapa 1 se parte en la 1 (conversaciones, "1a") y la 2 (tiendas y cuota, "1b"). **Revisión 2 (💡):** el `"use server"` de las 3 `data` de suscripciones sale de la etapa 2 a una etapa 3 propia; mail pasa a 4, comprobantes a 5, analítica y facturación a 6, `oauth-photo` a 7 y cierre a 8. Lo marcado 💡 depende de una decisión de spec §10 (10.1, 10.6, 10.9, 10.11 a 10.14).

---

## Etapa 1 (1a): Navi, conversaciones (L-07-01, H-C-04)

Estado: hecha (2026-12-12, commit de la etapa 1; prueba manual pendiente hasta decidir si Navi sale en el lanzamiento, ver reviews/stage-1-tests-1.md)
Depende de: nada
Objetivo: el historial y la lectura de conversaciones piden sesión y acceso a la tienda, y cada persona ve solo sus conversaciones.

Tareas:
- [x] `features/ai-assistant/schemas/list-conversations.schema.ts` y `load-conversation-history.schema.ts` (nuevos): Yup de entrada (§4.1, §4.2).
- [x] `features/ai-assistant/data/find-conversation-for-user.data.ts` (nuevo) y su export en `features/ai-assistant/data/index.ts`.
- [x] `features/ai-assistant/data/list-conversations-for-store.data.ts`: recibir `userId` y filtrar `where: { storeId, userId }`.
- [x] `features/ai-assistant/types/ai-assistant.types.ts`: `ListConversationsForStoreParams` suma `userId`.
- [x] `features/ai-assistant/actions/list-conversations.action.ts`: `requireAuth`, `getNaviStoreAccessData`, `STORE_ERROR_MESSAGES.NOT_FOUND`.
- [x] `features/ai-assistant/actions/load-conversation-history.action.ts`: sesión, conversación propia, acceso vigente a su tienda.
- [x] `panel-views/conversation-list-view.tsx` y `conversation-read-view.tsx`: ante error, texto fijo traducido; clave `aiAssistant.history.loadError` en `messages/es.json` y `messages/en.json`, al lado de las claves hermanas.
- [x] Grep: no quedan llamadores con los argumentos viejos y `getConversationMessagesData` no se modificó.

Criterio de terminado:
- Las 2 acciones devuelven `hasError` sin sesión; con otra tienda u otra persona dan `errors.store.notFound`.
- Dueño y empleado ven solo sus conversaciones; el chat y el historial propio siguen funcionando.
- `bunx tsc --noEmit` y `bun lint` sin errores nuevos; los tests de `ai-assistant` existentes pasan.

Tests de la etapa (los escribe `feature-tester`):
- `__tests__/features/ai-assistant/navi-conversations-auth.test.ts` (nuevo): el trío por acción (sin sesión, otra tienda u otro usuario, acceso correcto).
- **Obligatorio** `__tests__/features/ai-assistant/conversation-data-where.test.ts` (nuevo): con `prisma` mockeado, `aiConversation.findMany` recibe `where` con `storeId` y `userId`, y `aiConversation.findFirst` recibe `where: { id, userId }` (hallazgo 2).
- Tests de las vistas (con `render-with-intl`): error de acción muestra el texto fijo.
- Opcional `*.dbtest.ts`: dos usuarios en la misma tienda, cada uno ve solo lo suyo.
- Siguen pasando: `panel.test.tsx`, `navi-offline-rejections.test.tsx`, `route-handler.test.ts`.

Prueba manual (Arturo, Chrome en local):
1. Con la cuenta dueña: abrir Navi, mandar un mensaje, abrir el historial y entrar a la conversación. Se ve y se lee.
2. Con una cuenta de empleado de la misma tienda: abrir Navi y el historial. Solo aparecen sus conversaciones, no las del dueño.
3. Con el panel abierto, sacar al empleado de la tienda desde otra ventana y volver a abrir el historial con esa cuenta: muestra el error, no datos.
4. Cerrar sesión en otra pestaña y abrir el historial: muestra el error.

---

## Etapa 2 (1b): Navi, lista de tiendas y cuota (L-07-01, H-C-05)

Estado: hecha (2026-12-14, b90e847a2; prueba manual de Navi pendiente hasta decidir si sale en el lanzamiento, ver reviews/stage-2-tests-1.md)
Depende de: etapa 1 mergeada. Las etapas 1 y 2 editan los mismos archivos (`features/ai-assistant/types/ai-assistant.types.ts` y `features/ai-assistant/data/index.ts`): **se mergean en orden, primero la 1 y después la 2**, no en paralelo (💡 rev. 2).
Objetivo: `getNaviStoreListAction` y `getQuotaStatusAction` sacan todo de la sesión.

Tareas:
- [x] `features/ai-assistant/actions/get-navi-store-list.action.ts`: sin parámetro, `requireAuth` y `findUserStoresData(dbUser.id)`.
- [x] `features/ai-assistant/actions/get-quota-status.action.ts`: sin parámetros, plan desde `getSubscriptionByUserIdData` (FREE por defecto).
- [x] `features/ai-assistant/types/ai-assistant.types.ts`: borrar `GetQuotaStatusParams` (`:273`) **y del barrel `features/ai-assistant/types/index.ts:38`**.
- [x] Adaptar los llamadores: `hooks/use-navi-chat.ts:112-115`, `hooks/use-navi-stores.ts:19`, `components/lanzatito-chat-card/navi-chat-card.tsx:68`.
- [x] `hooks/use-navi-chat.ts`: quitar `planTypeRef`, `userIdRef` y el parámetro `planType` (quedan sin leer; `userId` se queda, lo usa `:131-134`).
- [x] 💡 (10.13) quitar `planType` de `UseNaviChatParams` (`:131`), `AiAssistantPanelProps` (`:242`), `NaviChatCardProps` (`:470`), de `ai-assistant-panel.tsx:63,95`, `navi-chat-card.tsx:52,112` y de quienes lo pasan: `features/layout/components/private-shell.tsx:188`, `features/stores/components/stores-grid.tsx:107`. Adaptar `navi-offline-rejections.test.tsx:54,129` y `panel.test.tsx:144`. Si se decide dejarlo como prop ignorada, saltar esta tarea y no desestructurarlo.
- [x] Grep final: no quedan llamadores con los argumentos viejos.

Criterio de terminado:
- Las 2 acciones devuelven `hasError` sin sesión; `userId` y `planType` del cliente ya no existen.
- La app compila (`bunx tsc --noEmit`) y el panel de Navi sigue funcionando.
- `bun lint` sin errores nuevos (sin variables sin usar en el hook).

Tests de la etapa:
- `__tests__/features/ai-assistant/navi-store-quota-auth.test.ts` (nuevo): sin sesión → error; usa el `dbUser.id` de la sesión aunque se pasen argumentos; el plan sale de la suscripción de la sesión (FREE si no hay).
- Siguen pasando: `panel.test.tsx`, `navi-offline-rejections.test.tsx`, `private-shell.test.tsx`.

Prueba manual (Arturo, Chrome en local):
1. Abrir el dashboard: Navi carga la lista de tiendas y el contador de cuota.
2. Cambiar de tienda en el selector (si tenés más de una): la lista y la cuota se cargan.
3. Mandar un mensaje a Navi: la cuota baja como antes.

---

## Etapa 3: quitar `"use server"` de 3 `data` de suscripciones (💡 rev. 2, antes parte de la etapa 2; 10.11, rev. 1 hallazgo 1)

Estado: hecha (2026-12-23; build, tests y prueba manual en Chrome ok, ver reviews/stage-3-tests-1.md)
Depende de: nada (no comparte archivos con las etapas 1 y 2; se puede hacer en cualquier orden respecto de ellas)
Objetivo: `incrementAiUsageData`, `getAiUsageData` y `getUserSubscriptionData` dejan de ser endpoints invocables con un `userId` ajeno, sin romper ninguna pantalla que las usa.

Tareas:
- [x] Antes de editar, repetir el Grep de `incrementAiUsageData|getAiUsageData|getUserSubscriptionData` (spec §4.11) **y el chequeo transitivo**: ningún archivo con `"use client"` importa, **directa ni transitivamente** (por los barrels `features/products/services/index.ts` y `features/marketplace/services/index.ts`), ninguno de los 9 módulos de servidor que las usan (`charge-ai-usage.service.ts`, `check-ai-quota.service.ts`, `get-ai-quota-status.action.ts`, `get-dashboard-data.action.ts`, `invitation.service.ts`, `resolve-seller-checkout-credentials.service.ts`, `get-product-import-context.service.ts`, `private-shell.tsx` y los 4 servicios de `features/products/services`). La cadena transitiva ya se verificó en la revisión 2 y hoy está limpia; se repite porque quitar la directiva convierte un build que funciona en uno que falla si alguien las alcanza desde un cliente.
- [x] Quitar la primera línea `"use server"` de `features/subscriptions/data/upsert-ai-usage.data.ts`, `get-ai-usage.data.ts` y `getUserSubscription.data.ts`.
- [x] Confirmar el quitado con **`bunx tsc --noEmit` más `bun run build`** (o, como mínimo, cargar `/products` y `/dashboard` en local). `tsc` solo no alcanza: el error de «módulo de servidor en el cliente» aparece al empaquetar, no al chequear tipos.

Criterio de terminado:
- Las 3 `data` no empiezan con la directiva y no hay cambios de firma ni de comportamiento.
- `bunx tsc --noEmit` y `bun run build` (o carga de `/products` y `/dashboard`) sin errores nuevos.

Tests de la etapa:
- `__tests__/features/subscriptions/data-no-use-server.test.ts` (nuevo): los 3 archivos no empiezan con `"use server"`.
- Siguen pasando: `private-shell.test.tsx` y los tests de `subscriptions` y `products` existentes (revisar qué archivos agarra el filtro).

Prueba manual (Arturo, Chrome en local):
1. Abrir `/dashboard`: carga igual.
2. Abrir `/products`, crear o editar un producto (con y sin IA si el plan lo permite): funciona igual.
3. Abrir Mi plan y mandar un mensaje a Navi: la cuota se descuenta como antes.
4. Invitar a un empleado (usa `getUserSubscriptionData` en `invitation.service.ts`): la invitación se crea como antes.

---

## Etapa 4: mail de soporte (L-07-02)

Estado: hecha (2026-12-25, PR #603, v0.119.3; prueba manual en Chrome ok, ver reviews/stage-4-tests-1.md)
Depende de: nada (se puede hacer en paralelo con las demás)
Objetivo: `sendSupportReplyAction` exige sesión y que el mail sea de `LANZATE_AGENTS`, dentro de la acción.

Tareas:
- [ ] `features/landing/actions/send-support-reply.action.ts`: `requireAuth` → chequeo de agente con `AUTH_ERROR_MESSAGES.UNAUTHORIZED` (`auth.errors.unauthorized`, ya existe en es/en: **sin clave ni constante nueva**, 💡 10.6) → validar → enviar (§4.5).
- [ ] Revisar con Grep que ningún otro llamador use la acción además de `support-reply-form.tsx:24`.

Criterio de terminado:
- Sin sesión o con un mail fuera de la lista no se envía nada y la respuesta es de error.
- Un agente envía como hoy.
- Tipos y lint sin errores nuevos.

Tests de la etapa:
- Adaptar `__tests__/features/landing/send-support-reply-action.test.ts` y `contact-support-integration.test.ts` (mock de `@/features/auth/utils` y mail en la lista).
- Sumar: sin sesión → error y `mockSend` sin llamadas; sesión no agente → error y sin envío; agente → envía.

Prueba manual (Arturo, Chrome en local):
1. Entrar con una cuenta de la lista de agentes, abrir `/reply` y enviar una respuesta a una casilla tuya. Llega.
2. Entrar con una cuenta que no es agente: `/reply` da 404 (como hoy). No hay forma de enviar desde la interfaz.
3. (Opcional) Con la cuenta no agente, probar el envío desde la consola del navegador: devuelve error y no llega ningún mail.

---

## Etapa 5: comprobantes de suscripción (L-07-05, H-05-a)

Estado: hecha (2026-12-25, PR #604, v0.119.3; ver reviews/stage-5-tests-1.md; falta probar con un comprobante real, no hay filas Invoice)
Depende de: nada
Objetivo: la ruta y `downloadInvoiceAction` solo entregan comprobantes de pagos de la propia suscripción y responden igual si el pago no existe o no es tuyo.

Tareas:
- [ ] `features/billing/data/getPaymentWithInvoice.data.ts`: firma `(paymentId, userId)` y `findFirst` con `subscription: { userId }`; actualizar el comentario.
- [ ] `features/billing/actions/download-invoice.action.ts`: `requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED)` y pasar `dbUser.id` a la data.
- [ ] `app/api/billing/invoice/[paymentId]/route.ts`: `requireAuth` en su `try` (401), pasar `dbUser.id`; mantener los dos 404.
- [ ] Grep de `getPaymentWithInvoiceData`: confirmar que no hay otros llamadores.
- [ ] Adaptar `__tests__/features/billing/server-actions.dbtest.ts` (mock de `requireAuth` con el usuario de prueba) y sumar el caso de pago ajeno.

Criterio de terminado:
- Pago ajeno y pago inexistente dan la misma respuesta (404 en la ruta, `billing.errors.paymentNotFound` en la acción).
- Sin sesión: 401 en la ruta; error de autenticación en la acción.
- Con pago propio y factura el PDF se genera como antes.

Tests de la etapa:
- `__tests__/features/billing/invoice-access.test.ts` (nuevo): sin sesión, pago ajeno, pago propio sin factura, pago propio con factura; ruta y acción.
- **Obligatorio** `__tests__/features/billing/payment-with-invoice-where.test.ts` (nuevo): con `prisma` mockeado, `payment.findFirst` recibe `where: { id: paymentId, subscription: { userId } }` (hallazgo 2).
- `server-actions.dbtest.ts` adaptado (`bun run test:db`).
- Siguen pasando: `pdf-generation.test.ts`, `components/`, `pages/`.

Prueba manual (Arturo, Chrome en local):
1. Hoy no hay filas `Invoice`: abrir `/api/billing/invoice/<un id cualquiera>` con sesión debe dar 404 y sin sesión 401.
2. Si querés ver el camino completo: con la base de pruebas, crear un pago con factura para tu usuario y comprobar que baja el PDF; con el id de un pago de otra cuenta, 404.

---

## Etapa 6: analítica y facturación (L-07-19)

Estado: hecha (2026-12-27, PR #606, v0.119.4; falta probar analítica con datos y empleado con can_view_reports, ver reviews/stage-6-tests-1.md)
Depende de: etapa 5 (comparte los tests de facturación; la acción #8 de la lista ya queda hecha ahí)
Objetivo: las otras acciones de la lista de A-07-39 piden sesión y el permiso o la suscripción propia, y `logPlanChangeAction` deja de existir (💡).

Tareas:
- [ ] `features/analytics/actions/get-analytics-{kpis,chart,top-products,channel-breakdown}.action.ts` (4): `requireAuth` + `requireStoreAccessForAction(storeId, dbUser.id, 'can_view_reports')` después de validar (§4.7, 💡 10.14).
- [ ] Leer el `where` de las 4 `features/analytics/data/get-analytics-*.data.ts` y confirmar que filtran por `storeId` junto con `branchId`; si falta alguno, anotarlo como hallazgo y corregir solo esa consulta.
- [ ] `features/billing/actions/get-billing-history.action.ts` y `get-subscription-status.action.ts`: sesión y suscripción propia (§4.8); mantener la firma y no tocar `profile/billing/(history)/page.tsx`.
- [ ] 💡 (10.1, recomendado) borrar `features/billing/actions/log-plan-change.action.ts`, su línea en `features/billing/actions/index.ts:6` y `planChangeInputSchema`/`PlanChangeInput` de `features/billing/schemas/billing.schema.ts` (`:119`, `:149`). Antes, repetir el Grep de `logPlanChangeAction|planChangeInputSchema|PlanChangeInput`. **Si se decide proteger**: sesión, suscripción propia, `initiatorType: 'OWNER'` e `initiatorId` de la sesión (§4.9).
- [ ] Adaptar `__tests__/features/billing/server-actions.dbtest.ts` para `getBillingHistoryAction` y `getSubscriptionStatusAction` (mock de `requireAuth`).
- [ ] Grep final: ninguna acción de `features/analytics/actions/` ni de `features/billing/actions/` queda sin `requireAuth`.

Criterio de terminado:
- Las acciones de la lista (con la #8 de la etapa 5) rechazan sin sesión.
- Analítica: dueño y empleado con `can_view_reports` ven datos; empleado sin permiso y tienda ajena, no.
- La página de historial de facturación y la de analítica funcionan igual.

Tests de la etapa:
- `features/analytics/__tests__/actions-auth.test.ts` y `__tests__/features/billing/actions-auth.test.ts` (nuevos): ver §9, etapa 6.
- Siguen pasando: `features/analytics/__tests__/*`, `__tests__/features/billing/pages/`.

Prueba manual (Arturo, Chrome en local):
1. Con el dueño: abrir `/stores/<tienda>/analytics` y cambiar el período. Se ve igual.
2. Con un empleado sin `can_view_reports`: la página sigue mostrando "Sin acceso" como hoy.
3. Con un usuario PRO (o FREE si no hay): abrir Mi plan y el historial de facturación (`/profile/billing`). Carga y pagina; en FREE se ve la lista vacía como hoy.

---

## Etapa 7: tope, redirecciones y tipo de `oauth-photo` (L-07-20 parte)

Estado: hecha (2026-12-25, PR #605, v0.119.3; opción 10.12-A; ver reviews/stage-7-tests-1.md)
Depende de: nada. **Antes de implementar, Arturo responde 10.12 (A o B) y 10.9 (pedir sesión: sí o no)**; el implementador no elige solo.
Objetivo: `app/api/oauth-photo` corta descargas mayores al tope y, 💡 si se acepta 10.12-A, valida el host de cada redirección (sin romper la foto de Facebook) y solo sirve `image/*`.

Contexto verificado (spec §4.10): la URL sale de `identity_data.avatar_url` de Supabase (`profile-header-visual.tsx:75-79`, `user-profile-header.tsx:85-86`); la de Facebook luce `https://graph.facebook.com/<id>/picture?type=large` y ese endpoint redirige al CDN `*.fbcdn.net`, que no está en `OAUTH_PHOTO_ALLOWED_HOSTS`. Por eso `redirect: 'manual'` con «3xx → 502» **no** se usa.

Tareas:
- [ ] `features/profile/constants/oauth-photo.constants.ts`: `OAUTH_PHOTO_MAX_BYTES = 2 * 1024 * 1024`. 💡 (10.12-A) `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES = ['fbcdn.net']` (suma `fbsbx.com` o `googleusercontent.com` solo si la prueba manual los necesita, y entonces el host exacto observado, p. ej. `lh4.googleusercontent.com`, antes que el sufijo; cada alta justificada por escrito en el PR).
- [ ] `app/api/oauth-photo/route.ts`: revisar `Content-Length`, leer el cuerpo en streaming sumando bytes, `413` al pasar el tope, resto igual (§4.10).
- [ ] 💡 (10.12-A) `oauth-photo.constants.ts`: `OAUTH_PHOTO_FETCH_TIMEOUT_MS = 5000` y `OAUTH_PHOTO_ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']`; una sola función `isAllowedOauthPhotoUrl(url, { allowRedirectHosts })`: exige `https:`, `port === ''`, `username === ''`, `password === ''` y compara `hostname` (sufijos con `hostname === s || hostname.endsWith('.' + s)`, nunca `includes`).
- [ ] 💡 (10.12-A) `route.ts`: validar el `src` inicial con esa función (solo `OAUTH_PHOTO_ALLOWED_HOSTS`, si no 403 como hoy); `fetch(url, { redirect: 'manual', headers: { Referer: '' }, signal: AbortSignal.timeout(OAUTH_PHOTO_FETCH_TIMEOUT_MS) })` en un bucle de hasta 3 saltos; en cada 3xx, `body?.cancel()`, resolver `Location` contra la URL actual y validarla con la misma función (hosts de origen o `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES`); si no pasa, `502` sin hacer esa petición. Tipo fuera de `OAUTH_PHOTO_ALLOWED_CONTENT_TYPES` (SVG incluido) o ausente: `body?.cancel()` y `415`; también `body?.cancel()` antes del `413`. Quitar el respaldo `?? 'image/jpeg'` y sumar `X-Content-Type-Options: nosniff` a la respuesta 200.
- [ ] 💡 (10.12-B, si Arturo lo elige) en cambio: dejar `fetch` como hoy, solo tope y `image/*`, y anotar «sigue redirecciones sin revalidar» como pendiente en `legal/06` y en la etapa 8.
- [ ] 💡 (10.9-A, si Arturo lo acepta) `requireAuth` al inicio del `GET` con `401` sin sesión; se suma un caso al test.

Criterio de terminado:
- Una imagen normal de Google **y la foto de Facebook** se ven igual en el selector de avatar; una respuesta mayor al tope da 413.
- 💡 Una redirección a un host no permitido (o `http:`, o más de 3 saltos) da 502 sin pedir el destino; un tipo que no es imagen, 415.

Tests de la etapa:
- `__tests__/app/api/oauth-photo-route.test.ts` (nuevo): `fetch` mockeado; con `Content-Length` sobre el tope, sin `Content-Length` y cuerpo grande, imagen chica, host no permitido; 💡 `graph.facebook.com/<id>/picture` → 302 a `https://scontent-xxx.xx.fbcdn.net/...` → se sirve la imagen; 💡 302 a host no permitido, a `http:` y a `fbcdn.net.evil.example` → 502 y sin segunda petición; 💡 más de 3 saltos → 502; 💡 `Content-Type` no imagen → 415; 💡 `image/svg+xml` → 415; 💡 la respuesta 200 lleva `X-Content-Type-Options: nosniff`; 💡 `src` inicial con puerto o con usuario/contraseña → 403 sin petición; 💡 `fetch` con `signal` y `body.cancel()` en 3xx intermedia, 413 y 415; 💡 sin sesión → 401 (solo si 10.9-A).

Prueba manual (Arturo, Chrome en local):
1. Iniciar sesión con Google o usar una cuenta que ya tenga foto de Google: abrir el perfil y el selector de avatar. La foto se ve (si no se ve, es señal de que Google redirige a otro `lh*.googleusercontent.com` o responde otro tipo: avisar).
2. 💡 **Caso Facebook (nuevo, rev. 2)**: con una cuenta que tenga Facebook conectado en Cuentas conectadas, abrir el selector de avatar (perfil y perfil público `/u/<usuario>`). La foto de Facebook se ve. Si no se ve, mirar en la pestaña de red la respuesta de `/api/oauth-photo` (502 = el host de la redirección no está permitido: anotar cuál `Location` devolvió Meta y avisar antes de agregar un host). Si no hay una cuenta con Facebook para probar, se anota como no probado.
3. Abrir `/api/oauth-photo?src=https://lh3.googleusercontent.com/<foto tuya>` en una pestaña: devuelve la imagen. Hacer lo mismo con `https://graph.facebook.com/<id de Facebook>/picture?type=large` si tenés el id.
4. Con un host no permitido en `src`: 403 (como hoy).
5. (Solo si se acepta 10.9-A) abrir el paso 3 en una ventana sin sesión: 401.

---

## Etapa 8: cierre de documentos (sin código)

Estado: hecha (2026-12-27)
Depende de: etapas 1 a 7 hechas (o decididas fuera)
Objetivo: dejar el registro legal y el spec al día sin bloquear el merge de ninguna etapa de código.

Tareas:
- [x] `agent-os/legal/06-propuesta-de-cambios-en-la-app.md`: una fila en el Registro («Seguridad y acceso a datos», estado «anotado») y marcar L-07-01, L-07-02, L-07-05, L-07-19 y L-07-20 (parte) como hechas en la sección 16. Si 10.11 o 10.12 se rechazan, anotarlos como pendientes.
- [x] Repaso de `spec.md` contra lo implementado y sección «Lo que cambió al implementar» si hubo diferencias.

Criterio de terminado:
- Registro de `legal/06` actualizado y spec coherente con el código.

Tests de la etapa: ninguno.

Prueba manual: ninguna.

---

## Estimación

| Etapa | Estimación |
|---|---|
| 1 Navi, conversaciones (1a) | 0,5 día |
| 2 Navi, tiendas y cuota (1b) | 0,5 a 0,75 día (más si se acepta 10.13 por los 2 padres y los tests) |
| 3 `"use server"` de suscripciones | 0,15 a 0,25 día (el `build` y la carga de `/products` son lo que más tarda) |
| 4 Mail de soporte | 0,25 día |
| 5 Comprobantes | 0,5 día |
| 6 Analítica y facturación | 0,5 día (menos si se borra `logPlanChangeAction`) |
| 7 `oauth-photo` | 0,35 a 0,5 día (con 10.12-A: bucle de redirecciones, constante y más tests; menos con B) |
| 8 Cierre de documentos | 0,1 día |
| Revisión de Horacio y prueba manual | 0,5 día aparte, no contado arriba |
| **Total** | **unos 2,8 a 3,4 días de trabajo, más 0,5 día de revisión** (misma cifra que spec §11) |

Supuestos: una sesión por etapa; los tests de base (`*.dbtest.ts`) se corren en la máquina de Horacio con la base local de pruebas o se dejan escritos y se corren en la revisión; el punto de control confirma las decisiones 💡 del spec (10.1, 10.2, 10.3, 10.6, 10.9, 10.11 a 10.14) antes de empezar; ninguna etapa pasa de unos 15 archivos de código (la 2 es la más grande si se acepta 10.13: unos 11 archivos entre acciones, hook, componentes, tipos y tests).
Orden de merge: 1 antes que 2 (mismos archivos de tipos y `data/index.ts`); el resto no comparte archivos y puede ir en cualquier orden.
Prioridad si el tiempo aprieta: etapas 1, 2, 3 y 4 antes del lanzamiento público (14 al 18/12); la 5 si hay sesión; 6, 7 y 8 inmediatamente después (spec §11).
