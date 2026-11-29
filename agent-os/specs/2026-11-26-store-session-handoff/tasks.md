# Sesión de las tiendas (traspaso de sesión): etapas

Plan aprobado: 2026-11-26 (Arturo; tres vueltas de revisión con Opus, la última verificada a mano por el coordinador). **Antes de mergear a `dev` o a `main`, el plan y el código los revisa Horacio** (toca autenticación, `proxy.ts` y variables de entorno). Decisión T18 (2026-11-26): la contraseña se **mide primero** en la prueba 6 opcional; si Supabase no cierra las otras sesiones, se suma después como etapa 4 chica. Leer primero `spec.md` (diseño) y `planning/requirements.md`. Las
referencias "4.x" son secciones de `spec.md`. Todas las rutas son desde la raíz del repo.

Reglas que valen para todas las etapas (`agent-os/standards/feature-pipeline.md`): imports con `@/`, Prisma solo en `*.data.ts`,
acciones con `actionWrapper`, Yup, tipos en `types/`, constantes en `constants/`, textos en `messages/es.json` y `messages/en.json`.
Nunca correr un `*.integration.test.ts` (ojo con `bun run test storefront`: agarra varios; correr los archivos uno por uno).
**Sin migración** y sin tocar `lib/supabase/*`.

**Reglas de este trabajo**
- Las etapas van **en orden y una por vez**: 1 → 2a → 2b → 3. Ninguna deja la autenticación a medias: las etapas 1, 2a y 2b agregan piezas que nadie usa todavía (la app se comporta igual que hoy); recién la 3 conecta la tienda, y para entonces todo el camino está probado.
- **La etapa 3 va completa:** conectar la tienda y el cierre de sesión **solo de la tienda** (`handleStoreLogoutAction`, `local`) salen juntos. `handleLogoutAction` (panel, global) **no se toca**.
- **No commitear mientras exista `app/api/dev/store-session-probe/`** (ruta temporal de la etapa 2a): el coordinador no hace commits entre el punto de control y su borrado.
- **Seguridad:** nunca loguear el código, el `hashed_token`, el `state` ni `AUTH_HANDOFF_SECRET`. Nunca redirigir a un host que no sea la raíz o una tienda validada con `parseStoreHost` + tienda visible (`isStorefrontPublic`). Ningún paso responde 400.
- **Avisar a Horacio antes de empezar la etapa 2a** (clave de servicio, pruebas contra Supabase) y **antes de mergear la 3** (tienda pública, cierre de sesión). Revisión de seguridad de Horacio antes de mergear a `main`.
- **Condiciones para mergear la etapa 3 a `main`:** `AUTH_HANDOFF_SECRET` cargado en Vercel (producción y vista previa); valor de A1 anotado en `spec.md` §10.1 y revisado con Horacio; resultado de A2 anotado (y, si P-B dio que el token se puede reusar, la decisión de Horacio); `app/api/dev/` no existe y `git log --oneline -- app/api/dev/store-session-probe` sale vacío.
- **Beta (~30/11):** puede salir sin este trabajo. Si se quiere la mejora en la beta, el mínimo es 1 + 2a + 2b + 3 (`spec.md` §11).

---

## Etapa 1. Piezas puras: host, código cifrado, camino de vuelta, esquemas y regla de tienda visible

Estado: hecha (2026-11-27, 7a93202a7)

**Depende de:** nada.

**Objetivo:** tener y probar las piezas sin efectos (4.0.1 a 4.0.5, 4.0.8, 4.0.9), sin conectar nada.

**Tareas**
- [x] `features/auth/constants/store-session.constants.ts`: todas las constantes de 4.0.1 (rutas, vidas, nombres de cookie, topes, límites, los cuatro avisos, `STORE_SESSION_KEY_INFO`).
- [x] `features/auth/types/store-session.types.ts`: `StoreSessionCodePayload`, `StoreSessionNotice`, `StoreSessionKeys`, `StoreHost` (`{ subdomain, host, origin }`), `OpenStoreSessionCodeResult` (`{ ok: true, payload, expired } | { ok: false, reason }`), `GenerateStoreSessionTokenResult`, `StoreSessionDecision` (`{ location: string; setStateCookie?: string; clearStateCookie?: boolean }`, sin estado 400), entradas de los tres servicios.
- [x] `features/auth/utils/store-session-host.ts`: `parseStoreHost` (devuelve el host normalizado) e `isAppHost` (4.0.2). Puras, sin APIs de servidor (también corren en el navegador); reciben `appUrl` y `rootDomain` opcionales (por defecto `NEXT_PUBLIC_APP_URL` y `ROOT_DOMAIN`) para poder probarlas.
- [x] `features/auth/utils/store-session-next.ts`: `sanitizeStoreSessionNext` y `buildStoreRedirect(next, origin)` (comprueba que el `origin` resultante sea el de la tienda) (4.0.5). Reusa `resolveAuthRedirect`.
- [x] `features/auth/utils/store-session-code.ts`: `getStoreSessionKeys()` (HKDF con sal vacía, `null` sin secreto o con menos de 32 caracteres, sin lanzar ni loguear el valor), `sealStoreSessionCode`, `openStoreSessionCode` (un código vencido abre con `expired: true`), `generateStoreSessionState()`, `hashStoreSessionState(state)`, `storeSessionStateMatches(state, hash)` (`timingSafeEqual`) (4.0.3, 4.0.4).
- [x] `features/storefront/utils/get-origin-from-headers.ts` (nuevo, puro): `getOriginFromHeaders(headers)` con la lógica de `getRequestOrigin` (`x-forwarded-host ?? host`, primer valor, minúsculas; protocolo de `x-forwarded-proto` o local/https). `features/storefront/utils/get-request-origin.ts`: `getRequestOrigin` pasa a llamarla (mismo resultado que hoy; zona de Horacio, avisar) (4.0.8).
- [x] `features/auth/utils/store-session-request.ts`: `readStoreSessionRequestBase(headers, requestUrl)` → `{ host, origin, headerMismatch }` (4.0.8).
- [x] `features/auth/schemas/store-session.schema.ts`: `startStoreSessionQuerySchema`, `issueStoreSessionQuerySchema`, `completeStoreSessionQuerySchema` (4.1-4.3).
- [x] `features/stores/utils/is-storefront-public.ts`: `isStorefrontPublic(store)` (4.0.9). No se suma al barril `features/stores/utils/index.ts`.
- [x] `features/stores/services/get-store-public-data.service.ts:27`: usar `isStorefrontPublic(data.store)` en lugar de la condición en línea. Mismo comportamiento.
- [x] `.env.example`: `AUTH_HANDOFF_SECRET=your-auth-handoff-secret-here` junto a `OTP_VERIFICATION_SECRET`, con el comentario: para qué es, `openssl rand -hex 32`, mínimo 32 caracteres, que sin ella el traspaso no corre y la tienda usa el enlace de siempre, y cómo rotarlo (4.0.3).

**Criterio de terminado:** los archivos nuevos existen y nadie los importa todavía fuera de los tests (salvo `isStorefrontPublic`, que ya
usa el servicio público); `bunx tsc --noEmit` sin errores nuevos; `bunx eslint` limpio en los archivos tocados; los tests de la etapa pasan.

**Tests de la etapa** (`__tests__/features/auth/store-session/` y `__tests__/features/stores/`)
- `store-session-host.test.ts`: aceptados y rechazados de 4.0.2, en local (`http://localhost:3000`) y en producción (`https://lanzate.app`), incluidos mayúsculas (sale normalizado), otro puerto, dos niveles, `www`, `lanzate.app.evil.com`, `x.lanzate.com`, vercel y host vacío.
- `store-session-code.test.ts`: ida y vuelta; un byte cambiado en IV, cifrado o tag → `bad_signature`; otro secreto → `bad_signature`; vencido → abre con `expired: true` y el `payload` completo; basura y prefijo distinto de `v1.` → `malformed`; sin secreto y con secreto corto → `getStoreSessionKeys()` es `null`; el `hashed_token` no aparece en claro en el código; el hash del `state` mide 43 caracteres.
- `store-session-next.test.ts`: `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:`, control chars, más de 1024 → `null`; caminos que al resolver los puntos quedan con `//` al principio (`/..//evil.com`, `/./` + `/evil.com`, `/%2E%2E//evil.com`, `/%2e%2E//evil.com`, `/.%2e//evil.com`, `/x/..//evil.com`, `/a/b/../..//evil.com`, `/x/..//`) → `null` en `sanitizeStoreSessionNext` y en `buildStoreRedirect` (revisión de código 1, hallazgo 1); siguen pasando y quedan en la tienda `/%2F%2Fevil.com`, `/..%2f/evil.com`, `/..;//evil.com`, `/..?//evil.com` (sale `/?//evil.com`) y `/..#//evil.com`; caminos válidos pasan con su query y su hash (`/es/s/test/checkout?step=2#pay`) y con `//` en el medio (`/es/s/test//x`); `buildStoreRedirect` rechaza un resultado con otro `origin`.
- `get-origin-from-headers.test.ts`: `x-forwarded-host` gana sobre `host`; solo `host`; lista en `x-forwarded-host` (primer valor); mayúsculas; `x-forwarded-proto`; sin proto: `http` en `localhost`, `127.0.0.1` y `*.localhost`, `https` en lo demás; sin cabeceras → `http://localhost:3000`. Los tests existentes de `getRequestOrigin` siguen pasando.
- `store-session-request.test.ts`: `request.url` = `http://localhost:3000/...` con `Host: test.localhost:3000` → `host` = `test.localhost:3000` y `headerMismatch` en `true` (solo diagnóstico); producción con `x-forwarded-host` → ese host y `https`; comparación en minúsculas; `Host: bad host` o `[::1` → `{ host: '', origin: '', headerMismatch: false }` sin lanzar; `Host: evil@test.lanzate.app` o `test.lanzate.app/evil` → `origin` = `https://test.lanzate.app` (sale del mismo parseo que `host`); `request.url` inválida → `headerMismatch` en `false`.
- `store-session-schema.test.ts`: `locale=fr`, `page=otra`, `sh` mal formado y `next` de más de 1024 son inválidos; `complete` con `code` y `error` a la vez, o con ninguno, es inválido; `code` de 4096 pasa y de 4097 no; los valores por defecto se aplican cuando el campo falta.
- `__tests__/features/stores/is-storefront-public.test.ts`: visible; cerrada; oculta; cerrada y oculta.

**Prueba manual:** abrir `http://test.localhost:3000/es/s/test` y una tienda con la tienda pública desactivada: la primera se ve y la
segunda da 404, igual que antes. La app levanta igual que antes.

**Estimación:** 0,5 a 0,75 día.

---

## Etapa 2a. Pruebas de Supabase, datos y servicios del traspaso

Estado: hecha (2026-11-27, 23c60712a)

**Depende de:** etapa 1. **Avisar a Horacio antes** (clave de servicio, pruebas contra el proyecto real de Supabase).

**Objetivo:** confirmar primero cómo se comporta Supabase (A2, A3, A4) y después tener los servicios de los tres pasos probados, sin rutas.

**Tareas**

*Primero, punto de control (antes de escribir los servicios):*
- [x] `features/auth/data/generate-store-session-token.data.ts`: `generateLink({ type: 'magiclink', email })` con `supabaseAdmin` de `@/features/core`; devuelve `{ ok: true, hashedToken, userId } | { ok: false, reason: 'rate_limited' | 'error' }` (`rate_limited` con status 429); loguea solo `error.code`/`status` (4.0.7).
- [x] `features/auth/data/burn-store-session-token.data.ts`: canje con un cliente `createClient` de `@supabase/supabase-js` (clave anónima, `persistSession: false`, `autoRefreshToken: false`) y `supabaseAdmin.auth.admin.signOut(accessToken, 'local')`; recibe el `type` de canje (por defecto `'magiclink'`); nunca lanza; devuelve si el canje anduvo (para la prueba) (4.0.7).
- [x] `app/api/dev/store-session-probe/route.ts` (**temporal; no commitear mientras exista**): `GET`; responde 404 salvo que `process.env.NODE_ENV === 'development'` y `NEXT_PUBLIC_APP_URL` sea `http://localhost…`; exige sesión de la raíz (`createClient().auth.getUser()`) y solo actúa sobre **esa** cuenta (nunca recibe un email por parámetro). Con `?step=` hace:
  - `ab`: `generateLink` → canjea con `burnStoreSessionTokenData` (`magiclink`; si falla, `email`) → vuelve a canjear el mismo hash. Responde `{ magiclinkOk, emailOk, secondRedeemOk }`.
  - `c`: dos `generateLink` seguidos → canjea el **primero**. Responde `{ secondGenerateStatus, firstStillValid }`: P-C solo vale si `secondGenerateStatus` fue 200 (si fue 429, el segundo token no existió y `firstStillValid` engaña).
  - `d`: dos `generateLink` seguidos sin canjear. Responde `{ secondStatus }` (por ejemplo `200` o `429`).
  - `gen`: un `generateLink` sin canjear y después quema el hash (para P-E y P-F). Responde `{ ok }`.
  Solo booleanos y códigos de estado: nunca el hash, el token ni el email. Las sesiones que crea se revocan en el acto (lo hace `burnStoreSessionTokenData`).
- [x] **Parar y devolver al coordinador** los pasos P-A a P-F para que los haga el usuario (abajo, "Prueba manual"). Con el resultado, anotar en `spec.md` §10.1 (A2, A3, A4) y aplicar el criterio de §10.1:
  - P-A falla con `magiclink` y con `email` → `BLOQUEADO`; no seguir.
  - P-A anda solo con `email` → usar `'email'` en `complete` y en la quema.
  - P-B: el segundo canje anda → seguir, y anotarlo como condición para mergear (decisión de Horacio).
    - P-C, P-D, P-E y P-F → corregir el texto de la tabla de 4.2 y las filas de §8 según el resultado (el código no cambia: el 429 ya se maneja con `wait`). P-F solo se documenta.

*Después del punto de control:*
- [x] `features/auth/services/guard-store-session-rate.service.ts`: `'ok' | 'limited'`; por IP con `getClientIpHash()` y por cuenta con `sha256(user.id)`; reusa `hitPublicRateLimitData`; si la base falla, `'ok'` y loguea (4.0.6, T14).
- [x] `features/auth/services/start-store-session.service.ts` (4.1), `issue-store-session.service.ts` (4.2) y `complete-store-session.service.ts` (4.3): devuelven una `StoreSessionDecision`, en el orden exacto de pasos del spec; `complete` sigue la tabla de 4.3 y su columna "Quema". `start` usa `buildLegacyStorefrontAuthUrl`, que se crea en esta etapa en `features/storefront/utils/storefront-auth-url.ts` (exportada, **sin** cambiar todavía `buildStorefrontAuthUrl`). `issue` usa `isAuthSessionMissingError` de `@supabase/supabase-js`, `getUserBySupabaseId`, `needsTermsAcceptance` de `@/features/legal/utils/needs-terms-acceptance`, `getLegalContentService('TERMS')` y `withQueryParam`.
- [x] Borrar `app/api/dev/store-session-probe/route.ts` (y la carpeta `app/api/dev/` si queda vacía) antes de pasar la etapa a revisión y antes de cualquier commit (el revisor verifica que no exista).

**Criterio de terminado:** resultados de P-A a P-F anotados en `spec.md` §10.1 y aplicado su criterio; la ruta de prueba borrada: **`app/api/dev/` no existe y `git log --oneline -- app/api/dev/store-session-probe` sale vacío**; los
servicios existen y nadie los usa todavía fuera de los tests; `bunx tsc --noEmit` sin errores nuevos; `bunx eslint` limpio; tests de la etapa en verde.

**Tests de la etapa** (`__tests__/features/auth/store-session/`, sin base: mockear `@/lib/supabase/server`, `@/features/core`,
`@/features/stores/data/find-store-by-subdomain.data`, `@/features/global/data/hit-public-rate-limit.data`, `getUserBySupabaseId`,
`getLegalContentService` y los dos `data` nuevos, con el patrón de `__tests__/features/auth/password-reset-confirm-route.test.ts`)
- `start-store-session.service.test.ts`: host sin forma de tienda → enlace de hoy (no 400); esquema inválido (`locale=fr`) → inicio en el idioma por defecto con `failed`; tienda inexistente, cerrada u oculta → `failed`; ya con sesión → `next`; sin secreto → enlace de hoy; normal → cookie `state` + `issue` con `sh` = hash del `state` y `host` normalizado; límite pasado → `unavailable`.
- `issue-store-session.service.test.ts`: fuera de la raíz → portada de la raíz (no 400); esquema inválido → portada; host adulterado, tienda inexistente, cerrada u oculta → portada (nunca el host recibido); sin sesión (y con `AuthSessionMissingError`) → `/{locale}/{page}?redirect=` con la dirección completa de `issue`; error de red de `getUser` → `complete?error=store_session_unavailable`; `AuthSessionMissingError` (sesión revocada por un cierre global) → login, no `unavailable`; sin fila → `failed`; anonimizada → `failed`; términos viejos o sin fecha de nacimiento (regla del panel) → `accept-terms`; límite por cuenta → `unavailable`; sin email → `unavailable`; `generateLink` con 429 → `wait`; con error o con otro `userId` → `unavailable`; `claimed` se agrega a `next` conservando su query; normal → `complete?code=` y el código abre con el host normalizado, el `sh` y el `uid` correctos.
- `complete-store-session.service.test.ts`: una prueba por fila de la tabla de 4.3 (el paso 10 ya no existe), verificando la salida y si se llamó `burnStoreSessionTokenData`; `verifyOtp` **no** se llama si falla firma, host, visibilidad, `state` o vencimiento; recargar después del éxito (sin cookie, sesión del mismo `uid`) → quema y `next` sin aviso; intercambio de `state` con sesión de la víctima → quema y `next`; código en un host que no es tienda → quema y portada de la raíz; con sesión de otra persona hace `signOut({ scope: 'local' })` antes de canjear; `verifyOtp` con error → `expired`; `uid` distinto después de canjear → `signOut` + `failed`; `clearStateCookie` es `true` solo en los pasos 9, 11, 11b, 12, 13 y 14, y `false` en los pasos 1 a 4, 6, 7 y 8 (con un `error` de `issue` o con una cookie presente que no coincide con el código no se borra: dos traspasos cruzados no se pisan).
- `guard-store-session-rate.service.test.ts`: sin IP no cuenta; pasado el límite → `limited`; la base lanza → `ok` (solo `start` por IP e `issue` por cuenta; `complete` no limita).
- Siguen pasando: `__tests__/features/auth/resolve-auth-redirect.test.ts`, `password-reset-confirm-route.test.ts`, `login-flow.test.ts`, `__tests__/features/storefront/storefront-auth-url.test.ts` (no cambia todavía).

**Prueba manual** (local, Chrome, logueado en `http://localhost:3000` con **tu propia cuenta**; el proyecto de Supabase es el real). **Esperar la respuesta del usuario antes de commitear nada.**
1. **P-A y P-B:** abrir `http://localhost:3000/api/dev/store-session-probe?step=ab`. Anotar `magiclinkOk`, `emailOk` y `secondRedeemOk`. Lo esperado: `magiclinkOk: true` y `secondRedeemOk: false`.
2. **A3:** revisar la casilla de esa cuenta: no tiene que haber llegado ningún mail de "enlace mágico".
3. **P-C:** esperar 2 minutos y abrir `...?step=c`. Anotar `secondGenerateStatus` y `firstStillValid` (si `secondGenerateStatus` no es 200, P-C no sirve: depende de P-D).
4. **P-D:** esperar 2 minutos y abrir `...?step=d`. Anotar `secondStatus`.
5. **P-E:** en una ventana de incógnito (sin sesión), pedir "Olvidé mi contraseña" para la misma cuenta. Sin abrir el mail, en la ventana logueada abrir `...?step=gen`. Después abrir el enlace del mail en la ventana de incógnito: anotar si deja restablecer la contraseña o dice que venció.
6. **P-F:** abrir `...?step=gen` y, enseguida, en la ventana de incógnito pedir "Olvidé mi contraseña" para la misma cuenta. Anotar si la app muestra un error de espera. Solo se documenta.
7. Pasarle los seis resultados al coordinador.

**Estimación:** 1 a 1,25 días (incluye el punto de control y P-F).

---

## Etapa 2b. Las tres rutas del traspaso y el proxy

Estado: hecha (2026-11-27, 61ec9ee7a)

**Depende de:** etapa 2a.

**Objetivo:** que el traspaso funcione completo escribiendo la dirección de `start` a mano, sin que ningún enlace de la tienda apunte ahí todavía.

**Tareas**
- [x] `app/auth/store-session/start/route.ts`, `issue/route.ts`, `complete/route.ts`: `GET`; host y origen con `readStoreSessionRequestBase(request.headers, request.url)` (cabeceras `x-forwarded-host ?? host` y `x-forwarded-proto`, **nunca `request.url`**) y log `[store-session] host mismatch url=… header=…` si difieren, solo como diagnóstico (4.0.8); llaman al servicio y aplican la decisión (cookie `state` con `cookies()` y las opciones de 4.0.4, borrado de la cookie cuando `clearStateCookie`; `NextResponse.redirect(new URL(decision.location, process.env.NEXT_PUBLIC_APP_URL))`, porque `location` puede ser relativo cuando `start` corre en el host de la app (4.0) y `request.url` no trae el host pedido; borrado de la cookie solo si `clearStateCookie`); `Cache-Control: no-store` y `Referrer-Policy: no-referrer` en todas las respuestas. Ninguna responde 400.
- [x] `proxy.ts`: agregar `auth/store-session` a la exclusión del `matcher` (`proxy.ts:155`) y una línea en el comentario de arriba (`proxy.ts:137-151`).

**Criterio de terminado:** las pruebas manuales 2b.1 a 2b.5 dan lo esperado; ningún enlace de la app apunta todavía a `start`;
`bunx tsc --noEmit` sin errores nuevos; `bunx eslint` limpio; tests de la etapa en verde.

**Tests de la etapa** (`__tests__/features/auth/store-session/`)
- `store-session-routes.test.ts`: las tres rutas devuelven `Location`, `Set-Cookie` (atributos `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age`; borrado en `complete`), `Cache-Control: no-store` y `Referrer-Policy: no-referrer`; con `x-forwarded-host` distinto del host de `request.url` se loguea `host mismatch` y el log no contiene la query; **`request.url` = `http://localhost:3000/auth/store-session/start?...` con `Host: test.localhost:3000` se comporta como tienda** (redirige a la raíz con el host de la tienda, no al enlace de hoy; `complete` no quema por `host_mismatch`); **producción:** `x-forwarded-host: test.lanzate.app` + `x-forwarded-proto: https` con un `request.url` de otro host → redirecciones `https://test.lanzate.app/...`; **`start` en el host de la app** (`http://localhost:3000/auth/store-session/start?next=/es&locale=es`) devuelve una redirección con `Location` absoluto (`/es/login?...` resuelto contra la petición) y no lanza; `complete` con una cookie que no coincide, o con `?error=` de `issue`, no la borra (no hay `Set-Cookie` de borrado).
- `proxy-matcher.test.ts`: la expresión de `config.matcher` no coincide con `/auth/store-session/start`, `/auth/callback`, `/auth/confirm`; sí con `/es/login`, `/es/s/test` y `/auth/otra-cosa`.
- Siguen pasando: los de la etapa 2a y `__tests__/features/auth/password-reset-confirm-route.test.ts`.

**Prueba manual** (local, Chrome, con `AUTH_HANDOFF_SECRET` en `.env` y `bun dev` reiniciado)
1. **2b.1** Con sesión en `http://localhost:3000`, abrir a mano `http://test.localhost:3000/auth/store-session/start?next=/es/s/test&locale=es`: termina en `http://test.localhost:3000/es/s/test` con el menú de cuenta en el encabezado.
2. **2b.2** En DevTools → Application → Cookies de `test.localhost:3000`: hay cookies `sb-…-auth-token` y no está la cookie `lz-store-session-state`. Las cookies de `localhost:3000` siguen igual. No llegó ningún mail de "enlace mágico".
3. **2b.3** En incógnito y sin sesión, la misma dirección: pasa por `http://localhost:3000/es/login?redirect=...`; al iniciar sesión termina en la tienda con sesión.
4. **2b.4** Falla: con "Network request blocking" para `*auth/store-session/complete*`, repetir 2b.1 en otra ventana de incógnito ya logueada en la raíz; copiar la dirección bloqueada, esperar 70 s, quitar el bloqueo y abrirla: termina en `http://test.localhost:3000/es?auth_notice=store_session_expired` sin sesión (el aviso visible llega en la etapa 3).
5. **2b.5** Abrir `http://localhost:3000/auth/store-session/start?next=/es&locale=es` (la raíz no es una tienda): va al login de la raíz como hoy (o al panel si hay sesión), sin error.
6. Los enlaces "Iniciar sesión" de la tienda siguen yendo al login de la raíz como antes (la etapa 3 los cambia).

**Estimación:** 0,5 a 0,75 día.

---

## Etapa 3. Conectar la tienda: enlaces, aviso y cerrar sesión solo en la tienda

Estado: hecha en código y tests (2026-11-27, 9ee26e23c); prueba manual a medias, el resto queda pendiente de Arturo (`reviews/stage-3-manual-1.md`). Tests en verde: `reviews/stage-3-tests-1.md`.

**Depende de:** etapa 2b. **Avisar a Horacio antes de mergear** (tienda pública y cierre de sesión). Condiciones para mergear a `main`:
las de "Reglas de este trabajo" (secreto en Vercel, A1 anotado y revisado con Horacio, A2 anotado).

**Objetivo:** que "Iniciar sesión" en una tienda por subdominio use el traspaso, que una falla se vea con un aviso claro y que cerrar sesión **en la tienda** cierre solo esa tienda (cerrar en la raíz sigue cerrando todo, sin cambios).

**Tareas**
- [x] `features/storefront/utils/storefront-auth-url.ts`: en `buildStorefrontAuthUrl`, mismo host → igual que hoy; otro host con `parseStoreHost(current.host)` no `null` → `{current.origin}/auth/store-session/start?next={camino+query actual}&locale={locale}&page={page}`; cualquier otro host → `buildLegacyStorefrontAuthUrl`. Corregir el comentario de las líneas 16-30 (la sesión **no** se comparte; se traspasa).
- [x] `features/storefront/types/storefront.types.ts`: comentario de `BuildStorefrontAuthUrlInput`.
- [x] `features/auth/actions/handle-store-logout.action.ts` (nuevo, `'use server'`): `handleStoreLogoutAction()` sin parámetros, con `actionWrapper`; lee la identidad antes de cerrar (`getAuthUser` + `getUserBySupabaseId`), llama `supabase.auth.signOut({ scope: 'local' })`, `fireLog` de `USER_LOGOUT`, `revalidatePath('/')`, mismos mensajes que `handleLogoutAction` (4.4). Comentario: cierra solo esta tienda; el panel usa `handleLogoutAction` (global).
- [x] `features/auth/actions/index.ts:9`: exportar `handleStoreLogoutAction`.
- [x] `features/storefront/components/storefront-account-menu.tsx:20,37` y `storefront-mobile-menu.tsx:8,34`: importar y llamar `handleStoreLogoutAction` en lugar de `handleLogoutAction`. **No tocar** `handle-logout.action.ts`, `user-avatar-menu.tsx`, `logout-button.tsx` ni los `signOut()` de `danger-zone-container.tsx:65`, `AccountRemovedHandler.tsx:38` y `ensure-db-user.service.ts:103`.
- [x] `features/storefront/components/storefront-session-notice.tsx` (cliente): lee `auth_notice`, muestra `toast.error` de `sonner` una vez para los cuatro valores conocidos, limpia el parámetro con `router.replace` (6).
- [x] `app/[locale]/s/[subdomain]/layout.tsx`: montar `<Suspense fallback={null}><StorefrontSessionNotice /></Suspense>` dentro de `StorefrontLayout`.
- [x] `app/[locale]/s/[subdomain]/my-orders/page.tsx:63-66` y `profile/page.tsx:68-72`: si `getUserBySupabaseId` falla con sesión abierta, `redirect(\`/${locale}/s/${subdomain}\`)` en lugar del login (2.1 punto 2).
- [x] `messages/es.json` y `messages/en.json`: `storefront.sessionNotice.{expired,failed,unavailable,wait}` con los textos de 6, junto a `storefront.header`.
- [x] `planning/requirements.md` §3: anotar que el cierre de sesión quedó implementado con `handleStoreLogoutAction` (`local`) en la tienda y `handleLogoutAction` (global, sin cambios) en la raíz.
- [ ] Antes de mergear: anotar en `spec.md` §10.1 (A1) el valor de "Auth → Rate limits → Token verifications" del panel de Supabase (lo lee el usuario) y la decisión con Horacio.

**Criterio de terminado:** pruebas manuales 1 a 10 (incluida la 4b) de "Pruebas a mano" de `spec.md` (local) dan lo esperado; `bunx tsc --noEmit` sin
errores nuevos; `bunx eslint` limpio; tests de la etapa en verde. Para mergear a `main`, además: A1 anotado y revisado con Horacio,
`AUTH_HANDOFF_SECRET` en Vercel y revisión de seguridad de Horacio.

**Tests de la etapa**
- `__tests__/features/storefront/storefront-auth-url.test.ts`: los casos "store on its own subdomain" esperan la dirección de `start` con `next`, `locale` y `page`; un caso de vista previa de Vercel (`tenant---rama.vercel.app`) y uno de `x.lanzate.com` esperan el enlace de hoy; los del mismo host y `buildRootAppUrl` no cambian. Un caso para `buildLegacyStorefrontAuthUrl`.
- `__tests__/features/storefront/storefront-session-notice.test.tsx` (con `render-with-intl`): muestra el texto de cada uno de los cuatro avisos, ignora un valor desconocido, limpia el parámetro.
- `__tests__/features/auth/store-session/logout-scope.test.ts` (mockear `@/lib/supabase/server`, `getAuthUser`, `getUserBySupabaseId`, `fireLog`): `handleStoreLogoutAction()` llama `signOut({ scope: 'local' })`; `handleLogoutAction()` llama `signOut()` **sin opciones** (sigue global; el test deja escrito que el panel no cambia); las dos registran `USER_LOGOUT` y devuelven error (mensaje genérico) si `signOut` falla.
- `__tests__/features/storefront/storefront-logout-menus.test.tsx` (con `render-with-intl`, la acción mockeada): los dos menús llaman `handleStoreLogoutAction` y no `handleLogoutAction`.
- Siguen pasando (uno por uno con `bun test <archivo>`): `__tests__/features/storefront/storefront-order-action-session.test.ts`, `buyer-orders-action-session.test.ts`, `checkout-session-outcome.test.ts`, `features/auth/__tests__/claim-actions.test.ts`, `claim-panel.test.ts`, `claimed-orders-banner.test.ts`.

**Prueba manual:** la sección "Pruebas a mano" de `spec.md`, pasos 1 a 10 en local (incluida la 4b; la 6 es "otros dispositivos", con un paso opcional para ver si cambiar la contraseña cierra la sesión de la tienda). Después de
mergear a `main`, los de producción.

**Estimación:** 0,75 a 1,25 días.

---

## Estimación total

| Etapa | Estimación |
|---|---|
| 1. Piezas puras | 0,75 día |
| 2a. Pruebas de Supabase, datos y servicios | 1 a 1,25 días |
| 2b. Rutas y proxy | 0,5 a 0,75 día |
| 3. Conectar la tienda y cierre de sesión de la tienda | 0,75 a 1,25 días |
| **Total** | **3 a 4 días** |

Supuestos: una sesión por etapa con su revisión de código y sus tests; el usuario hace las pruebas P-A a P-F el mismo día en que se
las piden (el punto de control de la etapa 2a no espera más de medio día); la revisión de seguridad de Horacio entra en el mismo día que
se la pide; P-A da que `verifyOtp` acepta el `hashed_token` de `generateLink` (si solo anda con `'email'`, sin costo extra; si no anda con
ninguno, el trabajo se detiene y hay que replantearlo); no hace falta tabla nueva. No incluye la prueba en producción (media hora, después
del merge a `main`) ni la espera de la decisión de A1 con Horacio.

**Fuera de estas etapas (decisión pendiente, `spec.md` 4.5 y T18):** que cambiar la contraseña cierre las demás sesiones (`signOut({ scope: 'others' })` en `handle-change-password.action.ts`). Sería una etapa 4 de unos 0,25 día, sin depender de las demás; no se implementa salvo decisión del usuario.
  - **Actualización (2026-11-28):** Arturo decidió hacerla. Quedó implementada como trabajo aparte, también para «olvidé mi contraseña», en la rama `feature/password-change-close-sessions`: ver `../2026-11-28-password-change-sessions/spec.md`. Estado allí (código revisado; faltan tests, prueba manual y la revisión de Horacio).
