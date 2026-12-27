# Verificación V2: Área 02 Cookies y almacenamiento del navegador

| Campo | Valor |
|---|---|
| Área | 02 Cookies y almacenamiento del navegador |
| Informe verificado | `agent-os/audits/legal-2026-12/02-cookies-y-almacenamiento.md` |
| Versión auditada | v0.116.0 (dev c9ce2b8bf) |
| Fecha | 2026-12-12 |
| Verificador | V2 (etapa 6, ola A) |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Método: solo lectura de código y de `node_modules` (Read, Grep, Glob) y una consulta web a la fuente de la ley. Evidencia propia; las negativas se repitieron con otros patrones y carpetas. No se valoró severidad ni interpretación jurídica. Las filas que dependen de los textos legales (`provisional/03`, `legal/06`, `07`) no se abrieron (fuera del alcance indicado): se verificó solo la parte de código y se marca así.

## 1. Muestra al 100%: brechas «bloquea lanzar»

La sección 3 tiene exactamente tres filas con «bloquea lanzar» (L-02-01, L-02-02, L-02-06) y ninguna «bloquea cobrar».

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| L-02-01 (tienda sin banner; carrito, sesión de tienda, marca de cierre y BotID viven ahí) | confirmada | `CookiePanel` solo se monta en `features/layout/components/public-shell.tsx:31` y `app/[locale]/u/layout.tsx:63` (Grep global sobre todo el repo sin tests). `app/[locale]/s/[subdomain]/layout.tsx:77-93` no lo monta. `Grep [Cc]ookie` en `features/storefront` solo da un comentario (`storefront-auth-url.ts:51`). Pie de la tienda: `storefront-footer.tsx:124-128` solo arrepentimiento y condiciones de venta. Carrito `sf_cart_` (`cart.constants.ts:8`), cookies del traspaso (`store-session.constants.ts:24-40`), BotID (`instrumentation-client.ts:14`). | Ninguna de fondo. |
| L-02-02 (control «Funcionales» no controla nada) | confirmada | `isCookieCategoryAllowed` solo aparece en su definición (`cookie-consent.ts:85`) y en `__tests__/features/global/cookie-banner.test.tsx`; ningún llamador en `app`, `features`, `lib`. `readCookiePreferences` lo llaman `cookie-banner.tsx:107,111` y la propia `isCookieCategoryAllowed`. Los guardados (tema, atajos, Navi, guía, POS, etc.) no consultan nada (leídos uno por uno, ver sección 2). | Ninguna. |
| L-02-06 (email a DiceBear en la URL) | confirmada | `features/global/utils/dicebear.ts:2-4` (`seed=${encodeURIComponent(email)}`); `media-selector-dialog.tsx:131-135` arma las 30 URLs con `userEmail` y `:252-261` las renderiza; `avatar.tsx:41-49` usa `<img>` directo para `api.dicebear.com`; `userEmail` viene de `profile-header-visual.tsx:142` y `user-profile-header.tsx:210` (perfil público, solo propietario). | Matiz de alcance (opcional): las 30 URLs con el email se piden apenas se abre el diálogo de avatar, aunque la persona no elija ninguna; la URL elegida queda guardada. El informe ya lo dice en parte; conviene explicitar «al abrir el selector». |

## 2. Muestra del resto de las filas de las secciones 2 y 3

Universo fuera del 100%: unas 80 filas (A-02-01 a 46, tabla 2.4, P-01 a P-20, L-02-03 a 11). Se eligieron 43 (más del 50%, para cubrir con holgura el 25% y el mínimo de 12): una de cada cuatro desde la primera, todas las no verificadas, y 11 negativas.

### 2.a Afirmaciones positivas

| Fila | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| A-02-01 `sb-<ref>-auth-token` | confirmada | Defaults de la librería `@supabase/ssr/dist/main/utils/constants.js:4-11`: path `/`, lax, `httpOnly:false`, `maxAge` 400 días, sin `secure`. `lib/supabase/server.ts:29-52` pasa `options` al `cookieStore.set` sin pisar atributos; `lib/supabase/client.ts:32-37` sin opciones. | Ninguna. |
| A-02-02 verificador PKCE | confirmada | `createBrowserClient.js:38` y `createServerClient.js:31` con `flowType: "pkce"`; `cookies.js:263` trata la clave `-code-verifier`. | Ninguna. |
| A-02-03 `NEXT_LOCALE` | confirmada | `i18n/routing.ts:18-27` sin `localeCookie`; `next-intl/dist/esm/production/routing/config.js:1`: `{name:"NEXT_LOCALE", sameSite:"lax"}`, sin `maxAge`. `proxy.ts:68-83` reescribe en hosts de tienda sin pasar por el middleware de next-intl. Resuelvo parte de la sección 6: `node_modules/next-intl/dist/esm/production/navigation/shared/syncLocaleCookie.js` escribe `document.cookie` desde el cliente cuando cambia el idioma, con esos mismos atributos y `path`; la app usa `createNavigation` en `i18n/navigation.ts:1-8`. | Agregar a A-02-03: «también la escribe el navegador, vía `syncLocaleCookie` de next-intl, al cambiar de idioma». Si en hosts de tienda se escribe: sigue no verificado (necesita navegador). |
| A-02-04 estado del traspaso | confirmada | `store-session.constants.ts:17,24-27`; atributos `store-session-response.ts:87-94` (httpOnly, lax, `/`, `maxAge` 1800, `secure` según https). | Ninguna. |
| A-02-05 marca de cierre | confirmada | `store-session.constants.ts:34-40` (7 días = 604800); `store-session-response.ts:38-50`; escritura `handle-store-logout.action.ts:72-85`; lectura `app/auth/store-session/start/route.ts:28`. | Ninguna. |
| A-02-06 `lz-auth-redirect-hop` | confirmada | `auth-redirect-hop.constants.ts:2-17` (30 s, httpOnly, lax, `secure` solo si `NODE_ENV==='production'`); `proxy.ts:106,125,134`. | Ninguna. |
| A-02-07 `deletion_pending` | confirmada | `request-deletion.action.ts:140-146` y `get-deletion-status.action.ts:58-65`: httpOnly, lax, `/`, 31 días, sin `secure`; borrado `cancel-deletion.action.ts:80`, `finalize-account-deletion.action.ts:36`, `get-deletion-status.action.ts:67`; lectura `proxy.ts:145`. | Ninguna. Nota: el borrado en `get-deletion-status.action.ts:67` también existe; el informe cita solo cancel y finalize. |
| A-02-08 `store_sidebar_collapsed` | confirmada | `section-sidebar-layout.tsx:36` (`document.cookie`, `path=/`, `max-age`, `samesite=lax`); `section-layout.constants.ts:37,40` (365 días); única coincidencia de `document\.cookie` en código propio. | Ninguna. |
| A-02-09 BotID cookies (no verificado) | no verificado (resuelto en parte) | En `node_modules/botid/dist/client/core/index.js` (minificado) hay un cargador que crea `<script>` con el `c.js` de la reescritura propia y `window.V_C`; no aparece `document.cookie`, `localStorage` ni `sessionStorage` en `botid/dist/client` (Grep con `-o`). `next/config/index.js` define la ruta `/<uuid>/.../a-4-a/c.js`. Si el `c.js` externo o una respuesta de Vercel fijan cookies: no se puede leer desde el repo. | Mantener «no verificado» para cookies de Vercel; anotar que el código del cliente de `botid` no escribe almacenamiento (ya está). |
| A-02-10 `cookie-consent` | confirmada | `cookie-consent.ts:17,48-50,75` (guarda `'true'`). El comentario de `:7` dice `"true"|"false"` pero el código solo escribe `'true'`. | Ninguna. |
| A-02-11 `cookie-preferences` | confirmada | `cookie-consent.ts:18,53-55,74`. | Ninguna. |
| A-02-12 `theme` | confirmada | `features/layout/components/theme-provider.tsx:9-15` (next-themes, `defaultTheme="dark"`, sin `storageKey` propio); montado en `app/layout.tsx:29` y `locale-providers.tsx:21`. | Ninguna. |
| A-02-13 `keyboard-shortcuts-storage` | confirmada | `features/global/stores/keyboard-shortcuts-store.ts:10-24` (`persist`, `name: 'keyboard-shortcuts-storage'`, valores `bar/inline/disabled`). | Ninguna. |
| A-02-14, 15, 16 Navi (panel, globo, tienda) | confirmada | `ai-assistant.constants.ts:56,62,88`; `use-navi-panel.ts:21,38`; `use-navi-bubble.ts:31,74,82`; `navi-store-choice.utils.ts:10,18` (`sessionStorage`). | Ninguna. |
| A-02-17 chat de Navi | confirmada | `use-navi-chat.ts:59-61` (clave `lanzatito_chat_${storeId}`), `:65,75` `sessionStorage`, `:438` `removeItem`. | Ninguna. |
| A-02-18 guía de primeros pasos | confirmada | `onboarding-storage.ts:1-25` (clave con `tourId` y `userId`, valor `'1'`). | Ninguna. |
| A-02-19 checklist de sucursal | confirmada | `branch-setup.constants.ts:4`; `branch-setup-checklist-shell.tsx:31,34,55`. | Ninguna. |
| A-02-20 borradores importados | confirmada | `product-import-ui.constants.ts:52` (`lanzate:imported-drafts:`); `imported-drafts-storage.ts:8,18,26`. | Ninguna. |
| A-02-21 borrador de campaña | confirmada | `sale-event-form.tsx:44-77` (`saveDraft` borra `productIds` y `variantIds`), `:149` guarda en cada cambio. | Ninguna. |
| A-02-22, 23, 24 memorias del POS | confirmada | `pos-branch-memory.ts:15,25`; `pos-store-memory.ts:18,28`; `pos-cash-mode-memory.ts:24,34`. | Ninguna. |
| A-02-25 turno de caja y cajas | confirmada | `pos-cash-shift-device-storage.ts:25-26,49,63,72,81,91`; se borra al cerrar el turno (`:69-76`). | Ninguna. |
| A-02-26 `lanzate.pos.deviceId` | confirmada | `pos-checkout-form-content.tsx:244-253` (UUID persistente en `localStorage`) y `:253-254` lo mete en el estado que se envía. | Ninguna. |
| A-02-27 `sf_cart_<storeId>` | imprecisa (alcance) | `cart.constants.ts:8`; `use-cart-storage.ts:25-48` guarda el estado completo del carrito: además de los ítems (`cart.types.ts:10-25`) guarda `selectedBranchId` y `selectedFulfillmentType`. | Agregar «sucursal elegida y tipo de entrega» a «Qué guarda» de A-02-27. |
| A-02-28 aviso posterior a la compra | confirmada | `post-checkout-banner.tsx:34,40,46`. | Ninguna. |
| A-02-29 IndexedDB `lanzate_pos` | confirmada | `offline-queue.ts:1-3`; `indexedDB.open` en `pending-orders-queue.data.ts:32` y `pending-cash-shift-operations.data.ts:25`; `offline-queue.types.ts:81-119` (`userId`, `orderData`); `order-creation.types.ts:130-132` (`customerName/Email/Phone`). | Ninguna. |
| A-02-30 BotID en cada carga | confirmada (con límite) | `instrumentation-client.ts:14-25` corre `initBotId` en todo el cliente y el cargador de `c.js` existe en `botid/dist/client/core/index.js`; cuándo se inyecta el script (al init o al primer fetch protegido) no se pudo leer en el código minificado. | Anotar «cuándo se inyecta `c.js`: no verificado» en la columna Estado. |
| A-02-31 DiceBear | confirmada | Ver L-02-06. | Ninguna. |
| A-02-32 Unsplash | confirmada | `banner-presets.constants.ts:35-77` (8 URLs `images.unsplash.com`); `next.config.ts:51-54`. | Ninguna. |
| A-02-33 Google Maps | confirmada | `branch-hero-card.tsx:13-27` (`iframe` con `maps.google.com/maps?q=<dirección>&output=embed`); `branch-detail-content.tsx:60`. | Opcional: aclarar que el iframe lleva la **dirección** de la sucursal en la URL. |
| A-02-34 `staticimgly.com` | confirmada | `background-removal.worker.ts:19-23` sin `publicPath`; `@imgly/background-removal/dist/index.mjs:5225` URL por defecto `https://staticimgly.com/@imgly/background-removal-data/${PACKAGE_VERSION}/dist/`; `public/` solo `brand, fonts, logos, meta`. | Ninguna. |
| A-02-35 códigos de barras | confirmada | `lookup-barcode.service.ts`: `fetch` a `world.openfoodfacts.org` (líneas 24 y 43, la URL en 25 y 44), `api.upcitemdb.com` (73), `api.ez-catalog.com` (104). | Ninguna (la línea citada es la de la URL, no la del `fetch`). |
| A-02-36 Google Fonts | confirmada | `app/layout.tsx:2,11-12` usa `next/font/google`. | Ninguna. |
| A-02-37 `picsum.photos` sin uso | confirmada | `next.config.ts:59-62` lo permite; Grep `picsum` (insensible a mayúsculas) en `app, features, lib, components, hooks, public, proxy.ts`: solo `banner-presets.constants.ts:5,27` (comentarios que dicen «Picsum» pero las 8 URLs son de Unsplash) y tests. | Opcional: citar que dos comentarios hablan de Picsum sin que haya URL. |
| A-02-38 MP, Google, Meta | confirmada | `checkout-form.tsx:397` y `mp-pay-card.tsx:48` usan `window.location.assign(initPoint)`; sin SDK embebido. | Ninguna. |
| A-02-40 banner se muestra sin clave | confirmada | `cookie-banner.tsx:101-105`; `cookie-consent.ts:39-50,76-78`. | Ninguna. |
| A-02-41 «Aceptar todo» | confirmada | `cookie-banner.tsx:137-141`; `cookie-consent.ts:32-37`. | Ninguna. |
| A-02-42 X = solo necesarias | confirmada | `cookie-banner.tsx:143-147,189-197`; `cookie-consent.ts:23-29`. | Ninguna. |
| A-02-43 «Guardar preferencias» | confirmada | `cookie-banner.tsx:149-153` fuerza `analytics:false, marketing:false`. | Ninguna. |
| A-02-45 reabrir y retiro | confirmada | `cookie-preferences-link.tsx:14-26`; `cookie-consent.ts:20-21,91-94`; `cookie-banner.tsx:110-119`. Ninguna limpieza al desmarcar (`saveCookieChoice` solo escribe). | Ninguna. |
| A-02-46 sin fecha ni versión | confirmada | `cookie-consent.ts:70-79` solo dos claves. | Ninguna. |
| Tabla 2.4 «Landing, login, registro y legales públicas: sí banner, sí enlace (dos pies)» | imprecisa | `CookiePreferencesLink` está en `features/landing/components/industrial/landing-footer.tsx:105` (el que se renderiza: `public-shell.tsx:28` y `u/layout.tsx:61`) y en `features/layout/components/landing-footer.tsx:53`, pero `LandingFooter` solo se exporta en `features/layout/components/index.ts:5` y no lo importa ninguna ruta ni componente (Grep global de `LandingFooter` / `layout/components/landing-footer`). Hay **un** pie vivo. | Cambiar «dos pies» por «un pie en uso (`IndustrialLandingFooter`); el otro (`LandingFooter`) no se renderiza». Mismo ajuste en P-05 y en la sección 0 («solo en los pies de la landing»). |
| Tabla 2.4 `(legal)` y `(print)` sin banner | confirmada | `app/[locale]/(legal)/layout.tsx:11-15` sin `CookiePanel`; `PublicShell` solo en `(public)/layout.tsx:46` y `not-found.tsx:40`. | Ninguna. |
| P-01 texto del banner ya cambiado | confirmada (parte código) | `messages/es.json:8395` ya no tiene «propias y de terceros ... analizar el tráfico» y dice «necesarios ... (sesión, seguridad, idioma y carrito) y para recordar algunas preferencias. Hoy no usamos cookies de analítica ni de publicidad». Claves `cookie.*` en 8393-8428. | Nota: el T-02-07 del informe omite la cláusula «y para recordar algunas preferencias» (usa puntos suspensivos, es correcto). |
| P-05 enlace solo en pies de landing | imprecisa | Ver tabla 2.4 (un pie vivo, no dos). Tampoco hay en tienda ni administración. | Igual que 2.4. |
| P-09 Facebook | confirmada | `FacebookAuthButton.tsx:28,55` (`NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED === 'true'`). | Ninguna. |
| P-12 marca sin secreto | confirmada | `start-store-session.service.ts:121-132` (`clearLogoutMark: true` en la salida «sin secreto»). | Ninguna. |
| P-13 `Expires` en el pasado | confirmada | `store-session-response.ts:44-47,97-103`; `proxy.ts:134` borra el hop solo con `maxAge: 0`. | Ninguna. |
| P-14 «Continuar como» | confirmada (código) | `app/[locale]/(public)/store-session/continue/page.tsx` existe; merge en `dev`: no verificado (sin acceso a la rama). | Ninguna. |
| P-15 `scope: 'others'` | confirmada | `close-other-sessions.service.ts:10`. | Ninguna. |
| P-16 `matcher` | confirmada | `proxy.ts:213` (`.*\.(?:...)` dentro de comillas simples: `\.` se pierde como escape de cadena); comentario `:205`. | Ninguna. |
| P-17 cookie del menú lateral | confirmada (código) | `section-layout.constants.ts:30-37`. | Ninguna. |
| P-18 banner en 404 y perfil | confirmada | `app/not-found.tsx:40`, `u/layout.tsx:63`. | Ninguna. |
| P-19 Navi `sessionStorage` | confirmada | `navi-store-choice.utils.ts:10,18`. | Ninguna. |
| L-02-03 (cookies que la Política no lista) | confirmada (parte código) | A-02-04 a A-02-08 existen como se describe (arriba). Que la Política no las liste: texto no abierto. | Ninguna. |
| L-02-04 (identificadores y chat en el navegador) | confirmada (parte código) | A-02-13, 17, 21 a 28 (arriba). | Ninguna. |
| L-02-07 (BotID más amplio que el texto) | confirmada (parte código) | `instrumentation-client.ts:14-25` se ejecuta para todo el cliente; solo `protect` limita rutas de POST. | Ninguna. |
| L-02-08 y L-02-09 | confirmada (código) | Sin borrado al desmarcar (`saveCookieChoice`); `removeItem`/`clear()` en código propio solo en: bubble, chat, turno, borradores, `sale-event-form`, y limpieza total en `AccountRemovedHandler.tsx:39-40` y `danger-zone-container.tsx:62-63`; `handle-logout.action.ts:51` solo llama `signOut`. | Matiz: la frase «Grep `removeItem` muestra limpieza total solo...» es correcta para `clear()`, pero hay `removeItem` puntuales en 5 sitios (no cambia la conclusión). |

### 2.b Afirmaciones negativas (búsqueda repetida con otros patrones y carpetas)

| Afirmación | Resultado | Evidencia propia | Corrección propuesta |
|---|---|---|---|
| «No hay analítica, publicidad ni píxeles» (2.2, A-02-38) | confirmada | Grep de `next/script`, `<Script`, `googletagmanager`, `gtag`, `fbq`, `facebook.net`, `@vercel/analytics`, `speed-insights`, `sdk.mercadopago`, `recaptcha`, `hotjar`, `plausible`, `posthog`, `sentry`, `mixpanel`, `amplitude`, `clarity`, `intercom`, `hcaptcha`, `turnstile`, `/_vercel/` en todo el repo sin `node_modules`, `.next`, `agent-os`: sin coincidencias reales (solo ruido de «segment»). `package.json`: ninguna dependencia de analítica; `botid` y `mercadopago` (SDK de servidor) son las únicas relacionadas. | Ninguna. |
| «No existe `next/script`» | confirmada | Idem; `<iframe>` solo `branch-hero-card.tsx:21`; `dangerouslySetInnerHTML` solo `shadcn/components/ui/chart.tsx:96`; `<script` ninguno en componentes. | Ninguna. |
| «`isCookieCategoryAllowed` no tiene llamadores» | confirmada | Grep en todo el repo (incluye `components`, `hooks`, `lib`, `app`): solo definición y tests. | Ninguna. |
| «No está en la tienda» (banner y enlace) | confirmada | Ver L-02-01; además `Grep Cookie` en `features/storefront` sin componentes. | Ninguna. |
| «No hay `serviceWorker` ni `caches.open`» | confirmada | Grep en `features` y `app`, `lib`, `components`, `hooks`; Glob de `*.{js,jsx,mjs,cjs}` en `features` vacío; `public/` solo `brand, fonts, logos, meta`. | Ninguna. |
| «No hay cookie de zona horaria» (P-11) | confirmada | Grep `x-vercel-ip|geolocation|cf-ipcountry|timeZone|timezone` en `app, features, lib, components, hooks, i18n, proxy.ts`: solo uso de `Intl` con zona fija (`time-zone.ts`, `format-display-date.ts`), ninguna cookie ni cabecera; `refactor-log.md:356` la proyecta. | Ninguna. |
| «Ninguna cookie fija `domain`; no existe dominio propio por tienda» | confirmada | Grep `\bdomain\s*:|cookieOptions|customDomain|custom_domain|cookieDomain` en `app, features, lib, components, hooks, i18n, proxy.ts, prisma/schema.prisma`: solo texto de landing y un comentario de `extractSubdomain.ts:70`; `schema.prisma:521` (`subdomain String @unique`) y `:572` (índice). | Ninguna. |
| «Nada distingue países para el consentimiento» (sección 4) | confirmada | Mismo Grep de cabeceras de país: sin resultados; `i18n/routing.ts:20` solo `es` y `en`. | Ninguna. |
| «`claimed-orders-banner` no usa localStorage» | confirmada | `claimed-orders-banner.tsx:10` es solo un comentario; Grep global sin llamadas a la API ahí. | Ninguna. |
| «Cerrar sesión no limpia el almacenamiento del navegador» | confirmada | Ver L-02-08/09; `handle-switch-account-logout.action.ts:37` tampoco limpia. | Ninguna. |
| «Google Fonts no se pide al navegador» | confirmada | `app/layout.tsx:2,11-12` (`next/font/google`); sin `<link>` a `fonts.googleapis.com` (Grep). | Ninguna. |

## 3. Filas «no verificado» del informe (sección 6)

| Punto | Resultado | Evidencia |
|---|---|---|
| NEXT_LOCALE en hosts de tienda / la fija el cliente de next-intl | resuelto en parte | `syncLocaleCookie.js` escribe `document.cookie` con `name, sameSite:lax, path` (sin `maxAge`); la app usa `createNavigation` (`i18n/navigation.ts:1-8`). Si en el host de tienda corre: depende del navegador. |
| BotID escribe cookies o almacenamiento | sigue no verificado | El cliente de `botid` no usa `document.cookie`/`localStorage`/`sessionStorage`; el `c.js` externo no se lee desde el repo. |
| Unsplash y DiceBear: navegador vs. optimizador | DiceBear resuelto, Unsplash no | DiceBear: `<img>` directo (`avatar.tsx:41-49`) y además se previsualiza en `media-selector-dialog.tsx:252-261` con `SelectableTile`. Unsplash: no se revisó cada pantalla. |
| Cache API o IndexedDB propios de `@imgly/background-removal` | sigue no verificado | Solo se confirmó la URL por defecto. |
| Merge de «Continuar como» en dev | sigue no verificado | Existe el archivo en la rama actual. |

## 4. Normas «comprobadas» (100%)

| Norma | Resultado | Evidencia |
|---|---|---|
| Ley 25.326 art. 2 | confirmada | WebFetch a `https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto` el 2026-12-12: «Información de cualquier tipo referida a personas físicas o de existencia ideal determinadas o determinables.» |
| Ley 25.326 art. 5 (apertura) | confirmada | Mismo fetch: «El tratamiento de datos personales es ilícito cuando el titular no hubiere prestado su consentimiento libre». Se leyó solo la apertura; el resto queda como el informe lo marca («a confirmar»). |

Las demás normas del informe están como «a confirmar» y no se tocaron.

## 5. Control de completitud: Grep global de almacenamiento

Grep `localStorage|sessionStorage|document\.cookie|cookies\(\)` sobre el repo sin `node_modules`, `.next`, `agent-os`, `.git` y sin tests, más una segunda búsqueda con otros patrones (`indexedDB`, `openDB`, `request.cookies`, `response.cookies`, `.cookies.set`, `persist(`, `createJSONStorage`, `BroadcastChannel`, `navigator.storage`, `CacheStorage`, `window.name`).

- `app/`, `lib/`, `components/`, `hooks/`: solo `cookies()` y cookies de request/response (`profile/layout.tsx:27`, `stores/[subdomain]/layout.tsx:80`, `lib/supabase/server.ts:30`, `lib/supabase/proxy.ts:42-47`, `app/auth/store-session/{start,complete}/route.ts`). Todas figuran en el informe (A-02-01, A-02-04, A-02-05, A-02-08).
- `features/`: 38 archivos con coincidencia, 19 con uso real de la API, igual que el informe. Cada uno figura en 2.0 o 2.1: `use-navi-bubble`, `use-navi-chat`, `use-navi-panel`, `navi-store-choice`, `pos-cash-mode-memory`, `pos-cash-shift-device-storage`, `section-sidebar-layout`, `cookie-consent`, `onboarding-storage`, `imported-drafts-storage`, `sale-event-form`, `pos-checkout-form-content`, `pos-branch-memory`, `pos-store-memory`, `post-checkout-banner`, `use-cart-storage`, `branch-setup-checklist-shell`, más los dos que solo limpian (`AccountRemovedHandler`, `danger-zone-container`). Las demás coincidencias son comentarios o tests.
- IndexedDB: 2 archivos (`pending-orders-queue.data.ts:32`, `pending-cash-shift-operations.data.ts:25`), cubiertos por A-02-29. Zustand `persist`: solo `keyboard-shortcuts-store.ts` (A-02-13). `next-themes`: A-02-12.

**Claves que faltan en el inventario:**
1. Cookie `NEXT_LOCALE` escrita desde el cliente por next-intl (`syncLocaleCookie.js`, `document.cookie`): el informe la tiene (A-02-03) pero no dice que el navegador también la escribe; no es una clave nueva, es un agregado al «dueño y escritura».
2. `features/auth/utils/supabaseProxy.ts:34` (`request.cookies.getAll()`) es un segundo cliente de Supabase para el proxy que no figura en las evidencias de A-02-01; no agrega cookies nuevas. Verificar si convive con `lib/supabase/proxy.ts` (posible duplicado).
3. Ninguna clave de `localStorage`, `sessionStorage` ni cookie propia falta.

## 6. Resumen

| Concepto | Valor |
|---|---|
| Brechas «bloquea lanzar» verificadas (100%) | 3 (L-02-01, L-02-02, L-02-06); «bloquea cobrar»: ninguna en el área |
| Filas de la sección 2 y 3 verificadas (sin las 3 anteriores) | 69 filas contando agrupadas (A-02-14/15/16, A-02-22/23/24, L-02-08/09 cuentan por fila separada) |
| Negativas verificadas | 11 |
| Normas «comprobadas» | 2 de 2 confirmadas |
| Resultados sobre las 69 + 3 = 72 filas | confirmadas: 69 (incluye 8 «confirmada en la parte de código»), imprecisas: 3 (A-02-27, tabla 2.4 «dos pies», P-05), erróneas: 0, no verificado (se mantiene): 1 (A-02-09 cookies de Vercel) |
| % erróneas | 0 % |
| % erróneas + imprecisas | 4,2 % (3 de 72) |
| Umbral para repetir (más de 15 % erróneas o más de 30 % erróneas + imprecisas) | no se alcanza |
| **Decisión** | **aprobada con correcciones** |

## 7. Lista de correcciones para el autor

1. Tabla 2.4 y P-05 (y frase de la sección 0): hay **un** pie vivo con «Preferencias de cookies» (`IndustrialLandingFooter`, `landing/components/industrial/landing-footer.tsx:105`); `LandingFooter` (`layout/components/landing-footer.tsx:53`) está exportado en `layout/components/index.ts:5` pero no se renderiza en ninguna ruta.
2. A-02-27: sumar a «Qué guarda» la sucursal elegida y el tipo de entrega (`use-cart-storage.ts:25-48`).
3. A-02-03: agregar que next-intl también escribe `NEXT_LOCALE` desde el navegador con `document.cookie` (`syncLocaleCookie.js`), sin `maxAge`; actualizar el «no verificado» de la sección 6 (queda solo lo de los hosts de tienda).
4. A-02-30: anotar que «cuándo se inyecta `c.js`» no se pudo leer (código minificado); el «cada carga» aplica a `initBotId`, no está probado para el script.
5. A-02-07: sumar el borrado de `get-deletion-status.action.ts:67` a la evidencia. A-02-35: las líneas citadas son las de la URL, no las del `fetch` (24, 43). A-02-37: opcional citar los comentarios de Picsum en `banner-presets.constants.ts:5,27`.
6. L-02-06: explicitar que las 30 URLs con el email se piden al abrir el selector de avatar (no solo la elegida); A-02-33: aclarar que la dirección de la sucursal va en la URL del iframe.
7. Sección 2.1: reformular «removeItem muestra limpieza total solo...» a «limpieza total (`clear()`) solo en...», porque existen `removeItem` puntuales.
8. Sección 5 del informe y checklist: sin cambios; la verificación de la Ley 25.326 art. 2 y apertura del art. 5 coincide con el 2026-12-12.
