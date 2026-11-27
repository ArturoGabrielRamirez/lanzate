# Sesión de las tiendas (traspaso de sesión): diseño técnico

Estado: **plan aprobado tras tres revisiones; etapa 1 hecha (2026-11-27, `7a93202a7`); etapa 2a hecha; etapa 2b hecha (`61ec9ee7a`); etapa 3 implementada, revisión de código aprobada en la vuelta 2, en tests** (2026-11-27). Requisitos: `planning/requirements.md`. Etapas: `tasks.md`. Revisiones: `reviews/plan-review-1.md`, `plan-review-2.md` y `plan-review-3.md` (respuestas hallazgo por hallazgo al final), `reviews/stage-1-code-review-1.md` y `stage-1-code-review-2.md`, `reviews/stage-2a-code-review-1.md` y `stage-2a-code-review-2.md`, `reviews/stage-2b-code-review-1.md`, `reviews/stage-3-code-review-1.md` y `stage-3-code-review-2.md`.
Responsable: Arturo. **Toca la autenticación:** Horacio revisa este plan antes de implementar y el PR antes de mergear.

Vocabulario (el de los requisitos): **raíz** = `lanzate.app` (en local `localhost:3000`); **tienda** = `{subdominio}.lanzate.app`
(en local `{subdominio}.localhost:3000`); **modo ruta** = `/{locale}/s/{subdominio}` dentro de la raíz; **traspaso** = el paso que le
da a la tienda una sesión propia; **tienda visible** = existe, no está cerrada (`deletedAt` vacío) y su tienda pública está activa
(`storefrontEnabled`), la misma regla con la que la tienda pública decide si muestra la tienda o un 404.

---

## 1. Resumen

- **Se construye** un traspaso de tres pasos, tres rutas de servidor sin idioma bajo `/auth/store-session/`: `start` (en la tienda: guarda un `state` en una cookie y manda a la raíz), `issue` (en la raíz: si hay sesión, pide a Supabase un token de acceso de un solo uso para esa persona y lo devuelve **cifrado y firmado**, atado al host de la tienda y al `state`) y `complete` (en la tienda: comprueba todo y canjea el token en el servidor, que deja las cookies de sesión **propias** de la tienda; si algo no cierra, **quema** el token).
- Los enlaces "Iniciar sesión" / "Crear cuenta" de una tienda por subdominio pasan a apuntar a `start`. **Cerrar sesión en la tienda cierra solo esa tienda** (`scope: 'local'`, con una acción nueva `handleStoreLogoutAction`); **cerrar sesión en la raíz cierra todo** (`scope: 'global'`, como hoy: `handleLogoutAction` no se toca). Decisión ✅ de `requirements.md` §3, actualizada el 2026-11-26.
- **Sin migración:** el estado viaja cifrado, el uso único lo dan Supabase (el token se consume al canjearlo o se quema) y la cookie `state`, y los límites de frecuencia reusan la tabla `public_rate_limits` que ya existe.
- **No se construye:** cookie compartida con dominio (opción A), traspaso automático al visitar, "cerrar sesión en todos los dispositivos", dominios propios, vistas previas de Vercel (`tenant---rama.vercel.app`), cambios en el modo ruta ni en el login de la raíz.
- Variable nueva: `AUTH_HANDOFF_SECRET`. Sin ella, o desde un host que no tiene forma de tienda, se usa el enlace de hoy (login en la raíz, la persona vuelve a la tienda como invitada): falla segura, el login normal no se rompe.

## 2. Estado del código de partida

Verificado el 2026-11-26 contra `feature/store-session-handoff` (= `main` en `v0.111.5`).

| Tema | Qué hay hoy | Dónde | Qué cambia |
|---|---|---|---|
| Enlace de la tienda al login | En otro host arma `{raíz}/{locale}/{login\|signup}?redirect={dirección completa de la tienda}`; en el mismo host, relativo | `features/storefront/utils/storefront-auth-url.ts:31-43` | Si el host actual tiene **forma de tienda** (`parseStoreHost`), apunta a `{tienda}/auth/store-session/start?...`. Otro host cualquiera (vista previa de Vercel, `x.lanzate.com`) sigue con el enlace de hoy. El mismo host (modo ruta) no cambia. El comentario de 22-30 ("la sesión se comparte") se corrige |
| Quién arma ese enlace | `StorefrontAuthLink` (encabezado, menú móvil, aviso del checkout, cuenta requerida, banner del seguimiento), un `<a>` simple, y `getStorefrontLoginUrlForRequest` (Mis pedidos y Perfil de la tienda, del lado del servidor) | `features/storefront/components/storefront-auth-link.tsx:36`, `features/storefront/utils/get-request-origin.ts:27-30`, `app/[locale]/s/[subdomain]/my-orders/page.tsx:51,66`, `app/[locale]/s/[subdomain]/profile/page.tsx:57,72` | Nada en los llamadores: cambian solos al cambiar `buildStorefrontAuthUrl`. Salvo las líneas 66 y 72 (ver 5) |
| Cerrar sesión | `handleLogoutAction()` → `supabase.auth.signOut()` sin opciones. Llamadores: tienda (`storefront-account-menu.tsx:37`, `storefront-mobile-menu.tsx:34`) y raíz (`user-avatar-menu.tsx:69`, `logout-button.tsx:30`); ninguno le pasa argumentos | `features/auth/actions/handle-logout.action.ts:51` | **Hallazgo:** el alcance por defecto de `signOut` es `'global'` (`node_modules/@supabase/auth-js/dist/module/GoTrueClient.js:1563,1569`): hoy cerrar sesión revoca **todas** las sesiones de la persona en todos los dispositivos. **`handleLogoutAction` no cambia** (sigue global: es lo que debe hacer el panel). Se crea `handleStoreLogoutAction` (`signOut({ scope: 'local' })`, sin parámetros) y la usan solo los dos menús de la tienda (4.4) |
| Otros `signOut()` globales | Borrado de cuenta y cuenta anonimizada (cliente del navegador), falla al crear la fila de un usuario nuevo (servidor) | `features/profile/components/danger-zone-container.tsx:65`, `features/auth/components/AccountRemovedHandler.tsx:38`, `features/auth/services/ensure-db-user.service.ts:103` | Nada: siguen globales a propósito (ahí sí hay que cerrar todo) |
| Clientes de Supabase | `createClient` (servidor, cookies de `next/headers`), `updateSession` (proxy), `createProxySupabaseClient` (solo lectura), cliente del navegador; ninguno con dominio de cookie | `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `features/auth/utils/supabaseProxy.ts`, `lib/supabase/client.ts` | **Nada.** Las cookies quedan atadas al host, que es justo lo que la opción B necesita |
| Cliente de servicio | `supabaseAdmin` (clave de servicio, sin sesión persistida), reexportado por `@/features/core` | `lib/supabase/admin.ts:23-33`, `features/core/index.ts:13` | Nada; se usa para `auth.admin.generateLink` y `auth.admin.signOut` |
| Canje de un token en el servidor | `/auth/confirm` hace `verifyOtp({ type: 'recovery', token_hash })` con el cliente de servidor y la sesión queda en cookies del host | `app/auth/confirm/route.ts:32-33` | Es el análogo directo de `complete` |
| Firma con HMAC | `issueOtpVerificationToken` / `verifyOtpVerificationToken`: HMAC-SHA256, vencimiento, `timingSafeEqual`, falla si falta el secreto | `features/auth/utils/otp-verification-token.ts` | Análogo de `store-session-code.ts` (acá además se cifra, ver 4.0) |
| Validación de `?redirect=` | Camino del sitio o dirección completa del dominio raíz o de **cualquier** subdominio; http solo en local. `withQueryParam` agrega un parámetro conservando la query | `features/auth/utils/resolve-auth-redirect.ts:24-62`, `:79-87` | Nada. La dirección de `issue` (en la raíz) pasa ese filtro como `kind: 'url'`; `issue` usa `withQueryParam` para `claimed` |
| Cómo termina cada login con un `redirect` completo | Email: `window.location.assign` (`features/auth/components/LoginForm.tsx:64-66`). Google, Facebook y confirmación de email: `/auth/callback` → `NextResponse.redirect(destination.value)` (`app/auth/callback/route.ts:242-243`). Términos: `window.location.assign` (`features/legal/components/accept-terms-button.tsx:44-45`). Reclamo de pedidos: `redirect(withQueryParam(...))` (`features/auth/actions/claim-anonymous-orders.action.ts:48-49`, `claim-selected-orders.action.ts:55-56`) | — | Nada: todos ya navegan a una dirección completa de la raíz, que ahora es `issue` |
| Usuario logueado que abre `/login` | El proxy lo manda a `/dashboard` y descarta `?redirect=` | `proxy.ts:81-85` | Nada (ver decisión T9): `issue` ya no pasa por `/login` cuando hay sesión |
| Filtro del proxy | Excluye `api`, `auth/callback` y `auth/confirm`; una ruta `/auth/...` nueva sin excluir se desvía a `/{locale}/auth/...` | `proxy.ts:137-156` | Se agrega `auth/store-session` |
| Subdominio y `/auth/*` | `shouldExcludeFromSubdomainRouting` deja pasar `/auth/*` sin reescribir | `features/subdomain/utils/shouldExcludeFromSubdomainRouting.ts:21` | Nada |
| Detección de subdominio | `extractSubdomain` acepta `x.localhost`, `x---rama.vercel.app`, `x.lanzate.app` y `x.lanzate.com` (permisivo, para el ruteo) | `features/subdomain/utils/extractSubdomain.ts:40-97` | No se usa para el traspaso: hace falta una regla **estricta** (4.0.2) |
| Tienda por subdominio | `findStoreBySubdomainData(subdomain)` (`findUnique`, sin filtros: devuelve también tiendas cerradas u ocultas) | `features/stores/data/find-store-by-subdomain.data.ts:20-28` | Se reusa sin cambios, siempre seguido de la regla de tienda visible |
| Qué tiendas muestra la tienda pública | El layout y las páginas llaman `getStorePublicDataAction` → `getStorePublicDataService`, que responde "no existe" si `!storefrontEnabled \|\| deletedAt`; el layout hace `notFound()` | `features/stores/services/get-store-public-data.service.ts:24-29`, `app/[locale]/s/[subdomain]/layout.tsx:63-67` | La condición se extrae a `isStorefrontPublic(store)` (`features/stores/utils/is-storefront-public.ts`), que usan el servicio público y los tres pasos del traspaso. El comportamiento del servicio no cambia |
| Términos | El panel usa `needsTermsAcceptance(dbUser, publishedVersion)` (versión aceptada menor que la publicada, o sin fecha de nacimiento) con `getLegalContentService('TERMS')`. `/auth/callback` usa una regla propia más laxa (`!dbUser \|\| termsAcceptedVersion === 0 \|\| !birthDate`) | `features/legal/utils/needs-terms-acceptance.ts:9-15`, `features/layout/components/private-shell.tsx:84-92`, `features/legal/services/get-legal-content.service.ts:15`, `app/auth/callback/route.ts:234` | `issue` reusa la del panel (4.2). `callback` no se toca |
| Cuenta anonimizada | El panel la manda a `/account-removed` (`dbUser.isAnonymized`) | `features/layout/components/private-shell.tsx:63-65` | `issue` no entrega sesión a una cuenta anonimizada (4.2) |
| Error "sin sesión" de Supabase | `isAuthSessionMissingError` (reexportado por `@supabase/supabase-js`) distingue "no hay sesión" de otros errores de `getUser()` | `node_modules/@supabase/auth-js/dist/module/lib/errors.d.ts:88` | Se usa en `issue` (4.2 paso 6) |
| Límite de frecuencia | `hitPublicRateLimitData({ scope, keyHash, windowMs })`, ventana fija, un upsert atómico; `getClientIpHash()` (HMAC de la IP con `ORDER_IP_HASH_SECRET`, `null` sin secreto o sin IP). `guardStorefrontMpActionService` **no** atrapa errores de la base (si falla, la acción falla) | `features/global/data/hit-public-rate-limit.data.ts:16-36`, `features/storefront/orders/utils/client-ip-hash.ts:10-19`, `features/storefront/orders/services/guard-storefront-mp-action.service.ts:29-38` | Se reusan con `scope` nuevos; la columna `scope` es `String` (`prisma/schema.prisma:2258-2267`), no hace falta migrar. Ante una falla de la base, este guardia deja pasar (decisión propia, T14) |
| BotID | Solo protege `POST` de checkout y pedidos | `instrumentation-client.ts:14-25` | No aplica: los tres pasos son navegaciones `GET`, que BotID no puede marcar |
| Quién lee la sesión en la tienda | Encabezado, checkout, Mis pedidos, Perfil y la acción de compra, todos con `createClient()` + `getUser()` sobre las cookies del host | `features/storefront/components/storefront-header.tsx:52-65`, `app/[locale]/s/[subdomain]/checkout/page.tsx:58`, `features/storefront/components/checkout-form.tsx:88-90`, `features/storefront/orders/actions/create-storefront-order.action.ts:29` | Nada: con la cookie en el host de la tienda, RF-1 y RF-4 salen solos |
| Avisos en la tienda | `toast` de `sonner` ya se usa en la tienda | `features/storefront/components/ui/storefront-copy-button.tsx:5,31` | Un aviso nuevo con el mismo `toast` |
| Host de la petición en el servidor | `getRequestOrigin` lee `x-forwarded-host` y si no `host` | `features/storefront/utils/get-request-origin.ts:15-21` | Las rutas nuevas leen host y protocolo de las mismas cabeceras con una función compartida (`getOriginFromHeaders`, que `getRequestOrigin` también pasa a usar). `request.url` no sirve: en Next 16 trae el nombre del servidor, no el host pedido (4.0.8) |

### 2.1 Hallazgos del relevamiento

1. **El cierre de sesión de hoy es global** (tabla de arriba). Los requisitos (§3, actualizados el 2026-11-26) deciden: cerrar en la tienda cierra solo esa tienda; cerrar en la raíz cierra todo (como hoy). Resuelto: acción nueva `handleStoreLogoutAction` (local) para los dos menús de la tienda; `handleLogoutAction` queda intacta (4.4, decisión T15). Efecto que hay que comunicar: cerrar sesión **en una tienda** no cierra la raíz ni los otros dispositivos. Con esto, en la tienda ya no hay forma de cortar las otras sesiones salvo cambiar la contraseña (4.5).
2. **Bucle posible en Mis pedidos y Perfil de la tienda:** si `getUserBySupabaseId` falla (`my-orders/page.tsx:63-66`, `profile/page.tsx:68-72`) la página redirige al login. Con el traspaso, `start` ve que la tienda ya tiene sesión y devuelve a la misma página, que vuelve a fallar: bucle. Se cambia ese caso para que vaya al inicio de la tienda (5).
3. **De paso (no se arregla):** `storefront-header.tsx:181` tiene `aria-label="Iniciar sesión"` escrito a mano, sin traducción.
4. El comentario de `storefront-auth-url.ts:27-29` afirma que la sesión se comparte. Se corrige en la etapa 3.
5. **La tienda pública no muestra tiendas cerradas ni ocultas** (da 404, `get-store-public-data.service.ts:27`), y `findStoreBySubdomainData` no filtra nada: el traspaso tiene que aplicar la misma regla (decisión T7).

## 3. Modelo de datos

**No hay cambios de esquema ni migración.**

- El estado del traspaso viaja en el código cifrado (4.0.3) y en una cookie de la tienda (4.0.4).
- El uso único lo garantiza Supabase: el token de acceso (`hashed_token`) se consume la primera vez que se canjea, y `complete` lo canjea o lo **quema** en toda petición en la que el código abre bien (4.3). Confirmado con la prueba P-B el 2026-11-27 (el segundo canje del mismo hash falla; riesgo A2).
- Los límites usan `public_rate_limits` con dos `scope` nuevos (`store-session-start`, `store-session-issue`). `complete` no tiene límite propio (4.3, nota del paso 10). No cambia la tabla.
- Supabase guarda una fila nueva en `auth.sessions` por cada traspaso exitoso (una sesión por tienda y por navegador). No es una tabla nuestra.

## 4. Reglas del servidor

### 4.0 Piezas comunes

Todo vive en `features/auth/` (es autenticación), salvo la regla de tienda visible, que es de tiendas. Las rutas son delgadas: leen
la petición, llaman a un servicio que devuelve una **decisión** (`{ location, setStateCookie?, clearStateCookie? }`) y la aplican.
Así los servicios se prueban sin Next. **Ningún paso responde 400:** toda salida es una redirección a la tienda, a la raíz o al enlace de hoy.

**`location` puede ser relativo.** Cuando `start` corre en el host de la app (por ejemplo `localhost:3000/auth/store-session/start`), `buildLegacyStorefrontAuthUrl` toma la rama "mismo host" y devuelve una dirección relativa (`/es/login?redirect=…`, `storefront-auth-url.ts:35-38`), y `NextResponse.redirect` lanza con una relativa (sería un 500). Por eso las tres rutas aplican siempre `NextResponse.redirect(new URL(decision.location, process.env.NEXT_PUBLIC_APP_URL))`: con una absoluta no cambia nada, con una relativa se resuelve contra la raíz de la app (que es el único caso en que sale relativa, y solo en `start` con el enlace de hoy: `current.host === app.host`; las salidas de `issue` al login y a `accept-terms` son absolutas). **Nunca contra `request.url`:** en Next 16, fuera de Vercel, `request.url` se arma con el nombre del servidor y no con la cabecera `Host` (con `bun dev`, una petición a `test.localhost:3000` se ve como `localhost:3000`: `node_modules/next/dist/server/lib/router-utils/resolve-routes.js:117`, `web/spec-extension/adapters/next-request.js:86-98`), así que no es una base confiable para nada. Las direcciones absolutas de los servicios se arman con el `origin` de 4.0.8. Lo cubre un test de la ruta (etapa 2b).

#### 4.0.1 Constantes (`features/auth/constants/store-session.constants.ts`)

| Constante | Valor | Para qué |
|---|---|---|
| `STORE_SESSION_START_ROUTE` / `_ISSUE_ROUTE` / `_COMPLETE_ROUTE` | `/auth/store-session/start` / `issue` / `complete` | Rutas sin idioma |
| `STORE_SESSION_CODE_TTL_MS` | `60_000` | Vida del código (requisito de seguridad 2) |
| `STORE_SESSION_STATE_TTL_S` | `1800` (30 min) | Vida de la cookie `state`: alcanza para iniciar sesión o registrarse y confirmar el email en el mismo navegador |
| `STORE_SESSION_STATE_COOKIE` | `__Host-lz-store-session-state` en https; `lz-store-session-state` en http (local) | El prefijo `__Host-` exige `Secure`, `Path=/` y ningún `Domain`: nadie desde otro subdominio puede plantar esa cookie |
| `STORE_SESSION_NEXT_MAX_LENGTH` | `1024` | Tope del camino de vuelta |
| `STORE_SESSION_SECRET_MIN_LENGTH` | `32` | Un secreto más corto se trata como ausente |
| `STORE_SESSION_RATE_WINDOW_MS` | `3_600_000` | Ventana de los límites |
| `MAX_STORE_SESSION_STARTS_PER_IP` | `60` | Por IP y por hora. `complete` no lleva límite propio: a ese punto solo llegan códigos válidos de este navegador, que ya pasaron el límite de `start` y el de `issue` |
| `MAX_STORE_SESSION_ISSUES_PER_USER` | `30` | Por cuenta y por hora (cada uno crea un token en Supabase). `issue` **no** limita por IP: ya limita por cuenta, y `start` limita por IP antes |
| `STORE_SESSION_NOTICE_PARAM` | `auth_notice` | Parámetro del aviso en la tienda |
| `STORE_SESSION_NOTICES` | `store_session_expired`, `store_session_failed`, `store_session_unavailable`, `store_session_wait` | Únicos valores aceptados. `wait` = Supabase pidió esperar antes de otro enlace (respuesta 429, ver P-D) |
| `STORE_SESSION_KEY_INFO` | `lanzate/store-session/code/v1` | `info` de HKDF para la clave de cifrado |

#### 4.0.2 Host de la tienda (`features/auth/utils/store-session-host.ts`, puro)

`parseStoreHost(host, { appUrl, rootDomain })` → `{ subdomain, host, origin } | null`, donde `host` es el host **normalizado**
(minúsculas, con el puerto solo en local). Reglas estrictas:

- Se compara en minúsculas; se rechaza cualquier host con usuario, contraseña, caracteres fuera de `[a-z0-9.-:]` o más de un nivel de subdominio.
- **Local** (la app corre en `http://localhost[:puerto]`, según `NEXT_PUBLIC_APP_URL`): solo `{sub}.localhost:{mismo puerto}`; `origin` en `http`.
- **Producción:** solo `{sub}.{ROOT_DOMAIN}` sin puerto; `origin` en `https`.
- `sub` cumple `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$` y no es `www` ni un `BASE_DOMAINS`.
- Rechaza: `lanzate.app`, `www.lanzate.app`, `a.b.lanzate.app`, `test.lanzate.app.evil.com`, `test.lanzate.app:8443`, `test.localhost:4000` (otro puerto), `evil.com`, `tenant---rama.vercel.app`, `x.lanzate.com`.
- Solo lee `NEXT_PUBLIC_APP_URL` y `ROOT_DOMAIN` (`NEXT_PUBLIC_ROOT_DOMAIN`), así que también corre en el navegador: la usa `buildStorefrontAuthUrl` (5).

`isAppHost(host, appUrl)` → si el host es exactamente el de `NEXT_PUBLIC_APP_URL` (para `issue`).

Que el host tenga forma válida **no alcanza**: cada paso comprueba además que la tienda sea **visible** (4.0.9, requisito de seguridad 1).

#### 4.0.3 Código del traspaso (`features/auth/utils/store-session-code.ts`)

- **Clave:** `getStoreSessionKeys()` lee `AUTH_HANDOFF_SECRET`; si falta o tiene menos de 32 caracteres devuelve `null` (nunca lanza ni loguea el valor). Deriva la clave de cifrado con HKDF-SHA256 (`crypto.hkdfSync('sha256', secreto, sal vacía, STORE_SESSION_KEY_INFO, 32)`). La sal vacía es correcta acá: el secreto ya es aleatorio y de alta entropía; HKDF se usa para separar usos y versionar, no para estirar una contraseña.
- **Cifrado autenticado:** AES-256-GCM, IV aleatorio de 12 bytes, AAD fijo `store-session-code/v1`. Formato: `v1.` + base64url(`iv ‖ cifrado ‖ tag`). Cifrar y no solo firmar porque el código lleva el `hashed_token` de Supabase, que es una credencial de un solo uso (no es un token de sesión, pero tampoco puede quedar legible en la barra de direcciones, el historial ni los logs de Vercel). La etiqueta GCM es la firma: cualquier cambio de un byte hace fallar la apertura.
- **Contenido** (`StoreSessionCodePayload` en `features/auth/types/store-session.types.ts`): `h` (host normalizado de destino, el `host` que devolvió `parseStoreHost` en `issue`), `sh` (SHA-256 base64url del `state`), `th` (`hashed_token`), `uid` (id de Supabase), `n` (camino de vuelta), `l` (idioma), `iat`, `exp`.
- `sealStoreSessionCode(payload, keys)` y `openStoreSessionCode(code, keys, now)` → `{ ok: true, payload, expired: boolean } | { ok: false, reason: 'malformed' | 'bad_signature' }`. Un código vencido **abre** (con `expired: true`) para que `complete` pueda leer el `th` y quemarlo. La comparación del `sh` con la cookie usa `timingSafeEqual`.
- **Rotación del secreto:** cargar el nuevo `AUTH_HANDOFF_SECRET` en Vercel y volver a desplegar. Fallan solo los códigos en vuelo (como mucho 60 s; aviso `failed`, reintentar funciona). No hace falta un "secreto anterior". Los contadores por cuenta no dependen del secreto (4.0.6). El desfase de reloj entre funciones de Vercel es de segundos frente a 60 s: sin margen extra.

#### 4.0.4 La cookie `state`

- `start` genera 32 bytes aleatorios (`crypto.randomBytes`) en base64url y los guarda en la cookie de 4.0.1: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=1800`, `Secure` en https. A la raíz solo viaja su hash (`sh`).
- `Lax` y no `Strict`: el regreso a `complete` puede llegar al final de una cadena de redirecciones que pasó por Google o Facebook (entre sitios); `Lax` se manda en navegaciones `GET` de primer nivel, `Strict` no.
- `complete` la borra **solo cuando ya no sirve**: cuando coincidió con el código (pasos 9 a 14). **En los demás casos no se toca:** ni cuando llega un `error` desde `issue` (paso 2: ese `error` puede ser de **otro** traspaso y borrar la cookie le rompería el suyo; por ejemplo, dos pestañas con un 429 en la primera), ni cuando no hay código legible (pasos 1, 3 y 4), ni en los pasos 6, 7 y 8 (la cookie puede ser de otro traspaso en curso). De paso, nadie de afuera puede forzar el borrado con un código basura. No resta seguridad: una cookie `state` no sirve sin un código atado a su hash, y vence sola a los 30 min. Un navegador tiene un solo traspaso en curso por tienda: si se abren dos a la vez, gana el último (su `start` pisa la cookie); el primero falla con aviso y su token se quema, **y el segundo sigue andando** porque el primero ya no le borra la cookie (revisión 2, hallazgo 1). Costo: una cookie `state` que nadie reclamó queda hasta su vencimiento (30 min), sin efecto (revisión 3, hallazgo 2).

#### 4.0.5 Camino de vuelta (`features/auth/utils/store-session-next.ts`, puro)

`sanitizeStoreSessionNext(raw)` → camino o `null`: tiene que ser `kind: 'path'` según `resolveAuthRedirect` (empieza con `/`, no `//` ni `/\`, sin caracteres de control) y medir hasta 1024. Además se resuelve contra un origen de prueba (`STORE_SESSION_NEXT_PROBE_ORIGIN`, nunca se contacta) y se rechaza si cambia el origen o si el `pathname` resuelto empieza con `//` (por ejemplo `/..//evil.com` o `/%2e%2e//evil.com`). La redirección final se arma con `buildStoreRedirect(next, origin)` = `new URL(next, originDeLaTienda)` y se comprueba que el `origin` resultante sea el de la tienda y que el `pathname` no empiece con `//` (defensa extra contra caminos raros como `/%2F%2F…`). Sin redirecciones abiertas (requisito 6).

**Agregado en la revisión de código de la etapa 1:** `buildStoreRedirect` devuelve `null` si el resultado no queda en el origen de la tienda. Toda salida "→ `next`" de los servicios (4.1 paso 6, 4.3 pasos 8, 11 y 14) se arma con `buildStoreRedirect(next, store.origin)` y nunca como dirección relativa (una relativa la ruta la resuelve contra `NEXT_PUBLIC_APP_URL`, es decir, contra la raíz y no contra la tienda). Si devuelve `null`, la salida es `{store.origin}/{locale}` sin aviso.

#### 4.0.6 Límite de frecuencia (`features/auth/services/guard-store-session-rate.service.ts`)

`guardStoreSessionRateService(scope, keyHash)` → `'ok' | 'limited'`, reusando `hitPublicRateLimitData`:
- `start`: por IP con `getClientIpHash()`. Sin `ORDER_IP_HASH_SECRET` o sin IP (local, tests) no cuenta, igual que `guardStorefrontMpActionService`. `complete` **no** limita por IP (era redundante, revisión 2 hallazgo 3).
- `issue`: solo por cuenta, con `sha256(user.id)` en hex como `keyHash` (el id no es secreto; no hace falta HMAC ni depender de otro secreto).
- **Si la base no responde, el guardia deja pasar y loguea `[store-session] rate limit unavailable`.** Es una decisión propia de este guardia (T14), distinta de `guardStorefrontMpActionService`, que deja fallar la acción: acá lo que autoriza es la sesión de la raíz y el `state`, el límite es solo una protección, y bloquear el login de todas las tiendas porque la tabla de contadores no responde sería peor.

#### 4.0.7 Datos nuevos

- `features/auth/data/generate-store-session-token.data.ts`: `supabaseAdmin.auth.admin.generateLink({ type: 'magiclink', email })` → `{ ok: true, hashedToken, userId } | { ok: false, reason: 'rate_limited' | 'error' }`. `rate_limited` cuando Supabase responde 429 (ver P-D). Sin `redirectTo` (no se usa el enlace, solo el hash). Según los tipos de la librería, `generateLink` "genera enlaces y OTP para mandar con un proveedor propio": **no manda mail** (`node_modules/@supabase/auth-js/dist/module/GoTrueAdminApi.d.ts:57-64`). Ver riesgo A3. Loguea solo `error.code` y `status`.
- `features/auth/data/burn-store-session-token.data.ts`: canjea un `hashed_token` con un cliente `supabase-js` de clave anónima **sin persistir sesión** (mismas opciones que `lib/supabase/admin.ts:27-31`) y revoca enseguida la sesión resultante con `supabaseAdmin.auth.admin.signOut(accessToken, 'local')`. Nunca lanza; si el token ya estaba consumido o vencido, el canje falla y no hay nada más que hacer (es el resultado buscado). Nunca usa el cliente de la tienda: no escribe cookies.

#### 4.0.8 Host de la petición (`features/auth/utils/store-session-request.ts`, puro)

**El host sale de las cabeceras, no de `request.url`.** En Next 16, fuera de Vercel, `request.url` de un manejador de ruta no trae el host que pidió el navegador (ver 4.0): con `bun dev`, `test.localhost:3000` se ve como `localhost:3000`. El proyecto ya lee la cabecera en `getRequestOrigin` (`features/storefront/utils/get-request-origin.ts:17`) y en `extractSubdomain` (`features/subdomain/utils/extractSubdomain.ts:41`). Para no duplicar esa lógica:

- **Se extrae** `getOriginFromHeaders(headers: Pick<Headers, 'get'>): string` a `features/storefront/utils/get-origin-from-headers.ts` (puro): `host` = `x-forwarded-host ?? host ?? 'localhost:3000'`, tomando el primer valor si viene una lista, sin espacios y en minúsculas; `protocol` = `x-forwarded-proto` (primer valor) y, si no hay, `http` cuando el host es local (`localhost`, `127.0.0.1` o `*.localhost`) y `https` si no (mismo criterio que `get-request-origin.ts:18-19`); devuelve `{protocol}://{host}`. `getRequestOrigin` pasa a llamarla con `await headers()` (mismo resultado que hoy: es un cambio de forma, no de comportamiento, y sus tests siguen pasando).
- `readStoreSessionRequestBase(headers, requestUrl)` → `{ host, origin, headerMismatch }` en `features/auth/utils/store-session-request.ts`: `origin` = `new URL(getOriginFromHeaders(headers)).origin` (normalizado, nunca el texto crudo de la cabecera), `host` = el de ese mismo parseo; nunca lanza: si la cabecera no se puede parsear, devuelve `host` y `origin` vacíos y cada paso cae en su salida segura (es lo que reciben `parseStoreHost`, `isAppHost` y los servicios como `requestHost` y `requestOrigin`). `headerMismatch` = `true` si `new URL(requestUrl).host` difiere de `host` (en minúsculas): **solo diagnóstico**, no cambia ninguna decisión. En local siempre va a diferir (`localhost:3000` contra `test.localhost:3000`); el log se emite igual y no es un error.
- Las rutas loguean `[store-session] host mismatch url=<host> header=<host>`: solo hosts, nunca la query ni otro dato. Sirve para ver en la primera prueba de producción qué trae cada lado.
- **Confiar en la cabecera es seguro acá:** quien la falsea solo cambia su propia respuesta (`no-store`). La cookie de sesión la escribe el navegador para su host real, y el código sigue atado a `h` (host), al `state` y a la tienda visible. En Vercel, `x-forwarded-host` lo pone la plataforma.
- Si la cabecera trae un host sin forma de tienda, cada paso cae en su salida segura (4.1 paso 1, 4.3 paso 6): el traspaso no anda, pero nada se rompe.

#### 4.0.9 Tienda visible (`features/stores/utils/is-storefront-public.ts`, puro)

`isStorefrontPublic(store: Pick<Store, 'storefrontEnabled' | 'deletedAt'>)` → `store.storefrontEnabled && !store.deletedAt`. Es la condición
que hoy está escrita en línea en `getStorePublicDataService` (`get-store-public-data.service.ts:27`); el servicio pasa a usarla
(`if (!isStorefrontPublic(data.store)) throw ...`), sin cambiar su comportamiento. Los tres pasos del traspaso hacen
`findStoreBySubdomainData(subdomain)` + `isStorefrontPublic`: una tienda que no existe, está cerrada u oculta se trata igual que una
inexistente. Se importa por su ruta (no se suma al barril `features/stores/utils/index.ts`).

### 4.1 Paso 1: `start` (en la tienda) — `app/auth/store-session/start/route.ts`

**Entrada** (`startStoreSessionQuerySchema`, Yup, en `features/auth/schemas/store-session.schema.ts`):
```ts
yup.object({
  next: yup.string().max(1024).required(),          // camino de la tienda, sin host
  locale: yup.string().oneOf(routing.locales).default(routing.defaultLocale),
  page: yup.string().oneOf(['login', 'signup']).default('login'),
})
```
`oneOf` con `default` no corrige un valor inválido (`locale=fr` hace fallar el esquema): ese caso está en el paso 2.

**Permisos:** ninguno (es público, lo usa un invitado).

**Servicio** `startStoreSessionService({ requestHost, requestOrigin, query, now })`:
1. `parseStoreHost(requestHost)`; si es `null` (vista previa de Vercel, otro dominio, o una cabecera de host que no trae el de la tienda: A5) → **el enlace de hoy:** `buildLegacyStorefrontAuthUrl` con `currentUrl = requestOrigin + next` (si `next` no pasa `sanitizeStoreSessionNext`, `/{locale}`; si `locale` o `page` no son válidos, sus valores por defecto). Es seguro porque el login de la raíz vuelve a filtrar el `redirect` con `resolveAuthRedirect`. Loguea `[store-session] start: not a store host`.
2. Esquema inválido → `{origin}/{routing.defaultLocale}?auth_notice=store_session_failed`.
3. `sanitizeStoreSessionNext(next)`; si es `null`, se usa `/{locale}`.
4. Límite por IP (4.0.6). Si se pasa → `{origin}/{locale}?auth_notice=store_session_unavailable`.
5. Tienda visible (4.0.9); si no → `{origin}/{locale}?auth_notice=store_session_failed` (esa página da 404 igual).
6. Si la tienda **ya tiene sesión** (`createClient().auth.getUser()` sobre las cookies del host devuelve un usuario) → redirige a `next` sin hacer nada más. Si `getUser` da error, se sigue como sin sesión.
7. Si `getStoreSessionKeys()` es `null` → el enlace de hoy (como el paso 1) y loguea una vez por proceso `[store-session] AUTH_HANDOFF_SECRET missing`. La persona puede iniciar sesión en la raíz como hoy; vuelve a la tienda como invitada.
8. Genera el `state`, devuelve `setStateCookie` y redirige a `{NEXT_PUBLIC_APP_URL}/auth/store-session/issue?host={host normalizado}&sh={sha256(state)}&next={next}&locale={locale}&page={page}`.

**Transacción y bloqueos:** ninguno (no escribe en la base salvo el contador de límite, que es un upsert atómico).
**Efectos:** cookie `state`. Sin registro de actividad.
**Cabeceras:** `Cache-Control: no-store`, `Referrer-Policy: no-referrer` en todas las respuestas de los tres pasos.

### 4.2 Paso 2: `issue` (en la raíz) — `app/auth/store-session/issue/route.ts`

**Entrada** (`issueStoreSessionQuerySchema`):
```ts
yup.object({
  host: yup.string().max(253).required(),
  sh: yup.string().matches(/^[A-Za-z0-9_-]{43}$/).required(),   // SHA-256 en base64url
  next: yup.string().max(1024).required(),
  locale: yup.string().oneOf(routing.locales).default(routing.defaultLocale),
  page: yup.string().oneOf(['login', 'signup']).default('login'),
  claimed: yup.number().integer().min(1).max(1000).optional(), // lo agregan las acciones de reclamo (withQueryParam)
})
```
**Permisos:** sesión válida **de la raíz** (`createClient().auth.getUser()`, verificado contra Supabase, no `getSession`).

**Servicio** `issueStoreSessionService({ requestHost, query, now })`. "Portada de la raíz" = `{NEXT_PUBLIC_APP_URL}/{locale}`;
"`complete?error=X`" = `{origin de la tienda}/auth/store-session/complete?error=X`.
1. `isAppHost(requestHost)`; si no → `{NEXT_PUBLIC_APP_URL}/{routing.defaultLocale}` (este paso solo corre en la raíz; sin 400).
2. Esquema inválido (`sh` mal formado, `locale` desconocido, etc.) → portada de la raíz en el idioma por defecto.
3. `parseStoreHost(host)`; si no es válido → portada de la raíz (nunca al host recibido). `sanitizeStoreSessionNext(next)`; si no es válido, `/{locale}`.
4. Tienda visible (4.0.9); si no → portada de la raíz.
5. Si `getStoreSessionKeys()` es `null` → `complete?error=store_session_unavailable`.
6. `getUser()`:
   - sin usuario, o error de "sin sesión" (`isAuthSessionMissingError`) → `{NEXT_PUBLIC_APP_URL}/{locale}/{page}?redirect={esta misma dirección de issue, completa}` (absoluta). El login, el registro, Google, Facebook, la confirmación de email, los términos y el reclamo de pedidos ya llevan un `redirect` completo de la raíz hasta el final (tabla de 2), y al terminar navegan a `issue` de nuevo, ahora con sesión;
   - cualquier otro error (red, Supabase caído) → `complete?error=store_session_unavailable`. **Una sesión revocada no es "otro error":** después de un cierre global desde otro dispositivo, GoTrue responde `session_not_found` y la librería lo convierte en `AuthSessionMissingError` (`node_modules/@supabase/auth-js/dist/module/lib/fetch.js:50-54`), y `getUser` borra la sesión guardada (`GoTrueClient.js:1281-1285`; en `issue` eso borra las cookies de la raíz). Entonces `issue` manda al login, que es lo correcto, y no a `unavailable`. No se manda al login, porque el proxy vería una sesión "válida" (`hasValidSession` usa `getClaims`, `supabaseProxy.ts:61-68`) y llevaría al panel, perdiendo la vuelta (RF-2).
7. Con sesión: `getUserBySupabaseId(user.id)`:
   - si lanza (no hay fila) → `complete?error=store_session_failed` y loguea `[store-session] issue: no db user`;
   - si `dbUser.isAnonymized` → `complete?error=store_session_failed` (cuenta ya anonimizada con el usuario de Auth todavía vivo);
   - si `needsTermsAcceptance(dbUser, (await getLegalContentService('TERMS'))?.version)` (la función del panel, `features/legal/utils/needs-terms-acceptance.ts`) → `{NEXT_PUBLIC_APP_URL}/{locale}/accept-terms?redirect={esta dirección de issue}` (absoluta).
   - si `getLegalContentService('TERMS')` lanza → `complete?error=store_session_unavailable` (falla cerrada, sin generar token; loguea `[store-session] issue: terms lookup failed`).
   Con borrado pendiente (`deletionRequestedAt`) se deja seguir, como hoy en el modo ruta.
8. Límite por cuenta (4.0.6). Si se pasa → `complete?error=store_session_unavailable`.
9. Sin `user.email` (por ejemplo, una cuenta de Facebook sin email) → `complete?error=store_session_unavailable`.
10. `generateStoreSessionTokenData(user.email)`:
    - `rate_limited` (429 de Supabase) → `complete?error=store_session_wait`;
    - `error`, o el `userId` devuelto no es `user.id` → `complete?error=store_session_unavailable`.
11. Si vino `claimed`: `next = withQueryParam(next, 'claimed', String(claimed))` (`resolve-auth-redirect.ts:79`; conserva una query que `next` ya tenga). Lo lee el banner de reclamo de Mis pedidos de la tienda (`storefront-claimed-orders-banner.tsx`).
12. Sella el código (`h` = host normalizado del paso 3, `exp = now + 60 s`) y redirige a `{tienda}/auth/store-session/complete?code={código}`.

**Transacción y bloqueos:** ninguno. Qué pasa con dos `issue` seguidos de la misma persona depende de Supabase (pruebas P-C y P-D al inicio de la etapa 2a); el diseño es seguro en todos los casos:

| Resultado medido (2026-11-27, P-C, P-D y P-E) | Qué pasa | Por qué es seguro |
|---|---|---|
| **P-C: el segundo `generateLink` de la misma cuenta INVALIDA el primero** (`secondGenerateStatus` 200, `firstStillValid` false) | "Gana el último", igual que la cookie `state`. Si dos traspasos de la misma persona (por ejemplo, dos tiendas en el mismo segundo) se pisan, el primero recibe `expired` en `complete` y reintentar funciona. **Limitación conocida**, condición para Horacio (§11) | Falla cerrada, con aviso |
| **P-D: dos `generateLink` seguidos dan 200** (`secondStatus` 200, no hay 429 en ese intervalo) | No hay espera mínima entre enlaces. El 429 igual se sigue manejando: `issue` manda `complete?error=store_session_wait` ("Esperá un minuto y tocá «Iniciar sesión» de nuevo") por si Supabase lo responde bajo otro límite | Falla cerrada, con un aviso que dice qué hacer |
| **P-E: generar un token invalida el enlace de recuperación de contraseña pendiente** de esa cuenta | Quien pidió "Olvidé mi contraseña" y, antes de abrir el mail, inicia sesión en una tienda, ve "El enlace de restablecimiento expiró" y tiene que pedir otro. Impacto bajo (ver §8 y A4) | No afecta la seguridad: el enlace invalidado deja de servir |

No se agrega una frecuencia mínima propia entre traspasos: no suma seguridad (la tabla de arriba es segura sin ella) y rompería el doble clic y las dos pestañas, que hoy terminan bien porque gana el último. El abuso queda acotado por el límite por cuenta (30 por hora).

**Efectos:** un token pendiente en Supabase hasta que `complete` lo canjea o lo quema (si `complete` nunca llega, vence solo con la vida de OTP del proyecto; sin el secreto nadie puede leerlo del código). Sin registro de actividad.
**Errores:** los de arriba; nunca se muestra un error de Supabase a la persona.

### 4.3 Paso 3: `complete` (en la tienda) — `app/auth/store-session/complete/route.ts`

**Entrada** (`completeStoreSessionQuerySchema`): `code` (string, hasta `STORE_SESSION_CODE_MAX_LENGTH` = 4096) **o** `error` (uno de `STORE_SESSION_NOTICES`): exactamente uno de los dos; con los dos o ninguno el esquema falla y cae en el paso 1.
**Permisos:** el `state` de la cookie de **este** navegador.

**Servicio** `completeStoreSessionService({ requestHost, query, stateCookie, now })`. Devuelve `clearStateCookie: true` **solo** en los pasos 9, 11, 11b, 12, 13 y 14 (el `state` ya coincidió con el código). **No** lo devuelve en los pasos 1 a 4 (no hay código legible, o llega un `error` de `issue`, que puede ser de otro traspaso) ni en los pasos 6, 7 y 8 (el `state` no se comprobó o no coincide: la cookie puede ser de otro traspaso en curso; regla de 4.0.4). El paso 8 con una cookie presente que no coincide deja la cookie como está.

**Regla de oro:** desde que el código abre con firma válida (paso 5), el token termina **consumido en esa misma petición**: o se
canjea (paso 12) o se quema (`burnStoreSessionTokenData`). No hay camino que deje un token vivo cuando el `state` no coincide, cuando
el código llega a otro host, cuando la tienda no es visible, o cuando el código venció. `complete` no tiene límite por IP (el paso 10 se quitó, ver la tabla): las quemas solo ocurren con
códigos válidos, que ya están acotados por el límite por cuenta de `issue`.

Definiciones: `store = parseStoreHost(requestHost)`; "inicio" = `{store.origin}/{locale}?auth_notice=...` si `store` no es `null`, o
`{NEXT_PUBLIC_APP_URL}/{locale}` (portada de la raíz, sin aviso) si es `null`. `locale` = `payload.l` cuando ya se abrió el código; antes, `routing.defaultLocale`.

| Paso | Condición | Quema | Salida |
|---|---|---|---|
| 1 | Esquema inválido (sin `code` ni `error`, o basura) | — (no hay código legible) | inicio con `store_session_failed` |
| 2 | Viene `error` | — (no hay código) | inicio con ese aviso. **No borra la cookie** (el `error` puede ser de otro traspaso) |
| 3 | Sin claves (`getStoreSessionKeys()` es `null`) | — (no se puede leer el `th`; nadie más puede) | inicio con `store_session_unavailable` |
| 4 | `openStoreSessionCode` da `malformed` o `bad_signature` | — (el contenido no es confiable; si alguien alteró un código bueno, el original sigue atado a su `state`) | inicio con `store_session_failed` |
| 5 | El código abre (con o sin vencer): a partir de acá rige la regla de oro | | |
| 6 | `store` es `null` o `store.host !== payload.h` (código para otro host, o A5) | **Sí** | inicio (`store_session_failed` si el host es una tienda; portada de la raíz si no). Loguea `host_mismatch` |
| 7 | La tienda no es visible (4.0.9), o la búsqueda de la tienda falla (base caída) | **Sí** | inicio con `store_session_failed` (esa página da 404). No borra la cookie |
| 8 | Sin cookie `state`, o `sha256(state) !== payload.sh` | **Sí** | Si la tienda ya tiene sesión de `payload.uid` → `next` sin aviso (es "recargar o volver atrás después del éxito": la cookie ya se borró y la quema falla en silencio porque el token ya se consumió). Si no → inicio con `store_session_failed`. **No borra la cookie** (si hay una que no coincide, es de otro traspaso en curso) |
| 9 | `payload` vencido | **Sí** | inicio con `store_session_expired` |
| 10 | (sin paso) | — | Se quitó el límite por IP de `complete`: era redundante (a este punto solo llegan códigos válidos de este navegador, que ya pasaron el límite por IP de `start` y el por cuenta de `issue`) y sumaba una escritura en la base y una quema por traspaso. El número se deja para no renumerar las referencias |
| 11 | La tienda ya tiene sesión de `payload.uid` (traspaso repetido con la sesión ya puesta) | **Sí** | `next` sin aviso |
| 11b | La tienda tiene sesión de **otra** persona | — | `signOut({ scope: 'local' })` sobre el cliente del host, y sigue |
| 12 | `createClient().auth.verifyOtp({ type: 'magiclink', token_hash: payload.th })` da error (ya usado, vencido, cuenta borrada) | — (el token ya no sirve) | inicio con `store_session_expired` |
| 13 | `data.user.id !== payload.uid` (defensa; no debería pasar) | — (ya se consumió) | `signOut({ scope: 'local' })` e inicio con `store_session_failed` |
| 14 | Todo bien | — (se consumió al canjearlo) | `buildStoreRedirect(payload.n, store.origin)` (4.0.5) |

Caminos repasados contra la regla de oro:
- **Intercambio de `state`** (víctima con sesión en la tienda, el atacante le hace abrir `issue` con el hash de **su** `state`): en `complete` el `state` no coincide (paso 8) → se quema y la víctima vuelve a su propia sesión. El código no le sirve al atacante aunque lo consiga.
- **Código abierto en otro navegador** (sin `state`): paso 8, se quema.
- **Código llevado a otra tienda u otro dominio:** paso 6, se quema en el host que lo recibió (también si llega a la raíz, donde la ruta existe).
- **Código vencido:** paso 9, se quema (el token de Supabase puede vivir más que el código).
- **Si la quema falla** (Supabase caído): el token queda pendiente hasta su vencimiento de OTP; el código ya no se puede canjear por nuestras rutas (venció, o su `state` ya no existe) y el `th` no se puede leer sin el secreto. Se loguea `[store-session] burn failed`.

Sobre sesiones previas: una falla en los pasos 1 a 11 **no** toca la sesión que la tienda ya tenga. En el paso 11b se cierra la sesión de
otra persona **antes** de canjear: si después `verifyOtp` falla (paso 12), la tienda queda sin ninguna sesión. Es falla segura (mejor
sin sesión que con una ajena).

**Transacción y bloqueos:** no hay base propia. La carrera "dos pestañas canjean el mismo código" la resuelve Supabase: el primero
consume el token y el segundo recibe error (paso 12) o, si llega después de que se borró la cookie, cae en el paso 8 y encuentra la sesión del mismo `uid`.
**Efectos:** cookies de sesión de Supabase en el host de la tienda (las escribe `@supabase/ssr` vía `cookies()`, como en `/auth/confirm`).
Sin registro de actividad (T10).
**Registro:** solo el motivo (`[store-session] complete: expired`), nunca el código, el token, el `state` ni el secreto.

### 4.4 Cerrar sesión: la tienda cierra la suya, la raíz cierra todo

Decisión ✅ de `requirements.md` §3 (actualizada el 2026-11-26): cerrar en una tienda = solo esa tienda (`local`); cerrar en la raíz = todo (`global`, como hoy).

- **`handleLogoutAction` no se modifica** (`features/auth/actions/handle-logout.action.ts:51`, `signOut()` sin opciones = `'global'` por defecto, `GoTrueClient.js:1563,1569`). Sigue siendo la acción del panel (`user-avatar-menu.tsx:69`, `logout-button.tsx:30`): su comportamiento no cambia, sus llamadores no se tocan y `__tests__/features/auth/actions.dbtest.ts:134` no se afecta.
- **Acción nueva `handleStoreLogoutAction`** en `features/auth/actions/handle-store-logout.action.ts` (se exporta también desde `features/auth/actions/index.ts`). Sin parámetros: llama `supabase.auth.signOut({ scope: 'local' })`. Mismo envoltorio que la actual: `actionWrapper`, identidad leída antes de cerrar (`getAuthUser` + `getUserBySupabaseId`), registro `USER_LOGOUT` con `fireLog` y `revalidatePath('/')`, mismos mensajes (`AUTH_SUCCESS_MESSAGES.LOGOUT` / `AUTH_ERROR_MESSAGES.GENERIC_ERROR`). Los dos menús de la tienda pasan a importarla (`storefront-account-menu.tsx:20,37` y `storefront-mobile-menu.tsx:8,34`); son los únicos que cambian.
- **Por qué una acción y no un parámetro `scope`:** la acción actual no recibe nada del navegador, así que no hay nada que validar; un parámetro obligaría a un esquema Yup, dejaría que el navegador pida `global` o `local` a su gusto y obligaría a tocar los cuatro llamadores. Con una acción por caso, el alcance está escrito en el servidor y los llamadores del panel quedan intactos. **Costo:** unas diez líneas repetidas entre las dos acciones (se podría extraer un servicio común más adelante sin cambiar a los llamadores; no se hace ahora para no tocar `handleLogoutAction`). Descartado: elegir el alcance según el host de la petición dentro de una sola acción (más implícito, y en modo ruta la tienda y la raíz comparten host).
- Con `'local'`, Supabase igual revoca **esa** sesión en el servidor (`admin.signOut(accessToken, 'local')`, `GoTrueClient.js:1578`) y borra las cookies del host. No toca la raíz, las demás tiendas ni otros dispositivos.
- **Cerrar en la raíz (global):** Supabase revoca todas las sesiones de la cuenta (la de la raíz, las de las tiendas y las de otros dispositivos). Efecto sobre las tiendas: sus tokens de renovación mueren y el próximo refresco falla. **Qué lugares tardan en notarlo:** los que no consultan al servidor de Supabase siguen creyendo en la sesión hasta que venza el token de acceso (por defecto una hora): hoy, la comprobación del proxy con `getClaims` (`features/auth/utils/supabaseProxy.ts:61-68`, que solo decide redirecciones de la raíz). **Lo que importa en la tienda lo nota al instante**, porque consulta al servidor con `getUser()`: el encabezado (`storefront-header.tsx:52-65`), el checkout (`checkout/page.tsx:58`, `checkout-form.tsx:88-90`) y la acción de compra (`create-storefront-order.action.ts:29`). Es decir: después de cerrar en el panel, recargar la tienda la muestra como invitada, y comprar ya no asocia el pedido a la cuenta.
- **Modo ruta:** la cookie es la de la raíz, así que "cerrar sesión" desde el menú de la tienda cierra la sesión de la raíz en ese navegador (como hoy), pero ya no revoca los otros dispositivos ni las tiendas por subdominio. Es una diferencia menor y aceptada: en modo ruta la tienda y la raíz son el mismo sitio.
- Los cierres por borrado de cuenta y cuenta anonimizada (`danger-zone-container.tsx:65`, `AccountRemovedHandler.tsx:38`) y por falla al crear la fila (`ensure-db-user.service.ts:103`) **siguen globales**: no se tocan.
- El registro de actividad `USER_LOGOUT` sigue igual en las dos acciones.
- **Cookies de tienda en una computadora compartida:** cerrar sesión en el panel revoca todo, pero **no borra** las cookies `sb-*` de las tiendas de ese navegador (son de otro host). Para la app quedan muertas (`getUser` falla y el token de renovación está revocado), pero su token de acceso conserva una firma válida hasta que vence (por defecto, una hora), y las cookies son `httpOnly: false` (§8). Hoy, cerrar en el panel no deja ningún token en el navegador. Que eso sirva de algo depende de cómo estén la API de datos y el Storage de Supabase (validan la firma, no la sesión), y no se puede confirmar desde el repo. **Va a la lista de lo que Horacio confirma antes de mergear la etapa 3:** que la API de datos y el Storage no den acceso útil con el rol `authenticated` (RLS activo o API de datos desactivada). Sin cambios de código.
- "Cerrar sesión en todos los dispositivos" **desde una tienda** queda fuera de alcance (botón futuro de §3). **Qué le queda a quien sospecha que le robaron la cuenta:** cerrar sesión **en el panel** (global) revoca todo, como hoy; desde una tienda no hay forma de cortar las otras sesiones hasta el botón futuro. Para quien está en una tienda, la salida es entrar a la raíz y cerrar ahí o **cambiar la contraseña** (ver 4.5 para si eso cierra las demás sesiones). Lo que GoTrue haga al cambiar la contraseña no se puede confirmar leyendo `node_modules`: se mide en la prueba 6 (paso opcional).

### 4.5 Propuesta a decidir: cambiar la contraseña cierra las demás sesiones

💡 **Fuera de esta etapa salvo decisión del usuario.** Hoy `features/auth/actions/handle-change-password.action.ts` llama `supabase.auth.updateUser({ password })` (línea 76) y **no llama a ningún cierre de sesión**. Con una sesión propia por tienda importa más: alguien que cambia la contraseña porque sospecha de un acceso ajeno dejaría abiertas la sesión de cada tienda donde entró y las de otros dispositivos. Si se decide hacerlo, es un cambio chico y separado: después de `updateUser`, `signOut({ scope: 'others' })` sobre el mismo cliente (cierra todas las sesiones menos la actual), con su test y su prueba manual; toca `handle-change-password.action.ts` (zona de autenticación, aviso a Horacio). Antes conviene la prueba 6 opcional (si GoTrue ya revoca las demás al cambiar la contraseña, no hace falta). **No se implementa en este trabajo**; queda como pregunta para el usuario (informe).

## 5. Cambios en código existente

| Archivo | Cambio | Por qué |
|---|---|---|
| `proxy.ts:137-156` | Agregar `auth/store-session` a la exclusión del `matcher` y una línea al comentario de arriba | Sin esto, next-intl desvía `/auth/store-session/*` a `/{locale}/auth/...` (404) en la raíz; en la tienda, la ruta tampoco necesita refresco de sesión ni reescritura. `getUser()` en las rutas refresca solo y puede escribir cookies (como `/auth/confirm`) |
| `.env.example` | `AUTH_HANDOFF_SECRET`, junto a `OTP_VERIFICATION_SECRET`, con comentario (cómo generarlo, mínimo 32 caracteres, qué pasa si falta, cómo rotarlo) | Variable nueva |
| `features/stores/services/get-store-public-data.service.ts:27` | La condición en línea pasa a `!isStorefrontPublic(data.store)` | Una sola regla de tienda visible para la tienda pública y el traspaso (4.0.9). Sin cambio de comportamiento |
| `features/auth/actions/index.ts:9` | Agregar `export { handleStoreLogoutAction } from ...` | 4.4 (barril de acciones) |
| `features/storefront/components/storefront-account-menu.tsx:20,37` y `storefront-mobile-menu.tsx:8,34` | Importar y llamar `handleStoreLogoutAction` en lugar de `handleLogoutAction` (el resto del componente igual) | Cerrar sesión en la tienda cierra solo esa tienda (4.4, RF-5) |
| `features/storefront/utils/storefront-auth-url.ts:31-43` | `buildStorefrontAuthUrl`: mismo host → igual que hoy; otro host **con forma de tienda** (`parseStoreHost(current.host)` no es `null`) → `{current.origin}/auth/store-session/start?next={camino+query}&locale=..&page=..`; cualquier otro host → `buildLegacyStorefrontAuthUrl` (el enlace de hoy). Se agrega y exporta `buildLegacyStorefrontAuthUrl` (lo usa también `start`). Comentario corregido | Punto de entrada del traspaso. Las vistas previas de Vercel y otros dominios siguen como hoy. El modo ruta queda igual (RF-7) |
| `features/storefront/types/storefront.types.ts:363-371` | Comentario de `currentUrl`; nada más | — |
| `app/[locale]/s/[subdomain]/my-orders/page.tsx:63-66` y `profile/page.tsx:68-72` | Si `getUserBySupabaseId` falla con sesión abierta, `redirect(\`/${locale}/s/${subdomain}\`)` (inicio de la tienda, con el idioma de la página) en lugar del login | Evita el bucle de 2.1 punto 2. Con el idioma explícito, next-intl no lo elige por cookie o `Accept-Language` |
| `app/[locale]/s/[subdomain]/layout.tsx` | Monta `<Suspense fallback={null}><StorefrontSessionNotice /></Suspense>` dentro de `StorefrontLayout` | Aviso de RF-6 |
| `messages/es.json` y `messages/en.json` | `storefront.sessionNotice.{expired,failed,unavailable,wait}`, junto a `storefront.header` | Textos |
| `__tests__/features/storefront/storefront-auth-url.test.ts:20-54` | Los casos "store on its own subdomain" pasan a esperar la dirección de `start`; casos nuevos para vista previa de Vercel (enlace de hoy) y `buildLegacyStorefrontAuthUrl` | Cambia el contrato |

**No cambian** (se revisó que sigan funcionando con un `redirect` que apunta a `issue`): `LoginForm.tsx`, `handle-login.action.ts`,
`handle-signup.action.ts`, `handle-google-login.action.ts`, `handle-facebook-login.action.ts`, `handle-resend-signup-confirmation.action.ts`,
`app/auth/callback/route.ts`, `accept-terms/page.tsx` y `accept-terms-button.tsx`, `claim/page.tsx`, `claim-anonymous-orders.action.ts`,
`claim-selected-orders.action.ts`, `dismiss-claim-prompt.action.ts`, `resolve-auth-redirect.ts`, `features/legal/utils/needs-terms-acceptance.ts`
(se reusa tal cual), `lib/supabase/*`, **`handle-logout.action.ts`** (sigue global), `user-avatar-menu.tsx` y `logout-button.tsx`
(llaman `handleLogoutAction()` igual que hoy: el panel no cambia), `StorefrontAuthLink` (sigue siendo un `<a>`, ver §8), el checkout y las acciones de compra.
**No hay caminos que escriban pagos, reembolsos ni órdenes en este trabajo**; la compra con sesión (RF-4) no cambia de código,
cambia porque ahora la tienda tiene la cookie.

**Archivos nuevos**

| Archivo | Contenido |
|---|---|
| `features/auth/constants/store-session.constants.ts` | 4.0.1 |
| `features/auth/types/store-session.types.ts` | `StoreSessionCodePayload`, `StoreSessionNotice`, `StoreSessionDecision`, `StoreHost`, resultados de abrir el código y de `generateLink`, entradas de los servicios |
| `features/auth/schemas/store-session.schema.ts` | Los tres esquemas Yup |
| `features/auth/utils/store-session-host.ts` | 4.0.2 |
| `features/auth/utils/store-session-next.ts` | 4.0.5 |
| `features/auth/utils/store-session-code.ts` | 4.0.3 (clave, sellar, abrir, generar y comparar el `state`) |
| `features/auth/utils/store-session-request.ts` | 4.0.8 |
| `features/storefront/utils/get-origin-from-headers.ts` (nuevo) y `get-request-origin.ts` (pasa a usarla) | 4.0.8 |
| `features/stores/utils/is-storefront-public.ts` | 4.0.9 |
| `features/auth/data/generate-store-session-token.data.ts` | 4.0.7 |
| `features/auth/data/burn-store-session-token.data.ts` | 4.0.7 |
| `features/auth/services/guard-store-session-rate.service.ts` | 4.0.6 |
| `features/auth/services/start-store-session.service.ts` | 4.1 |
| `features/auth/services/issue-store-session.service.ts` | 4.2 |
| `features/auth/services/complete-store-session.service.ts` | 4.3 |
| `app/auth/store-session/start/route.ts`, `issue/route.ts`, `complete/route.ts` | `GET` delgados: leen el host (4.0.8), llaman al servicio y aplican la decisión (cookie con `cookies()`, `NextResponse.redirect`) |
| `features/auth/actions/handle-store-logout.action.ts` | `handleStoreLogoutAction`: `signOut({ scope: 'local' })`, sin parámetros (4.4) |
| `features/storefront/components/storefront-session-notice.tsx` | 6 |
| `app/api/dev/store-session-probe/route.ts` | **Temporal**, solo para las pruebas P-A a P-F de la etapa 2a; se borra antes de pasar la etapa a revisión y nunca se mergea. **No se commitea mientras exista** (ver `tasks.md`) |

`callback/route.ts` **no** se cambia para usar `needsTermsAcceptance` (sigue con su regla propia, más laxa): se deja para no tocar el
camino de OAuth en este trabajo. Efecto: una cuenta con una versión de términos vieja pasa por `callback` sin el aviso y lo recibe en
`issue` (como ya pasa al entrar al panel). Anotado como deuda menor.

## 6. Interfaz

No hay pantallas nuevas. Cambios visibles:

- **Enlaces "Iniciar sesión" y "Crear cuenta"** de la tienda por subdominio: mismo aspecto, otro destino. Siguen siendo un `<a>` simple (`StorefrontAuthLink`), porque salen a una ruta de servidor y nada debe precargar `start`.
- **`StorefrontSessionNotice`** (cliente, `features/storefront/components/storefront-session-notice.tsx`): lee `auth_notice` con `useSearchParams`; si es uno de los cuatro valores, muestra `toast.error(t(...))` de `sonner` una sola vez y limpia el parámetro con `router.replace` (sin recargar). Cualquier otro valor se ignora. No pinta nada propio, así que no necesita componentes `Storefront*` (`agent-os/refactor-log.md`, sección 2: la tienda usa solo sus componentes; acá no hay ninguno).
- **Estados:** no hay carga visible (son redirecciones del servidor, de menos de un segundo); el estado de error es el aviso; no hay estado vacío.
- **Atajos de teclado:** la tienda no usa.

**Textos nuevos** (`storefront.sessionNotice`):

| Clave | es | en |
|---|---|---|
| `expired` | "El enlace para iniciar sesión venció o ya se usó. Tocá «Iniciar sesión» de nuevo." | "The sign-in link expired or was already used. Tap “Sign in” again." |
| `failed` | "No pudimos iniciar tu sesión en esta tienda. Tocá «Iniciar sesión» de nuevo." | "We couldn't sign you in to this store. Tap “Sign in” again." |
| `unavailable` | "No se puede iniciar sesión en esta tienda en este momento. Probá más tarde." | "Signing in to this store isn't available right now. Try again later." |
| `wait` | "Esperá un minuto y tocá «Iniciar sesión» de nuevo." | "Wait a minute and tap “Sign in” again." |

## 7. Permisos

| Acción o pantalla | Qué pide |
|---|---|
| `start` | Nada (invitado). Host con forma de tienda y tienda visible |
| `issue` | Sesión válida de la raíz, cuenta no anonimizada, términos al día (regla del panel). No mira permisos de tienda ni de empleado: es la cuenta de compradora |
| `complete` | La cookie `state` del mismo navegador y un código válido para este host, de una tienda visible |
| Cerrar sesión en la tienda (`handleStoreLogoutAction`) | La sesión de esa tienda (cierra solo esa) |
| Cerrar sesión en la raíz (`handleLogoutAction`, sin cambios) | La sesión de la raíz (cierra todas las de la cuenta) |
| Pantallas de la tienda | Sin cambios |

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde |
|---|---|---|
| Logueada en la raíz, toca "Iniciar sesión" en la tienda | `start` → `issue` (con sesión) → `complete` → vuelve a la misma página con sesión, sin pedir contraseña (RF-2) | 4.1-4.3 |
| Sin sesión en ningún lado | `start` → `issue` → login de la raíz con `redirect` = `issue` → al terminar, `issue` → `complete` (RF-1, RF-3) | 4.2 paso 6 |
| Cuenta nueva por Google/Facebook | `callback` → términos con `redirect` = `issue` → `issue` → `complete` | `callback/route.ts:234-239`, 4.2 |
| Cuenta con términos viejos | `issue` la manda a `accept-terms?redirect=issue` (regla del panel) | 4.2 paso 7 |
| `getUser()` en `issue` falla por algo que no es "sin sesión" | `complete?error=store_session_unavailable`: vuelve a la tienda con aviso, no al panel | 4.2 paso 6 |
| Cuenta anonimizada con el usuario de Auth todavía vivo | `complete?error=store_session_failed`, sin sesión | 4.2 paso 7 |
| Registro con email y confirmación en **otro** navegador | El otro navegador no tiene la cookie `state`: `complete` quema el token y avisa `failed`. En el navegador original, tocar "Iniciar sesión" ya encuentra la sesión de la raíz si se confirmó ahí; si no, pide login | 4.3 paso 8 |
| La confirmación tarda más de 30 min | La cookie `state` venció: se quema y aviso `failed`; reintentar funciona | 4.0.4, 4.3 paso 8 |
| Reclamo de pedidos al loguearse | El reclamo vuelve a `issue?…&claimed=N`; `issue` lo agrega a `next` con `withQueryParam` | 4.2 paso 11 |
| Recargar o volver atrás a `complete` después del éxito | Sin cookie `state`: quema (inofensiva, el token ya se usó) y, como la tienda tiene la sesión de ese `uid`, va a `next` sin aviso | 4.3 paso 8 |
| El mismo código abierto en otro navegador | Sin `state`: se quema y aviso `failed` | 4.3 paso 8 |
| Intercambio de `state` (la víctima ya tiene sesión en la tienda) | El `state` no coincide: se quema; la víctima sigue con su sesión | 4.3 paso 8 |
| Código vencido (más de 60 s) | Se quema y aviso `expired` | 4.3 paso 9 |
| Código con el host cambiado (otra tienda u otro dominio) | `payload.h` no coincide: se quema; aviso `failed` en esa tienda (o 404 si no existe); portada de la raíz si el host no es una tienda | 4.3 paso 6 |
| `host` de `issue` adulterado (`evil.com`, tienda inexistente, cerrada u oculta) | Nunca se redirige ahí: va a la portada de la raíz | 4.2 pasos 3-4 |
| `next` adulterado (`//evil.com`, `https://evil.com`, `/\evil`) | Se reemplaza por `/{locale}` | 4.0.5 |
| Parámetros inválidos (`locale=fr`, `sh` mal formado, sin `code`) | `start`: inicio de la tienda en el idioma por defecto con `failed`. `issue`: portada de la raíz. `complete`: `failed` | 4.1 paso 2, 4.2 paso 2, 4.3 paso 1 |
| Ataque "iniciar sesión a la víctima en la cuenta del atacante" | El código del atacante está atado a su `state`; la víctima no tiene esa cookie: se quema y falla | 4.3 paso 8 |
| Otra tienda planta una cookie `state` (cookie tossing) | `__Host-` lo impide en producción | 4.0.1 |
| Dos pestañas inician el traspaso a la vez en la misma tienda | La segunda pisa la cookie `state`: la primera falla con aviso (su token se quema) y **no borra la cookie de la segunda**, que funciona. Tampoco la borra un `error` de `issue` de la primera (por ejemplo un 429): el paso 2 no borra | 4.0.4, 4.3 paso 8 |
| Dos traspasos casi simultáneos de la misma persona (dos tiendas) | Medido (P-C): el segundo `generateLink` invalida el primero. Gana el último; el primero recibe `expired` y reintentar funciona. Limitación conocida | 4.2 (tabla), A4 |
| Supabase pide esperar entre enlaces (429) | Aviso `wait`: "Esperá un minuto…" | 4.2 paso 10 |
| Un traspaso con un enlace de restablecer contraseña pendiente | Medido (P-E): el traspaso invalida el enlace pendiente ("El enlace de restablecimiento expiró"); hay que pedir otro. Baja probabilidad; se documenta | Riesgo A4 |
| La tienda ya tiene sesión de otra persona | Se cierra (local) antes de abrir la nueva; si el canje falla, la tienda queda sin sesión | 4.3 paso 11b |
| Falta `AUTH_HANDOFF_SECRET` | `start` usa el enlace de hoy (login en la raíz, vuelve como invitada); `issue`/`complete` avisan `unavailable`. El login de la raíz no cambia | 4.1 paso 7 |
| Supabase no responde | Aviso `unavailable` o `expired`; nunca una sesión a medias (las cookies solo se escriben si `verifyOtp` devuelve sesión) | 4.2 paso 10, 4.3 paso 12 |
| La tabla de límites no responde | El guardia deja pasar y loguea | 4.0.6, T14 |
| Tienda cerrada (`deletedAt`) u oculta (`storefrontEnabled` en `false`) | Se trata como inexistente en los tres pasos (la tienda pública la muestra como 404) | 4.0.9, T7 |
| Vista previa de Vercel (`x---rama.vercel.app`) u otro dominio | No tiene forma de tienda: el enlace sigue siendo el de hoy; si alguien abre `start` a mano, también el de hoy | 4.0.2, 4.1 paso 1, 5 |
| `request.url` no trae el host pedido (siempre en `bun dev`: `localhost:3000` aunque se pida `test.localhost:3000`) | Se ignora: las rutas leen `x-forwarded-host ?? host`. El log `host mismatch` solo lo deja a la vista | 4.0.8 |
| En Vercel, las cabeceras de host no traen el de la tienda (A5) | El host no tiene forma de tienda: `start` usa el enlace de hoy, `complete` quema y va a la raíz; el log lo muestra | 4.0.8 |
| Cerrar sesión en la tienda | Solo esa tienda (`local`, `handleStoreLogoutAction`); la raíz y las otras tiendas siguen | 4.4 |
| Cerrar sesión en la raíz | Todo (`global`, como hoy): las tiendas y los otros dispositivos quedan sin sesión. Una tienda lo nota al instante donde consulta `getUser()` (encabezado, checkout, compra); donde solo valida el JWT, al vencer el token de acceso (por defecto una hora) | 4.4, T15 |
| Cerrar sesión en el menú de la tienda en modo ruta | Cierra la raíz en ese navegador (cookie compartida), sin revocar otros dispositivos | 4.4 |
| `start` corre en el host de la app (`localhost:3000/auth/store-session/start`) | `location` relativo: la ruta lo resuelve con `new URL(location, NEXT_PUBLIC_APP_URL)`; sin 500 | 4.0 |
| Pedir "Olvidé mi contraseña" justo después de un traspaso | P-F **no medida**: puede salir un error de espera de Supabase; riesgo bajo, solo se documenta | Riesgo A4 |
| Alguien quiere cortar las otras sesiones desde una tienda | No hay botón (queda para el futuro); sale cerrando sesión en el panel (global) o cambiando la contraseña (prueba 6, paso opcional; propuesta 4.5) | 4.4, 4.5 |
| Usuaria con borrado de cuenta pendiente | Puede obtener sesión en la tienda como hoy en modo ruta | 4.2 paso 7 |
| `issue` forzado desde otro sitio (navegación de primer nivel con cookies `Lax`) | **Riesgo aceptado.** No hay robo de sesión (el código termina quemado en el navegador de la víctima). Puede gastar el cupo de 30 traspasos por hora de la víctima y, medido en P-E, invalidar un enlace de restablecer pendiente. No se puede exigir `Sec-Fetch-Site: same-site` porque la cadena de Google o Facebook es entre sitios | 4.2 |
| XSS en una tienda | **Condición:** con la opción B cada tienda tiene una sesión completa en cookies `sb-*` con `httpOnly: false` (valor por defecto de `@supabase/ssr`), así que un XSS en una tienda robaría sesiones de cuenta. Hoy no hay `dangerouslySetInnerHTML` en `features/storefront` ni en `app/[locale]/s/`. La tienda pública **no debe pintar HTML de los dueños**; cualquier cambio que lo haga pasa por revisión de seguridad. `StorefrontAuthLink` tiene que seguir siendo un `<a>` (no un `Link` de Next) para que nada precargue `start` | §6 |
| Sin conexión | No aplica: son redirecciones del servidor; sin red, el navegador muestra su error y no queda nada a medias | — |

## 9. Tests

Todos unitarios (`bun run test <filtro>`), sin base: la base y Supabase se mockean. Ninguno es `*.dbtest.ts` ni `*.integration.test.ts`.
Carpeta: `__tests__/features/auth/store-session/`, `__tests__/features/stores/` y `__tests__/features/storefront/`.

- **Etapa 1:** `store-session-host.test.ts` (todos los casos aceptados y rechazados de 4.0.2, en local y en producción, y que `host` sale normalizado); `store-session-code.test.ts` (ida y vuelta; un byte cambiado en IV, cifrado o tag → `bad_signature`; otro secreto → `bad_signature`; vencido → abre con `expired: true`; basura → `malformed`; sin secreto o con secreto corto → `getStoreSessionKeys()` es `null`; el código no contiene el `hashed_token` en claro); `store-session-next.test.ts`; `store-session-request.test.ts` (con `x-forwarded-host`, solo `host`, lista en `x-forwarded-host`, mayúsculas, protocolo local/https y `request.url` distinto de la cabecera); `get-origin-from-headers.test.ts`; `store-session-schema.test.ts` (incluido `locale=fr` y `sh` mal formado como inválidos); `__tests__/features/stores/is-storefront-public.test.ts`.
- **Etapa 2a:** `start-store-session.service.test.ts`, `issue-store-session.service.test.ts`, `complete-store-session.service.test.ts` con `@/lib/supabase/server`, `@/features/core`, `findStoreBySubdomainData`, `getUserBySupabaseId`, `getLegalContentService` y `hitPublicRateLimitData` mockeados (patrón de `__tests__/features/auth/password-reset-confirm-route.test.ts`): cada fila de la tabla 8 que cae en el servidor; cada fila de la tabla de 4.3, con la columna "Quema" verificada (se llama o no `burnStoreSessionTokenData`); que `verifyOtp` no se llame si falla el `state`, el host, la visibilidad, el vencimiento o la firma; que nunca se redirija a un host distinto del de la tienda o la raíz; que `clearStateCookie` sea `true` solo en los pasos 9 y 11 a 14 y `false` en los pasos 1 a 4, 6, 7 y 8 (con un `error` de `issue` o con una cookie que no coincide, no se borra: dos traspasos cruzados no se pisan; caso de las dos pestañas con 429); que ningún camino devuelva 400. `guard-store-session-rate.service.test.ts` (sin IP no cuenta; pasado el límite → `limited`; la base falla → `ok`).
- **Etapa 2b:** tests de las tres rutas (`GET` con `Request`) para ver cabeceras (`Location`, `Set-Cookie`, `Cache-Control`, `Referrer-Policy`) y el log `host mismatch`; **`start` en el host de la app** (`http://localhost:3000/auth/store-session/start?...`) devuelve una redirección con `Location` **absoluto** y no lanza (hallazgo 2 de la revisión 2); **comportamiento de tienda con `request.url` en `http://localhost:3000/...` y cabecera `Host: test.localhost:3000`** (`start` redirige a la raíz con el host de la tienda y no cae en el enlace de hoy; `complete` no quema por `host_mismatch`); **caso de producción** con `x-forwarded-host: test.lanzate.app` y `x-forwarded-proto: https` y un `request.url` de otro host (host y protocolo salen de las cabeceras; las redirecciones son `https://test.lanzate.app/...` y nunca usan `request.url`). `proxy-matcher.test.ts`: la expresión del `matcher` excluye `/auth/store-session/start` y sigue incluyendo `/es/login` y `/auth/otra-cosa`.
- **Etapa 3:** `storefront-auth-url.test.ts` actualizado; `storefront-session-notice.test.tsx` (con `__tests__/helpers/render-with-intl.tsx`: muestra el aviso de cada uno de los cuatro valores, ignora valores desconocidos, limpia el parámetro); `logout-scope.test.ts` (con `@/lib/supabase/server`, `getAuthUser` y `getUserBySupabaseId` mockeados): `handleStoreLogoutAction()` llama `signOut({ scope: 'local' })`; `handleLogoutAction()` llama `signOut()` **sin opciones** (sigue global: el test deja escrito que el panel no cambia); las dos registran `USER_LOGOUT` y devuelven error si `signOut` falla; `storefront-account-menu` y `storefront-mobile-menu` llaman la acción de la tienda (con `render-with-intl` y la acción mockeada).
- **Siguen pasando:** `__tests__/features/auth/resolve-auth-redirect.test.ts`, `login-flow.test.ts`, `password-reset-confirm-route.test.ts`, `__tests__/features/storefront/storefront-order-action-session.test.ts`, `buyer-orders-action-session.test.ts`, `checkout-session-outcome.test.ts`, `features/auth/__tests__/claim-*.test.ts`. `__tests__/features/auth/actions.dbtest.ts:129-146` (cierre de sesión) solo mira la forma de la respuesta: no cambia (`handleLogoutAction` queda intacta), y no se corre contra la base real. **Ojo con los filtros:** `bun run test storefront` agarra `*.integration.test.ts` (`buyer-data-exposure`, `storefront-availability`, `storefront-mp-*`, `storefront-payment-methods`); correr los archivos uno por uno con `bun test <archivo>` (`feature-pipeline.md` §4).

## 10. Decisiones técnicas

- ✅ **T1. Sesión nueva con `admin.generateLink({ type: 'magiclink' })` + `verifyOtp({ token_hash })` en el servidor de la tienda.** Es la única vía de la librería que crea una sesión **nueva** para una persona sin su contraseña y sin copiar tokens (los tipos lo confirman: `GenerateLinkProperties.hashed_token` en `node_modules/@supabase/auth-js/dist/module/lib/types.d.ts:729-748`; `VerifyTokenHashParams` acepta `'magiclink'` en `:629-636`). El repo ya canjea un `token_hash` en el servidor (`app/auth/confirm/route.ts:33`). Copiar tokens de la raíz queda descartado por los requisitos (rotación y detección de reuso). Confirmado con P-A el 2026-11-27 (`magiclink` anda; 10.1, A2).
- ✅ **T2. El token se genera en `issue` y viaja cifrado**, en lugar de generarlo en `complete` a partir de un `uid` firmado. Así el uso único lo garantiza Supabase (el token se consume o se quema) y no depende solo de borrar una cookie; generarlo en `complete` dejaría reusar un código robado durante sus 60 s.
- ✅ **T3. AES-256-GCM con clave derivada por HKDF (sal vacía)** en vez de HMAC solo: el código lleva una credencial y no puede quedar legible. Formato versionado (`v1.`) para poder rotar (procedimiento en 4.0.3).
- ✅ **T4. `state` en cookie `__Host-` con solo su hash en la URL**, y quema del token en todo camino de `complete` donde el código abre y no se canjea (regla de oro de 4.3).
- ✅ **T5. Rutas de servidor sin idioma (`/auth/store-session/*`)**, como `/auth/callback` y `/auth/confirm`, con el idioma en `?locale=` validado contra `routing.locales`. Se excluyen del `matcher` del proxy. Ponerlas bajo `[locale]` obligaría a pasar por next-intl y por la reescritura del subdominio.
- ✅ **T6. Una falla vuelve al inicio de la tienda**, no a la página de origen: las páginas que exigen sesión (Mis pedidos, Perfil) mandarían de nuevo a `start` y se armaría un bucle. El carrito vive en el navegador, no se pierde.
- ✅ **T7. Tiendas cerradas u ocultas: se tratan como inexistentes**, con la misma regla que la tienda pública (`isStorefrontPublic`, extraída de `getStorePublicDataService`). No tiene sentido abrir una sesión en un host que solo muestra un 404.
- ✅ **T8. Sin `AUTH_HANDOFF_SECRET`, o desde un host sin forma de tienda, se usa el enlace de hoy** en vez de bloquear o responder 400: no empeora nada respecto de hoy y el login de la raíz no se toca. Ningún paso responde 400.
- ✅ **T9. No se cambia la redirección de `/login` a `/dashboard` del proxy** (`proxy.ts:81-85`). Con `issue`, quien ya tiene sesión nunca pasa por `/login`; cambiarla tocaría el flujo de la raíz (RF-7).
- ✅ **T10. Sin registro de actividad** por traspaso: no es un inicio de sesión nuevo (la persona ya estaba logueada en la raíz) y llenaría el historial. Se loguea en la consola del servidor, sin datos sensibles.
- ✅ **T11. Sin tabla nueva.** No hace falta (sección 3). Prisma queda congelado.
- ✅ **T12. Sin cambios en la duración de las sesiones de las tiendas:** usan la configuración del proyecto de Supabase, igual que la raíz.
- ✅ **T13. Límites:** reusar `public_rate_limits` (sin migrar): por IP en `start`, por cuenta (`sha256(user.id)`) en `issue`. `complete` no limita (redundante, revisión 2 hallazgo 3). BotID no aplica a navegaciones `GET`. Sin frecuencia mínima propia entre traspasos (4.2, tabla).
- ✅ **T14. Si la tabla de límites falla, el guardia deja pasar y loguea.** Decisión propia, distinta de `guardStorefrontMpActionService` (que deja fallar): acá lo que autoriza es la sesión y el `state`, y bloquear el login de todas las tiendas por una falla de los contadores sería peor que perder el límite un rato.
- ✅ **T15. Cerrar sesión en la tienda cierra solo esa tienda; cerrar en la raíz cierra todo.** Decisión del usuario (requisitos §3, actualizada el 2026-11-26; reemplaza la de "cada sitio la suya"). Se aplica con una acción nueva `handleStoreLogoutAction` (`scope: 'local'`, sin parámetros) usada solo por los dos menús de la tienda; `handleLogoutAction` queda intacta (global, valor por defecto de la librería) y el panel no cambia (4.4). Va en la etapa 3, junto con el traspaso. Los cierres por borrado de cuenta siguen globales.
- ✅ **T17. Sin parámetro de alcance en el cierre de sesión:** dos acciones sin entrada en lugar de una con `scope` (nada que validar, los llamadores del panel no se tocan). Costo: unas diez líneas repetidas (4.4).
- ✅ **T18 (decidido el 2026-11-26 por Arturo: medirlo primero, opción a).** Cambiar la contraseña cierra las demás sesiones (`signOut({ scope: 'others' })` en `handle-change-password.action.ts`).** Propuesta 💡 fuera de esta etapa (4.5). Opciones: (a) no hacerlo ahora y medir en la prueba 6 si GoTrue ya lo hace; (b) sumarlo como una etapa 4 chica (0,25 día) después de mergear la 3; (c) incluirlo en la etapa 3. Recomendación: (a) ahora y decidir (b) con el resultado de la prueba. Pregunta para el usuario.
- ✅ **T16. `issue` reusa `needsTermsAcceptance` de `features/legal/utils/`** (la regla del panel, con la versión publicada), no la regla laxa de `callback`. No se crea otra función con el mismo nombre.

### 10.1 Riesgos abiertos (no se pueden confirmar leyendo el código ni los tipos)

Las pruebas P-A a P-F se hacen **al inicio de la etapa 2a**, antes de escribir los servicios, con la ruta temporal
`app/api/dev/store-session-probe/route.ts` (detalle en `tasks.md`). El resultado se anota acá.

- **A1. Límites de Supabase sobre `/verify` y `/admin/generate_link`.** Cada traspaso hace un `POST /verify` desde los servidores de Vercel (y cada quema, otro). Supabase limita las "verificaciones de token" **por IP**, con un valor por defecto bajo; si cuenta la IP de Vercel, todos los compradores comparten el cupo con `/auth/confirm`, y alguien con varias cuentas podría gastarlo a propósito (hasta 30 traspasos por hora por cuenta). **Condición para mergear la etapa 3 a `main`:** anotar acá el valor de "Auth → Rate limits → Token verifications" del panel de Supabase y decidir con Horacio si se sube. Valor anotado: _pendiente_.
- **A2. Que `verifyOtp` acepte el `hashed_token` de `generateLink` y que lo consuma (uso único).** Pruebas **P-A** (acepta con `type: 'magiclink'`; si no, con `type: 'email'`) y **P-B** (el segundo canje del mismo hash falla). Qué hacer:
  - P-A falla con los dos tipos → **se detiene la etapa 2a** (`BLOQUEADO`): el diseño necesita otra vía y se replantea con Horacio. La beta sale sin este trabajo.
  - P-A anda solo con `'email'` → se usa `'email'` en `complete` y en la quema, y se anota.
  - P-B: el segundo canje **anda** → el token no es de un solo uso. El flujo sigue sin permitir reusar un código (está atado a un `state` que `complete` borra, y vence en 60 s), pero cae la justificación de T2. Se sigue implementando y pasa a ser **condición para mergear**: revisarlo con Horacio y anotar la decisión (requisito de seguridad 4 admite "reuso acotado a una ventana corta y justificada").
  **Resultado (2026-11-27, P-A y P-B, medido con la cuenta de Arturo en el proyecto real):** `verifyOtp` acepta el `hashed_token` con `type: 'magiclink'` (`magiclinkOk: true`; no hace falta `'email'`) y el segundo canje del mismo hash falla (`secondRedeemOk: false`): el token es de un solo uso. Se usa `'magiclink'` en `complete` y en la quema (`STORE_SESSION_OTP_TYPE`). No hay condición adicional para mergear por A2.
- **A3. Que `generateLink` no mande mail.** Lo dice la documentación de los tipos; se confirma en P-A (no tiene que llegar ningún mail de "enlace mágico") y en la prueba manual 9. **Resultado (2026-11-27, P-A):** no llegó ningún mail de "enlace mágico" a la casilla. Confirmado; se vuelve a mirar en la prueba manual 9.
- **A4. Cómo conviven varios enlaces de la misma persona.** **P-C** (dos `generateLink` seguidos: ¿el primer hash sigue sirviendo? Solo vale si el estado del **segundo** `generateLink` fue 200: si fue 429, el segundo token no existió y "el primero sigue válido" no dice nada; `step=c` devuelve los dos datos), **P-D** (¿Supabase rechaza el segundo dentro de 60 s con 429?), **P-E** (un enlace de restablecer contraseña pendiente, ¿sigue sirviendo después de un `generateLink`?) y **P-F** (el caso inverso: pedir "Olvidé mi contraseña" justo después de un traspaso, ¿aparece un error de espera? Solo se documenta en 4.2 y §8, sin cambios de código). El diseño es seguro con cualquier resultado (tabla de 4.2); el resultado solo cambia el texto de 4.2, la fila correspondiente de §8 y, si P-E da que se invalida, una nota en RF-7 de que un traspaso puede invalidar un enlace de restablecer pendiente (impacto bajo: pedir otro). **Resultado (2026-11-27, medido por el coordinador en Chrome con la sesión de Arturo, proyecto real):**
  - **P-C:** `secondGenerateStatus` 200 y `firstStillValid` false: el segundo `generateLink` de la misma cuenta invalida el primer token. Dos traspasos simultáneos de la misma persona se pisan; el perdedor cae en `expired` y reintenta. **Limitación conocida y condición para Horacio** (§11).
  - **P-D:** `secondStatus` 200: dos `generateLink` seguidos no dan 429. El manejo del 429 con `wait` se mantiene por si Supabase lo responde en otras condiciones.
  - **P-E:** después de un `generateLink`, el enlace de recuperación de contraseña pendiente mostró "El enlace de restablecimiento expiró" (se repitió con un solo mail; sin `generateLink` de por medio, el mismo tipo de enlace abre "Crear nueva contraseña"). **Un traspaso invalida el enlace de restablecer pendiente de esa cuenta.** Impacto bajo: alguien pide recuperar la contraseña y, antes de abrir el mail, inicia sesión en una tienda. Pide otro enlace. Nota para RF-7 y condición para Horacio (§11).
  - **P-F:** no medida (solo se documenta; riesgo bajo).
- **A5. Que `x-forwarded-host` / `host` traigan el host de la tienda en Vercel.** `getRequestOrigin` ya los lee para los enlaces de la tienda, pero ninguna ruta de servidor los usa hoy para decidir. (`request.url` no se usa: en Next 16 no trae el host pedido, ver 4.0 y 4.0.8.) Si sale mal, todo cae en la salida segura (4.0.8) y el log `host mismatch` lo muestra en la primera prueba de producción. No bloquea mergear.
- **A6. Cookies en `*.localhost` fuera de Chrome.** La prueba local se hace en Chrome (otros navegadores pueden tratar `test.localhost` distinto).
- **A7. Sesiones acumuladas:** una por tienda y por navegador en `auth.sessions`. Supabase no las borra solas sin el plan Pro (límite de tiempo de sesión). Sin impacto funcional; revisar en un mes cuántas filas por usuario hay.
- **A8. Cookies viejas con `Domain=.lanzate.app` (encontrado en la revisión de código de la etapa 3, 2026-11-27).** Explica la observación de las auditorías de noviembre ("cookies `sb-…` con `Domain lanzate.app` en los dos hosts"). Entre el 12 y el 29 de diciembre de 2025, el middleware de entonces (`features/middleware/utils/supabase.ts`, commits `fc96de229` y `eb7985a0e`, borrado en `5779137cd`) escribía las cookies de Supabase con `domain: '.lanzate.app'`. El código actual no pone `Domain` en ningún lado (`lib/supabase/*`, `proxy.ts`, `next.config`, `vercel.json` y los valores por defecto de `@supabase/ssr`: `path`, `sameSite`, `httpOnly`, `maxAge`). Pero esas cookies duran 400 días y nadie las borra, porque el código actual escribe y borra solo cookies sin `Domain`. Un navegador que inició sesión en esas fechas las sigue mandando a la raíz y a todas las tiendas. **El diseño B no cambia.** Efectos en esos navegadores:
  - una tienda sin sesión propia lee la sesión vieja;
  - Next se queda con la última cookie repetida, que es la propia porque es más nueva;
  - si la sesión propia y la vieja tienen distinta cantidad de trozos (`.0`, `.1`, `.2`), `combineChunks` de `@supabase/ssr` puede pegar trozos de las dos, y la sesión aparece como cerrada.

  Lo más probable es que solo afecte a los navegadores del equipo. **Antes de la prueba en producción hay que borrar las cookies `sb-…` de dominio `.lanzate.app`** (ver "Pruebas a mano").

## 11. Coordinación con la hoja de ruta

Referencia: `agent-os/audits/launch-roadmap-2026-11.md`.

**Ítems relacionados**
- **R-19** (auditorías de cierre, "creación de orden online"): resuelve que la compradora con cuenta compre como invitada en una tienda por subdominio y que el pedido no quede en su cuenta.
- **R-01** (variables de entorno en Vercel): se suma `AUTH_HANDOFF_SECRET` a la lista. Regla 4 de la sección 3.
- **R-15** (Link de pago en la tienda, Horacio): no comparte archivos, pero los dos tocan la tienda pública; avisar para no pisarse en `layout.tsx` de la tienda.
- **R-14** (eliminar cuenta): no se toca. Los cierres del borrado de cuenta (`danger-zone-container.tsx:65`, `AccountRemovedHandler.tsx:38`) siguen globales, así que revocan también las sesiones de las tiendas. `issue` además rechaza cuentas anonimizadas.

**Archivos de zonas ajenas que se modifican (avisarle a Horacio antes)**

| Zona | Archivos |
|---|---|
| Autenticación | **`handle-logout.action.ts` NO se modifica** (el cierre del panel sigue global); nuevo `features/auth/actions/handle-store-logout.action.ts` (`scope: 'local'`) y una línea en `features/auth/actions/index.ts`; archivos nuevos en `features/auth/{constants,types,schemas,utils,data,services}/` (lista en 5) |
| Rutas de autenticación | Nuevas: `app/auth/store-session/{start,issue,complete}/route.ts`. Temporal, no se commitea ni se mergea: `app/api/dev/store-session-probe/route.ts` |
| Proxy | `proxy.ts` (solo el `matcher` y su comentario) |
| Tiendas | `features/stores/services/get-store-public-data.service.ts` (usa la regla extraída, sin cambio de comportamiento); nuevo `features/stores/utils/is-storefront-public.ts` |
| Legales | Se **usa** sin cambios `features/legal/utils/needs-terms-acceptance.ts` y `getLegalContentService` |
| Supabase | `lib/supabase/*` **no** se modifica; se usa `supabaseAdmin` (clave de servicio) para `generateLink` y `admin.signOut`, contra el proyecto real también en las pruebas P-A a P-F (con la cuenta propia de Arturo) |
| Variables de entorno | `.env.example`; `AUTH_HANDOFF_SECRET` en local y en Vercel (producción y vista previa) |
| Tienda pública (zona de Horacio, autorizada por este trabajo) | `features/storefront/utils/storefront-auth-url.ts`, `features/storefront/types/storefront.types.ts` (comentario), `storefront-account-menu.tsx` y `storefront-mobile-menu.tsx` (usan la acción de cierre de la tienda), nuevo `storefront-session-notice.tsx`; `app/[locale]/s/[subdomain]/layout.tsx`, `my-orders/page.tsx`, `profile/page.tsx` |
| Compartido | `messages/es.json`, `messages/en.json`; tabla `public_rate_limits` (solo `scope` nuevos) |

**Fechas.** La beta cerrada es el **~30/11** (hoy es jueves 26/11). La estimación (`tasks.md`) es de **3 a 4 días** de trabajo
más la revisión de seguridad de Horacio. Con eso, lo más probable es que **no entre en la beta**, y eso está bien:
- **La beta puede salir sin este trabajo.** Sin él, en la tienda por subdominio la compradora compra como invitada, como hoy, y puede reclamar esos pedidos después desde su cuenta (el flujo de reclamo por email ya existe). Nada de este trabajo llega a `main` hasta que se mergee.
- **Qué tiene que ir junto:** las etapas 1, 2a y 2b se pueden mergear solas (no cambian nada visible; sin `AUTH_HANDOFF_SECRET` las rutas quedan inertes), pero no aportan nada sin la 3. **La etapa 3 va completa**: conectar la tienda y el cierre de sesión `local` de la tienda salen juntos, para que no haya una versión que contradiga la decisión de §3. Si se quiere la mejora en la beta, el mínimo es 1 + 2a + 2b + 3.
- **Medido en la etapa 2a (para que Horacio decida):** (1) un traspaso invalida el enlace de restablecer contraseña pendiente de la cuenta (P-E); (2) dos traspasos simultáneos de la misma persona se pisan y el perdedor reintenta (P-C); (3) P-F no se midió. Los tres son de baja probabilidad y no afectan la seguridad (A4).
- **Condiciones para mergear la etapa 3 a `main`:** `AUTH_HANDOFF_SECRET` cargado en Vercel; el valor de A1 anotado y revisado con Horacio; el resultado de A2 anotado (y, si P-B dio que el token se puede reusar, la decisión de Horacio); la revisión de seguridad de Horacio, que incluye confirmar que la API de datos y el Storage de Supabase no dan acceso útil con el rol `authenticated` (4.4, cookies de tienda en una computadora compartida); y **`app/api/dev/` no existe y `git log --oneline -- app/api/dev/store-session-probe` sale vacío** (la ruta de pruebas nunca entró al historial).

## 12. Fuera de alcance

- Cookie compartida con dominio (opción A).
- Traspaso automático al visitar una tienda (solo al tocar "Iniciar sesión" o al entrar a una página de la tienda que exige sesión).
- "Cerrar sesión en todos los dispositivos" desde una tienda (botón futuro de §3).
- Que cambiar la contraseña cierre las demás sesiones (propuesta 4.5, T18), salvo decisión del usuario.
- Dominios propios por tienda (el diseño no los impide: `parseStoreHost` es el único lugar que habría que ampliar, con una búsqueda por dominio).
- Vistas previas de Vercel (siguen con el enlace de hoy).
- Cambiar la redirección `/login` → `/dashboard` del proxy y usar `needsTermsAcceptance` en `/auth/callback`.
- Frecuencia mínima propia entre traspasos (4.2).
- Traducir el `aria-label` de `storefront-header.tsx:181`.
- Mail o notificaciones.

## Pruebas a mano

**Preparación local:** `AUTH_HANDOFF_SECRET` en `.env` (por ejemplo `openssl rand -hex 32`), reiniciar `bun dev`, usar **Chrome**, tienda `test`
(visible). Para ver los pasos, DevTools → Network con "Preserve log".

1. **Sin sesión:** en una ventana de incógnito, abrir `http://test.localhost:3000/es/s/test`, tocar el avatar. Se ve el paso por `test.localhost:3000/auth/store-session/start`, luego `localhost:3000/es/login?redirect=...issue...`. Iniciar sesión con email: termina en `http://test.localhost:3000/es/s/test` con el menú de cuenta.
2. **Con sesión en la raíz:** iniciar sesión en `http://localhost:3000/es/login`. Abrir `http://test.localhost:3000/es/s/test` (aparece como invitada), tocar el avatar: vuelve **sin pedir contraseña** y con el menú. En Network: `start` → `issue` → `complete` → la tienda.
3. **Compra:** con la sesión de la tienda, hacer una compra; el checkout aparece precargado y el pedido figura en "Mis pedidos" de la tienda y en `localhost:3000/es/profile/my-orders`.
4. **Mis pedidos sin sesión de tienda:** cerrar sesión en la tienda y abrir `http://test.localhost:3000/es/s/test/my-orders` con la raíz logueada: vuelve a Mis pedidos con sesión.
4b. **Cerrar sesión en la raíz cierra todo** (requisitos §7, punto 4b): con sesión en `localhost:3000` y en `test.localhost:3000` (por el traspaso), cerrar sesión en el panel (menú de avatar o botón del dashboard). Recargar `http://test.localhost:3000/es/s/test`: aparece **como invitada** (el encabezado consulta a Supabase con `getUser()`). Abrir el checkout de la tienda: sin datos precargados. Tocar "Iniciar sesión" en la tienda: pide login en la raíz (ya no hay sesión en ningún lado).
5. **Cerrar sesión en la tienda:** con sesión en la raíz y en la tienda, cerrar sesión en el menú de la tienda (escritorio y móvil): queda invitada en la tienda; `http://localhost:3000/es/dashboard` **sigue abierto**. Repetir con una segunda tienda traspasada: la otra tienda sigue con sesión.
6. **Otros dispositivos:** iniciar sesión en la raíz en otro navegador (o perfil de Chrome) y traspasar a la tienda. En el primero, cerrar sesión **en la tienda**: el segundo sigue abierto (local). Después cerrar sesión **en el panel** del primero: el segundo, al recargar la tienda, queda invitado (global). *Paso opcional (4.4, 4.5):* con sesión en la tienda en dos navegadores, cambiar la contraseña en la raíz desde uno, recargar la tienda en el otro y anotar si su sesión se cerró (si no se cerró, avisar a Horacio y subir la prioridad de T18 y del botón "Cerrar sesión en todos los dispositivos").
7. **Google y Facebook:** repetir 1 con cada uno (con una cuenta ya existente y, si se puede, con una nueva que pase por términos).
8. **Fallas:**
   - *Otro navegador:* después de 2, copiar de Network la dirección de `complete` y abrirla en otra ventana de incógnito: aviso "No pudimos iniciar tu sesión…", sin sesión.
   - *Recargar después del éxito:* en la pestaña de 2, volver atrás hasta `complete` o abrir de nuevo esa dirección: queda en la tienda con sesión y **sin** aviso.
   - *Código ya usado, tienda como invitada* (se midió el 2026-11-27): la cookie de estado se borró al canjear, así que da el aviso de falla («No pudimos iniciar tu sesión…»), sin sesión; el aviso «venció» solo sale con la cookie de estado viva.
   - *Vencido:* DevTools → Network request blocking con `*auth/store-session/complete*`; tocar el avatar; copiar la dirección bloqueada; esperar 70 s; quitar el bloqueo y abrirla en la misma pestaña: aviso "El enlace… venció…".
   - *Host cambiado:* con la misma técnica, cambiar `test.localhost` por otra tienda visible (`otra.localhost:3000`): aviso de falla en esa tienda y sin sesión. Con `noexiste.localhost:3000`: la página 404 de la tienda, sin sesión. En los dos casos, abrir después la dirección original (con `test.localhost`) en la pestaña de origen: aviso "venció o ya se usó" (el token quedó quemado).
   - *Tienda oculta:* con una tienda que tenga la tienda pública desactivada, abrir `http://{esa}.localhost:3000/auth/store-session/start?next=/es&locale=es`: termina en la 404 de la tienda, sin pasar por la raíz.
   - *`next` hacia afuera:* abrir `http://test.localhost:3000/auth/store-session/start?next=//evil.com&locale=es`: termina en la tienda, nunca en `evil.com`.
   - *Parámetros raros:* `http://test.localhost:3000/auth/store-session/start?next=/es&locale=fr`: inicio de la tienda en español con el aviso de falla.
   - *Sin secreto:* quitar `AUTH_HANDOFF_SECRET`, reiniciar y tocar el avatar: va al login de la raíz como hoy; el login de la raíz anda.
9. **Correo:** confirmar que durante 1 a 8 no llegó ningún mail de "enlace mágico" (riesgo A3).
10. **Modo ruta:** `http://localhost:3000/es/s/test` sigue igual que hoy (login relativo, misma sesión que la raíz).

**En producción** (con la rama en `main` y `AUTH_HANDOFF_SECRET` en Vercel). **Antes de empezar** (riesgo A8): en DevTools → Application → Cookies, borrar en `https://lanzate.app` y en `https://test.lanzate.app` toda cookie `sb-…` cuyo Domain sea `.lanzate.app` (con punto), o usar un perfil de Chrome nuevo. Las cookies que deja el código actual no llevan punto en el Domain. Después, repetir 1, 2, 3, 5 y 6 con `lanzate.app` y `test.lanzate.app`, y
el caso "otro navegador" de 8. Confirmar en Network que la cookie de estado se llama `__Host-lz-store-session-state` y que las cookies
`sb-…` de `test.lanzate.app` no tienen `Domain`. Revisar en los logs de Vercel que no aparezca `[store-session] host mismatch` (riesgo A5; en local el log aparece siempre y no es un error).

## Cambios por revisión 1 (respuesta a la revisión 1)

Una línea por hallazgo de `reviews/plan-review-1.md`. Todos se verificaron contra el código antes de aplicarlos.

| # | Gravedad | Resultado | Qué se hizo y dónde |
|---|---|---|---|
| 1 | importante | Aplicado | P1 resuelta por el usuario con (a): `handleLogoutAction` pasa a `scope: 'local'` en la tienda y en la raíz, sin parámetro (4.4, T15). La antigua etapa 4 se fusionó con la etapa 3. Actualizados 2, 2.1, §7, §8, §11, pruebas a mano (nueva 6) y `tasks.md` |
| 2 | importante | Aplicado | Confirmado en `get-store-public-data.service.ts:27`. Regla extraída a `isStorefrontPublic` (4.0.9) y usada por el servicio público y por `start`, `issue` y `complete`. Corregidas la tabla de 2 (filas de tienda), §8 y T7 |
| 3 | importante | Aplicado | Tabla de pasos de `complete` reescrita (4.3) con la "regla de oro": desde que el código abre, el token se canjea o se quema en la misma petición. Se quema también con host distinto, tienda no visible, código vencido (ahora abre con `expired: true`) y límite pasado. El atajo "misma sesión → `next`" quedó después de la quema. Caminos repasados uno por uno en 4.3 |
| 4 | importante | Aplicado | Se reusa `needsTermsAcceptance` de `features/legal/utils/` con `getLegalContentService('TERMS')` (4.2 paso 7, T16). Sale `features/auth/utils/needs-terms-acceptance.ts` y su test |
| 5 | importante | Aplicado, con una diferencia | Pruebas P-A a P-E al inicio de la etapa 2a, con criterio por resultado (10.1 A2 y A4). El diseño es seguro con cualquier resultado (tabla de 4.2) y se suma el aviso `wait` para el 429. **No** se agrega una frecuencia mínima propia: no suma seguridad y rompería el doble clic y las dos pestañas (razón en 4.2) |
| 6 | importante | Aplicado | (a) Ningún paso responde 400: `start` con host no reconocido usa el enlace de hoy (4.1 paso 1), `issue` fuera de la raíz va a la portada. (b) `buildStorefrontAuthUrl` manda a `start` solo si `parseStoreHost` acepta el host (5). (c) Log `host mismatch` sin datos sensibles (4.0.8) |
| 7 | importante | Aplicado | A1 es condición para mergear la etapa 3: anotar el valor del panel de Supabase y revisarlo con Horacio (10.1, §11, criterio de terminado de la etapa 3) |
| 8 | menor | Aplicado | Referencia corregida a `instrumentation-client.ts:14-25` |
| 9 | menor | Aplicado | Dejar pasar ante una falla de la base es una decisión propia (4.0.6, T14), no continuidad con `guardStorefrontMpActionService` |
| 10 | menor | Aplicado | `issue` limita solo por cuenta (sin límite por IP); la clave es `sha256(user.id)`, sin HMAC (4.0.1, 4.0.6). HKDF queda solo para la clave de cifrado |
| 11 | menor | Aplicado | `redirect(\`/${locale}/s/${subdomain}\`)` en Mis pedidos y Perfil (5) |
| 12 | menor | Aplicado | Lo esperado con `noexiste.localhost` es la 404 de la tienda, con el token quemado (prueba 8) |
| 13 | menor | Aplicado | Frase corregida: los pasos 1 a 11 no tocan la sesión previa; el 11b cierra la de otra persona antes de canjear y, si el canje falla, la tienda queda sin sesión (4.3) |
| 14 | menor | No aplica | Con la opción (a) `handleLogoutAction` no recibe ningún parámetro (siempre `'local'`): no entra nada del navegador que validar |
| 15 | menor | Aplicado | Qué hace cada ruta con un esquema inválido: 4.1 paso 2, 4.2 paso 2, 4.3 paso 1, fila de §8, tests de la etapa 2a y prueba 8 |
| 16 | menor | Aplicado | `issue` distingue "sin sesión" (`isAuthSessionMissingError`) de otros errores de `getUser`, que van a `complete?error=store_session_unavailable` (4.2 paso 6) |
| 17 | menor | Aplicado | `issue` rechaza `dbUser.isAnonymized` con `store_session_failed` (4.2 paso 7) |
| 18 | menor | Aplicado | Condición escrita en §8 (sin HTML de los dueños en la tienda pública; `StorefrontAuthLink` sigue siendo un `<a>`), también en §6 |
| 19 | menor | Aplicado | `claimed` se agrega con `withQueryParam` (4.2 paso 11) |
| 20 | menor | Aplicado | `h` es el host normalizado de `parseStoreHost` y se compara con `parseStoreHost(requestHost).host` (4.0.2, 4.0.3, 4.3 paso 6). Sal de HKDF vacía y procedimiento de rotación en 4.0.3 |
| 21 | menor | Aplicado | La etapa 2 se partió en 2a (pruebas de Supabase primero, después datos y servicios con tests) y 2b (rutas, proxy y pruebas manuales) |
| 22 | menor | Aplicado | Anotado como riesgo aceptado en §8 |

## Cambios por revisión 2 y por la decisión del cierre de sesión

Todo se verificó contra el código antes de aplicarlo (`handle-logout.action.ts`, los cuatro llamadores de `handleLogoutAction`, `GoTrueClient.js:1563-1578`, `types.d.ts:1100` para `scope: 'others'`, `handle-change-password.action.ts:76`).

**A. Decisión del usuario: la tienda cierra la suya, la raíz cierra todo**

| Punto | Resultado | Qué se hizo y dónde |
|---|---|---|
| Acción nueva para la tienda, `handleLogoutAction` intacta | Aplicado | `handleStoreLogoutAction` (`scope: 'local'`, sin parámetros) en `handle-store-logout.action.ts`, usada solo por `storefront-account-menu.tsx` y `storefront-mobile-menu.tsx`. Se descartó el parámetro `scope` y elegir por host (razones en 4.4, T17). Actualizados §1, 2 (fila y 2.1), 4.4, 5 (modificados y nuevos), 7, 8, 9, T15, T17, 11 y las pruebas a mano |
| `handle-logout.action.ts` ya no es zona ajena modificada | Aplicado | §11: no se modifica; sí se agrega un archivo nuevo y una línea en `features/auth/actions/index.ts`, más los dos menús de la tienda (zona de Horacio, ya autorizada) |
| Qué lugares tardan en notar el cierre global | Aplicado | 4.4 y §8: `getClaims` (proxy) hasta que venza el token de acceso (por defecto una hora); encabezado, checkout y compra lo notan al instante por `getUser()` |
| Pruebas a mano | Aplicado | Nueva 4b (cerrar en el panel y comprobar que la tienda queda invitada), 5 y 6 reescritas; tests: `logout-scope.test.ts` fija que el panel sigue sin opciones |
| Propuesta "cambiar la contraseña cierra las demás sesiones" | Aplicado como 💡 | 4.5, T18 (❓) y fuera de alcance (§12); pregunta en el informe. Paso opcional en la prueba 6 |

**B. Hallazgos de `reviews/plan-review-2.md`**

| # | Gravedad | Resultado | Qué se hizo y dónde |
|---|---|---|---|
| 1 | menor | Aplicado | La cookie `state` solo se borra cuando coincidió con el código (pasos 9, 11 a 14), llega un `error` (paso 2) o no hay código legible (pasos 1, 3, 4); no se toca en los pasos 6, 7 y 8. Ajustados 4.0.4, 4.3 (texto y fila 8), §8 y el test de la etapa 2a. Los pasos 1, 3 y 4 borran como propuso la revisión: un tercero podría forzar ese borrado con una dirección falsa, pero también podría forzar el paso 2; en los dos casos solo corta un traspaso en curso, que reintenta (falla segura) **(REEMPLAZADO por la revisión 3, ver más abajo: hoy solo se borra cuando el `state` coincidió, pasos 9 a 14; el paso 2 ya no la borra)** |
| 2 | menor | Aplicado | 4.0: las rutas hacen `NextResponse.redirect(new URL(decision.location, request.url))`; test de `start` en el host de la app con `Location` absoluto (etapa 2b, §9) **(REEMPLAZADO por la revisión 3, ver más abajo: las redirecciones salen de las cabeceras `x-forwarded-host`/`host`, nunca de `request.url`)** |
| 3 | menor | Aplicado (se quitó) | Paso 10 de 4.3, `MAX_STORE_SESSION_COMPLETES_PER_IP` y el `scope` `store-session-complete` eliminados (4.0.1, 4.0.6, §3, T13, tests). El número 10 queda como "sin paso" para no renumerar |
| 4 | menor | Aplicado | "No commitear mientras exista `app/api/dev/store-session-probe/`" en la tarea del punto de control; criterio de terminado de la 2a y condiciones para mergear la 3 piden `app/api/dev/` inexistente y `git log --oneline -- app/api/dev/store-session-probe` vacío (§11, `tasks.md`). La anotación opcional en `.git/info/exclude` queda como sugerencia al coordinador |
| 5 | menor | Aplicado | `step=c` devuelve también el estado del segundo `generateLink` y P-C solo cuenta con 200; nueva P-F (pedir "Olvidé mi contraseña" justo después de un traspaso; solo se documenta). 10.1 A4, §8, `tasks.md` |
| 6 | menor | Aplicado | 4.4: con `local` en las tiendas no hay forma de cortar otras sesiones desde allí hasta el botón futuro; la salida es cerrar en el panel (global) o cambiar la contraseña. Paso opcional en la prueba 6. Que GoTrue cierre sesiones al cambiar la contraseña no se puede confirmar leyendo `node_modules` |

**Estimación:** sube 0,25 día en la etapa 3 (acción nueva, dos menús, tests) y hasta 0,25 en la 2a (P-F y `step=c`): total 2,75 a 3,75 días (`tasks.md`).


## Cambios por revisión 3

Respuesta a `reviews/plan-review-3.md` (1 importante y 4 menores). Cada hallazgo se verificó contra el código y `node_modules` antes de aplicarlo.

| # | Gravedad | Resultado | Qué se hizo y dónde |
|---|---|---|---|
| 1 | importante | Aplicado (verificado: `resolve-routes.js:117` arma `initURL` con `opts.hostname`, y `adapters/next-request.js:86-98` la usa para `request.url`; `get-request-origin.ts:17` y `extractSubdomain.ts:41` ya leen la cabecera) | Las tres rutas leen host y protocolo de `x-forwarded-host ?? host` y `x-forwarded-proto` con `getOriginFromHeaders`, una función pura extraída de `getRequestOrigin` (que pasa a usarla: no se duplica la lógica). Las redirecciones se arman con ese `origin` absoluto; la única dirección relativa posible se resuelve contra `NEXT_PUBLIC_APP_URL`, nunca contra `request.url`. El log `host mismatch` queda solo como diagnóstico. Reescritos: 4.0 (ex línea 77), 4.0.8 (ex 144), A5 (ex 472), §2 fila "Host de la petición", §8, §9 (dos tests nuevos: `request.url` en `localhost:3000` con `Host: test.localhost:3000`, y producción con `x-forwarded-host`), tabla de archivos y `tasks.md` (ex línea 124, etapas 1 y 2b) |
| 2 | menor | Aplicado (el escenario de las dos pestañas con 429 es real: el paso 2 borraba la cookie de otro traspaso) | `complete` borra la cookie `state` solo cuando el `state` coincidió (pasos 9 y 11 a 14); el paso 2 y los pasos 1, 3 y 4 ya no borran. Ajustados 4.0.4, 4.3 (texto, tabla), §8 (dos pestañas), §9 y los tests de `tasks.md`. Se descarta la alternativa de agregar `sh` a `complete?error=`: más superficie por el mismo resultado. La nota de la revisión 2, hallazgo 1, que decía que los pasos 1, 3 y 4 borran, queda superada por este cambio |
| 3 | menor | Aplicado (verificado en `auth-js/lib/fetch.js:50-54` y `GoTrueClient.js:1281-1285`) | 4.2 paso 6: "otro error" pasa a ser red o Supabase caído; se aclara que una sesión revocada llega como `AuthSessionMissingError`, `getUser` borra las cookies de la raíz e `issue` manda al login. Caso de test corregido en `tasks.md` (error de red → `unavailable`; `AuthSessionMissingError` → login) |
| 4 | menor | Aplicado | §11, "Qué tiene que ir junto": ahora dice "el cierre de sesión `local` de la tienda", coherente con §3, 4.4 y T15 |
| 5 | menor | Aplicado, sin cambios de código | 4.4: nueva viñeta sobre las cookies de las tiendas en una computadora compartida (token de acceso con firma válida hasta una hora; depende de la API de datos y el Storage de Supabase). Sumado a las condiciones para mergear la etapa 3 (§11): Horacio confirma RLS activo o API de datos desactivada |

**Estimación:** sube 0,25 día en la etapa 1 (función compartida, su refactor en `getRequestOrigin` y sus tests): etapa 1 de 0,5 a 0,75 día; total **3 a 4 días** (`tasks.md`). La etapa 2b mantiene 0,5 a 0,75 día (los dos tests nuevos entran en el mismo archivo de rutas).

**Zona ajena nueva:** `features/storefront/utils/get-request-origin.ts` (tienda pública, zona de Horacio) cambia de forma sin cambiar de comportamiento; se avisa junto con el resto de §11.

## Lo que cambió al implementar

Etapa 1 (revisión de código 1, `reviews/stage-1-code-review-1.md`):

- `STORE_SESSION_STATE_COOKIE` es un objeto con dos valores (`secure: '__Host-lz-store-session-state'`, `insecure: 'lz-store-session-state'`) en lugar de una constante que cambia sola; la ruta elige según el protocolo del `origin` de la petición (etapa 2b).
- Constantes nuevas en `store-session.constants.ts`: `STORE_SESSION_CODE_PREFIX` (`v1.`) y `STORE_SESSION_CODE_AAD` (`store-session-code/v1`), los valores de 4.0.3 con nombre.
- `iat` y `exp` del código van en milisegundos desde la época (los servicios reciben `now` en ms).
- `openStoreSessionCode` rechaza con `bad_signature` un base64url que no es la codificación canónica de sus bytes (bits de relleno alterados en el último carácter): sin esto, dos textos de código distintos abrían el mismo contenido. Los códigos que produce `sealStoreSessionCode` siempre son canónicos.
- `getOriginFromHeaders` trata una cabecera vacía como ausente (`x-forwarded-host: ""` cae en `host`, `x-forwarded-proto: ""` cae en http/https). Antes, `getRequestOrigin` devolvía `https://` o `://host`, que no servían. Para peticiones con cabeceras normales el resultado es el mismo que antes (salvo minúsculas y primer valor de una lista, que pide 4.0.8).
- `parseStoreHost` en local toma el puerto de `NEXT_PUBLIC_APP_URL` (si la app levanta en otro puerto, el traspaso cae en el enlace de hoy: falla segura).
- `buildStoreRedirect` devuelve `null` cuando el resultado no queda en el origen de la tienda; qué hacen los servicios en ese caso quedó escrito en 4.0.5.
- `completeStoreSessionQuerySchema` exige **exactamente uno** de `code` o `error` (`.test`); si vienen los dos, el esquema falla y cae en el paso 1 (revisión de código 1, hallazgo 4).

Etapa 1, correcciones de la revisión de código 1 (verificadas en `reviews/stage-1-code-review-2.md`):

- `sanitizeStoreSessionNext` resuelve el camino contra `STORE_SESSION_NEXT_PROBE_ORIGIN` (`http://n.invalid`) y rechaza si cambia el origen o si el `pathname` empieza con `//`; `buildStoreRedirect` rechaza también un `pathname` con `//` al principio (hallazgo 1).
- `readStoreSessionRequestBase` nunca lanza y devuelve `origin = url.origin` (hallazgo 2).
- El tope de `code` sube de 2048 a 4096 (`STORE_SESSION_CODE_MAX_LENGTH`) (hallazgo 3). Queda un resto: un `next` de 1024 caracteres de 3 bytes en UTF-8 (por ejemplo `あ`) sella a unos 4530 caracteres (revisión de código 2, hallazgo 1).
- Constantes movidas a `constants/` (hallazgo 5): en `store-session.constants.ts`, `STORE_SESSION_CODE_IV_LENGTH`, `STORE_SESSION_CODE_TAG_LENGTH`, `STORE_SESSION_BASE64URL_PATTERN`, `STORE_SESSION_CODE_MAX_LENGTH`, `STORE_HOST_MAX_LENGTH`, `STORE_HOST_ALLOWED_CHARS_PATTERN`, `STORE_SUBDOMAIN_PATTERN`, `STORE_SESSION_STATE_HASH_PATTERN` y `STORE_SESSION_NEXT_PROBE_ORIGIN`; `DEFAULT_APP_URL` en `features/auth/constants/routes.ts` (lo usan `resolve-auth-redirect.ts` y `store-session-host.ts`); `DEFAULT_REQUEST_HOST` en `features/storefront/constants/origin.constants.ts` (sumado al barril).

Etapa 2a (punto de control y servicios):

- Resultados de P-A a P-F anotados en 10.1 (A2, A3, A4); la tabla de 4.2 y las filas de §8 corregidas. `'magiclink'` es el tipo de canje (`STORE_SESSION_OTP_TYPE`); el código de los servicios no cambia por P-C a P-E (el 429 se sigue manejando con `wait`).
- `guardStoreSessionRateService(scope, keyHash?)`: para `store-session-start` calcula la IP él mismo (`getClientIpHash()`) e ignora `keyHash`; para `store-session-issue` recibe el `sha256(user.id)`. Los `scope` están en `STORE_SESSION_RATE_SCOPES` (constantes) y su tipo en `StoreSessionRateScope`.
- Helpers nuevos `features/auth/utils/store-session-urls.ts` (origen de la raíz, portada de la raíz, inicio de la tienda con aviso, `complete?code=` y `complete?error=`) y `toKnownLocale`; los comparten los tres servicios.
- `buildStorefrontAuthUrl` delega en `buildLegacyStorefrontAuthUrl` (mismo resultado; la rama de traspaso llega en la etapa 3).
- `issue` quema el token si `generateLink` devuelve un `userId` distinto del de la sesión (no estaba escrito en 4.2 paso 10: un token vivo de otra cuenta no debe quedar).
- En `issue`, las salidas al login y a `accept-terms` son absolutas, armadas con `getStoreSessionAppOrigin()` (revisión de código 1, hallazgo 4). La única salida que puede ser relativa es la de `start` con el enlace de hoy (4.0).
- La ruta temporal `app/api/dev/store-session-probe/` se borró (la carpeta `app/api/dev/` ya no existe). Verificado en `reviews/stage-2a-code-review-1.md`: la carpeta no existe y `git log --oneline --all -- app/api/dev/store-session-probe` sale vacío.
- En `issue`, si `getLegalContentService('TERMS')` falla, la salida es `complete?error=store_session_unavailable`: falla cerrada, sin generar token (4.2 paso 7; decisión del coordinador, hallazgo 3 de `reviews/stage-2a-code-review-1.md`).
- Etapa 2a, correcciones de la revisión de código 1: `findStoreBySubdomainData` va en `try/catch` en los tres servicios y loguea solo un texto fijo. `start` vuelve al inicio de la tienda con `store_session_unavailable`; `issue` va a la portada de la raíz; `complete` lo trata como tienda no visible (quema, `store_session_failed`, sin borrar la cookie `state`; paso 7 de 4.3) (hallazgo 1).
- `start` acepta `requestOrigin` solo si empieza con `http://` o `https://` (si no, usa el origen de la app) y en el paso 7 usa `store.origin` (hallazgo 2).
- Un solo `buildStoreSessionIssueUrl` en `store-session-urls.ts` para `start` e `issue`; `toKnownLocale` usa `hasLocale` de `next-intl` (hallazgo 5). `storefront-auth-url.ts` reusa `DEFAULT_APP_URL` de `features/auth/constants/routes.ts` (hallazgo 6).
- `requirements.md` RF-7: se agregó la nota de P-E (un traspaso invalida el enlace de restablecer pendiente), como pedía A4.

Etapa 2b (rutas y proxy):

- Las tres rutas (`app/auth/store-session/{start,issue,complete}/route.ts`) son delgadas y comparten `features/auth/utils/store-session-response.ts` (nuevo): `applyStoreSessionDecision` (redirección con `new URL(location, origen de la app)`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, cookie `state` con `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=1800`, `Secure` y prefijo `__Host-` solo si el origen de la petición es https; borrado con `Max-Age=0` solo si `clearStateCookie`), `logStoreSessionHostMismatch` (solo los dos hosts), `getStoreSessionStateCookieName` y `buildStoreSessionFallbackResponse`.
- Cada ruta envuelve el servicio en `try/catch` y, si algo lanza (por ejemplo `createClient()` o `sealStoreSessionCode`, que no tenían `try/catch`), loguea un texto fijo y redirige: `issue` a la portada de la raíz; `start` y `complete` al inicio de la tienda con `store_session_failed` si el host es una tienda, o a la portada de la raíz si no. Sin cambios de cookie en esa salida. Nunca 500 ni 400.
- `complete` lee la cookie `state` con `request.cookies` (`NextRequest`) y el nombre según el protocolo del origen de la cabecera.
- `proxy.ts`: solo `auth/store-session` en el `matcher` y una línea en su comentario.
- **No se tocó la salida de `/login` del usuario ya logueado en `proxy.ts:81-85`:** la decisión T9 y §12 la dejan fuera de este trabajo (`issue` ya no pasa por `/login` con sesión). No hay tarea suya en 2b ni en 3.
- La cookie `state` se escribe y se borra con `response.cookies.set` sobre la `NextResponse` devuelta, no con `cookies()` de `next/headers` como decía la tarea de `tasks.md`. Mismo resultado (Next junta en la respuesta las cookies que escribe el cliente de Supabase con `cookies()` y las de la respuesta, `app-route/module.js:283-291`), atributos explícitos y más fácil de probar. El borrado repite `Secure`, `Path=/`, `HttpOnly` y `SameSite` con `Max-Age=0`: `response.cookies.delete` no los pone y el navegador ignoraría el borrado de una cookie `__Host-` (revisión de código 2b-1).
- La salida de error de cada ruta no toca la cookie `state`, pero las cookies de sesión que Supabase ya escribió en esa petición igual llegan al navegador (Next las suma a cualquier respuesta). En `complete` eso no deja sesiones huérfanas: si algo lanzara después de canjear, la persona queda con su sesión en la tienda y ve el aviso de falla (revisión de código 2b-1, hallazgo 3).
- El `matcher` excluye todo lo que empieza con `auth/store-session`, también `/auth/store-session-x` (mismo criterio que `auth/callback` y `auth/confirm`). No abre nada: no hay rutas ahí y esas direcciones dan 404 igual (revisión de código 2b-1, hallazgo 1).


Etapa 3 (conectar la tienda):

- `buildStorefrontAuthUrl`: mismo host (o cualquier host que `parseStoreHost` no acepte) usa `buildLegacyStorefrontAuthUrl`; un host con forma de tienda va a `{origen}/auth/store-session/start?next={camino+query}&locale=..&page=..`. `parseStoreHost` recibe el `appUrl` de la entrada, así que los tests con `appUrl` propio siguen siendo independientes del entorno. Comentario corregido (la sesión no se comparte, se traspasa).
- `handleStoreLogoutAction` (`handle-store-logout.action.ts`) copia a `handleLogoutAction` con `signOut({ scope: 'local' })`; los dos menús de la tienda la usan. No se tocó ningún otro `signOut()` (verificado con grep: la tienda pública solo cierra sesión por esa acción).
- `StorefrontSessionNotice` usa `usePathname`/`useRouter` de `next/navigation` (como `StorefrontLanguageSwitcher`) y un `ref` para no repetir el toast con el doble efecto de React en desarrollo. Un valor desconocido se ignora del todo (ni aviso ni se limpia el parámetro); el valor conocido se avisa y se limpia conservando el resto de la query. La tabla aviso → clave de mensaje vive en `STORE_SESSION_NOTICE_MESSAGE_KEYS` (`store-session.constants.ts`). El `Suspense` está dentro de `CartContextProvider`, antes del encabezado.
- `my-orders/page.tsx` y `profile/page.tsx`: si `getUserBySupabaseId` falla con sesión abierta, `redirect(\`/${locale}/s/${subdomain}\`)` (2.1 punto 2).
- Textos en `storefront.sessionNotice` (es y en), como en la sección 6.
- Notas de auditoría que decían que la sesión se comparte (`sales-full-audit-2026-10-28.md`, `sales-bajo-checkout-unused-settings.md`, `pos-manual-test-plan.md`) corregidas con una nota fechada. `refactor-log.md` no cambia: no hay componente global nuevo ni reemplazado.
- Pendiente (lo hace el usuario con Horacio antes de mergear a `main`): A1 en §10.1, `AUTH_HANDOFF_SECRET` en Vercel, revisión de seguridad, y que la API de datos y el Storage de Supabase no den acceso útil con el rol `authenticated` (4.4).
- `__tests__/features/storefront/storefront-auth-url.test.ts`: 3 casos "store on its own subdomain" fallan por el cambio esperado; los actualiza el tester.
- Etapa 3, correcciones de la revisión de código 1 (`reviews/stage-3-code-review-1.md`):
  - Hallazgo 1: `buildStorefrontAuthUrl` saca `auth_notice` (`STORE_SESSION_NOTICE_PARAM`) de la query antes de armar `next`; el resto de la query queda igual (solo se recodifica si el parámetro estaba). Como el enlace de escritorio (`storefront-auth-link.tsx`, en el layout) lee `window.location.href` en cada render, el filtro vale aunque no se rearme al cambiar solo la query. Defensa en el servidor: `start` quita `auth_notice` del `next` ya validado (`stripNoticeParam`, solo ese parámetro).
  - Hallazgo 3: si `pathname + search` supera `STORE_SESSION_NEXT_MAX_LENGTH` (el tope del esquema de `start`, sin duplicar el número) el `next` es solo el `pathname`; si tampoco entra, `/{locale}`.
  - Cuando quitan `auth_notice`, los dos filtros reescriben el resto de la query con `URLSearchParams`: `%20` pasa a `+` y `~ ! ' ( )` quedan como `%XX`. El significado es el mismo para quien lea la query con `searchParams`, como la app. Solo pasa si la dirección traía el aviso, que en la práctica es la portada sin otros parámetros (`reviews/stage-3-code-review-2.md`).
  - Hallazgo 4: en `messages/en.json`, `storefront.sessionNotice.*` dice "Log in" como el botón de la tienda. El español no cambia.
  - Hallazgo 5 (aviso cuando falla la fila del usuario en `my-orders`/`profile`): decisión de NO hacerlo; el aviso diría que falló el traspaso cuando la causa es otra.
  - Hallazgos 2 (cookie `.lanzate.app`) y 6: ya resueltos en la documentación por el revisor; no se tocaron.
  - El tester suma casos: `auth_notice` en el `next`, `next` largo y el de `start` con `auth_notice`.
