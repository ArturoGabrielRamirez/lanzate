# Área 02: Cookies y almacenamiento del navegador

## Encabezado
| Campo | Valor |
|---|---|
| Área | 02 Cookies y almacenamiento del navegador |
| Versión auditada | v0.116.0 (commit c9ce2b8bf de `dev`; HEAD de la rama 4ccad0b6a) |
| Fecha | 2026-12-08 |
| Auditado por | subagente A2 (ola A) |
| Verificado por | (se completa en la etapa 6) |
| Estado | borrador |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Alcance y método: solo lectura (Read, Grep, Glob y una consulta web a la Ley 25.326). No se corrió la app ni se miró un navegador: **todo lo que dice «duración» o «atributos» sale del código o del código de las librerías en `node_modules`, no de las herramientas del navegador** (la prueba manual de Arturo de la etapa 3 lo confirma o corrige). Los textos legales se usaron como pista y se cotejaron contra el código.

## 0. Resumen ejecutivo
- Hay 8 cookies propias o de librerías con evidencia (más las `sb-` de Supabase), 20 claves de `localStorage`/`sessionStorage`, 1 base IndexedDB, 1 store persistido de zustand, y **cero scripts de analítica, publicidad ni píxeles** (sin `next/script`, sin `@vercel/analytics`, sin Mercado Pago embebido: el pago es una redirección). Esto coincide con lo que dicen el banner y los textos.
- El banner **solo guarda la elección**: `isCookieCategoryAllowed` no tiene ningún llamador (`features/global/utils/cookie-consent.ts:85`), y todo lo «funcional» se guarda igual aunque se lo desmarque. Cerrar con la X guarda «solo necesarias»; hay enlace para reabrirlo, pero solo en los pies de la landing.
- **El banner no está en las tiendas públicas** (donde viven el carrito, la sesión de la tienda, la marca de cierre y BotID) ni hay enlace para cambiar la elección ahí.
- 11 brechas: 3 «bloquea lanzar» (condicionadas a criterio de la abogada, ante la duda se pone la más grave), 6 «corregir pronto», 2 «puede esperar». Lo más grave: tienda sin banner (L-02-01), controles del banner que no controlan (L-02-02) y el email del usuario viajando como semilla a DiceBear desde el navegador (L-02-06).
- No hay en el código nada que distinga países para el consentimiento (ver sección 4).

## 1. Qué dicen los textos
| ID | Texto (cita corta) | Dónde | Cobertura |
|---|---|---|---|
| T-02-01 | «Al ingresar por primera vez, un aviso le permite aceptar todas las categorías o elegir cuáles habilitar. Las categorías son cuatro» | `legal/03` §2 y `provisional/03` §2 (líneas 15) | borrador y provisional |
| T-02-02 | Necesarias: sesión (Supabase), seguridad (anti-bots de Vercel «en el checkout y en la página del pedido»), idioma, elección de cookies, carrito, ventas y cajas sin conexión | `provisional/03` §2.1 (líneas 21-26) | provisional |
| T-02-03 | Funcionales en almacenamiento local: tema, panel de Navi, guía de primeros pasos, borradores de productos importados | `provisional/03` §2.2 (líneas 30-35) | provisional |
| T-02-04 | «Hoy Lanzate no usa cookies analíticas» y «no usa cookies de marketing» | `provisional/03` §2.3 y §2.4 | provisional |
| T-02-05 | «Cuando paga con Mercado Pago, o inicia sesión con Google o Facebook, esas páginas ... usan sus propias cookies» | `provisional/03` §3 (línea 49) | provisional |
| T-02-06 | «Puede cambiar su elección ... desde el enlace "Preferencias de cookies" del pie de página o borrando los datos del sitio» | `provisional/03` §4 (línea 53); el borrador `legal/03` línea 53 todavía dice «hoy inexistente» | provisional (borrador desactualizado) |
| T-02-07 | «Usamos cookies y almacenamiento local necesarios para que el sitio funcione (sesión, seguridad, idioma y carrito) ... Hoy no usamos cookies de analítica ni de publicidad.» | `messages/es.json:8395` y `messages/en.json:8395` (clave `cookie.message`) | pantalla |
| T-02-08 | Funcionales: «Permiten recordar tus preferencias ... como el idioma o la región.» Analíticas y marketing: «Hoy no las usamos.» y «(No se usan por ahora)» | `messages/es.json:8417-8426` y `:8409`; `en.json` mismas líneas | pantalla |
| T-02-09 | «Preferencias guardadas en el navegador (ver Política de Cookies). Hoy Lanzate no usa herramientas de analítica ni de publicidad de terceros.» | `provisional/02` línea 47 | provisional |
| T-02-10 | Ventas sin conexión: «esa información queda guardada solo en el dispositivo» | `legal/01` cl. 13.2 (línea 125) | borrador |
| T-02-11 | `00` §6: «Hoy la elección se guarda pero no condiciona nada» | `legal/00` línea 47 (relevado sobre v0.108.1; ya no refleja del todo el banner) | borrador |

Las claves de `messages/` citadas existen en `es.json` y `en.json` en las mismas líneas (8393-8428). Nota: la frase «cookies propias y de terceros ... analizar el tráfico» que cita `legal/03` (punto a validar 1) ya no está en el banner (`es.json:8395`).

## 2. Qué hace la app

### 2.0 Cookies
La app **no fija `domain` en ninguna cookie** (Grep `cookieOptions|domain:\s` en `app, features, lib, i18n`: sin resultados útiles), así que todas son de host: una por cada host (raíz y cada `<tienda>.lanzate.app`). No existe dominio propio por tienda: solo se extrae el subdominio de `ROOT_DOMAIN` (`features/subdomain/utils/extractSubdomain.ts:70-93`) y `prisma/schema.prisma` no tiene columna de dominio propio (Grep `customDomain|custom_domain|domain` en el schema: solo `subdomain`, líneas 521 y 572).

| ID | Nombre | Dueño y dominio | Duración | HttpOnly / Secure / SameSite | Finalidad | Categoría del banner | Evidencia | Estado |
|---|---|---|---|---|---|---|---|---|
| A-02-01 | `sb-<ref>-auth-token` (y `.0`, `.1` si se parte) | Supabase vía `@supabase/ssr`; host de cada sitio | 400 días (valor por defecto de la librería) | no HttpOnly / sin Secure explícito / Lax (por defecto de la librería) | sesión de la cuenta | Necesaria | `lib/supabase/server.ts:30-46`, `lib/supabase/proxy.ts:36-52`, `lib/supabase/client.ts:33-36`; defaults en `node_modules/@supabase/ssr/dist/main/utils/constants.js:4-11`; nombre en `node_modules/@supabase/supabase-js/dist/index.cjs:202` | verificado en código, valores de la librería; no verificado en navegador |
| A-02-02 | `sb-<ref>-auth-token-code-verifier` | Supabase (flujo PKCE); host que inicia Google/Facebook | por defecto de la librería (la borra al terminar el intercambio) | no HttpOnly / Lax | verificador del inicio de sesión con Google | Necesaria | `node_modules/@supabase/ssr/dist/main/createBrowserClient.js:38`, `createServerClient.js:31` (flowType pkce), `cookies.js:263`; uso en `features/auth/actions/handle-google-login.action.ts` | verificado en código de librería; no verificado en navegador |
| A-02-03 | `NEXT_LOCALE` | next-intl 4.6.1; host de la plataforma | sin `maxAge` en la configuración por defecto (cookie de sesión del navegador) | no HttpOnly / Lax | recordar idioma | Funcional (el texto la llama «Necesaria: idioma») | `i18n/routing.ts:18-27` (sin `localeCookie`), `node_modules/next-intl/dist/esm/production/routing/config.js:1` (`name:"NEXT_LOCALE", sameSite:"lax"`), `middleware/syncCookie.js`; en hosts de tienda el proxy reescribe y no pasa por el middleware de next-intl (`proxy.ts:68-83`): si allí se fija o no, no verificado | verificado parcial |
| A-02-04 | `__Host-lz-store-session-state` (https) o `lz-store-session-state` (http local) | propia; host de la tienda | 1800 s (30 min) | HttpOnly / Secure solo en https / Lax / path `/` | estado del traspaso de sesión a la tienda | Necesaria | `features/auth/constants/store-session.constants.ts:17,24-27`; atributos `features/auth/utils/store-session-response.ts:88-94,97-104` | verificado |
| A-02-05 | `__Host-lz-store-logout` (https) o `lz-store-logout` | propia; host de la tienda | 604800 s (7 días) | HttpOnly / Secure solo en https / Lax / path `/` | marca «cerré sesión a propósito» para ofrecer «Continuar como»; valor `1` | Necesaria | `store-session.constants.ts:34-40`; `store-session-response.ts:38-50`; escritura en `features/auth/actions/handle-store-logout.action.ts:72-85`; lectura `app/auth/store-session/start/route.ts:28` | verificado |
| A-02-06 | `lz-auth-redirect-hop` | propia; host donde se redirige | 30 s | HttpOnly / Secure solo en producción / Lax / path `/` | cortar bucles `/login?redirect=` | Necesaria | `features/auth/constants/auth-redirect-hop.constants.ts:2-17`; uso `proxy.ts:106,125,134` | verificado |
| A-02-07 | `deletion_pending` | propia; host de la plataforma | 31 días (`60*60*24*31`) | HttpOnly / **sin `secure`** / Lax / path `/` | marca de baja de cuenta pendiente, la lee el proxy | Necesaria | `features/profile/actions/request-deletion.action.ts:140-146`, `get-deletion-status.action.ts:58-65`, borrado `cancel-deletion.action.ts:79-80`, `finalize-account-deletion.action.ts:35-36`; lectura `proxy.ts:145` | verificado |
| A-02-08 | `store_sidebar_collapsed` | propia; la fija el navegador con `document.cookie` | 1 año (`60*60*24*365`) | **no HttpOnly** / sin Secure / Lax / path `/` | recordar si el menú lateral está plegado (tienda y perfil), valor `true`/`false` | Funcional | `features/global/components/section-sidebar-layout/section-sidebar-layout.tsx:36`; `features/global/constants/section-layout.constants.ts:37,40`; lectura servidor `app/[locale]/(private)/profile/layout.tsx:27-28`, `app/[locale]/(private)/stores/[subdomain]/layout.tsx:80-81` | verificado |
| A-02-09 | cookies de BotID | Vercel BotID (`botid` 1.5.12) | no verificado | no verificado | detección de bots en pedidos de invitado, pago con MP y arrepentimiento | Necesaria (seguridad) | `instrumentation-client.ts:14-25`, `next.config.ts:1,90`. En el código del cliente de `botid` no aparece `document.cookie` ni almacenamiento (Grep `document\.cookie|localStorage|sessionStorage` en `node_modules/botid/dist` solo da el módulo de servidor); carga un script `c.js` servido por reescritura propia (`node_modules/botid/dist/client/core/index.js`, `next/config/index.js`). Si Vercel fija una cookie en la respuesta: no verificado | no verificado |

Cookies de terceros: la app **no embebe** nada de Mercado Pago, Google ni Meta que escriba cookies en nuestras páginas. Mercado Pago es una navegación completa a su dirección (`features/storefront/components/checkout-form.tsx:397`, `mp-pay-card.tsx:48`); Google y Facebook son redirecciones de OAuth (`features/auth/actions/handle-google-login.action.ts`, `handle-facebook-login.action.ts`). Las cookies de esos sitios las ponen ellos al navegar a su dominio.

Búsqueda de lo que no existe: Grep `cookies\(\)|cookieStore|\.cookies\.set|set-cookie|Set-Cookie` en todo el repo (sin tests, `agent-os`, `node_modules`) da solo los archivos de arriba; Grep `document\.cookie` da solo `section-sidebar-layout.tsx:36`. No hay cookie de zona horaria (Grep `x-vercel-ip-timezone|resolvedOptions\(\)\.timeZone` en `app, features, lib, components, hooks, proxy.ts`: sin resultados), aunque `refactor-log.md:356` la proyecta.

### 2.1 localStorage, sessionStorage, IndexedDB y persistencia de librerías
Recuento: **38 archivos** de `features/` mencionan `localStorage`, `sessionStorage` o `document.cookie` fuera de tests (en `app/`, `lib/`, `components/` y `hooks/` hay 0; 3 archivos de test más y `docs/*.md` quedan fuera). De esos 38, 19 llaman a la API de verdad (los otros son comentarios, incluido `claimed-orders-banner.tsx:10` que dice que NO usa localStorage). Además hay tres usos que el Grep literal no ve: `next-themes`, `zustand persist` e `IndexedDB`. El último recuento de la etapa 1 decía 37; la diferencia es un archivo de comentario.

Ninguna clave se borra al cerrar sesión normal: Grep `localStorage\.clear|sessionStorage\.clear|removeItem` muestra limpieza total solo en `features/auth/components/AccountRemovedHandler.tsx:39-40` y `features/profile/components/danger-zone-container.tsx:62-63` (cuenta anonimizada); `handle-logout.action.ts:51` es una acción de servidor y no toca el navegador.

| ID | Almacén | Clave | Qué guarda | Duración | Esencial | Se guarda sin consultar la elección | Evidencia | Estado |
|---|---|---|---|---|---|---|---|---|
| A-02-10 | localStorage | `cookie-consent` | `"true"` si ya respondió | hasta borrar datos del sitio | sí (recordar la elección) | sí | `features/global/utils/cookie-consent.ts:17,48-50,75` | verificado |
| A-02-11 | localStorage | `cookie-preferences` | JSON `{necessary,functional,analytics,marketing}` | idem | sí | sí | `cookie-consent.ts:18,53-55,74` | verificado |
| A-02-12 | localStorage | `theme` (clave por defecto de next-themes) | `light`/`dark`/`system`; por defecto `dark` | idem | no (preferencia) | **sí**: el tema se guarda aunque «Funcionales» esté desmarcado | `features/layout/components/theme-provider.tsx:9-15`, montado en `app/layout.tsx:29` y `features/layout/components/locale-providers.tsx:21`; clave `"theme"` en `node_modules/next-themes/dist/index.js` | verificado (clave de la librería) |
| A-02-13 | localStorage (zustand persist) | `keyboard-shortcuts-storage` | modo de ayuda de atajos (`bar`/`inline`/`disabled`) | idem | no | sí | `features/global/stores/keyboard-shortcuts-store.ts:10-24` | verificado |
| A-02-14 | localStorage | `lanzatito_panel_open` | `"true"`/`"false"`: panel de Navi abierto | idem | no | sí | `features/ai-assistant/constants/ai-assistant.constants.ts:56`; `hooks/use-navi-panel.ts:21,38` | verificado |
| A-02-15 | localStorage | `lanzatito-bubble-dismissed` | `"true"` si no quiere ver más el globo de Navi | idem | no | sí | `ai-assistant.constants.ts:88`; `hooks/use-navi-bubble.ts:31,74,82` | verificado |
| A-02-16 | sessionStorage | `navi_active_store` | id de la tienda elegida en Navi | hasta cerrar la pestaña | no | sí | `ai-assistant.constants.ts:62`; `utils/navi-store-choice.utils.ts:10,18` | verificado |
| A-02-17 | sessionStorage | `lanzatito_chat_<storeId>` | **mensajes de la conversación con Navi** (texto del usuario y respuestas, tarjetas de producto) | hasta cerrar la pestaña (o hasta limpiar el chat) | no | sí | `features/ai-assistant/hooks/use-navi-chat.ts:59-61,65,75,438`; forma del mensaje `features/ai-assistant/types/ai-assistant.types.ts:195-203` | verificado |
| A-02-18 | localStorage | `onboarding-tour-completed-<tourId>-<userId>` | `"1"` al terminar o saltar la guía; incluye el id de usuario en la clave | idem | no | sí | `features/onboarding/utils/onboarding-storage.ts:1-25` | verificado |
| A-02-19 | localStorage | `branch-setup-checklist-dismissed:<dismissKey>` | `"1"` si cerró la lista de configuración | idem | no | sí | `features/stores/constants/branch-setup.constants.ts:4`; `features/stores/components/branch-setup-checklist-shell.tsx:31,34,55` | verificado |
| A-02-20 | localStorage | `lanzate:imported-drafts:<storeId>` | ids de productos de la última importación | idem | no | sí | `features/product-import/constants/product-import-ui.constants.ts:52`; `utils/imported-drafts-storage.ts:3,8,18,26` | verificado |
| A-02-21 | localStorage | `sale-event-draft-<storeId>` | borrador del formulario de campaña (sin productos); se guarda en cada cambio | idem | no | sí | `features/sale-events/components/create-sale-event-dialog.tsx:68`; `sale-event-form.tsx:46,60,75,153-159` | verificado |
| A-02-22 | localStorage | `pos:lastBranch:<userId>:<storeId>` | id de la sucursal recordada en el punto de venta | idem | no | sí | `features/sales/utils/pos-branch-memory.ts:7-9,15,25` | verificado |
| A-02-23 | localStorage | `pos:lastStore:<userId>` | id de la tienda recordada en el POS | idem | no | sí | `features/sales/utils/pos-store-memory.ts:10-12,18,28` | verificado |
| A-02-24 | localStorage | `pos:cashMode:<storeId>` | último modo de caja | idem | no | sí | `features/cash-registers/utils/pos-cash-mode-memory.ts:16-18,24,34` | verificado |
| A-02-25 | localStorage | `pos:cashShift:<userId>:<storeId>` y `pos:openableRegisters:<storeId>:<branchId>` | último turno de caja cargado (movimientos, pagos a proveedores) y lista de cajas, para operar sin conexión | hasta que el turno cierra (turno) o hasta reemplazo | sí para el POS sin conexión | sí | `features/cash-registers/utils/pos-cash-shift-device-storage.ts:25-26,49,63,72,81,91` | verificado |
| A-02-26 | localStorage | `lanzate.pos.deviceId` | UUID aleatorio persistente del dispositivo, que se manda al servidor con cada venta | idem | sí para el POS | sí | `features/sales/components/checkout-form/pos-checkout-form-content.tsx:244-253` | verificado |
| A-02-27 | localStorage | `sf_cart_<storeId>` | carrito de la tienda: variante, producto, cantidad, precio, nombre, sku, imagen, nombre de campaña | hasta comprar o quitar; puede quedar días | sí (carrito) | sí | `features/storefront/constants/cart.constants.ts:8`; `features/storefront/hooks/use-cart-storage.ts:28,44,51`; forma `features/storefront/types/cart.types.ts:10-25` | verificado |
| A-02-28 | localStorage | `lanzate_banner_dismissed_<orderId>` | `"1"` al cerrar el aviso posterior a la compra (comprador) | idem | no | sí | `features/storefront/components/post-checkout-banner.tsx:34,40,46` | verificado |
| A-02-29 | IndexedDB | base `lanzate_pos`, almacén `pending_orders` (versión 1) | ventas hechas sin conexión (`orderData` con `customerName`, `customerEmail`, `customerPhone` opcionales, id de cajero) y operaciones de caja pendientes | hasta sincronizar | sí para el POS sin conexión | sí | `features/sales/constants/offline-queue.ts:1-3`; `features/sales/data/pending-orders-queue.data.ts:32-37`; `pending-cash-shift-operations.data.ts:25-30`; `features/sales/types/offline-queue.types.ts:81-119`; campos del cliente `features/sales/types/order-creation.types.ts:130-132` | verificado |

Almacenamientos que NO existen: no hay `serviceWorker` ni `caches.open` (Grep `serviceWorker|caches\.open` en `app, features, lib, components, hooks`: sin resultados), ni `useLocalStorage`, ni React Query persistido. La clave `expiredUnitsAcknowledged` (`features/sales/data/get-unacknowledged-expired-units.data.ts:6`) **no** es almacenamiento del navegador: es un campo del metadato de un evento en la base.

### 2.2 Scripts, dependencias y pedidos a terceros
Búsqueda: Grep `next/script|<Script[ >]|<script[ >]|googletagmanager|gtag\(|fbq\(|connect\.facebook|facebook\.net|google-analytics|@vercel/analytics|speed-insights|sdk\.mercadopago|recaptcha|hotjar|plausible|posthog|@sentry|<iframe|accounts\.google\.com/gsi` en `app, features, lib, i18n, components, hooks`: solo `features/stores/components/branch-hero-card.tsx:21` (`<iframe>`) y `features/shadcn/components/ui/chart.tsx:96` (`dangerouslySetInnerHTML` de estilos de gráficos). `package.json` (líneas 16-98) no tiene dependencias de analítica ni de píxeles (ni `@vercel/analytics` ni `@vercel/speed-insights`).

| ID | Tercero | Qué se pide y cuándo | Quién lo dispara | Evidencia | Estado |
|---|---|---|---|---|---|
| A-02-30 | Vercel BotID | script `c.js` por reescritura propia, en **cada carga** (`instrumentation-client.ts` corre en todo el cliente) aunque solo proteja ciertas rutas; señales del navegador | el navegador, antes de cualquier elección | `instrumentation-client.ts:14-25`; `node_modules/botid/dist/next/config/index.js` | verificado que se carga; qué recoge: no verificado |
| A-02-31 | DiceBear (`api.dicebear.com`) | `<img>` directo desde el navegador a `https://api.dicebear.com/9.x/<estilo>/svg?seed=<email>`: **el email del usuario va en la URL**; la URL queda guardada como avatar y se vuelve a pedir cada vez que alguien ve ese avatar | el navegador de quien ve el avatar | `features/global/utils/dicebear.ts:2-4`; `features/global/components/media/media-selector-dialog.tsx:131-135` (`userEmail`); `features/global/components/avatar/avatar.tsx:41-49` (`<img>` sin pasar por el servidor) | verificado |
| A-02-32 | Unsplash (`images.unsplash.com`) | 8 banners predefinidos | el navegador (o el optimizador de imágenes de Next si pasa por `next/image`; no verificado cuál en cada pantalla) | `features/profile/constants/banner-presets.constants.ts:35-77`; `next.config.ts:51-54` | verificado |
| A-02-33 | Google Maps (`maps.google.com`) | `<iframe>` con la dirección de la sucursal; el iframe de Google puede escribir sus cookies | quien abre el detalle de una sucursal (pantalla de administración, no pública) | `features/stores/components/branch-hero-card.tsx:13-27`; usado en `branch-detail-content.tsx:60` | verificado el iframe; cookies de Google: no verificado |
| A-02-34 | `staticimgly.com` (modelos y WASM de `@imgly/background-removal`) | la imagen se procesa en el navegador, pero **la librería descarga sus modelos de ese CDN** porque no se le pasa `publicPath` | quien usa «quitar fondo» | `features/global/workers/background-removal.worker.ts:19-23` (sin `publicPath`); URL por defecto en `node_modules/@imgly/background-removal/dist/index.mjs` (`https://staticimgly.com/@imgly/background-removal-data/${PACKAGE_VERSION}/dist/`); `public/` no tiene modelos (carpetas `brand, fonts, logos, meta`) | verificado |
| A-02-35 | Open Food Facts, UPCitemdb, ez-catalog | consultas de código de barras y fotos | el servidor (`lookup-barcode.service.ts`), no el navegador; las fotos de Open Food Facts pasan por el optimizador de Next (`next.config.ts:63-66`) | `features/products/services/lookup-barcode.service.ts:25,44,73,104` | verificado |
| A-02-36 | Google Fonts | **no** se pide al navegador: `next/font/google` aloja las fuentes en el propio dominio | — | `app/layout.tsx:2,11-12`; `node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md:96` | verificado |
| A-02-37 | `lh3.googleusercontent.com`, `platform-lookaside.fbsbx.com`, `picsum.photos` | fotos de perfil de proveedores de login y de prueba, permitidas en el optimizador | servidor / navegador según la pantalla | `next.config.ts:41-62`; `picsum.photos` sin uso en `app, features, lib, components, hooks` (Grep `picsum`: solo `next.config.ts`) | verificado la lista; uso real de `picsum`: «el texto de la lista existe y el código no lo usa» |
| A-02-38 | Mercado Pago, Google (login), Meta (WhatsApp/Facebook) | navegación completa o servidor a servidor; ningún script embebido | — | ver 2.0 | verificado |

### 2.3 Comportamiento real del banner
| ID | Qué hace | Evidencia | Estado |
|---|---|---|---|
| A-02-40 | Se muestra si no existe la clave `cookie-consent`; si el almacenamiento está bloqueado, `hasCookieConsent` devuelve `false` y el banner vuelve a pedir en cada visita | `cookie-banner.tsx:101-105`; `cookie-consent.ts:39-50,76-78` | verificado |
| A-02-41 | «Aceptar todo» guarda necesarias y funcionales en `true`, analíticas y marketing en `false` | `cookie-banner.tsx:137-141`; `cookie-consent.ts:32-37` | verificado |
| A-02-42 | Cerrar con la X guarda «solo necesarias» (funcionales `false`) y marca la elección hecha: **no vuelve a aparecer** | `cookie-banner.tsx:143-147,189-197`; `cookie-consent.ts:23-29` | verificado |
| A-02-43 | «Personalizar» → «Guardar preferencias» guarda lo tildado; analíticas y marketing fuerzan `false` y sus casillas están bloqueadas con «(No se usan por ahora)» | `cookie-banner.tsx:149-153,263-280` | verificado |
| A-02-44 | **Nada lee la elección para condicionar nada**: `isCookieCategoryAllowed` no tiene llamadores (Grep `isCookieCategoryAllowed` en `app, features, lib, components, hooks`: solo la definición, `cookie-consent.ts:85`). `readCookiePreferences` solo lo usa el propio banner. Todo lo de 2.0 y 2.1 se guarda desde antes de que la persona responda y sin mirar la elección | Grep citado; `cookie-consent.ts:85-88` | verificado |
| A-02-45 | Retiro o cambio: el botón «Preferencias de cookies» dispara un evento y el banner reabre con el panel abierto y la elección cargada; al guardar, reescribe las dos claves. **No borra** nada de lo ya guardado cuando se desmarca «Funcionales» | `cookie-preferences-link.tsx:14-26`; `cookie-consent.ts:20-21,91-94`; `cookie-banner.tsx:110-119` | verificado |
| A-02-46 | La elección no tiene fecha ni versión: no hay forma de volver a pedirla si cambia la política. Vive solo en este navegador (no se guarda en la base) | `cookie-consent.ts:70-79` (solo dos claves, sin fecha) | verificado |

### 2.4 Dónde se monta el banner y el enlace
`CookiePanel` aparece en exactamente dos lugares (Grep `CookiePanel` en `app, features, lib, components, hooks`): `features/layout/components/public-shell.tsx:31` y `app/[locale]/u/layout.tsx:63`. `PublicShell` lo usan `app/[locale]/(public)/layout.tsx:46` y el 404 de `app/not-found.tsx:40`.

| Superficie | ¿Banner? | ¿Enlace «Preferencias de cookies»? | Evidencia |
|---|---|---|---|
| Landing, login, registro y páginas legales públicas (`(public)`) | sí | sí (dos pies) | `public-shell.tsx:31`; `features/layout/components/landing-footer.tsx:53`; `features/landing/components/industrial/landing-footer.tsx:105` |
| Perfil público `/u/<usuario>` | sí | sí (pie de landing) | `app/[locale]/u/layout.tsx:61-66` |
| 404 para anónimos | sí | sí | `app/not-found.tsx:40` |
| **Tienda pública `/s/<tienda>` y `<tienda>.lanzate.app`** | **no** | **no** | `app/[locale]/s/[subdomain]/layout.tsx:77-93` (sin `CookiePanel`); el pie de la tienda enlaza arrepentimiento y condiciones de venta (`features/storefront/components/storefront-footer.tsx:124-128`), sin cookies |
| Administración `(private)` (tienda, perfil, POS) | no | no | Grep `CookiePanel`/`CookiePreferencesLink`: sin otros montajes |
| Páginas `(legal)` de aceptación y `(print)` | no | no | `app/[locale]/(legal)/layout.tsx:11-15` |
| Dominio propio de la tienda | no existe hoy | — | ver 2.0 |

Como la elección vive en `localStorage` **del host**, la que se hace en `lanzate.app` no vale en `<tienda>.lanzate.app` (origen distinto) aunque hubiera banner.

### 2.5 Pendientes ya anotados en branch-plan y refactor-log (subsección 2.1 pedida por Arturo)
Cada ítem con su fuente y si el código de hoy lo cumple. «Cumple», «a medias» o «falta».

| # | Ítem anotado | Fuente | Estado hoy | Evidencia |
|---|---|---|---|---|
| P-01 | Banner: cambiar el texto («propias y de terceros ... analizar el tráfico») | `legal/06` §6 punto 1 (línea 68) | **cumple**: el texto ya es el propuesto | `messages/es.json:8395` |
| P-02 | «Aceptar todo» debe guardar `cookie-preferences` | `legal/06` línea 70 | **cumple** | `cookie-banner.tsx:137-141`, `cookie-consent.ts:74` |
| P-03 | Cerrar con la X: definir qué equivale | `legal/06` línea 71 | **cumple** (equivale a «solo necesarias»); pregunta 55 de `07` pide validarlo | `cookie-banner.tsx:143-147` |
| P-04 | Helper que consulte las preferencias antes de cargar scripts futuros | `legal/06` línea 72 | **a medias**: el helper existe pero nadie lo llama (no hay scripts que condicionar, pero tampoco condiciona lo funcional) | `cookie-consent.ts:85-88`; Grep sin llamadores |
| P-05 | Enlace «Preferencias de cookies» en el pie | `legal/06` línea 73 y línea 60 | **a medias**: existe en los dos pies de landing, no en la tienda ni en la administración | 2.4 |
| P-06 | Banner en la tienda pública (`storefront-layout.tsx`), decidir con la abogada | `legal/06` línea 74; `07` pregunta 56; `03` punto 4 | **falta** (decisión abierta) | `app/[locale]/s/[subdomain]/layout.tsx:77-93` |
| P-07 | Ocultar o aclarar analíticas y marketing | `legal/06` línea 69 | **cumple** (bloqueadas con «(No se usan por ahora)») | `cookie-banner.tsx:263-280` |
| P-08 | Sumar a la Política las cookies del traspaso de sesión: estado (30 min) y `lz-store-logout` (7 días); sesión propia por tienda | `legal/06` fila del 29/11 y §14.1 (líneas 13 y 167-171) | **cumple en la app** (cookies con esas duraciones); **falta en el texto** (anotado, estado «anotado», sin pasar a la abogada) | `store-session.constants.ts:17,40`; `provisional/03` §2.1 no las nombra |
| P-09 | Facebook en la Política mientras está deshabilitado | `legal/06` fila del 02/12 y §14.6 (líneas 18, 181) | **falta decidir**: el texto lo nombra y el botón depende de `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` | `provisional/03` línea 49; `features/auth/components/FacebookAuthButton.tsx:55` |
| P-10 | Definir si las preferencias (tema, panel de Navi, guía) pueden ser «necesarias» o hay que condicionarlas | `provisional/03` línea 37; `07` pregunta 54 | **falta decidir**: hoy se guardan siempre | A-02-12 a A-02-21 |
| P-11 | Cookie con la zona horaria de cada persona; «falta confirmar si entra como funcional según el cartel» | `refactor-log.md:356` (3k) | **falta** (no implementada; cuando se haga, hay que ponerla en la Política y atarla a la elección) | Grep sin resultados (2.0) |
| P-12 | S3: la marca `lz-store-logout` sin `AUTH_HANDOFF_SECRET` no se borra | `branch-plan.md:723` | **cumple**: `start` devuelve `clearLogoutMark: true` en la salida «sin secreto» | `features/auth/services/start-store-session.service.ts:123-132` |
| P-13 | S4: borrados de cookie junto a las `sb-` necesitan `Expires` en el pasado | `branch-plan.md:724` | **cumple** en las dos cookies de la tienda | `store-session-response.ts:44-47,97-103`. Vigilar: `proxy.ts:134` borra `lz-auth-redirect-hop` con solo `maxAge: 0` y la nota S4 dice que ese patrón puede perderse si convive con cookies de Supabase; la cookie dura 30 s, impacto bajo |
| P-14 | S1: «Continuar como» tras cerrar sesión en la tienda | `branch-plan.md:721` | **cumple en código** (marca + pantalla `app/[locale]/(public)/store-session/continue`); estado del merge: la fila dice «en revisión», no verificado contra `dev` | `store-session-response.ts:27-31`; `refactor-log.md:318` |
| P-15 | S5: cambiar la contraseña cierra las otras sesiones | `branch-plan.md:725`; `legal/06` §14.3 | **cumple en código** (`signOut({ scope: 'others' })`); fuera del tema de cookies, ver sección 9 | `features/auth/services/close-other-sessions.service.ts:10` |
| P-16 | `matcher` del proxy: `\.` sin escapar deja fuera del proxy rutas que terminan en `svg/png/jpg/jpeg/gif/webp` sin punto | `branch-plan.md:204` | **falta** (sigue igual; `proxy.ts` es zona de autenticación, hablarlo con Horacio) | `proxy.ts:213` |
| P-17 | Cookie del menú lateral única para tienda y perfil (`store_sidebar_collapsed`) | `refactor-log.md:81,292` | **cumple** en código; **falta en la Política** | A-02-08 |
| P-18 | Marco público del 404 y del perfil público con el aviso de cookies | `refactor-log.md:206` y `:78` | **cumple** | `app/not-found.tsx:40`; `u/layout.tsx:63` |
| P-19 | Navi guarda la tienda elegida por sesión del navegador (`sessionStorage`) y no para siempre | `branch-plan.md:647` (3v) | **cumple** | `navi-store-choice.utils.ts:10,18` |
| P-20 | Reenviar a la abogada la lista de diferencias de la sección 14 de `06` junto con las preguntas 53 a 57 de `07` | `legal/06` línea 165; `07` G | **proceso pendiente** (anotado, no enviado) | — |

### 2.6 Datos personales en el navegador (schema)
Esta área no toca tablas del schema para guardar cookies: la elección de cookies no tiene tabla (A-02-46). La cookie `deletion_pending` refleja `User` (`prisma/schema.prisma:295`); su relación `onDelete` hacia `User` no aplica porque no es una tabla. Las tablas con datos personales que el POS sin conexión eventualmente escribe (`Order`, `prisma/schema.prisma:1244`, con `customerName/Email/Phone`) son de las áreas 1 y 3.

## 3. Matriz texto dice / app hace / brecha
| ID | Texto dice | App hace | Brecha | Severidad | Esfuerzo y tipo | ¿Entra en 06? |
|---|---|---|---|---|---|---|
| L-02-01 | T-02-01 y T-02-02 (aviso al ingresar; carrito y anti-bots como cookies necesarias) | A-02-27, A-02-04, A-02-05, A-02-30 viven en la tienda, que no tiene banner ni enlace (2.4) | El comprador de una tienda nunca ve el aviso ni puede cambiar la elección, y el texto dice que «al ingresar por primera vez» se avisa | bloquea lanzar (condicionada a la respuesta de la abogada sobre si en Argentina alcanza un aviso informativo, y a la responsabilidad de la tienda o de Lanzate; ante la duda, la más grave) | M código + decisión + abogada | ya está (06 §6.7, 07 #56); sumar la evidencia nueva |
| L-02-02 | T-02-01 y T-02-08 («elegir cuáles habilitar»; Funcionales «permiten recordar») | A-02-44: nada lee la elección; tema, atajos, Navi, guía, borradores, POS se guardan igual | El control «Funcionales» no controla nada: se puede desmarcar y todo sigue guardándose (duda: si la abogada acepta tratarlas como necesarias, baja a «corregir pronto») | bloquea lanzar (condicionada a 07 #54; ante la duda, la más grave) | M código (leer `isCookieCategoryAllowed('functional')` en cada guardado y borrar al retirar) o S texto (declararlas necesarias o quitar la casilla) | parcialmente (07 #54); falta la fila en 06 |
| L-02-03 | T-02-02 (lista de necesarias) | A-02-04, A-02-05, A-02-06, A-02-07 y A-02-08 no figuran; tampoco que cada tienda tiene su propia sesión `sb-` | La Política no lista cookies reales: estado y marca del traspaso, salto de login, baja pendiente, menú plegado | corregir pronto | S texto (+ abogada) | sí para las dos del traspaso (06 §14.1); **falta** `lz-auth-redirect-hop`, `deletion_pending` y `store_sidebar_collapsed` |
| L-02-04 | T-02-03 (funcionales: tema, Navi, guía, borradores de importación) | A-02-13, A-02-17, A-02-21 a A-02-26, A-02-28: atajos, chat de Navi, borradores de campañas, memoria de sucursal, turno de caja, `deviceId`, aviso posterior a la compra | La lista de la Política es incompleta; en particular el **contenido del chat de Navi** queda en `sessionStorage` y el `deviceId` es un identificador persistente | corregir pronto | S texto | no; agregar fila |
| L-02-05 | T-02-05 («inicia sesión con Google o Facebook») | A-02-38: Facebook deshabilitado por flag | El texto nombra un proveedor que hoy no se usa | corregir pronto (el punto ya está anotado; depende de decidir si se habilita pronto) | S texto | ya (06 §14.6) |
| L-02-06 | T-02-09 y T-02-05 (no hay terceros de publicidad; terceros = Mercado Pago, Google, Facebook) | A-02-31 a A-02-34: el navegador pide recursos a DiceBear (con el email del usuario en la URL), Unsplash, Google Maps y `staticimgly.com`, sin mención ni elección | Hay pedidos de terceros desde el navegador que ningún texto menciona; el de DiceBear expone el **email** a un tercero y queda en el HTML de las pantallas que muestran ese avatar | bloquea lanzar (dato personal enviado a un tercero sin mención; área 1 es la dueña del fondo; ante la duda, la más grave) | M código (generar el avatar sin el email: semilla opaca o el id; o servir el SVG desde el servidor) + texto | no; agregar fila |
| L-02-07 | T-02-02 punto 2 («anti-bots ... en el checkout y en la página del pedido») | A-02-30: BotID inicia en cada carga del cliente (`instrumentation-client.ts`), no solo en esas páginas | El texto limita el alcance más de lo que hace el código | corregir pronto | S texto (o M código si se quiere acotar la carga) | no |
| L-02-08 | T-02-06 («borrando los datos del sitio») y A-02-45 | Desmarcar «Funcionales» no borra lo guardado; retirar el consentimiento no tiene efecto práctico | El retiro del consentimiento no deshace nada; además la elección no tiene fecha ni versión (no se puede volver a pedir) | corregir pronto | M código | no |
| L-02-09 | T-02-10 y T-02-02 punto 6 (ventas sin conexión «solo en el dispositivo») | A-02-29 y A-02-25: datos del cliente y turnos de caja quedan en IndexedDB y `localStorage` del navegador **y no se limpian al cerrar sesión** (solo al anonimizar la cuenta: `AccountRemovedHandler.tsx:39-40`) | En un dispositivo compartido, el siguiente usuario conserva esos datos localmente (la cola solo sincroniza si el usuario coincide: `offline-queue.types.ts:100-107`) | corregir pronto | M código + texto (borrar o advertir al cerrar sesión con pendientes) | no; cruzar con área 7 |
| L-02-10 | T-02-06 (el borrador `legal/03` dice enlace «hoy inexistente») | El enlace ya existe (A-02-45) | Documento desactualizado (no el provisional) | puede esperar | S texto | no (los borradores 01 a 05 no se tocan por ahora) |
| L-02-11 | T-02-11 (`00` §6: «la elección ... no condiciona nada») y 07 #55 | A-02-41, A-02-42 | `00` se relevó sobre v0.108.1 y la pregunta 55 describe bien el banner de hoy; no hay discrepancia de fondo, solo de fecha | puede esperar | S texto (la etapa 16 actualiza `00`) | no |

Cotejo de «el texto la menciona y el código no la usa»: la Política habla de «Idioma» (existe, A-02-03), «Sesión» (existe), «Seguridad» (existe, BotID) y «Carrito» (existe). No menciona ninguna cookie que el código no use. De «Analíticas/Marketing» el código no usa nada, como dice el texto. `picsum.photos` está permitida en `next.config.ts:59-62` pero no se usa.

## 4. Otros países
Hallazgo del código: nada distingue países para el consentimiento. El banner es igual para todos, no usa geolocalización ni cabecera de país (Grep `x-vercel-ip-country|geolocation|cf-ipcountry` en `app, features, lib, components, hooks, proxy.ts`: sin resultados) y solo hay dos locales, `es` y `en` (`i18n/routing.ts:20`). La elección se guarda como «aceptó/no», sin registro, fecha ni versión (A-02-46).

| Tema | Qué cambia | Evidencia en el código | Norma |
|---|---|---|---|
| Argentina (mercado de partida) | No hay norma específica de cookies; aplica la protección de datos personales (consentimiento, definición de dato personal) | el banner pide consentimiento previo a categorías que hoy no se usan | Ley 25.326, art. 2 (dato personal: «Información de cualquier tipo referida a personas físicas o de existencia ideal determinadas o determinables») y art. 5 (consentimiento libre): comprobados el 2026-12-08 en `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto`. Que una cookie o clave de almacenamiento sea «dato personal»: criterio de la abogada |
| UE y EEE | Para guardar o leer información en el equipo del usuario, en general hace falta consentimiento previo salvo lo estrictamente necesario; el consentimiento válido no admite casillas premarcadas ni «seguir navegando». Hoy lo «funcional» no depende de la casilla | A-02-44; A-02-12 a A-02-29; la casilla «Funcionales» no está premarcada al primer uso (`cookie-banner.tsx:91-96`) pero se guarda igual | Directiva 2002/58/CE, art. 5(3), y Reglamento (UE) 2016/679, arts. 4(11) y 7: **a confirmar** (EUR-Lex no cargó en esta sesión, ver sección 5) |
| Brasil | Consentimiento y bases legales de la LGPD aplican si hay titulares en Brasil; no hay norma específica de cookies en la ley, hay guías de la autoridad | no hay moneda, país ni idioma `pt` en el código | Ley 13.709/2018: **a confirmar** |
| EE. UU. | Leyes estatales (por ejemplo California) con aviso y opción de no vender o compartir datos; sin analítica ni publicidad hoy, el riesgo es bajo | sin analítica ni píxeles (2.2) | **a confirmar** |
| Otros (Chile, Uruguay, México, Reino Unido) | Cada uno con su ley de datos; Reino Unido repite el esquema de la UE | no hay selección de país ni de moneda en el código | **a confirmar** |
| Transferencias a terceros | Los pedidos a DiceBear, Unsplash, Google, `staticimgly.com` y Vercel salen del navegador del visitante a servidores fuera de Argentina | A-02-30 a A-02-34 | **a confirmar** (qué proveedores están en qué país: no verificado) |

Severidad de lo anterior: puede esperar mientras no haya usuarios de la UE, condicionada a confirmar las normas.

## 5. Referencias normativas
| Norma | Artículo o punto | Para qué se usa | Fuente consultada y fecha |
|---|---|---|---|
| Ley 25.326 (Protección de los datos personales, Argentina) | art. 2 (definición de dato personal) y art. 5 (consentimiento) | marco argentino del banner y del posible carácter de dato personal del `deviceId`, el email en DiceBear y los datos del cliente en el POS | `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto`, página «TEXTO ORIGINAL - Ley 25326 - HABEAS DATA», consultada el 2026-12-08 (cita corta leída: art. 5 «El tratamiento de datos personales es ilícito cuando el titular no hubiere prestado su consentimiento libre»; art. 2 como se transcribe arriba). Fuente oficial; el extracto del art. 5 se leyó parcial: **la redacción completa y las excepciones, a confirmar** |
| Directiva 2002/58/CE (ePrivacy) | art. 5(3) | consentimiento para almacenar o leer información en el equipo terminal | **a confirmar**: se intentó `https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:02002L0058-20091219` y `https://eur-lex.europa.eu/eli/dir/2002/58/oj/eng` el 2026-12-08 y no devolvieron contenido; no se afirma contenido |
| Reglamento (UE) 2016/679 (RGPD) | arts. 4(11), 7 | definición y condiciones del consentimiento | **a confirmar** (no consultado) |
| Ley 13.709/2018 (LGPD, Brasil) | consentimiento | otros países | **a confirmar** (no consultado) |

## 6. No verificado
- Valores reales de las cookies en el navegador (atributos, duración, tamaño, si Vercel agrega alguna): falta la prueba manual de la etapa 3 (Arturo). Lo de `sb-*` y `NEXT_LOCALE` sale del código de las librerías instaladas (`@supabase/ssr` 0.8.0, `next-intl` 4.6.1, `@supabase/supabase-js` 2.89.0).
- Si BotID escribe cookies o almacenamiento y qué señales recoge: el código del cliente no usa `document.cookie`, pero la parte que corre en `c.js` (script externo de Vercel) no se puede leer desde el repo; hace falta la documentación de Vercel o mirar la red en el navegador.
- Si el proxy fija `NEXT_LOCALE` en los hosts de tienda (el proxy los reescribe sin pasar por next-intl, `proxy.ts:68-83`) o si la fija el cliente de next-intl al navegar (`node_modules/next-intl/dist/esm/production/navigation/shared/syncLocaleCookie.js`).
- Si las 8 imágenes de Unsplash y el avatar de DiceBear se piden desde el navegador o desde el optimizador de Next en cada pantalla: el avatar usa `<img>` directo (verificado); los banners dependen de si cada pantalla usa `next/image`.
- Qué cookies pone el iframe de Google Maps y qué hace `staticimgly.com` con el pedido (IP, registros): fuera del repo.
- Si el almacenamiento de modelos de `@imgly/background-removal` usa Cache API o IndexedDB propios: no se leyó el código interno de la librería más allá de la URL por defecto.
- Que las rutas de «Continuar como» (`app/[locale]/(public)/store-session/continue`) estén mergeadas en `dev`: `branch-plan.md:721` dice «en revisión»; no se comparó contra la rama.
- Estado de los PDF de textos entregados a la abogada: el repo tiene `agent-os/legal/*.pdf` sin seguimiento (`git status`), no se leyeron.
- Normas de la UE, Brasil, EE. UU. y otros: ver sección 5.

## 7. Para la abogada
Cruzado con las preguntas 53 a 57 de `agent-os/legal/07-preguntas-para-la-abogada.md` (sección G).
1. **¿Funcionales como necesarias o condicionadas?** Si se las declara necesarias, el banner no necesita casilla «Funcionales»; si no, hay que construir el condicionamiento. Importa porque hoy la casilla no controla nada (L-02-02). Ya está: 07 #54. Aportar: la lista completa de lo que se guarda (A-02-12 a A-02-29).
2. **¿Banner en la tienda y de quién es la responsabilidad?** Hoy no hay (L-02-01). Ya está: 07 #56; falta decir que ahí viven también la sesión de la tienda y la marca de cierre.
3. **¿Las cookies del traspaso de sesión (estado 30 min, marca 7 días), la de salto de login y `deletion_pending` son «necesarias»?** (L-02-03). Ya está parcialmente: 06 §14.1 pregunta por dos; **nuevo**: `lz-auth-redirect-hop`, `deletion_pending`.
4. **Email del usuario como semilla de un avatar de un tercero (DiceBear).** ¿Qué hay que decir en la Privacidad y en la Política, y alcanza con cambiar la semilla? (L-02-06). **Nuevo** (lo pasa el coordinador al área 1).
5. **¿Qué se dice de lo que queda en el dispositivo del local (chat de Navi, `deviceId`, turnos de caja, ventas con datos de clientes) y de que no se borra al cerrar sesión?** (L-02-04, L-02-09). Parcial en 07 #57; **nuevo** lo de no borrar al cerrar sesión.
6. **¿Aviso informativo o consentimiento previo para el mercado argentino y para los otros países?** Ya está: 07 #53. Aportar: el banner no distingue países (sección 4).
7. **Cerrar con la X como «solo necesarias»:** ya está (07 #55); la X además marca la elección como hecha y el banner no vuelve a aparecer (A-02-42). Confirmar que eso es aceptable.

## 8. Cambios sugeridos en la app
Ninguno se implementa en esta rama.
| Cambio | Archivos probables | ID | Tamaño | ¿Pisa zona de Horacio o compartida? |
|---|---|---|---|---|
| Generar el avatar de DiceBear con una semilla que no sea el email (el id de usuario o un valor opaco) y migrar los `avatarUrl` ya guardados que tengan el email en la URL | `features/global/utils/dicebear.ts`, `media-selector-dialog.tsx:131-135`, migración de datos de `User.avatarUrl` | L-02-06 | M (la parte de datos requiere migración) | migraciones: sí, zona compartida |
| Chico y obvio: pasar `publicPath` al `removeBackground` para servir los modelos desde el propio dominio, o dejar anotado el CDN en la Política | `features/global/workers/background-removal.worker.ts:21` | A-02-34 | S o M (los modelos pesan; elegir con Horacio) | no |
| Chico y obvio: agregar `Secure` (en producción) a `deletion_pending` como ya tienen las demás cookies propias | `request-deletion.action.ts:141`, `get-deletion-status.action.ts:60` | A-02-07, L-02-03 | S | autenticación/perfil: avisar a Horacio |
| Chico y obvio: bajar de `store_sidebar_collapsed` el riesgo declarándola en la Política, o agregar `secure` en https | `section-sidebar-layout.tsx:36` | A-02-08 | S | no |
| Chico y obvio: escapar el punto del `matcher` (`\\.`) con su test | `proxy.ts:213` | P-16 | S | **sí, zona de autenticación** (`branch-plan.md:204`: hablarlo con Horacio) |
| Llamar a `isCookieCategoryAllowed('functional')` antes de guardar tema, atajos, Navi, guía, borradores y memorias del POS, y borrar esas claves al retirar «Funcionales» (o declarar esas cosas necesarias y sacar la casilla) | `cookie-consent.ts`, hooks de A-02-12 a A-02-26 | L-02-02, L-02-08 | M | no; el POS toca cajas, avisar a Horacio |
| Montar `CookiePanel` y `CookiePreferencesLink` en la tienda pública, con la elección por origen (o decidir otro mecanismo) | `app/[locale]/s/[subdomain]/layout.tsx`, `features/storefront/components/storefront-footer.tsx`, componentes `Storefront*` | L-02-01 | M | **sí, tienda pública (zona de Horacio)**: usar solo componentes `Storefront*` |
| Guardar fecha y versión de la elección y volver a preguntar si cambia la versión | `features/global/utils/cookie-consent.ts` | A-02-46 | S | no |
| Limpiar el POS (`pos:*`, `lanzate.pos.deviceId` se puede conservar) y avisar si hay pendientes al cerrar sesión | `features/auth/actions/handle-logout.action.ts` y un componente cliente | L-02-09 | M | autenticación y POS: avisar a Horacio |
| Texto: actualizar la lista de la Política (A-02-04 a A-02-08, A-02-13, A-02-17, A-02-21 a A-02-26, A-02-28, terceros A-02-31 a A-02-34) y quitar o condicionar Facebook | `agent-os/legal/06` (registro) y textos a cargar a mano | L-02-03 a L-02-05 | S | no (no editar `01` a `05` ni `provisional/`) |

## 9. Hallazgos para otra área
- **Área 1 (datos personales):** el email del usuario viaja a DiceBear en la URL del avatar y queda guardado en `User.avatarUrl` (A-02-31, `features/global/utils/dicebear.ts:2-4`, `media-selector-dialog.tsx:131-135`, test que lo confirma como dato guardado: `features/profile/__tests__/prisma-schema-integrity.test.ts:148`). Fuera del navegador, `staticimgly.com` recibe la IP de quien usa «quitar fondo» (A-02-34).
- **Área 1 y 3:** la cola sin conexión del POS guarda nombre, email y teléfono de clientes en IndexedDB (`order-creation.types.ts:130-132`, `offline-queue.types.ts:81-119`) y el chat de Navi queda en `sessionStorage` (A-02-17).
- **Área 7 (seguridad y sesiones):** cerrar sesión no limpia `localStorage` ni IndexedDB (solo la anonimización lo hace); `deletion_pending` sin `secure` (A-02-07); `lz-auth-redirect-hop` se borra con solo `maxAge: 0` (`proxy.ts:134`, patrón que `branch-plan.md:724` advierte que puede perderse); `matcher` del proxy mal escapado (`proxy.ts:213`, `branch-plan.md:204`); cookies `sb-` sin `HttpOnly` por defecto de la librería (A-02-01, es lo normal de `@supabase/ssr` en el navegador, pero hay que registrarlo); S5 (cerrar otras sesiones al cambiar contraseña) ya está en código (`close-other-sessions.service.ts:10`).
- **Área 3 (compra en tienda):** el carrito guarda precio y nombre de campaña en `localStorage` y puede ser un «snapshot de días» (`features/sale-events/actions/resolve-storefront-cart-prices.action.ts:9`, `checkout-form.tsx:149`); el aviso `lanzate_banner_dismissed_<orderId>` es del comprador.
- **Área 8 (IA):** el contenido de las conversaciones con Navi queda en `sessionStorage` de la pestaña (A-02-17).
- **Mapa de integraciones del README:** Google Maps no es solo «enlace, sin carga de scripts»: es un `<iframe>` (`branch-hero-card.tsx:21`); `@imgly/background-removal` sí baja modelos de `staticimgly.com` (A-02-34). Corregir esas dos filas del README.
- **Coordinador:** `lib/supabase/client.ts:6-7` dice en su comentario que el cliente del navegador guarda la sesión «via local storage»; en realidad usa cookies del navegador (`node_modules/@supabase/ssr/dist/main/cookies.js:92-94`). No afecta a ningún texto legal, pero el comentario confunde.

## 10. Criterio de terminado (casillas que el agente marca)
Común:
- [x] El informe sigue la plantilla: están los 11 títulos, en orden (Encabezado, 0 a 10). La subsección 2.5 contiene lo pedido como «2.1» (la plantilla ya usa 2.0 a 2.6 para otras partes de la sección 2).
- [x] Toda fila de las secciones 2 y 3 tiene `ruta:línea` o la marca «no verificado»; las filas de la sección 3 remiten a IDs de la sección 2.
- [x] Toda referencia normativa de la sección 5 tiene fuente y fecha o «a confirmar».
- [x] Cada tabla de `prisma/schema.prisma` con datos de personas que el área toca figura en 2.6 (`User:295`, `Order:1244`) con la razón de que no haya `onDelete` (no son tablas de esta área).
- [x] Cada clave de `messages/` citada existe en `es.json` y en `en.json` (claves `cookie.*`, líneas 8393-8428 en las dos).
- [x] La sección «Otros países» (4) está completa, con lo no comprobado marcado «a confirmar».
- [x] Las 6 preguntas del área tienen respuesta: 1 en 2.0; 2 en 2.1; 3 en 2.2; 4 en 2.3; 5 en 2.4; 6 en 3 (L-02-03 a L-02-05) y en 1 (T-02-05 nombra Facebook, deshabilitado: L-02-05).
- [x] Los ítems de «Para la abogada» no repiten uno ya resuelto en `07` (se cruzó con 53 a 57; ninguno está resuelto, los ya existentes se marcan).
Propio del área:
- [x] Toda clave de `localStorage` y `sessionStorage` del código aparece en la tabla 2.1. Contraste con Grep global `localStorage|sessionStorage|document\.cookie` (sin tests, `agent-os`, `docs`): las 38 coincidencias de `features/` se reparten así: 19 archivos con llamadas a la API, todos en la tabla (A-02-08, A-02-10 a A-02-28); 19 son solo comentarios o texto (sin clave propia), entre ellos `ai-assistant-panel.tsx`, `navi-chat-card.tsx`, `claimed-orders-banner.tsx`, `onboarding-*`, `pos.types.ts`, `sale-event.types.ts`, `section-layout.constants.ts`, `public-shell.tsx`, `branch-setup*.ts(x)` (constantes), `cart.constants.ts`, `resolve-storefront-cart-prices.action.ts`, `checkout-form.tsx`. `AccountRemovedHandler.tsx` y `danger-zone-container.tsx` solo limpian (descriptas en 2.1).
- [x] Toda cookie del texto legal está comprobada en el código o marcada «el texto la menciona y el código no la usa» (ninguna en ese caso; Facebook está en el código, deshabilitado por bandera).
- [x] `cookie-consent` y `cookie-preferences` figuran con su comportamiento real (A-02-10, A-02-11, A-02-40 a A-02-46).
