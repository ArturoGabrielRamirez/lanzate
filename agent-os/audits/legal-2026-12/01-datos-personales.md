# Área 01: Datos personales y privacidad (pasada 1a)

## Encabezado
| Campo | Valor |
|---|---|
| Área | 01 Datos personales y privacidad |
| Versión auditada | v0.116.0 (commit de `dev` `c9ce2b8bf`; HEAD de la rama de auditoría `4ccad0b6a`) |
| Fecha | 2026-12-08 |
| Auditado por | subagente A1, pasada 1a (ola A) |
| Verificado por | (se completa en la etapa 6) |
| Estado | borrador (solo pasada 1a; la 1b queda pendiente) |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Alcance de esta pasada: preguntas 1, 2, 5, 7, 8, 10, 11 y 12 del área 1. Las preguntas 3, 4, 6, 9 y 13 son de la pasada 1b y figuran en la sección 6 como «pendiente de 1b». La severidad es una valoración de riesgo del proyecto, no un dictamen jurídico. Solo se leyó código y documentos; no se ejecutó nada ni se leyó `.env`.

## 0. Resumen ejecutivo
- Se inventariaron las 32 tablas marcadas «datos de personas» para el área 1 en el mapa del README (sección 2), más IP y navegador (6 lugares), archivos (8 buckets), empleados, aceptación de términos, edad, mails de Supabase Auth y perfil público.
- 19 brechas propuestas (sección 3): **5 bloquean lanzar** (condicionadas o con duda, ver notas), **10 corregir pronto**, **4 puede esperar**. Ninguna bloquea cobrar.
- Lo más grave: (1) `UserDeletionLog` conserva IP completa, navegador y motivo libre después de la «anonimización» y nada lo borra (L-01-01); (2) la página de empleados y la de aceptar invitación mandan al navegador la fila completa de `User` de otra persona, con fecha de nacimiento e IP de alta (L-01-04, L-01-05); (3) el checkout de comprador no muestra aviso de privacidad ni guarda qué versión aceptó, y el perfil público nace público por defecto sin que ningún texto lo diga (L-01-10, L-01-06).
- Lo que el borrador `02` afirma y el código no hace: el registro de actividad **no** guarda IP ni navegador (la columna existe y nadie la escribe) y las «notas» de empleados no se usan en ninguna pantalla.

## 1. Qué dicen los textos
Citas de `agent-os/legal/02-politica-de-privacidad.md` (borrador, sin editar) salvo que se indique. Las pistas se recompararon contra el código en la sección 2.

| ID | Texto (cita corta) | Dónde | Cobertura |
|---|---|---|---|
| T-01-01 | «Fecha de nacimiento y fecha de aceptación de los Términos: se piden al aceptar los Términos... Si la fecha indica que es menor, no se guarda.» | 02 §3.1 (`:25`) | borrador |
| T-01-02 | «Perfil público opcional: foto, banner, biografía, ubicación, y la configuración de qué mostrar.» | 02 §3.1 (`:27`) | borrador |
| T-01-03 | «Datos de colaboradores que carga el titular: rol, permisos, puesto, área, salario, fechas de alta y baja, notas.» | 02 §3.1 (`:29`) | borrador |
| T-01-04 | «dirección IP y navegador al registrarse y al pedir la baja de la cuenta, registro de actividad con IP y navegador, versión de los términos aceptada.» | 02 §3.1 (`:33`) | borrador |
| T-01-05 | «Prevención de fraude: un código derivado de la dirección IP (hash), que no permite recuperar la IP» | 02 §3.2 (`:40`) | borrador |
| T-01-06 | «Hoy Lanzate no usa herramientas de analítica ni de publicidad de terceros.» | 02 §3.3 (`:47`) | borrador |
| T-01-07 | «Baja de cuenta: ... los datos de la cuenta (email, nombre de usuario, perfil) se anonimizan, las fotos de perfil se eliminan... Se conserva un registro del proceso de baja» | 02 §7.2 (`:85`) | borrador |
| T-01-08 | «Los pedidos conservan nombre, email y teléfono del comprador... aun si el comprador da de baja su cuenta.» | 02 §7.3 (`:86`) | borrador |
| T-01-09 | «Usuarios con cuenta propia ... Lanzate es responsable de los datos de la cuenta (perfil, pedidos agrupados en "Mis pedidos", seguidores, "me gusta", reseñas)» | 02 §2.3 (`:19`) | borrador |
| T-01-10 | «IP en claro: al registrarse y al pedir la baja se guarda la IP completa, y el registro de actividad también la guarda.» | 02 puntos a validar 7 (`:129`); 07 pregunta 42 | borrador |
| T-01-11 | La pantalla de aceptación dice «Al hacer clic en "{button}" confirmás que leíste y aceptás nuestros Términos y Condiciones y Política de Privacidad» | `messages/es.json:8518` (`legal.acceptTerms.page.consentNotice`), `en.json:8518` | pantalla |
| T-01-12 | «La usamos solo para comprobar que sos mayor de 18 años. Si sos menor, no se guarda.» | `messages/es.json:8493`, `en.json:8493` (`birthDateHint`) | pantalla |
| T-01-13 | «Tu ubicación aparece visible en tu perfil público.» y «Otros usuarios pueden ver tu historial de actividad pública.» | `messages/es.json:488-489`, `:487` (`en.json:531-532`, `:530`) | pantalla |
| T-01-14 | Provisional: se aclara que «registro de la versión aceptada por el comprador» se incorporará durante la beta (futuro) | `agent-os/legal/07-preguntas-para-la-abogada.md:94` (pregunta 58) | provisional |
| T-01-15 | Mails de autenticación: asuntos y vencimientos («Este enlace expirará en 24 horas», «1 hora», «código expira en 5 minutos») | `supabase/email-templates/README.md:15-22`; `scripts/build-supabase-email-templates.tsx:41,69,104` | pantalla (mail) |

`provisional/02` no se releyó línea por línea en esta pasada (el spec indica que arrastra artículos sin comprobar); queda para el cotejo de la 1b. Sección de textos del titular según `provisional/README.md` (no se repiten).

## 2. Qué hace la app

### 2.0 Reglas de lectura
- «onDelete → User»: lo que dice el esquema hacia `User`. El esquema declara que los usuarios **se anonimizan y nunca se borran** (comentario `prisma/schema.prisma:1769-1771`), así que los `Cascade` hacia `User` son latentes (solo actuarían ante un borrado duro). `Payment` → `Subscription` no declara `onDelete` (`:1189`), lo que equivale a restringir.
- Quién lo ve: «dueño» = `Store.ownerId`; «miembro» = empleado activo de la tienda.

### 2.1 Inventario por tabla (las 32 de «datos de personas» para el área 1, más 2 vecinas)

| ID | Tabla (línea) y datos personales | Finalidad y quién lo ve (evidencia) | onDelete → User (o razón) | Retención hoy | Estado |
|---|---|---|---|---|---|
| A-01-01 | `User` (`schema:295`): `email`, `username`, `displayName`, `profileBio`, `location`, `avatarUrl`, `bannerUrl`, `birthDate :307`, `termsAcceptedVersion :302`, `termsAcceptedAt :306`, `signupIpAddress :314`, `signupUserAgent :315`, campos `deletion*` `:338-348`, `supabaseId :297` | Cuenta, perfil público, prueba de edad y de aceptación. El perfil público lo ve cualquiera con el `username`, con la lista fija `publicProfileUserSelect` (`features/user-profile/constants/public-profile.constants.ts:17-40`). Dueño de tienda y miembros con `can_manage_employees` reciben la fila completa de sus empleados (ver A-01-60) | (es la raíz) | Hasta la anonimización (job manual, ver 1b); `signup_*` y `supabaseId` no los limpia el SQL (`add_deletion_cron.sql:118-148`) | verificado |
| A-01-02 | `UserDeletionLog` (`:377`): `reason`, `ipAddress`, `userAgent`, `additionalData` | Auditoría de la baja; escrito en `requestDeletionService` con IP, navegador y motivo (`features/profile/services/deletion.service.ts:95-102`). Lo lee el flujo de cancelación; no se encontró pantalla de lectura (no verificado) | `Cascade` (`:389`) | Sin plazo: el SQL solo hace `INSERT` (`add_deletion_cron.sql:151`) y no hay `update/delete` del modelo en `app/features/lib` (Grep `userDeletionLog\.(update\|delete...)`, 0 coincidencias) | verificado |
| A-01-03 | `ActivityLog` (`:427`): `userId`, `ipAddress :436`, `userAgent :437`, `metadata` (incluye nombre legible de la entidad, `insert-activity-log.data.ts:49-53`) | Historial de la tienda; un dueño o empleado lo ve en «Actividad» (pantalla no leída en 1a). **IP y navegador no se escriben nunca** por la app: el único `ipAddress:` del código fuera de la baja es la llamada de baja de Facebook y va a `requestDeletionService` (`app/api/auth/facebook/data-deletion/route.ts:89-90`) | `Cascade` (`:441`); `store` `SetNull` (`:442`) | Sin plazo (no se encontró purga; Grep `activityLog\.(delete\|deleteMany)` 0) | verificado |
| A-01-04 | `EmailChangeRequest` (`:451`): `oldEmail`, `newEmail` | Confirmar cambio de correo; solo la cuenta | `Cascade` (`:467`) | sin plazo hallado | verificado (esquema) |
| A-01-05 | `Store` (`:517`): nombre, descripción, logo, banner (de la tienda; contacto en `Branch`) | Tienda pública; dato de persona si el titular es persona física | `Cascade` desde `ownerId` (`:540`) | la tienda se cierra con `deletedAt`, no se borra (`:534-537`) | verificado |
| A-01-06 | `Branch` (`:578`): `phone`, `email`, `address`, `openingHours` | Se muestran en el pie de la tienda pública (`features/storefront/components/storefront-footer.tsx:43,63-78`) | `Cascade` desde `Store` (`:606`); no hay FK a `User` | archivo, no se borra (`:592-595`) | verificado |
| A-01-07 | `ProductImage` (`:1056`): `url` de fotos de producto (contenido; puede mostrar personas) | Público en la tienda | `Cascade` desde `Product` (`:1076`) | sin purga al cerrar tienda (ver A-01-42) | verificado |
| A-01-08 | `Invoice` (`:1197`): `customerName`, `customerEmail`, `customerCuit` | Comprobante de la suscripción de Lanzate; PDF con esos tres datos (`features/billing/utils/invoice-pdf-template.ts:196-198`) | sin FK a `User`; `Payment` → `Subscription` sin `onDelete` (`:1189`) | retención contable: área 5 | verificado |
| A-01-09 | `Order` (`:1244`): `customerName :1262`, `customerEmail :1263`, `customerPhone :1266`, `clientIpHash :1265`, `notes`, `internalNotes`, `userId` | Compra; la ve la tienda. `getStoreOrdersAction` exige acceso a la tienda pero **ningún permiso** (`features/sales/actions/get-store-orders.action.ts:13`) y devuelve nombre, teléfono y email (`features/sales/data/get-store-orders-paginated.data.ts:82,90,91`) | `userId`: `SetNull` (`:1303`); `createdByUserId` y `customerUserId` sin FK (`:1259-1260`) | Los pedidos «no se anonimizan nunca» (02 PV 6, 07 pregunta 41; el SQL no toca `orders`) | verificado |
| A-01-10 | `ProductReview` (`:1400`): `title`, `body`, `rating`, `userId` | Reseña pública si `APPROVED` (se arma en el feed del perfil, `get-public-activity-sources.data.ts:31-43`). `createReviewAction` existe pero ningún componente la llama (Grep `createReviewAction` en `app features components`: solo el barrel y su comentario) | `Cascade` (`:1419`) | sin plazo | verificado |
| A-01-11 | `OrderFulfillment` (`:1431`): `address` (JSON), `deliveryNotes`, `pickupNotes`, `carrier`, `trackingNumber` | Entrega; la tienda. Dirección pedida en checkout: calle, ciudad, código postal, notas (`features/storefront/orders/schemas/create-storefront-order.schema.ts:34-43`) | sin FK a `User`; `Cascade` desde `Order` (`:1469`) | sigue al pedido | verificado |
| A-01-12 | `OrderEvent` (`:1663`): `actorUserId`, `message`, `metadata` (`WITHDRAWAL_REQUESTED` lleva `customerName`, `schema:291`) | Historial del pedido | `actorUserId` sin FK; `Cascade` desde `Order` | sigue al pedido | verificado |
| A-01-13 | `UserFollow` (`:1748`): quién sigue a quién, `status` | Social. Seguidores y seguidos los lista el servidor solo si el perfil es público o hay seguimiento aceptado (`get-profile-follow-list.service.ts:33-37`, `can-view-profile-section.service.ts:23-28`) | `Cascade` ambos lados (`:1757-1758`) | sin plazo | verificado |
| A-01-14 | `ProductLike` (`:1774`): `userId`, `variantId`, `createdAt` | Social; cuenta pública | `Cascade` (`:1782`); `product` y `variant` `Restrict` | sin plazo | verificado |
| A-01-15 | `StoreLike` (`:1794`) | idem | `Cascade` (`:1801`); `store` `Restrict` | sin plazo | verificado |
| A-01-16 | `LikeEvent` (`:1816`): `userId`, `storeId`, `productId`, `variantId`, `action`, `createdAt` (sin IP ni navegador, `:1813`) | Historial «para analítica y, más adelante, una reputación» (`:1811-1812`); sin pantalla de lectura hallada | **sin FK a propósito** (`:1812`): sobrevive a todo | sin plazo, sin purga | verificado |
| A-01-17 | `StoreEmployee` (`:1833`): `salary :1861`, `position`, `department`, `hired_at`, `fired_at`, `notes :1864`, permisos `can_*` | Datos de RR. HH. cargados por el titular. Los lee el dueño y quien tenga `can_manage_employees` (`app/[locale]/(private)/stores/[subdomain]/operations/employees/page.tsx:45-55`); el sueldo se edita en `edit-employee-dialog.tsx:61,145`. `notes` **no se lee ni escribe en `features/employees`** (Grep `\bnotes\b` carpeta `features/employees`, sin tests: 0 coincidencias) | `Cascade` (`:1872`) | al anonimizar la cuenta: `is_active=false`, `fired_at=now()` (`add_deletion_cron.sql:110-115`); la fila y el sueldo quedan | verificado |
| A-01-18 | `StoreInvitation` (`:1880`): `email`, `invitedByUserId` | Invitación; el invitado ve la tienda y a quien invita (A-01-61) | `Cascade` (`:1915`) | las `PENDING` de esa cuenta se borran al anonimizar (`add_deletion_cron.sql:104-106`); las demás quedan | verificado |
| A-01-19 | `AiConversation` (`:2161`), `AiMessage` (`:2186`: `content`, `imageUrls`) | Chat de Navi; detalle en el área 8 | `Cascade` (`:2171`) | cierre por inactividad; plazo: área 8 | verificado (esquema) |
| A-01-20 | `WhatsappSession` (`:2208`: `phoneNumber`), `WhatsappMessage` (`:2232`: `content`) | Bot de WhatsApp; detalle en el área 8. Sin FK a `User` (es un comprador) | `Cascade` desde `Store` (`:2217`) | área 8 | verificado (esquema) |
| A-01-21 | `Notification` (`:2257`): `payload` JSON (nombres, plan) | Avisos de cuenta o tienda; el destinatario | `Cascade` (`:2260`) | sin plazo | verificado |
| A-01-22 | `BarcodeCache` (`:2301`) | Catálogo por código de barras; **sin datos de personas** (columnas: `barcode`, `name`, `brand`, `description`, `imageUrl`, `quantity`, `source`, `hitCount`, `:2302-2311`) | no aplica | no aplica | verificado |
| A-01-23 | `PublicRateLimit` (`:2321`): `keyHash` (HMAC de la IP) | Límite de uso; la IP no se guarda (`:2316-2319`; `features/storefront/orders/utils/client-ip-hash.ts:10-18`) | no aplica (sin usuario) | «ventanas viejas se podan al abrir una nueva» (`:2320`, comentario; no verificado en `hitPublicRateLimitData`) | verificado (esquema) |
| A-01-24 | `CashShift` (`:2457`): `openedByUserId`, `closedByUserId`, diferencias y motivos | Caja por persona; dueño y quien supervise cajas (permisos: área 7) | sin FK a `User` (`:2464`, comentario `:2335-2336`) | sin plazo | verificado (esquema) |
| A-01-25 | `CashShiftAdjustment` (`:2547`): `actorUserId`, `reason`; `CashShiftCountCorrection` (`:2578`): `correctedByUserId`, `reason`; `CashMovement` (`:2595`): `createdByUserId`, `supplierName`, `reason`, `voidedByUserId`; `CashSupplierPayment` (`:2636`): `supplierName`, `note`, `createdByUserId`; `StoreExpense` (`:2664`): `createdByUserId`, `receiptUrl`, `reason` | Quién hizo cada movimiento y comprobantes de gastos | sin FK a `User` | sin plazo; `receiptUrl` apunta al bucket `receipts` (A-01-41) | verificado (esquema) |
| A-01-26 | `WithdrawalRequest` (`:2700`): `customerName`, `customerEmail`, `comment`, `clientIpHash :2713` | Botón de arrepentimiento; la tienda; sin cuenta | sin FK a `User`; `Cascade` desde `Store` (`:2718`) | sin plazo hallado | verificado |
| A-01-27 | `LegalContent` (`:396`): sin datos de personas; **sin columna de idioma** (`docType` único, `:398`) | Textos de plataforma; solo versión y `publishedAt` | no aplica | no aplica | verificado |

Cuenta de control: las 32 tablas del mapa para el área 1 (User, UserDeletionLog, ActivityLog, EmailChangeRequest, Store, Branch, ProductImage, Invoice, Order, ProductReview, OrderFulfillment, OrderEvent, UserFollow, ProductLike, StoreLike, LikeEvent, StoreEmployee, StoreInvitation, AiConversation, AiMessage, WhatsappSession, WhatsappMessage, Notification, BarcodeCache, PublicRateLimit, CashShift, CashShiftAdjustment, CashShiftCountCorrection, CashMovement, CashSupplierPayment, StoreExpense, WithdrawalRequest) figuran arriba. `LegalContent` (área 4 y 1) se agrega por ser del mapa. Quedan **fuera por no ser del área 1**: `Subscription`, `Payment` (área 5), `StoreLegalContent` (3 y 4), `DigitalDownloadGrant` (3 y 7). `AiUsage` (área 8): `userId`, contadores, `Cascade` (`:509`).

### 2.2 IP y navegador (pregunta 5)
Búsqueda: Grep `ipAddress|userAgent|clientIpHash|ip_address|user_agent|signupIp|deletionIp|getClientIpHash|x-forwarded-for` sobre todo el repo excluyendo tests, `node_modules`, `.next`, `agent-os`, `prisma/migrations`.

| ID | Dónde | Qué se guarda | Evidencia | Retención | Estado |
|---|---|---|---|---|---|
| A-01-30 | `User.signupIpAddress` y `signupUserAgent` | IP **en claro** (primera entrada de `x-forwarded-for`, o `x-real-ip`) y navegador, **al crear la fila** `users` en el callback, antes de pasar por la pantalla de aceptación | `app/auth/callback/route.ts:168-187` (la aceptación se exige después, `:262`); `features/auth/data/createUser.data.ts:29`; `schema:314-315` | Sin plazo; el SQL de anonimización no los limpia (solo `deletion_*`: `add_deletion_cron.sql:126-127`) | verificado |
| A-01-31 | `User.deletionIpAddress`, `deletionUserAgent` | IP (**toda la cabecera** `x-forwarded-for`, que puede traer varias IPs, o `x-real-ip`, o `127.0.0.1`) y navegador (o `Unknown`) al pedir la baja | `features/profile/actions/request-deletion.action.ts:124-128`; `deletion.service.ts:66-67`; la cancelación los pone en `null` (`deletion.service.ts:153`) | Se anulan al anonimizar (`add_deletion_cron.sql:126-127`) | verificado |
| A-01-32 | `UserDeletionLog.ipAddress`, `userAgent`, `reason` | Lo mismo, **copiado** al registro; en la baja pedida por Facebook se escribe `0.0.0.0` y `Facebook Data Deletion Callback` | `deletion.service.ts:95-102`; `app/api/auth/facebook/data-deletion/route.ts:89-90`; cancelación `deletion.service.ts:209-210` | **No se anulan nunca** (SQL solo inserta: `add_deletion_cron.sql:151`) | verificado |
| A-01-33 | `ActivityLog.ipAddress`, `userAgent` | **Nada**: la columna existe (`schema:436-437`) y el tipo la admite (`features/global/types/activity-log.types.ts:27-28`), pero ningún llamador la pasa (Grep `ipAddress:` en `features` y `app`: solo la baja) | `insert-activity-log.data.ts:64-65` | no aplica | verificado |
| A-01-34 | `Order.clientIpHash`, `WithdrawalRequest.clientIpHash` | HMAC-SHA256 de la IP con `ORDER_IP_HASH_SECRET`; sin el secreto o sin IP devuelve `null` y se salta el límite por IP (no se rompe el pedido) | `client-ip-hash.ts:10-18`; `create-storefront-order.service.ts:95`; `create-withdrawal-request.service.ts:90`; límites `check-storefront-order-limits.service.ts:33-37` | **Sin purga**: no se encontró `update` que lo anule (Grep `clientIpHash` en `features`: solo escritura y conteo) | verificado |
| A-01-35 | `PublicRateLimit.keyHash`; sesión de tienda | HMAC de la IP por ámbito (`start` usa `getClientIpHash()`) | `features/auth/services/guard-store-session-rate.service.ts:9,34`; `guard-storefront-mp-action.service.ts:33` | poda de ventanas (comentario `schema:2320`) | verificado |

Fuera de las tablas, la IP y el navegador pasan por Vercel y por Supabase Auth (registros del proveedor): **no verificado** (depende de la consola; ver sección 6). Tampoco se verificó qué hace el control BotID con las señales del navegador (área 2).

### 2.3 Archivos y otros lugares (pregunta 2)
| ID | Qué | Evidencia | Estado |
|---|---|---|---|
| A-01-40 | Supabase Storage, 8 buckets: `avatars`, `banners`, `product-images`, `product-videos`, `store-logos`, `store-banners`, `receipts`, `payment-qr` | `features/global/utils/media/storage-paths.ts:9-18` | verificado |
| A-01-41 | Toda subida devuelve una **URL pública** (`getPublicUrl`), incluida la de `receipts` (comprobantes de gastos) y `payment-qr`; la ruta es `{entityId}/{timestamp}-{nanoid(8)}.{ext}` | `features/global/actions/media/upload-media.action.ts:64`; `storage-paths.ts:42-47` | verificado (que el bucket sea público en Supabase: no verificado) |
| A-01-42 | La purga de archivos al anonimizar solo cubre `avatars` y `banners` del usuario; los de la tienda (logos, banners, productos, comprobantes) no se purgan | `features/profile/services/purge-anonymized-profile-media.service.ts:34-52`; búsqueda: Grep `storage.from(` en `app features lib components hooks` (solo `remove` en esa purga y en `delete-media.action.ts:42`) | verificado |
| A-01-43 | Fotos de Navi: `AiMessage.imageUrls` guarda referencias (`schema:2184,2191`); **de dónde salen y a qué bucket van no se encontró**: ningún `upload`/`storage` en `features/ai-assistant` y la ruta `app/api/ai/chat/route.ts` no menciona imágenes (Grep `image\|photo\|base64\|inlineData` 0). Pasa al área 8 | `features/ai-assistant/data/append-message.data.ts:11,22,29` | no verificado |
| A-01-44 | Foto de Google: `/api/oauth-photo` solo hace de proxy de un host permitido y no guarda nada; con la sesión de Google no se encontró dónde se copia a `avatarUrl` (Grep `avatarUrl\|avatar_url\|picture` en `features/auth`: solo lectura) | `app/api/oauth-photo/route.ts:13-45` | verificado (proxy); origen del avatar: no verificado |
| A-01-45 | Otros lugares: registros de Vercel (IP, URL), correos en Resend (`EMAIL_FROM`, `features/global/services/email.service.ts:16,41-42`) y Mercado Pago (pagadores): terceros, los desarrolla 1b y el área 5 | `email.service.ts:41-42` | verificado (existencia); contenido: pendiente de 1b |

### 2.4 Aceptación de términos y edad (preguntas 8 y 10)
| ID | Qué hace | Evidencia | Estado |
|---|---|---|---|
| A-01-50 | El **registro no tiene casilla ni aviso**: la fila `users` se crea en el callback de confirmación y la persona es enviada a `/accept-terms` si `termsAcceptedVersion === 0` o no hay `birthDate` | `app/auth/callback/route.ts:168-187,250-266` (Grep `termsAccept\|acceptTerms\|terms-and-conditions` en `features/auth`: 0 casillas) | verificado |
| A-01-51 | La pantalla muestra **solo el documento `TERMS`**; la Política de Privacidad se nombra en la casilla y en el aviso pero no se muestra | `app/[locale]/(legal)/accept-terms/page.tsx:85-103` (solo `termsContent`); `messages/es.json:8494-8495,8518` | verificado |
| A-01-52 | Se guarda **solo la última versión y la fecha** en `User`, pisando la anterior. No hay historial de aceptaciones, ni IP del acto, ni versión de `PRIVACY` | `features/legal/data/accept-terms.data.ts:14-22`; `schema:302,306` | verificado |
| A-01-53 | La puerta de reaceptación mira solo `TERMS`; una versión nueva de Privacidad no obliga a aceptar | `features/legal/utils/needs-terms-acceptance.ts:10-14`; `features/layout/components/private-shell.tsx:55,98`; Grep `getLegalContentService\(` | verificado |
| A-01-54 | Edad: se pide `birthDate` una sola vez (si no hay una guardada); mayores de 18 y hasta 120; se guarda como fecha sin hora. Si es menor, falla la validación y **no se guarda** | `features/legal/schemas/accept-terms.schema.ts:9-21`; `features/legal/constants/age.constants.ts:2,5`; `accept-terms.action.ts:15-26`; `age.ts:26-40` | verificado |
| A-01-55 | Cálculo de edad usa la hora local del servidor (`today.getFullYear()`, `getMonth()`), no UTC; sin verificación de identidad; la persona rechazada puede reintentar con otra fecha (no hay bloqueo ni contador) | `features/legal/utils/age.ts:29-31`; `accept-terms.action.ts` (sin registro de intentos) | verificado |
| A-01-56 | Quién ve `birthDate`: no está en `publicProfileUserSelect`; **sí viaja** en la fila `User` completa de los empleados (A-01-60) y de quien invita (A-01-61). Se anula al anonimizar | `public-profile.constants.ts:17-40`; `add_deletion_cron.sql:136` | verificado |
| A-01-57 | El **comprador** (invitado o con cuenta) no acepta nada de Lanzate en el checkout ni se guarda qué versión de `SALES_TERMS` vio: el diálogo de confirmación muestra el texto de la tienda pero `Order` no tiene campo de versión | `features/storefront/components/checkout-form.tsx:622-638`; `schema:1244-1329` (sin campo); Grep `acceptedTerms\|termsAccepted\|legalAccept\|consent` en `features/storefront`: 0 | verificado |
| A-01-58 | El checkout **no enlaza** la Política de Privacidad ni muestra leyenda de datos | Grep `privacy\|privacidad\|PRIVACY\|legal` en `features/storefront` (solo el diálogo de términos de la tienda) y en `app/[locale]/s`: sin enlace | verificado |

### 2.5 Empleados (pregunta 7)
| ID | Qué hace | Evidencia | Estado |
|---|---|---|---|
| A-01-60 | `getStoreEmployeesData` hace `include: { user: true }` y la página lo pasa a `EmployeesPageContent`, que es `'use client'`: la fila **completa** de `User` de cada empleado (email, `birthDate`, `signupIpAddress`, `signupUserAgent`, campos `deletion*`, `supabaseId`) viaja al navegador de quien tiene `can_manage_employees` | `features/employees/data/get-store-employees.data.ts:19-21`; `employees/page.tsx:59-60,76-77`; `employees-page-content.tsx:1,41` | verificado (que se pinten o no, no importa: viajan) |
| A-01-61 | Misma práctica en la invitación: `getStoreInvitationByTokenData` incluye `invitedBy: true` (fila completa de `User` de quien invita) y la pasa al `'use client'` `InvitationAcceptForm` | `features/employees/data/get-store-invitation-by-token.data.ts:18-21`; `app/[locale]/(public)/invite/[token]/page.tsx:115`; `invitation-accept-form.tsx:1,59-61` | verificado |
| A-01-62 | El `salary` se guarda como `Float`; se ve y edita desde el diálogo; el log de actividad lo excluye a propósito | `schema:1861`; `edit-employee-dialog.tsx:61,145`; `features/global/constants/activity-diff-fields.constants.ts:3` | verificado |
| A-01-63 | Al dar de baja la cuenta del empleado se desactiva su membresía pero la fila (sueldo, puesto) queda; no hay invalidación de sesión al quitar un empleado (Grep `signOut\|auth\.admin\|invalidate` en `features/employees`: 0) | `add_deletion_cron.sql:110-115` | verificado (negativa) |
| A-01-64 | Cancelar una invitación exige ser el dueño o quien la envió (lo que `branch-plan.md:685` marca como pendiente ya está corregido) | `features/employees/actions/cancel-invitation.action.ts:22-25` | verificado |

### 2.6 Mails de autenticación de Supabase (pregunta 11)
| ID | Qué hace | Evidencia | Estado |
|---|---|---|---|
| A-01-70 | Seis plantillas generadas por `bun run emails:supabase` desde las piezas de React Email; se **pegan a mano** en el panel de Supabase | `supabase/email-templates/README.md:1-22`; `scripts/build-supabase-email-templates.tsx:1-8` | verificado |
| A-01-71 | Datos que llevan: confirmar registro (enlace), invitación (`{{ .SiteURL }}` y enlace), código de verificación (`{{ .Token }}`), cambio de correo (**correo actual y nuevo**: `{{ .Email }}`, `{{ .NewEmail }}`), restablecer contraseña (enlace con `TokenHash`), reautenticación (código) | `build-supabase-email-templates.tsx:40,53,59,68,79-80,86,101,113`; plantillas HTML `confirm-signup.html:1`, `change-email.html:1`, etc. | verificado |
| A-01-72 | Vencimientos que los mails prometen: 24 horas (registro), 5 minutos (código), 1 hora (restablecer), «pronto» (reautenticación). Son configuración de Supabase, no del repo | `build-supabase-email-templates.tsx:41,69,104,114` | no verificado (config) |
| A-01-73 | Los envía **Supabase Auth**, no Resend (Resend envía los mails de la app: `email.service.ts:41-42`). Proveedor de correo que usa Supabase (SMTP propio o el predeterminado): Grep `smtp\|SMTP` en todo el repo sin `.env`: solo `features/subdomain/constants/reserved-subdomains.ts` | (búsqueda) | no verificado (config del panel) |
| A-01-74 | El pie de todos los mails (propios y de Supabase) muestra logo cargado desde `lanzate.app/brand/logo.png` y fecha; no identifica al titular ni enlaza la política | `features/global/components/email-templates/EmailFooter.tsx:13-50`; README `:24` | verificado |
| A-01-75 | Además, el flujo de OTP propio guarda códigos en una tabla `otp_codes` creada por SQL manual (`supabase/migrations/add_otp_codes.sql`, **no leída en 1a**; se usa en `features/auth/data/insert-otp-code.data.ts:6`) | `consume-otp-code.data.ts:15,31` | no verificado (contenido y retención) |

### 2.7 Ubicación, teléfonos y perfil público (pregunta 12)
| ID | Qué hace | Evidencia | Estado |
|---|---|---|---|
| A-01-80 | `User` **no tiene columna de teléfono**: las columnas de perfil público son `displayName`, `profileBio`, `location` (texto libre, hasta 100 caracteres) y los interruptores `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`. Los teléfonos de personas están en otro lado: `Branch.phone` (tienda), `Order.customerPhone`, `WhatsappSession.phoneNumber` | `schema:327-335`; `features/user-profile/schemas/user-profile.schema.ts:21`; búsqueda: columna `phone` en el modelo `User` `schema:295-374` (0) | verificado |
| A-01-81 | Valores por defecto: los **cinco interruptores nacen en `true`** (perfil público, actividad, ubicación, me gusta, comentarios); la ubicación solo se muestra si la persona cargó una | `schema:331-335`; `features/user-profile/components/user-profile-header.tsx:197-201` | verificado |
| A-01-82 | Qué ve cualquiera sin sesión (perfil público): avatar, banner, nombre visible, `@usuario`, ubicación (si `showLocation`), biografía, fecha de alta («miembro desde»), contadores, y si `showActivity`: reseñas aprobadas, tiendas abiertas, **compras completadas (nombre de la tienda y fecha)** y seguimientos aceptados | `app/[locale]/u/[username]/page.tsx:140-199`; `public-profile.constants.ts:17-40`; `get-public-activity-sources.data.ts:31-77` | verificado |
| A-01-83 | **Perfil privado** (`profileIsPublic=false`): a un extraño solo se le oculta el cuerpo (estadísticas y pestañas, `page.tsx:191-198`), pero el **encabezado se muestra siempre** con avatar, banner, nombre visible, `@usuario` y ubicación (`user-profile-header.tsx:184-201`), y `generateMetadata` publica **la biografía y el avatar** como descripción y imagen social sin mirar `profileIsPublic` (`page.tsx:63-76`) | citado | verificado |
| A-01-84 | Solo se marca `noindex` cuando el usuario no existe (`page.tsx:57-60`); un perfil existente, público o privado, es indexable. `/u` no figura en ningún `sitemap`/`robots` (Grep `u/\|/u` en `sitemap.*`/`robots.*` de `app`: 0 archivos con esas rutas) | citado | verificado |
| A-01-85 | Las compras de caja (POS) se atribuyen al perfil cuyo **email coincide** con `customerEmail`, que el cajero escribe sin verificar | `get-public-activity-sources.data.ts:56`; `agent-os/refactor-log.md:516` (pendiente anotado) | verificado |
| A-01-86 | Los me gusta y los seguidores sobreviven a la anonimización (de `LikeEvent` ni hay FK); el perfil anonimizado queda con interruptores en `false` y campos de texto en `NULL` | `schema:1767-1773,1812`; `add_deletion_cron.sql:130-142` | verificado |

## 2.1bis Pendientes ya anotados en `branch-plan.md` y `refactor-log.md` (cruce con el código de hoy)

Búsquedas hechas: Grep sobre `agent-os/branch-plan.md` y `agent-os/refactor-log.md` con los términos privacidad, retención, anonimiz, baja de cuenta, GDPR, `cleanup_`, perfil público, seguid, like, `/u/`, edad, birth, IP, consent, cookie, legal. (Se numera «2.1bis» para no chocar con la tabla de inventario; el coordinador puede renombrar.)

| # | Ítem y fuente (archivo:línea) | Qué dice | El código de hoy | Estado |
|---|---|---|---|---|
| P-01 | `branch-plan.md:69` | IP y navegador en el alta (`signup_ip_address`, `signup_user_agent`), v0.78.0 | `app/auth/callback/route.ts:170-187` | **cumple** (con la salvedad L-01-02) |
| P-02 | `branch-plan.md:429` | `cleanup_user_references()` y `cleanup_expired_retention()` pendientes antes de abrir a mercados con GDPR | Grep sobre `supabase`, `prisma`, `app`, `features`, `lib`, `scripts`: 0 coincidencias | **falta** (confirmado) |
| P-03 | `branch-plan.md:427` | `feature/legal-recovery`: contenidos legales perdidos en un reset; recrear TyC y Privacidad | El modelo existe (`schema:396-407`); si hay filas publicadas en producción: no verificable desde el repo | **no verificado** |
| P-04 | `branch-plan.md:428` | `feature/legal-i18n`: columna `locale` en el contenido legal | `LegalContent` sin columna de idioma, `docType` único (`schema:396-407`) | **falta** |
| P-05 | `branch-plan.md:511-517` | Caché de códigos de barras sin datos personales; aclarar en los Términos que se usan datos de catálogo | `BarcodeCache` sin columnas de personas (`schema:2301-2314`); la aclaración en los Términos no se comprobó en 1a (área 4) | **cumple** en datos; texto: pendiente |
| P-06 | `branch-plan.md:685` (M3) | `cancelInvitationAction` sin chequeo de pertenencia | `cancel-invitation.action.ts:22-25` ya lo hace | **cumple** (el plan está desactualizado) |
| P-07 | `branch-plan.md:711` (B16) | Sesión de Supabase no invalidada al dar de baja a un empleado | Grep `signOut\|auth\.admin\|invalidate` en `features/employees`: 0 | **falta** (a medias para el área 7: el acceso a la tienda sí se corta por `is_active`, la sesión no) |
| P-08 | `branch-plan.md:735-745` | Reseñas: `create-review.service` existe pero ningún flujo lo llama; falta UI y moderación | `createReviewAction` solo exportada; ningún componente la importa | **falta** (consistente) |
| P-09 | `refactor-log.md:87` | Me gusta: `LikeEvent` sin claves ni IP; siguen contando si se anonimiza la cuenta o se cierra la tienda | `schema:1774-1831` | **cumple** |
| P-10 | `refactor-log.md:329` | La página pública ya no manda al navegador la fila completa de `User` | Cierto para `/u` (`public-profile.constants.ts:17-40`); **no** para empleados ni invitaciones (A-01-60, A-01-61) | **a medias** |
| P-11 | `refactor-log.md:513` | Pendiente: reputación de usuario (pedidos completados, reseñas, likes) | Grep `reputation\|reputaci` en `app` y `features`: 0 | **falta** (sin cambios de código; hay que decidir base y aviso antes) |
| P-12 | `refactor-log.md:514-515` | Feed del perfil armado en el servidor; pendiente tabla propia de eventos sociales | Feed en `get-public-activity-sources.data.ts`; sin tabla de eventos | feed **cumple**; tabla **falta** |
| P-13 | `refactor-log.md:516` | Compras POS atribuidas por email sin verificar | `get-public-activity-sources.data.ts:56` sigue igual | **falta** |
| P-14 | `refactor-log.md:517` | «Privacidad solo en el cliente» en seguidores y siguiendo | Ya se decide en el servidor: `get-profile-follow-list.service.ts:33-37`, `get-followers.action.ts:29-35` | **cumple** (la nota del log está desactualizada y contradice a `refactor-log.md:329`) |
| P-15 | `refactor-log.md:390` | `<input type="date">` nativo de la fecha de nacimiento como excepción de UI | `features/legal/components/accept-terms-button.tsx:55-60` | **cumple** (excepción de UI, sin efecto legal) |

Archivos de apoyo leídos como pista, no como evidencia: `docs/account-delete.md:33` dice que la anonimización «borra `deletion_reason`/`ip`/`user_agent`»; es cierto para `users` y **no** para `user_deletion_logs` (A-01-32).

## 3. Matriz texto dice / app hace / brecha

Severidades propuestas; las fija el coordinador. «Duda» indica que se eligió la más grave. Normas citadas con la marca de la sección 5.

| ID | Texto dice | App hace | Brecha | Severidad | Esfuerzo | Tipo | ¿06? |
|---|---|---|---|---|---|---|---|
| L-01-01 | T-01-07 («se anonimizan... se conserva un registro del proceso de baja») | A-01-32 | La IP completa, el navegador y el motivo escrito por la persona quedan en `user_deletion_logs` para siempre; `docs/account-delete.md:33` y los textos dan a entender que se borran. | bloquea lanzar (duda con corregir pronto; condicionada a confirmar arts. 4 y 16 de la Ley 25.326) | S código (SQL, zona compartida) + texto + abogada | código + texto + abogada | sí |
| L-01-02 | T-01-07, T-01-04 | A-01-30 | La IP y el navegador de alta (`signup_*`) no se limpian al anonimizar; se guardan en claro, sin plazo, y antes de que la persona acepte nada (A-01-50). | corregir pronto (duda con bloquea lanzar) | S código + texto | código + texto + decisión | sí |
| L-01-03 | T-01-04 y T-01-10 («el registro de actividad con IP y navegador»; «el registro de actividad también la guarda») | A-01-33 | El texto afirma que se guarda IP y navegador en el registro de actividad; el código nunca los escribe. Es una brecha «texto promete/describe algo que no ocurre» (y la pregunta 42 de 07 parte de una premisa errónea). | corregir pronto | S | texto | no (corrección de texto) |
| L-01-04 | T-01-03; 02 §9 («control de acceso por permisos») | A-01-60 | La página de empleados manda al navegador de quien administra empleados la fila completa de `User` de cada empleado: `birthDate`, IP y navegador de alta, `supabaseId`, datos de baja. | bloquea lanzar (duda con corregir pronto; dato de un tercero a otra empresa) | S | código (select explícito; zona: permisos de empleados) | sí |
| L-01-05 | T-01-01, 02 §9 | A-01-61 | Quien recibe una invitación recibe en su navegador la fila completa de `User` de quien invita (misma práctica que ya se corrigió en `/u`). | bloquea lanzar (duda con corregir pronto) | S | código | sí |
| L-01-06 | T-01-02 («Perfil público opcional»), 02 §2.3 | A-01-81, A-01-82, A-01-86 | El perfil nace **público** con actividad, ubicación, me gusta y comentarios visibles; el feed muestra compras completadas (tienda y fecha); `LikeEvent` y la capa social no figuran en 02 §3. «Opcional» no refleja el valor por defecto. | bloquea lanzar (duda con corregir pronto; condicionada a confirmar arts. 5 y 6 de la Ley 25.326) | M texto + decisión del titular (valores por defecto) | texto + decisión + código | sí |
| L-01-07 | T-01-13 («tu ubicación aparece visible»; perfil privado) | A-01-83, A-01-84 | Un perfil privado igual muestra a extraños avatar, banner, nombre, ubicación y publica biografía y avatar en los metadatos; los perfiles existentes son indexables. | corregir pronto | S código | código (zona de Horacio: `/u`) | sí |
| L-01-08 | 02 §2.3 | A-01-85 | Una compra de caja aparece en el perfil de otra persona si el email que tipeó el cajero coincide; sin verificación. | corregir pronto | M código | código + decisión (ya anotado: P-13) | sí |
| L-01-09 | T-01-04 («versión de los términos aceptada»), T-01-11, 07 preguntas 11 y 58 | A-01-52, A-01-53, A-01-51 | Solo queda la última versión y fecha (se pisa); sin historial ni IP del acto; la Privacidad se menciona pero no se muestra ni se versiona; una versión nueva de Privacidad no obliga a reaceptar. | corregir pronto (duda con bloquea lanzar: la pantalla afirma que se leyó una Política que no se muestra) | M código (tabla de aceptaciones, migración) + texto | código + texto + abogada | sí |
| L-01-10 | T-01-14, 02 §8.5 y puntos 3 y 44 (leyenda AAIP «también en registro y checkout») | A-01-57, A-01-58 | El checkout de comprador (invitado o con cuenta) no muestra aviso de privacidad ni enlace a la Política ni leyenda, y no se guarda qué versión de las condiciones de la tienda vio; quien compra no «acepta» nada de Lanzate. | bloquea lanzar (condicionada a confirmar art. 6 de la Ley 25.326, sección 5) | M código + texto | código + texto (zona de Horacio, tienda pública) | sí |
| L-01-11 | T-01-11 | A-01-50 | La cuenta se crea y se capturan IP y navegador **antes** de la pantalla de aceptación; el registro no pide consentimiento (el formulario no tiene casilla). | corregir pronto | S texto + decisión | decisión + texto | no |
| L-01-12 | T-01-12; 07 pregunta 14 | A-01-54, A-01-55 | La edad es una declaración sin verificación, con reintentos libres y cálculo por hora local del servidor; los usuarios previos a v0.110 tienen `birthDate` nulo y se les pide de nuevo. Es la práctica esperable para una declaración; falta decidir si se limita el reintento. | puede esperar | S | decisión + código | no (ya en 06 §12) |
| L-01-13 | 02 §3.1 («comprobantes adjuntos», «fotos de perfil se eliminan») | A-01-41, A-01-42 | Los comprobantes de gastos y los QR de cobro se sirven por URL pública y no se purgan al cerrar la tienda; solo avatar y banner se borran. Que el bucket sea público no se pudo comprobar. | corregir pronto (condicionada a la configuración de Supabase) | M código + proceso | código + proceso | sí |
| L-01-14 | T-01-03 («notas») | A-01-17, A-01-62 | El texto promete «notas» de empleados que ninguna pantalla usa; el sueldo es visible para todo el que administre empleados y queda tras la baja. | corregir pronto | S texto + decisión | texto + decisión + abogada (ya 07 pregunta 48) | no |
| L-01-15 | 02 §9 («control de acceso por permisos dentro de cada tienda») | A-01-09 | Cualquier miembro de la tienda, aun sin permisos `can_*`, lista pedidos con nombre, teléfono y email de compradores. | corregir pronto (se pasa al área 7) | S código | código (permisos de empleados) | sí |
| L-01-16 | 02 §5 (lista Resend; Supabase «autenticación») | A-01-70 a A-01-74 | La política no distingue que algunos mails (registro, restablecer, cambio de correo) los envía Supabase Auth con su propio proveedor de correo; los vencimientos que prometen los mails dependen de la configuración del panel. | puede esperar | S texto + proceso | texto + proceso | no |
| L-01-17 | 02 §3.2 (hash de IP «no permite recuperar») | A-01-34 | Los hash de IP en `Order` y `WithdrawalRequest` no tienen plazo ni purga; son HMAC con un secreto (si el secreto falta, no se guarda nada). | puede esperar | S código + texto | texto + decisión | no |
| L-01-18 | 02 §3.1 | A-01-31 | La IP de baja guarda toda la cabecera `x-forwarded-for` (puede traer varias IPs) y valores de relleno (`127.0.0.1`, `Unknown`, `0.0.0.0` en el caso de Facebook), que ensucian la prueba. | corregir pronto | S código | código | no |
| L-01-19 | 02 §3.3 | A-01-74 | Todos los mails cargan el logo desde `lanzate.app`; es un pedido de imagen al propio dominio, no a un tercero (sin hallazgo mayor); se anota para el área 2 por si se agrega analítica. | puede esperar | S | texto | no |

Totales: bloquea lanzar 5 (L-01-01, 04, 05, 06, 10); corregir pronto 10 (L-01-02, 03, 07, 08, 09, 11, 13, 14, 15, 18); puede esperar 4 (L-01-12, 16, 17, 19); bloquea cobrar 0. Total 19.

## 4. Otros países
Evidencia de partida: el código **no distingue países** en el dato personal: no hay columna de país ni de consentimiento por jurisdicción; la moneda de `Order` es `"ARS"` por defecto (`schema:1273`) y el único `locale` es el de la interfaz (`messages/es.json`, `en.json`). El formulario de dirección es «Argentine delivery address» (`create-storefront-order.schema.ts:33`). Que no haya nada que distinga países **es un hallazgo en sí** (regla 7) y se anota como brecha condicionada, pero sin usuarios de otros países hoy.

| Tema | Qué cambia | Evidencia en el código | Norma |
|---|---|---|---|
| UE (RGPD) | Un titular o comprador residente en la UE activa obligaciones de base legal, información y derechos aunque el responsable esté en Argentina (si se les ofrece el servicio) | La app se ofrece en español e inglés (`messages/en.json`) y no hay bloqueo por país; el código de baja cita el RGPD como base («Article 17 GDPR - Right to erasure», `features/profile/constants/deletion.constants.ts:55`) mientras `02` dice que el plazo de 7 años no coincide con ninguna norma | a confirmar (no se consultó EUR-Lex en esta pasada) |
| Brasil (LGPD) | Mismo razonamiento | sin distinción de país | a confirmar |
| EE. UU. y otros | Leyes estatales y de menores (por ejemplo, de niños) si se aceptan menores; hoy 18+ declarado (`age.constants.ts:2`) | declaración de edad sin verificación | a confirmar |
| Transferencias | Los proveedores guardan datos fuera de Argentina (Supabase, Vercel, Google, Meta, Resend): lo desarrolla 1b | `02 §6` | art. 12 Ley 25.326, texto abierto el 2026-12-08 (ver sección 5); alcance a confirmar |
| Representante local y derechos | Una persona fuera de Argentina no tiene camino específico para acceso o borrado (1b verifica el camino general) | pendiente de 1b | a confirmar |
| Moneda y direcciones | Solo `ARS` y direcciones argentinas | `schema:1273`; `create-storefront-order.schema.ts:33-43` | a confirmar |

## 5. Referencias normativas
Fuente única consultada en esta sesión: texto oficial de la Ley 25.326 en `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto`, abierto con la herramienta de lectura web el 2026-12-08. La herramienta devolvió un **resumen parcial** (fragmentos entrecomillados de cada artículo), no el texto completo; por eso solo se afirma el sentido general que figura abajo y nada de plazos ni alcances.

| Norma | Artículo o punto | Para qué se usa | Fuente y fecha |
|---|---|---|---|
| Ley 25.326 | art. 2 (definiciones: «información de cualquier tipo referida a personas físicas o de existencia ideal determinadas o determinables») | Que email, IP en claro y fecha de nacimiento sean datos personales | URL de arriba, 2026-12-08 (comprobado, fragmento) |
| Ley 25.326 | art. 4 inc. 1 («ciertos, adecuados, pertinentes y no excesivos») | Retención de IP, `birthDate`, motivo de baja (L-01-01, L-01-02, L-01-18) | idem (comprobado, fragmento); la regla de conservación del mismo artículo: a confirmar |
| Ley 25.326 | art. 5 inc. 1 («consentimiento libre, expreso e informado») | Perfil público por defecto y consentimiento en registro y checkout (L-01-06, L-01-10, L-01-11) | idem (comprobado, fragmento); excepciones: a confirmar |
| Ley 25.326 | art. 6 («informar previamente a sus titulares en forma expresa y clara») | Aviso al recabar datos (L-01-10) | idem (comprobado, fragmento); lista completa de lo que hay que informar: a confirmar |
| Ley 25.326 | art. 9 inc. 1 (medidas técnicas y organizativas necesarias) | Datos enviados de más al navegador (L-01-04, L-01-05, L-01-15) | idem (comprobado, fragmento) |
| Ley 25.326 | art. 12 inc. 1 (prohibición de transferencia a países sin protección adecuada) | Sección 4; desarrollo en 1b | idem (comprobado, fragmento); excepciones: a confirmar |
| Ley 25.326 arts. 14 y 16, Decreto 1558/2001, Disposición/Resolución AAIP sobre la leyenda | derechos y plazos | no se usan en 1a (los desarrolla 1b) | a confirmar |
| RGPD, LGPD y otros | — | Sección 4 | a confirmar |

## 6. No verificado
- **Pasada 1b (no desarrollada acá):** pregunta 3 (baja de punta a punta, qué queda sin anonimizar y los 7 años cotejados con los textos; «activo en producción: no verificado, depende de la consola de Supabase»: `anonymize_pending_deletions()` `add_deletion_cron.sql:88`, programación de producción comentada `:168-176`, de prueba activa `:181-191`), pregunta 4 (derechos de acceso, rectificación, exportación y supresión), pregunta 6 (terceros y qué dato va a cada uno), pregunta 9 (AAIP y transferencias) y pregunta 13 (comunicaciones comerciales y baja de mails): **pendiente de 1b**.
- Que los buckets de Supabase sean públicos o privados, y sus políticas de acceso: depende de la consola (A-01-41).
- Qué proveedor de correo usa Supabase Auth y qué plantillas están pegadas hoy en el panel; los vencimientos de enlaces y códigos (A-01-72, A-01-73).
- Registros de Vercel y de Supabase (IP, URL, retención): sin acceso a las consolas.
- Contenido y retención de `otp_codes` (`supabase/migrations/add_otp_codes.sql` no se leyó en 1a, A-01-75).
- Origen de las imágenes de `AiMessage.imageUrls` y su bucket (A-01-43), y dónde se copia la foto de Google a `avatarUrl` (A-01-44): pasa al área 8 y al 7.
- Pantalla del registro de actividad, de `UserDeletionLog` y de `LikeEvent`: no se encontró dónde se leen; no se afirma quién los ve más allá del dueño/empleado con permiso para `ActivityLog`.
- Poda de `PublicRateLimit` (el comentario del esquema la menciona; no se leyó `hitPublicRateLimitData`).
- Texto de `provisional/02` y de `00 §3 y §5`: no cotejados línea por línea en 1a (solo `02`); queda para el cotejo final de 1b.
- Lectura de datos de compradores por parte del dueño y de los empleados en otras pantallas (clientes, caja, reportes): solo se verificó el listado de pedidos.
- Normas: ver sección 5 (todo lo no listado como «comprobado» está `a confirmar`; la lectura fue un resumen parcial de la herramienta).

## 7. Para la abogada
Solo lo que necesita criterio profesional. Se cruzó con las 58 preguntas de `07` (secciones A a H).

| # | Pregunta | Por qué importa | Brecha | En 07 |
|---|---|---|---|---|
| 1 | La IP, el navegador y el motivo de baja que quedan en `user_deletion_logs` tras anonimizar: ¿se pueden conservar? ¿con qué base y por cuánto? ¿y la IP de alta? | Hoy no se borran nunca y los textos dicen que se anonimiza | L-01-01, L-01-02 | Parcial: pregunta 42 (IP completa) y 40 (plazos); **nueva** la parte del motivo escrito por la persona y la IP de alta tras la baja (pregunta nueva sugerida) |
| 2 | El perfil público nace público con actividad, ubicación, me gusta y compras completadas: ¿hace falta consentimiento previo y aviso, o basta una pantalla de configuración inicial? ¿La lista de compras (tienda y fecha) es un dato que requiere cuidado especial? | Ningún texto menciona el valor por defecto ni el feed | L-01-06 | **Nueva** (sección I, capa social) |
| 3 | La aceptación guarda solo la última versión y la fecha: ¿alcanza como prueba o hace falta un historial con IP y versión de cada documento (Términos y Privacidad por separado)? | Prueba del consentimiento | L-01-09 | Parcial: pregunta 11; **nueva** la parte de la Política por separado |
| 4 | Aviso y leyenda en el checkout y en el registro: ¿qué texto exacto y dónde? ¿el consentimiento del comprador lo recaba la tienda o Lanzate? | Se afirma en 02 §8.5 pero el checkout no lo tiene | L-01-10, L-01-11 | pregunta 44 (la leyenda); **nueva** la parte del checkout sin aviso |
| 5 | Datos de un empleado que viajan al navegador de otra persona (fecha de nacimiento, IP de alta): ¿cuenta como incidente de seguridad a informar? | Es corregible en código, pero conviene saber si hay obligación de aviso | L-01-04, L-01-05 | **Nueva** (relacionada con 48) |
| 6 | Salario y notas de empleados cargados por el titular: ¿acuerdo de tratamiento o limitar los campos? | — | L-01-14 | pregunta 48 (ya está) |

## 8. Cambios sugeridos en la app
| Cambio | Archivos probables | Brecha | Tamaño | ¿Zona de Horacio o compartida? |
|---|---|---|---|---|
| Anular `reason`, `ip_address`, `user_agent` de `user_deletion_logs` y `signup_*` de `users` al anonimizar | `supabase/migrations/add_deletion_cron.sql` (función), `features/profile/services/deletion.service.ts` | L-01-01, L-01-02 | S | Compartida (migración y SQL manual en Supabase: hay que correrlo a mano y «no verificado» si está activo) |
| Reemplazar `include: { user: true }` por `select` con los campos necesarios (nombre, usuario, email, avatar) en empleados e invitaciones | `features/employees/data/get-store-employees.data.ts`, `get-store-invitation-by-token.data.ts`, `get-store-invitations.data.ts` | L-01-04, L-01-05 | S | Permisos de empleados (compartida) |
| Exigir un permiso en `getStoreOrdersAction` o recortar los datos del comprador | `features/sales/actions/get-store-orders.action.ts` | L-01-15 | S | Permisos de empleados |
| Mostrar en el perfil privado solo `@usuario` y avatar; no usar bio/avatar en metadatos si `profileIsPublic=false`; `noindex` si es privado | `app/[locale]/u/[username]/page.tsx`, `user-profile-header.tsx` | L-01-07 | S | `/u` (zona de Horacio) |
| Decidir los valores por defecto del perfil (privado o público) y mostrarlo en el alta | `prisma/schema.prisma:331-335` (migración), formulario de alta | L-01-06 | M | Migraciones (compartida) |
| Tabla de aceptaciones (usuario, documento, versión, fecha, IP) y mostrar la Política en la pantalla de aceptación; la reaceptación mira también `PRIVACY` | `features/legal/*`, `app/[locale]/(legal)/accept-terms/page.tsx`, `private-shell.tsx` | L-01-09 | M | Migraciones |
| Aviso de privacidad en el checkout y guardar versión de las condiciones de la tienda aceptadas | `features/storefront/components/checkout-form.tsx`, `Order` (campo o evento) | L-01-10 | M | Tienda pública (Horacio) y migración |
| Guardar solo la primera IP de `x-forwarded-for` y no escribir valores de relleno | `request-deletion.action.ts`, `cancel-deletion.action.ts` | L-01-18 | S | no |
| Purgar o privatizar `receipts` y `payment-qr` y los archivos de tienda al cerrarla | `purge-anonymized-profile-media.service.ts`, Storage | L-01-13 | M | Compartida (consola de Supabase) |
| Cambio chico y obvio: **corregir la frase de `02 §3.1` y de la pregunta 42 de 07** (no hay IP ni navegador en el registro de actividad) o implementarlo; mejor lo primero | `agent-os/legal/02`, `07` (se editan en la etapa 16, no ahora) | L-01-03 | S | no |

## 9. Hallazgos para otra área
| Para el área | Hallazgo | Evidencia |
|---|---|---|
| 7 Seguridad | Listado de pedidos sin permiso (L-01-15); sesión no invalidada al quitar empleado (P-07, `branch-plan.md:711`); la página de invitación muestra el correo invitado a quien entra con otra cuenta | `get-store-orders.action.ts:13`; Grep `signOut` en `features/employees` 0; `invite/[token]/page.tsx:96` |
| 7 Seguridad | Fila completa de `User` al navegador en empleados e invitaciones (la corrección se hace con el área 7 por los permisos) | A-01-60, A-01-61 |
| 6 Contenido y capa social | Valores por defecto del perfil, feed con compras completadas y atribución por email del POS, metadatos de perfil privado, `LikeEvent` sin plazo y sin FK, reseñas sin UI | A-01-81 a A-01-86; P-08, P-11 a P-14 |
| 3 Compra en tienda | El checkout no muestra aviso de privacidad ni guarda versión aceptada; `canClaimAccount` agrupa pedidos de invitado por email (`get-storefront-order-tracking.data.ts:146`) | A-01-57, A-01-58 |
| 8 IA y WhatsApp | `AiMessage.imageUrls`: no se encontró dónde se suben las fotos (A-01-43); el `system prompt` dice que Navi no tiene acceso a datos personales de compradores (`features/ai-assistant/services/build-system-prompt.service.ts:88`), a contrastar con las herramientas | citados |
| 2 Cookies | Logo de los mails cargado desde `lanzate.app`; el pie de mails no enlaza política | A-01-74 |
| 5 Pagos | `Invoice` guarda nombre, email y CUIT del cliente sin plazo; `Payment` → `Subscription` sin `onDelete` | A-01-08 |
| 1b (esta misma área) | Qué queda tras la baja (pedidos, `LikeEvent`, `ActivityLog`, `UserDeletionLog`, `ProductReview`), el job manual y los 7 años; el cotejo con `provisional/02` | A-01-02, A-01-86 |

## 10. Criterio de terminado (casillas que el agente marca)
Común (spec sección 6):
- [x] El informe sigue la plantilla: están los 11 títulos, en orden (encabezado y secciones 0 a 10; la subsección de pendientes se titula `2.1bis` para no repetir el número de la tabla).
- [x] Toda fila de las secciones 2 y 3 tiene `ruta:línea` o la marca `no verificado`; ninguna tiene las dos vacías. (Las filas A-01-40 a 44 y A-01-72 a 75 llevan la búsqueda hecha o la marca.)
- [x] Toda referencia normativa de la sección 5 tiene fuente y fecha o `a confirmar`.
- [x] Cada tabla de `prisma/schema.prisma` con datos de personas del área figura en la sección 2 con su línea y su `onDelete` hacia `User` (o la razón). Verificado con Grep sobre este archivo de cada nombre de las 32 tablas del mapa (ver cuenta de control de 2.1).
- [x] Cada clave de `messages/` citada existe en `es.json` y en `en.json`: `legal.acceptTerms.birthDateHint` (`es:8493`, `en:8493`), `confirmLabel` y `confirmLabelKnownAge` (`es:8494-8495`, `en:8494-8495`), `page.consentNotice` (`es:8518`, `en:8518`), `showLocationLabel/Description` y `showActivityDescription` (`es:487-489`, `en:530-532` y `es/en:8648-8650`).
- [x] La sección «Otros países» está completa (con todo «a confirmar» salvo el art. 12).
- [ ] Las preguntas de la lista del área tienen respuesta o figuran en «No verificado» con el motivo: **cumplido para 1, 2, 5, 7, 8, 10, 11 y 12**; las preguntas 3, 4, 6, 9 y 13 figuran como «pendiente de 1b» (por eso la casilla queda abierta para el informe completo).
- [x] Los ítems de «Para la abogada» no repiten uno ya resuelto en 07 (se cruzó con las 58 preguntas; los parciales se marcan con el número).

Propias del área 1 limitado a 1a:
- [x] Cada tabla «datos de personas» del mapa para el área 1 figura en la sección 2 (cuenta de control en 2.1).
- [ ] Tabla «retención por dato» con valor real o `no verificado`: **se cumple en la columna «Retención hoy» de 2.1 y 2.2**, pero la tabla consolidada con los plazos de los textos se hace en 1b (el cotejo de 7 años y de los plazos de `00`).
- [ ] Informe con las dos pasadas: **solo 1a** (el estado del cron de anonimización queda `no verificado` hasta que Arturo mire `cron.job`).
