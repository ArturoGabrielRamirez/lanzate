# Verificación cruzada: área 01 Datos personales y privacidad (ola A)

| Campo | Valor |
|---|---|
| Área verificada | 01 Datos personales y privacidad (`agent-os/audits/legal-2026-12/01-datos-personales.md`, pasadas 1a y 1b) |
| Versión auditada | v0.116.0 (commit de `dev` `c9ce2b8bf`) |
| Fecha de la verificación | 2026-12-12 |
| Verificador | V1 (distinto del autor A1; solo leyó el informe terminado y el código) |
| Método | Lectura de código con Read, Grep y Glob; evidencia y patrones propios. Normas reabiertas con WebFetch. No se corrió la app, ni Prisma, ni la base; no se leyó `.env`. |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Convención: `confirmada` = el código dice eso; `imprecisa` = sentido correcto pero línea, nombre o alcance mal; `errónea` = el código dice otra cosa o no existe. «(neg)» marca una afirmación negativa que se volvió a buscar con otros patrones y carpetas que los del autor. No se valoró severidad ni interpretación jurídica.

## 1. Muestra (a): brechas «bloquea lanzar» y «bloquea cobrar» (100%)

La lista de la sección 3 del informe se confirma: bloquea lanzar son L-01-01, 04, 05, 06, 10, 20, 22, 26, 29 y 30 (diez); bloquea cobrar son cero (revisé las 34 filas de severidad, ninguna lo dice). Totales de la sección 3 (10 / 18 / 6 = 34) coinciden con el recuento de filas.

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-01-01 (A-01-32): IP, navegador y motivo quedan en `user_deletion_logs` | confirmada | `deletion.service.ts:95-102` escribe `reason`, `ipAddress`, `userAgent` en la fila `REQUEST`; `deletion.service.ts:204-210` en la `CANCEL` (conserva IP y navegador); `add_deletion_cron.sql:151-161` solo hace `INSERT` y el `UPDATE` de `users` (`:118-148`) no toca esa tabla. Grep propio `user_deletion_logs` en todo el repo sin `node_modules`/`agent-os`: solo migración de creación, esquema, el SQL y el `INSERT`; no hay `update/delete`. `docs/account-delete.md:33` dice «borra deletion_reason/ip/user_agent» (se ve en Grep de `account_locked_until`). | ninguna |
| L-01-04 (A-01-60): fila completa de `User` de cada empleado al navegador | confirmada | `get-store-employees.data.ts:19-21` `include: { user: true }`; `employees/page.tsx:60` la lee, `:76-77` la pasa a `EmployeesPageContent`; `employees-page-content.tsx:1` es `'use client'`. Guarda de página `:45-48` exige dueño o `can_manage_employees` (coincide con el texto de la brecha). | citar `page.tsx:60` en vez de `:59-60` (cosmético) |
| L-01-05 (A-01-61): fila completa de `User` de quien invita | confirmada | `get-store-invitation-by-token.data.ts:18-21` `invitedBy: true`; `invite/[token]/page.tsx:27,39` la lee y `:115` renderiza `<InvitationAcceptForm invitation=...>`; `invitation-accept-form.tsx:1` `'use client'`, `:59-61` usa `invitedBy.email`. | ninguna |
| L-01-06 (A-01-81, 82, 86): perfil nace público, feed con compras | confirmada | `schema.prisma:331-335` los cinco interruptores `@default(true)`; `get-public-activity-sources.data.ts:50-66` trae pedidos `COMPLETED` con nombre de tienda y fechas, `:56` por email en POS; `public-profile.constants.ts:17-40` lista fija de campos; `user-profile-header.tsx:197-201` ubicación solo si `showLocation`. | ninguna |
| L-01-10 (A-01-57, 58): checkout sin aviso de privacidad ni versión aceptada | confirmada (neg) | Grep propio `privacy\|privacidad\|PRIVACY\|legal\|SALES_TERMS\|termsAccepted\|acceptedTerms\|consent` en `features/storefront` (sin tests): solo `checkout-form.tsx:98,630,632` (texto de la tienda), `storefront-footer.tsx:34,127-128` y `legal-content-dialog.tsx`; en `app/[locale]/s`: solo `checkout/page.tsx:16-78` (carga `SALES_TERMS` de la tienda). `schema.prisma:1244-1329` (`Order`) sin campo de versión (leí 1244-1313). Diálogo `checkout-form.tsx:622-638` coincide. | ninguna |
| L-01-20 (A-01-95, 96): pantallas dicen borrado/anonimización total | confirmada | `es.json:7167` («serán eliminados permanentemente»), `:7146` («eliminada permanentemente luego de un período de gracia de 30 días»), `:7123` («Toda tu información personal ha sido anonimizada según los requisitos del RGPD (Art. 17)»); `DeletionExecutedEmail.tsx:22-27`; `deletion.constants.ts:55`. Lo que queda: ver filas A-01-90 y A-01-96 más abajo. | ninguna |
| L-01-22 (A-01-91): job de anonimización manual y programación de producción comentada | confirmada (código); estado en producción sigue `no verificado` | `add_deletion_cron.sql:5-6` («Run this file manually»), `:173-177` programación de producción comentada, `:187-191` programación de prueba activa (`* * * * *`). Filtro por `is_anonymized`: `getActiveSubscriptionsOfAnonymizedOwners.data.ts:17`, `get-stores-of-anonymized-owners.data.ts:15`, `get-anonymized-users-with-media.data.ts:15`, `get-anonymized-users-without-auth-purge.data.ts:15` (los cuatro). `vercel.json:3-6` las cuatro tareas a las 03:30. `cron.job` no se puede ver desde el repo. | ninguna |
| L-01-26 (A-01-121): email como semilla de DiceBear y publicado | confirmada | `dicebear.ts:2-4` `seed=${encodeURIComponent(email)}`; `media-selector-dialog.tsx:131-135` genera las URL con `userEmail`, `DICEBEAR_STYLES` tiene 30 estilos (`dicebear.constants.ts:3-32`); `user-profile-header.tsx:205-213` pasa el email del dueño y `onSelect`; `update-avatar.action.ts:19-32` acepta cualquier URL y la guarda con `updateUserAvatarData`; `public-profile.constants.ts:21` incluye `avatarUrl`; `u/[username]/page.tsx:72-73` la pone en `og:image`; `avatar.tsx:41` la pinta. Corroboración en test `prisma-schema-integrity.test.ts:148` (URL con `seed=user@example.com`). | ninguna |
| L-01-29 (A-01-127): nada en el repo sostiene contratos ni regiones (neg) | confirmada | Grep propio `aaip\|agencia de acceso\|datos personales\|inscripci\|habeas` en `app features components lib messages`: solo `build-system-prompt.service.ts:88` y `DeletionExecutedEmail.tsx:26`; `vercel.json` leído completo: sin `regions`; no hay cláusulas ni consentimiento de transferencia en `messages` ni en la pantalla de aceptación (`es.json:8494-8495,8518`). | ninguna |
| L-01-30 (A-01-126): sin registro AAIP en el código (neg) | confirmada | Mismo Grep anterior (0 resultados relevantes); `Glob **/{sitemap,robots}*` y `Grep` sin hallazgos de inscripción. | ninguna |
| «bloquea cobrar = 0» | confirmada | Leí la columna Severidad de las 34 filas de la sección 3 (líneas 363-401 del informe): ninguna dice «bloquea cobrar». | ninguna |

## 2. Muestra (d): normas marcadas «comprobadas» (100%)

Fuente reabierta con WebFetch el 2026-12-12: `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto`. Respondió con citas literales de cada artículo pedido.

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| Ley 25.326 art. 2 (definición de dato personal) | confirmada | «Información de cualquier tipo referida a personas físicas o de existencia ideal determinadas o determinables». | ninguna |
| art. 4 inc. 1 | confirmada | «ciertos, adecuados, pertinentes y no excesivos en relación al ámbito y finalidad». | ninguna |
| art. 4 incs. 5 y 7 | confirmada (cita) | Inc. 5: «datos total o parcialmente inexactos, o que sean incompletos, deben ser suprimidos y sustituidos»; inc. 7: «deben ser destruidos cuando hayan dejado de ser necesarios o pertinentes». Observación sin juicio jurídico: la cita del inc. 5 trata de datos inexactos o incompletos; la fila la usa para «retención y conservación» (sección 5 del informe). El autor ya lo deja como fragmento. | agregar que el inc. 5 es sobre inexactitud, para que el uso en L-01-01, 21 y 23 no se lea como regla de plazo |
| art. 5 inc. 1 | confirmada | «consentimiento libre, expreso [e informado]»; la fuente devolvió el texto partido, con «e informado» intercalado. | ninguna |
| art. 6 | confirmada | «Cuando se recaben datos personales se deberá informar previamente a sus titulares en forma expresa y clara:». | ninguna |
| art. 9 inc. 1 | confirmada | «medidas técnicas y organizativas que resulten necesarias… evitar su adulteración, pérdida, consulta o tratamiento no autorizado». | ninguna |
| art. 12 incs. 1 y 2 | confirmada | Inc. 1 prohíbe la transferencia con países sin protección adecuada; inc. 2 lista cinco excepciones (a a e: colaboración judicial, datos médicos, transferencias bancarias o bursátiles, tratados, cooperación contra crimen organizado). Ninguna nombra «contrato» ni «consentimiento», como dice el autor. | ninguna |
| art. 14 incs. 2 y 3 | confirmada | Inc. 2: «dentro de los diez días corridos de haber sido intimado fehacientemente»; inc. 3: gratuito «a intervalos no inferiores a seis meses, salvo… interés legítimo». | ninguna |
| art. 16 inc. 2 | confirmada | «en el plazo máximo de cinco días hábiles de recibido el reclamo del titular… o advertido el error o falsedad». | ninguna |
| art. 21 inc. 1 | confirmada | «Todo archivo, registro, base o banco de datos público, y privado destinado a proporcionar informes debe inscribirse en el Registro que al efecto habilite el organismo de control». | ninguna |

Las normas marcadas «a confirmar» (Decreto 1558/2001, CCyC 328, RGPD, LGPD) no se tocaron, como pide el spec.

## 3. Muestra (b) y (c): resto de las secciones 2 y 3

Mitad por una de cada cuatro desde la primera y mitad afirmaciones negativas; como la muestra salió muy por encima del mínimo de 12, se amplió para cubrir todas las tablas de la sección 2 y todas las filas de la sección 3.

### 3.1 Inventario por tabla (2.1)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-01-01 `User` | confirmada | `schema.prisma:297,302,306,307,314,315,338-348`; interruptores `:331-335`. | ninguna |
| A-01-02 `UserDeletionLog` | confirmada | `schema:389` Cascade; lectura solo en `get-deletion-state-by-code.data.ts:24,36` (`select userId` e `id`, página de estado por código de Facebook), `deletion.service.ts:176,182`: no hay pantalla que lo muestre. | ninguna |
| A-01-03 `ActivityLog` (neg: IP y navegador nunca se escriben) | confirmada | Grep propio `ipAddress\|userAgent\|user_agent\|ip_address` en `app features lib hooks components` (`*.ts,*.tsx`): solo baja de cuenta, Facebook (`facebook/data-deletion/route.ts:89-90`), el pase de `insert-activity-log.data.ts:64-65` y el tipo `activity-log.types.ts:27-28`; ningún llamador de `insertActivityLog` pasa `ipAddress`. | ninguna |
| A-01-06 `Branch` | confirmada | `storefront-footer.tsx:43,63-78` pinta teléfono, email y dirección. | ninguna |
| A-01-09 `Order` / acceso sin permiso | confirmada | `schema:1262-1266,1303`; `get-store-orders.action.ts:12-14` llama `requireStoreAccessForAction(filters.storeId, dbUser.id)` sin permiso (`require-store-access.service.ts:87-94`, parámetro opcional); `get-store-orders-paginated.data.ts:82,90,91`. | ninguna |
| A-01-10 `ProductReview` (neg: sin UI) | confirmada | `schema:1419` Cascade; `get-public-activity-sources.data.ts:31-43`; Grep propio `createReviewAction\|createReviewService\|create-review` en `app features components lib hooks`: solo acción, servicio y barrels (`actions/index.ts:29`, `services/index.ts:23`). | ninguna |
| A-01-13, 14 `UserFollow`, `ProductLike` | confirmada | `schema:1757-1758,1782`. | ninguna |
| A-01-16 `LikeEvent` | confirmada | `schema:1810-1831` (sin FK, sin IP). | ninguna |
| A-01-17 `StoreEmployee` (neg: `notes` sin uso) | confirmada | `schema:1861,1864,1872`; `edit-employee-dialog.tsx:61,145`; Grep propio `notes` (insensible) en `features/employees`: 0 coincidencias. | ninguna |
| A-01-18 `StoreInvitation` | confirmada | `schema:1915`; SQL `add_deletion_cron.sql:104-106`. | ninguna |
| A-01-21 `Notification` | confirmada | `schema:2260` Cascade. | ninguna |
| A-01-23 `PublicRateLimit` (estaba `no verificado`) | confirmada, resuelta | `hit-public-rate-limit.data.ts:5-6,31-33`: al abrir ventana nueva (`hits === 1`) hace `deleteMany` de ventanas de más de 24 h. La poda existe en código. | actualizar A-01-23 y R-01-20 de «no verificado» a «verificado» (poda en `hit-public-rate-limit.data.ts:31-33`, retención 24 h) |
| A-01-27 `LegalContent` | confirmada | `schema:396-407` (`docType @unique`, sin columna de idioma). | ninguna |

### 3.2 IP, archivos, aceptación, edad (2.2 a 2.4)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-01-30 IP de alta | confirmada | `app/auth/callback/route.ts:174-177` (primera entrada de `x-forwarded-for`), `:187` pasa a `ensureDbUserService`, `:262-266` aceptación después. | ninguna |
| A-01-31 IP de baja (cabecera completa) | confirmada | `request-deletion.action.ts:124-128` (sin `split`, relleno `127.0.0.1` y `Unknown`); `deletion.service.ts:66-67,153`. | ninguna |
| A-01-34 hash de IP sin purga | confirmada | Grep propio `clientIpHash` en `app features lib`: solo escritura (`create-storefront-order.service.ts:95`, `create-withdrawal-request.service.ts:90`) y conteos; ningún `update` que lo anule. | ninguna |
| A-01-40, 41 buckets y URL pública | confirmada | `storage-paths.ts:9-18`, `:42-47`; `upload-media.action.ts:64` `getPublicUrl`. | ninguna |
| A-01-42 purga solo `avatars`/`banners` (neg) | confirmada | `purge-anonymized-profile-media.service.ts:34-41,49-52`; Grep propio `storage.from(` en `app features lib components hooks`: `remove` solo en esa purga y en `delete-media.action.ts:42`. | ninguna |
| A-01-43 `AiMessage.imageUrls` (estaba `no verificado`) | confirmada, resuelta (neg) | Grep propio `imageUrls` en `app features lib components hooks`: solo `append-message.data.ts:11,22,29` y `ai-assistant.types.ts:329`; ningún llamador la pasa, así que hoy queda siempre `[]`. | cambiar A-01-43 a «verificado (neg): ningún código escribe `imageUrls`; el campo está vacío» |
| A-01-44 origen de la foto de Google (estaba `no verificado`) | confirmada, resuelta | La foto no se copia sola: `profile-header-visual.tsx:75` y `media-selector-dialog.tsx` ofrecen `identity_data.avatar_url` y la persona elige; se guarda con `updateAvatarAction` (`update-avatar.action.ts:26-32`). `user-avatar-container.tsx:29` solo la muestra como respaldo, sin guardarla. | cambiar A-01-44 a «verificado»: el origen es una elección de la persona en el selector |
| A-01-50 registro sin casilla | confirmada | `route.ts:168-187,262-266`; `es.json:8494-8495` solo en `/accept-terms`. | ninguna |
| A-01-51 solo se muestra `TERMS` | confirmada | `accept-terms/page.tsx:23` (`getLegalContentService('TERMS')`) y `:85-103`; `:54` aviso de consentimiento con ambos nombres. | ninguna |
| A-01-52 solo última versión y fecha | confirmada | `accept-terms.data.ts:14-22` (`update` sobre `User`). | ninguna |
| A-01-53 puerta solo de `TERMS` | confirmada | `needs-terms-acceptance.ts:9-15`; `private-shell.tsx:55,98`; `issue-store-session.service.ts:118,124`. | ninguna |
| A-01-54 edad | confirmada | `age.constants.ts:2,5` (18 y 120); `accept-terms.schema.ts:9-21`; `age.ts:36-40`. | ninguna |
| A-01-55 hora local del servidor | confirmada | `age.ts:29-31` (`today.getFullYear/getMonth/getDate`). | ninguna |

### 3.3 Empleados, mails y perfil (2.5 a 2.7)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-01-62 sueldo excluido del log | confirmada | `activity-diff-fields.constants.ts:3` («Sensitive fields such as salary are left out on purpose»). | ninguna |
| A-01-63 sin invalidación de sesión (neg) | confirmada | Grep propio `signOut\|admin\.\|invalidate\|revokeSession\|banned` en `features/employees`: 0. | ninguna |
| A-01-64 cancelar invitación | confirmada | `cancel-invitation.action.ts:20-25`. | ninguna |
| A-01-70, 71 seis plantillas y datos | confirmada | `Glob supabase/email-templates/*`: seis `.html` más el README; Grep propio de variables en `build-supabase-email-templates.tsx:40,53,59,68,79-80,86,101,113`. | ninguna |
| A-01-72 vencimientos (no verificado) | confirmada en el repo; sigue `no verificado` | Textos en `build-supabase-email-templates.tsx:41,69,104,114` (24 h, 5 min, 1 h, «pronto»). El valor real es config del panel de Supabase: no resoluble leyendo código. | ninguna |
| A-01-73 proveedor de correo de Supabase Auth (no verificado) | sigue `no verificado` | Config del panel; no hay SMTP en el repo. | ninguna |
| A-01-74 pie de mails | confirmada | `EmailFooter.tsx:13-50` (logo y fecha; enlace solo a `LANZATE_URL`); `constants.ts:15` `LOGO_URL = BRAND_LOGO_URL`; `brand-assets.constants.ts:10` `https://lanzate.app/...`. | ninguna |
| A-01-75 `otp_codes` (estaba `no verificado`; la 1b lo resolvió) | confirmada | `add_otp_codes.sql:17-24` (`email`, `code`, `expires_at`, `used`), políticas solo `INSERT/UPDATE/SELECT` (`:40-59`); `consume-otp-code.data.ts:14-33` marca `used` y no borra; Grep propio `otp_codes`: sin `delete`. | ninguna |
| A-01-80 `User` sin teléfono (neg) | confirmada | Grep propio `phone` (insensible) en `schema.prisma`: solo `:581` (`Branch`), `:1266` (`Order`), `:2206-2221` (`WhatsappSession`); ninguno dentro de `User` (`:295-374`). | ninguna |
| A-01-83 perfil privado muestra encabezado | confirmada | `u/[username]/page.tsx:120,142-149,191-198`; `generateMetadata` `:63-76` sin mirar `profileIsPublic`; `user-profile-header.tsx:184-201`. | ninguna |
| A-01-84 sin `noindex` ni sitemap (neg) | confirmada | `page.tsx:56-60` `robots` solo si no existe; `Glob **/{sitemap,robots}*` en todo el repo: solo documentación de Next dentro de `node_modules`; no hay `sitemap` ni `robots` en `app` ni `public`. | ninguna |
| A-01-85 POS por email | confirmada | `get-public-activity-sources.data.ts:54-57`. | ninguna |

### 3.4 Baja de cuenta (2.8)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-01-87 solicitud | confirmada | `request-deletion.action.ts:26-34` (10 caracteres vía `MIN_DELETION_REASON_LENGTH`, `deletion.constants.ts:42`), `:99-120` reautenticación, `:122-135`, `:140-146` cookie 31 días; `deletion.service.ts:46-48,59-73,95-118`. | ninguna |
| A-01-88 efectos inmediatos y cancelación | confirmada | `deletion.service.ts:75-93,137-221` (la cancelación anula `deletion_*` en `users` y deja el log). | ninguna |
| A-01-89 gracia 30 días o 2 minutos | confirmada | `deletion.constants.ts:19,22,25`; `deletion-calculator.ts:43-52`. | ninguna |
| A-01-90 qué hace el SQL | confirmada | `add_deletion_cron.sql:104-106,110-115,121-123,125-127,130-132,136,138-142,144-147,151-161`; no toca `supabase_user_id`, `signup_*`, `avatar_url`, `banner_url` ni otras tablas (lectura completa del archivo). | ninguna |
| A-01-92 cadena de tareas | confirmada | `force-close-abandoned-stores.service.ts:132-145,160-169`; `cancel-anonymized-subscriptions.service.ts:35-59`; `purge-anonymized-profile-media.service.ts:49-54`; `purge-anonymized-auth-users.service.ts:53-74`; `vercel.json:3-6`. | ninguna |
| A-01-93 «bloqueo 7 años» es solo una fecha (neg) | confirmada | Grep propio `accountLockedUntil\|account_locked_until\|legalRetentionUntil` en todo el repo sin `node_modules/.next/agent-os/__tests__`: solo tipos, `get-user-for-deletion.data.ts:28`, `deletion-calculator.ts:120,148`, comentario `follow-user.service.ts:24`, esquema, migración y SQL; ninguna condición lo aplica. | ninguna |
| A-01-94 `cleanup_*` no existen (neg) | confirmada | Grep propio `cleanup_user\|cleanup_expired\|cleanupUser\|cleanupExpired` en todo el repo sin `node_modules/.next/agent-os`: 0 archivos. | ninguna |
| A-01-96 qué queda por tabla (`EmailChangeRequest`, `otp_codes`, `User`) | confirmada | Grep propio `emailChangeRequest.(delete\|update...)`: un solo `delete` en `request-email-change.service.ts:67`; `schema:451-467`; `otp_codes` ver A-01-75. | ninguna |

### 3.5 Derechos, terceros, AAIP, comunicaciones (2.9 a 2.12)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-01-99, 101 sin acceso ni exportación (neg) | confirmada | Grep propio `export.*(user\|account\|my).*data\|descargar\|download.*data\|portab\|data-export\|takeout` en `app features components lib`: sin función de exportar datos de persona; `\.csv\|text/csv` en `features/profile`: 0; `features/activity-log/utils/build-activity-log-csv.ts` existe (CSV de la tienda). | ninguna |
| A-01-102 supresión | confirmada | `deleteConversationData` solo en `evict-conversations.service.ts:20,35` (Grep propio `deleteConversation` en `app features lib components hooks`). | ninguna |
| A-01-103 comprador invitado sin derechos (neg) | imprecisa | Sentido correcto: `s/[subdomain]/orders/[orderId]/page.tsx:1-8` («orderId in the URL is sufficient»); `canClaimAccount` en `get-storefront-order-tracking.data.ts:146`. Pero el archivo se cita sin carpeta: está en `features/storefront/orders/data/`. | completar la ruta: `features/storefront/orders/data/get-storefront-order-tracking.data.ts:146` |
| A-01-104 sin mecanismo de derivación (neg) | confirmada | Grep propio `derivar\|derivaci\|deriva\|dataSubjectRequest\|privacyRequest\|rightsRequest` en `app features lib components prisma`: solo tests y utilidades ajenas (`crop-css.ts`, tests); el esquema no tiene modelo de solicitudes (lista de modelos por Grep). | ninguna |
| A-01-105 canal de contacto | confirmada | `email.constants.ts:13-18` (`soporte@mail.lanzate.app`); `send-contact-message.action.ts:14-27` (envía, `replyTo`, no guarda); `profile/support/page.tsx:18` es `StoreComingSoon`. | ninguna |
| A-01-111 email en logs | confirmada | `route.ts:188` `console.log(... normalizedEmail)`. | ninguna |
| A-01-112 BotID | confirmada | `instrumentation-client.ts:1,14`; `checkBotId` en `create-guest-storefront-order.action.ts:46`, `guard-storefront-mp-action.service.ts:30`, `create-withdrawal-request.action.ts:30`. | ninguna |
| A-01-113 33 puntos de envío | confirmada | Grep propio `sendEmail\(` en `app features lib`: 36 ocurrencias, 3 en `email.service.ts` (`:9,32` comentarios y `:39` definición); 36 menos 3 da 33. | ninguna |
| A-01-114 MP suscripción | confirmada | `create-subscription-checkout.service.ts:66,68`. | ninguna |
| A-01-115 MP ventas, sin datos del comprador | confirmada | Grep propio `payer` en `app features lib`: ninguna aparición en `create-mp-payment-link.service.ts`; solo lecturas (`get-mp-payment-payer.service.ts:25`, `get-mp-recent-payments.service.ts:29`, `get-pos-mp-transfer-candidates.service.ts:91`). Además `schema.prisma` no tiene ninguna columna `payer*`. | agregar a la fila «no hay columna de pagador en el esquema» (resuelve en parte el «si se guarda: no verificado»; queda abierto si va en un `Json`) |
| A-01-116 Gemini | confirmada | `@ai-sdk/google` importado directo en `ai/chat/route.ts:31`, `whatsapp/webhook/route.ts:21`, `summarize-conversation.service.ts:14`, `scan-product.data.ts:8`, `ai-create-product.data.ts:8`; `scan-product.data.ts:22-35` manda la imagen. | ninguna |
| A-01-118 Meta WhatsApp | confirmada | `whatsapp-api.service.ts:35` URL `graph.facebook.com/v17.0/...`. | ninguna |
| A-01-120 bases de códigos de barras | confirmada | `lookup-barcode.service.ts:27,46` User-Agent con `contacto@lanzate.com`; `:76` clave `user_key`; `:105` `X-Api-Key`. | ninguna |
| A-01-123 Google Maps (alcance estaba `no verificado`) | imprecisa | `branch-hero-card.tsx:14` iframe confirmado, pero el alcance se resuelve: solo lo usa `branch-detail-content.tsx:60`, que se monta en `app/[locale]/(private)/stores/[subdomain]/operations/branches/[branchId]/page.tsx:69`: es el panel interno, no una página pública. El texto de la fila dice «el navegador de quien ve la ficha», correcto, pero 2.10, K-01-13 y L-01-31 lo cuentan entre los pedidos «de visitantes». | aclarar en A-01-123 que el iframe se carga solo en el panel interno de sucursales (personal de la tienda) y sacar Google Maps de la lista de terceros que ven los visitantes en K-01-13, L-01-31 y sección 8 |
| A-01-124 `staticimgly.com` | imprecisa | `use-background-remover.ts:59-60` y `background-removal.worker.ts:19-21` se citan sin carpeta (están en `features/global/hooks/media/` y `features/global/workers/`); ningún `publicPath` en `app features lib` y `node_modules/@imgly/background-removal/dist/index.mjs` contiene la cadena (Grep propio, 1 ocurrencia por archivo del paquete). | completar las rutas |
| A-01-125 `picsum.photos` sin uso (neg) | confirmada | Grep propio `picsum` en todo el repo sin `node_modules/.next/agent-os`: solo `next.config.ts:61`. | ninguna |
| A-01-129 mails de acompañamiento | confirmada | `ensure-db-user.service.ts:74-78` (`¡Bienvenido a Lanzate!`). | ninguna |
| A-01-130 sin baja de mails (neg) | confirmada | Grep propio `unsubscribe\|newsletter\|waitlist\|darse de baja\|opt-out` en `app features lib components hooks scripts supabase prisma`: solo textos de «opt-out» de casillas de pedidos; `profile/settings/notifications/page.tsx:18` es `StoreComingSoon`; `EmailFooter.tsx:10-50` sin enlace de baja. | ninguna |
| A-01-131 sin lista de espera (neg) | confirmada | Mismo Grep (sin `waitlist` en código ni en `prisma`). | ninguna |
| A-01-132 formulario de contacto | confirmada | `send-contact-message.action.ts:12-31`; Grep propio `privacy\|privacidad\|política` en `features/landing`: solo el enlace del pie (`landing-footer.tsx:95`), sin aviso en el formulario (resuelve «aviso: no verificado» para el código, no para los textos de `messages`). | ninguna |

### 3.6 Retención, cotejo y pendientes (2.13, 2.14, 2.1bis)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| R-01-01 sin purga de cuentas inactivas | confirmada (neg) | `vercel.json` completo: 7 crons, ninguno de limpieza de cuentas. | ninguna |
| R-01-14 Navi: 7/30/90 días y ruta sin programar | confirmada | `ai-assistant.constants.ts:40-44`; `app/api/ai/evict/route.ts:17` solo en comentario; no figura en `vercel.json`. | ninguna |
| R-01-15 WhatsApp sin purga (neg) | confirmada | Grep propio `whatsappMessage.delete\|whatsappSession.delete\|purge\|retention\|evict` en `app/api/whatsapp`, `features/whatsapp-bot` y `vercel.json`: sin resultados. | ninguna |
| R-01-18 `otp_codes` sin borrado | confirmada | ver A-01-75. | ninguna |
| R-01-20 poda de `PublicRateLimit` | confirmada, resuelta | ver A-01-23. | pasar a «verificado» |
| K-01-13 «hoy no usa analítica» vs terceros del navegador | imprecisa | Los pedidos del navegador a DiceBear (`avatar.tsx:41`), Unsplash y staticimgly.com están; Google Maps solo corre en el panel interno (ver A-01-123). | sacar «Google Maps» de la frase sobre pedidos del navegador de visitantes |
| P-02 `cleanup_*` faltan (neg) | confirmada | ver A-01-94. | ninguna |
| P-04 `LegalContent` sin idioma | confirmada | `schema:396-407`. | ninguna |
| P-06 cancelar invitación ya corregido | confirmada | `cancel-invitation.action.ts:22-25`. | ninguna |
| P-07 sesión no invalidada (neg) | confirmada | ver A-01-63. | ninguna |
| P-08 reseñas sin UI (neg) | confirmada | ver A-01-10. | ninguna |
| P-15 `<input type="date">` | confirmada | `accept-terms-button.tsx:56`. | ninguna |

### 3.7 Matriz texto/app/brecha (sección 3, el resto)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-01-02 | confirmada | `add_deletion_cron.sql:118-148` no anula `signup_ip_address`/`signup_user_agent`; `route.ts:174-187`. | ninguna |
| L-01-03 (neg) | confirmada | ver A-01-03; texto en `02-politica-de-privacidad.md:33,129` y `provisional/02:33`. | ninguna |
| L-01-07 | confirmada | ver A-01-83 y A-01-84. | ninguna |
| L-01-08 | confirmada | `get-public-activity-sources.data.ts:56`. | ninguna |
| L-01-09 | confirmada | ver A-01-51, 52, 53. | ninguna |
| L-01-11 | confirmada | ver A-01-50; `route.ts:168-187` antes de `:262`. | ninguna |
| L-01-12 | confirmada | `age.ts:29-31`; `schema:303-305` (comentario: fecha nula para quienes aceptaron antes). | ninguna |
| L-01-13 | confirmada | `upload-media.action.ts:64`; `purge-anonymized-profile-media.service.ts:34-52`. | ninguna |
| L-01-14 | confirmada | ver A-01-17 y A-01-62. | ninguna |
| L-01-15 | confirmada | ver A-01-09. | ninguna |
| L-01-16 | confirmada | `supabase/email-templates/` (seis plantillas pegadas a mano, README `:1-22`). | ninguna |
| L-01-17 | confirmada | ver A-01-34. | ninguna |
| L-01-18 | confirmada | `request-deletion.action.ts:124-128`; `facebook/data-deletion/route.ts:89-90`. | ninguna |
| L-01-19 | confirmada | `EmailFooter.tsx:4,15`; `brand-assets.constants.ts:10`. | ninguna |
| L-01-21 | confirmada | `deletion.constants.ts:27-28,55`; `DeletionExecutedEmail.tsx:26-31`; ver A-01-93. | ninguna |
| L-01-23 | confirmada | ver A-01-09, A-01-34; SQL no toca `orders`. | ninguna |
| L-01-24 | confirmada | ver R-01-14 y R-01-15. | ninguna |
| L-01-25 | confirmada | ver A-01-99 a A-01-104. | ninguna |
| L-01-27 | confirmada | ver A-01-75 y A-01-96. | ninguna |
| L-01-28 | confirmada (la parte de código) | `profile/support/page.tsx:18`. El correo del titular en el texto es un dato de `provisional/README.md` que no verifiqué. | ninguna |
| L-01-31 | imprecisa | Enumera Google Maps entre los pedidos «desde el navegador de visitantes»; solo corre en el panel interno (ver A-01-123). El resto de la lista (DiceBear, Unsplash, `staticimgly.com`, mails de Supabase Auth, casilla de soporte) se confirma. | sacar Google Maps o aclarar «solo personal de la tienda» |
| L-01-32 | confirmada | `scan-product.data.ts:22-35` manda la foto; Navi sin imágenes (ver A-01-43). | ninguna |
| L-01-33 | confirmada | ver A-01-129 a A-01-132. | ninguna |
| L-01-34 | confirmada | `route.ts:188`; `create-subscription-checkout.service.ts:68`. | ninguna |

### 3.8 Textos de la sección 1 (extra, fuera de la muestra mínima)

| Fila verificada | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| T-01-01, 02, 03, 04, 06, 10 | confirmada | `02-politica-de-privacidad.md:25,27,29,33,47,129`. | ninguna |
| T-01-12, 13, 15, 17, 18 | confirmada | `es.json:8493`, `:487,489`, `:7123,7146,7167`; `DeletionExecutedEmail.tsx:26-31`; plantillas `build-supabase-email-templates.tsx:41,69,104`. | ninguna |
| T-01-14, 19, 20, 23, 24, 25 | confirmada | `07-preguntas-para-la-abogada.md:94`; `provisional/02:18,57,87-88,93,109`. | ninguna |

## 4. Resumen

| Concepto | Valor |
|---|---|
| Brechas «bloquea lanzar» verificadas | 10 de 10 (100%) |
| Brechas «bloquea cobrar» | 0 existentes (confirmado) |
| Normas «comprobadas» reabiertas | 10 de 10 (WebFetch respondió con el texto de cada artículo) |
| Otras filas de secciones 2 y 3 verificadas | unas 103 filas (agrupadas en las tablas de 3.1 a 3.8; muy por encima del mínimo de 12; cerca de un tercio son afirmaciones negativas) |
| Filas `no verificado` intentadas | 7: resueltas 5 (A-01-23 y R-01-20 como una, A-01-43, A-01-44, A-01-75, A-01-123 en parte); siguen `no verificado` 2 (A-01-72, A-01-73, config del panel) más A-01-91 (consola de Supabase) |

Resultados sobre las filas evaluadas (excluidas las dos que siguen `no verificado`):

| Resultado | Cantidad | Porcentaje |
|---|---|---|
| confirmada | 118 | 95,9% |
| imprecisa | 5 (A-01-103, A-01-123, A-01-124, K-01-13, L-01-31) | 4,1% |
| errónea | 0 | 0% |

Total evaluado: 123 filas o grupos. Erróneas: 0% (umbral de repetición: más de 15%). Erróneas más imprecisas: 4,1% (umbral: más de 30%).

**Decisión: aprobada con correcciones.** Ninguna brecha de severidad alta cambia por lo hallado. Las cinco imprecisas son de ruta incompleta o de alcance de un tercero (Google Maps), no de contenido de hecho sobre datos personales.

Quedan `no verificado` a propósito, sin bajar a hecho: el estado de `cron.job` en producción (A-01-91, L-01-22), la configuración de vencimientos y proveedor de correo de Supabase Auth (A-01-72, A-01-73), regiones y contratos de proveedores, y que los buckets sean públicos.

## 5. Correcciones para el autor

1. **Google Maps (A-01-123, K-01-13, L-01-31, sección 4 y sección 8)**: el iframe de `branch-hero-card.tsx:14` solo se monta en el panel interno de sucursales (`branch-detail-content.tsx:60` desde `(private)/stores/[subdomain]/operations/branches/[branchId]/page.tsx:69`). Aclarar que lo ve el personal de la tienda y sacarlo de la lista de terceros que reciben IP y navegador de visitantes públicos. DiceBear, Unsplash y `staticimgly.com` sí siguen valiendo.
2. **Rutas incompletas**: `get-storefront-order-tracking.data.ts` está en `features/storefront/orders/data/` (A-01-103 y sección 9), y `use-background-remover.ts` y `background-removal.worker.ts` están en `features/global/hooks/media/` y `features/global/workers/` (A-01-124). Escribir la ruta completa.
3. **Filas `no verificado` que se resuelven con código** (actualizar en las secciones 2, 2.13 y 6): A-01-23 y R-01-20 (poda real en `hit-public-rate-limit.data.ts:31-33`, retención 24 h); A-01-43 (ningún código escribe `imageUrls`); A-01-44 (la foto de Google se elige en el selector, no se copia sola, `profile-header-visual.tsx:75`); A-01-115 (el esquema no tiene columna de pagador, queda abierto si va en un `Json`).
4. **Cosmético**: A-01-60 cita `page.tsx:59-60` y la lectura está en `:60` (la llamada `Promise.all` empieza en `:59`); sección 5, fila art. 4 incs. 5 y 7: aclarar que el inc. 5 trata de datos inexactos o incompletos, para que no se lea como regla de plazo.

Archivo escrito por esta verificación: `agent-os/audits/legal-2026-12/verificacion/01-datos-personales-verif.md` (ningún otro archivo tocado).
