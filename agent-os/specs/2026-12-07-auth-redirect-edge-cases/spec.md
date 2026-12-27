# Casos borde del redirect de login: diseño técnico

Rama `fix/auth-redirect-edge-cases` (desde `dev` v0.115.0). Requisitos en `planning/requirements.md`. Sigue a `../2026-11-29-login-redirect-param/` (mergeado).

## 1. Resumen

- **Se construye:** (1) el callback de OAuth (`app/auth/callback/route.ts`) conserva `?redirect=` en todas las redirecciones al login por cancelación o error; (2) el proxy manda a quien tiene sesión y abre `/login` o `/signup` con `?redirect=` al destino pedido en lugar de `/dashboard`, con una cookie técnica de un salto (~30 s) que corta cualquier bucle en el segundo salto.
- **Cómo:** dos funciones puras nuevas en `features/auth/utils/` (más una constante de la cookie) que reutilizan `safeAuthRedirectValue` / `resolveAuthRedirect` / `isAuthRoute` / `getPathnameWithoutLocale`; el callback y el proxy solo las llaman.
- **No se construye:** cambios de esquema, variables de entorno, traspaso de sesión, `lib/supabase/*`, el camino feliz del callback, el mensaje de «misma contraseña», el login con Facebook, el matcher de `.png`/`.svg`.
- **Etapas:** 2, mergeables por separado (callback, proxy). Sin interfaz ni textos nuevos.
- **Zona de Horacio** (autenticación): `proxy.ts` y `app/auth/callback/route.ts`. Avisarle y que revise el PR.

## 2. Estado del código de partida

| Qué | Dónde | Qué cambia |
|---|---|---|
| Callback: rama `error` (cancelación) | `app/auth/callback/route.ts:61-66` | `info=oauth_cancelled` sin `redirect` -> agrega `redirect` |
| Callback: rama `error` (otro error) | `route.ts:68-72` | idem |
| Callback: falta `code` | `route.ts:75-82` | idem |
| Callback: intercambio fallido | `route.ts:91-97` | idem |
| Callback: usuario no leído | `route.ts:102-108` | idem |
| Callback: usuario no creado | `route.ts:159-180` | idem |
| Callback: error inesperado | `route.ts:246-252` | idem |
| Callback: lectura de `redirect` (solo camino feliz) | `route.ts:194` | se sube al principio de `GET` (una sola lectura); el camino feliz usa la misma variable, sin cambio de comportamiento |
| Quien arma la dirección de vuelta con `redirect` | `handle-google-login.action.ts:57-58`, `handle-facebook-login.action.ts:57-58` (también `handle-signup.action.ts:67-68`, `handle-resend-signup-confirmation.action.ts:64-65`) | **no cambian**: ya escriben `redirect` ya validado |
| Proxy: redirección de quien tiene sesión en ruta de autenticación | `proxy.ts:96-101` | usa `?redirect=` si pasa la regla (y pone la cookie de un salto); con la cookie presente ignora `redirect`, la borra y va a `/dashboard`; si no, `/dashboard` (query como hoy) |
| Cookies `lz-*` del traspaso de sesión (referencia de nombre y atributos) | `lz-store-logout`, `lz-store-session-state` (tests en `__tests__/features/auth/store-session/`) | solo referencia; la cookie nueva sigue el prefijo |
| `AUTH_ROUTES = ['/login','/signup']` | `features/auth/constants/routes.ts:25` | sin cambio |
| `isAuthRoute` (usa `startsWith`) / `getPathnameWithoutLocale` (`LOCALE_PATH_REGEX = /^\/([a-z]{2})(\/.*)?$/`) | `features/auth/utils/routeGuards.ts:42,76`; `features/auth/constants/validation.constants.ts:11` | sin cambio; se reutilizan |
| `resolveAuthRedirect` / `safeAuthRedirectValue` | `features/auth/utils/resolve-auth-redirect.ts:24,68` | sin cambio; se reutilizan |
| `buildLoginRedirectValue` (proxy, sin sesión) | `features/auth/utils/build-login-redirect.ts:17`; usada en `proxy.ts:126` | sin cambio |
| Matcher del proxy | `proxy.ts:177` | sin cambio: **excluye `auth/callback`, `auth/confirm`, `auth/store-session`**, así que el proxy nunca toca el callback |
| Compuerta `deletion_pending` | `proxy.ts:103-115` | sin cambio; queda **después** del bloque de rutas de autenticación |
| `/store-session/continue` | no figura en `AUTH_ROUTES` ni `PROTECTED_ROUTES`; fijado por `__tests__/features/auth/store-session/route-guards-store-continue.test.ts` | sin cambio |
| Tests del callback | **no hay ninguno** (`Grep` de `auth/callback` en `__tests__/` solo da el matcher del proxy y `subdomain-routing.test.ts`; el filtro `callback` solo agarra `features/profile/__tests__/facebook-callback.test.ts`, que es de otra cosa) | se crea `__tests__/app/auth/callback-route.test.ts` |
| Tests del proxy | `__tests__/proxy/proxy.test.ts` (mockea `hasValidSession` con `mockIsAuthenticated` y `updateSession`; ya hay dos casos de sesión en `/login` y `/signup`, `:80-100`) | se amplía |

Otros caminos que mandan al login con `redirect` (no cambian, pero interactúan con la etapa 2; la cookie de un salto los cubre, ver 4.2 y sección 8): `invite/[token]/page.tsx:65,83`, `profile/my-orders/page.tsx:34`, `get-store-continue-view.service.ts:52-66`, `start-store-session.service.ts:115`.

## 3. Modelo de datos

Sin cambios. Sin migración, sin índices, sin `onDelete`.

## 4. Reglas del servidor

### 4.1 Callback: conservar `redirect` en las ramas de error (etapa 1)

- **Entrada:** `GET /auth/callback?locale=<l>&redirect=<valor>&code=...|error=...`. Sin esquema Yup (ya no lo tiene: es un Route Handler que lee `URLSearchParams`). El único dato nuevo que se usa antes del `try` es `redirect`.
- **Permisos:** ninguno (es público, el proxy lo excluye).
- **Validación:** `const safeRedirect = safeAuthRedirectValue(url.searchParams.get('redirect')) ?? null` se calcula **una vez**, justo después del `locale` (hoy está en `:194`). Se elimina la lectura de `:194` y el camino feliz usa esa variable: mismo valor, mismo resultado. Valores no aceptados (otro sitio, `//x`, `\`, `javascript:`, vacío) quedan en `null` y no se reenvían. **Hoist fuera del `try`:** hoy esa lectura vive dentro del `try` (un error iría a `unexpected_error`); al subirla, una excepción sería un 500. No pasa en la práctica: `resolveAuthRedirect` captura sus `new URL` y devuelve `null` ante cualquier valor raro. Se deja un comentario de una línea en el callback que lo dice.
- **Función nueva** `features/auth/utils/build-callback-login-url.ts`:

```ts
export function buildCallbackLoginUrl(
  origin: string,
  locale: string,
  params: { info?: string; error?: string; message?: string },
  safeRedirect: string | null,
): URL
```

  Crea `new URL(`/${locale}/login`, origin)`, escribe en este orden `info`, `error`, `message` (solo los presentes, mismos nombres y valores que hoy) y al final `redirect` si `safeRedirect` es no vacío. **Una sola validación en el callback** (la de `safeRedirect`); la función recibe el valor ya validado. Por defensa, y con un comentario de una línea que lo explica (idempotent re-check so a future caller cannot forward an unchecked value), lo pasa otra vez por `safeAuthRedirectValue` antes de escribirlo (devuelve el mismo valor o `undefined`). Es la única segunda pasada y se deja a propósito: la función es el único punto que escribe `redirect` en el login desde el callback. El valor no lleva prefijo de idioma (igual que hoy), así que el formulario de login lo usa tal cual.
- **Cada una de las 7 ramas** pasa a `return NextResponse.redirect(buildCallbackLoginUrl(url.origin, locale, {...}, safeRedirect))` con los mismos `info`/`error`/`message` que hoy.
- **Transacción y bloqueos:** ninguno nuevo. Efectos: `console.error` existentes, sin eventos ni notificaciones nuevas.
- **Errores:** sin claves nuevas; `LoginPageMessage` ya lee `info`/`error`/`message`.
- **Caso `user_creation_failed`:** `deleteAuthUserData` y el `message` (`email_already_exists` / `account_creation_failed`) no cambian; solo se suma `redirect`.
- **Análogo:** misma validación y misma forma que las cuatro acciones que escriben `/auth/callback?...&redirect=` (por ejemplo `handle-google-login.action.ts:57`).

### 4.2 Proxy: sesión en `/login` o `/signup` con `?redirect=` (etapa 2)

- **Función nueva** `features/auth/utils/resolve-signed-in-auth-redirect.ts` (pura, sin APIs de Next):

```ts
export type SignedInAuthRedirect =
  | { kind: 'path'; pathname: string; search: string; hash: string } // pathname without locale
  | { kind: 'url'; value: string };

export function resolveSignedInAuthRedirect(raw: string | null | undefined): SignedInAuthRedirect | null
```

  Reglas:
  1. `const resolved = resolveAuthRedirect(raw)`; si es `null` -> `null`.
  2. `kind: 'path'`: se parsea con `new URL(resolved.value, 'http://placeholder.invalid')` (normaliza `..` y `.`) y se separan `pathname`, `search`, `hash`. Si falla el parseo -> `null`.
  3. `kind: 'url'`: se parsea `resolved.value`; para el control de bucle se usa su `pathname`.
  4. **Control de bucle:** el pathname (en minúsculas, y también decodificado con `decodeURIComponent` dentro de `try`; si el decodificado falla se usa solo el crudo) pasa por `getPathnameWithoutLocale` y, si `isAuthRoute(...)` es verdadero -> `null` (el proxy cae a `/dashboard`). Cubre `/login`, `/signup`, `/es/login`, `/login?redirect=...`, `/login/`, y direcciones completas como `https://x.lanzate.app/en/login`. `isAuthRoute` usa `startsWith`, así que también descarta `/loginfoo`: se acepta (nadie manda ahí a propósito).
  5. No se descartan `/auth/*` ni `/store-session/continue` como destino: no son rutas de autenticación del proxy y no producen bucle (el proxy no las redirige). Sí queda dicho que **el proxy no cambia nada para esas rutas** (requisito 4).
  6. Devuelve `{ kind: 'path', ... }` o `{ kind: 'url', value: resolved.value }`.

- **Cookie de un salto (decisión D3, opción D).** Archivo nuevo `features/auth/constants/auth-redirect-hop.constants.ts` (para no tocar `routes.ts`):

```ts
export const AUTH_REDIRECT_HOP_COOKIE = 'lz-auth-redirect-hop'; // same lz- prefix as lz-store-logout / lz-store-session-state
export const AUTH_REDIRECT_HOP_MAX_AGE_SECONDS = 30;
```

  Atributos al ponerla (salen de `getAuthRedirectHopCookieOptions()`, ver nota (d)): valor `'1'`, `httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`, `path: '/'`, `maxAge: 30`. Sin `domain` (queda en el host de la raíz; no viaja a las tiendas). Al usarse se borra con los mismos atributos y `maxAge: 0` (así el navegador la reemplaza). Mismo estilo que las cookies `lz-*` del traspaso de sesión.

- **Cambio en `proxy.ts:96-101`:**

```ts
if (isAuthenticated && isAuthRoute(pathnameWithoutLocale)) {
  const hopCookie = request.cookies.get(AUTH_REDIRECT_HOP_COOKIE)?.value === '1';
  // Second hop in a row (page -> /login?redirect -> page -> /login?redirect): break the loop.
  const target = hopCookie
    ? null
    : resolveSignedInAuthRedirect(request.nextUrl.searchParams.get('redirect'));

  if (target) {
    const destination = target.kind === 'url'
      ? new URL(target.value)
      : new URL(`/${locale}${target.pathname === '/' ? '' : target.pathname}${target.search}${target.hash}`, request.nextUrl.origin);
    const response = NextResponse.redirect(destination);
    // Only for this same host: a cookie here is never read back from another store's
    // host, and would only swallow a legit redirect later.
    if (destination.host === request.nextUrl.host) {
      response.cookies.set(AUTH_REDIRECT_HOP_COOKIE, '1', getAuthRedirectHopCookieOptions());
    }
    return response;
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${locale}/dashboard`;   // query kept as today (decision D4)
  const response = NextResponse.redirect(url);
  if (hopCookie) response.cookies.set(AUTH_REDIRECT_HOP_COOKIE, '', { ...getAuthRedirectHopCookieOptions(), maxAge: 0 });
  return response;
}
```

  Notas: (a) `request.nextUrl.origin` conserva el host de la dirección actual, por eso el destino ruta queda en el mismo sitio. (b) **D4 = no tocar la query** al ir a `/dashboard`: el comportamiento actual de ese destino queda igual (hoy `clone()` arrastra la query de `/login`). Es una decisión diferida (ver D4). (c) Un destino de tipo dirección sale con 307 como el resto de los redirects del proxy. (d) Las opciones salen de la función `getAuthRedirectHopCookieOptions()` en `features/auth/constants/auth-redirect-hop.constants.ts`, evaluada en cada petición (no una constante de módulo: `proxy.test.ts` importa el proxy una sola vez y no podría cambiar `NODE_ENV` después). Devuelve `{ httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 30 }`. `secure` se prueba con un test de esa función sola, no a través del proxy.
  (e) **Cuándo se pone:** solo si hay destino aceptado y es del mismo host que la petición (un destino ruta siempre lo es; una dirección solo si es de la raíz, por ejemplo `/auth/store-session/issue?...`). Un destino que sea ruta de autenticación nunca llega acá (lo descarta `resolveSignedInAuthRedirect`). **No se pone** cuando cae a `/dashboard` (no hay nada que cortar: `/dashboard` no manda a `/login?redirect=`), ni cuando el destino es otra tienda (otro host).
  (f) **Cuándo se usa:** con la cookie presente y sesión en `/login` o `/signup`, el `redirect` se ignora aunque sea válido, se borra la cookie y se va a `/<locale>/dashboard`. Después de usarla no queda nada: un nuevo intento funciona normalmente.
  (g) Vence sola a los 30 s. Si la persona llegó bien al destino y, dentro de esos 30 s, abre otra vez `/login?redirect=` con sesión, va a `/dashboard` y no al destino: un solo caso de borde, aceptado (es el precio de cortar el bucle sin estado en el servidor).
  (h) La rama sigue **antes** de la compuerta `deletion_pending`; no se mueve.

- **Páginas con el patrón que dispara el bucle** (la clase completa, hallazgo 1 de la revisión 1). Todas mandan a `/login?redirect=<ellas mismas o su continuación>` porque su propia verificación de sesión falla mientras el proxy, que solo mira el JWT con `getClaims()` (`features/auth/utils/supabaseProxy.ts:64`), cree que hay sesión:
  1. `app/[locale]/(public)/invite/[token]/page.tsx:62-84` (usuario sin fila en `users`; `getSession` no valida).
  2. `app/[locale]/(private)/profile/my-orders/page.tsx:31-35` (`getUser()` valida contra Supabase y falla con la sesión revocada).
  3. `features/auth/services/get-store-continue-view.service.ts:52-66` (la pantalla `/store-session/continue` arma `loginUrl` con `redirect=<issueUrl>`).
  4. `features/auth/services/start-store-session.service.ts:115` (camino `start`/`issue` del traspaso de sesión de tienda).

  Sin la cookie, la etapa 2 haría: página -> `/login?redirect=<página>` -> proxy (sesión por JWT) -> la misma página -> ..., hasta `ERR_TOO_MANY_REDIRECTS` mientras el JWT siga vigente. **Con la cookie, el bucle se corta en el segundo salto:** el primer paso pone la cookie y va a la página; la página vuelve a `/login?redirect=` y el proxy, al ver la cookie, ignora `redirect`, la borra y manda a `/dashboard`. Lo que pasa después es lo de hoy (con sesión inútil, `private-shell.tsx:62-63` -> `/login` sin `redirect` -> proxy -> `/dashboard` -> ...: un bucle que ya existe y que esta rama no cambia ni agrava). **Aclaración para el QA:** con una sesión realmente inútil (token revocado, JWT vigente) el navegador puede seguir mostrando `ERR_TOO_MANY_REDIRECTS` por ese bucle de `PrivateShell`, que queda fuera de alcance; lo nuevo es que el corte propio de esta rama ocurre en el segundo salto. Lo que la cookie garantiza, y lo que se prueba a mano, es el caso de sesión **válida**: dos aperturas seguidas de `/es/login?redirect=%2Finvite%2Fx`, la primera va a la invitación y deja la cookie, la segunda va a `/es/dashboard` y la borra. `claim/page.tsx:25` y `(legal)/layout.tsx:9` mandan a `/login` sin `redirect`: no activan la rama nueva.
- **Idioma:** el de la dirección actual (`locale` de `proxy.ts:93-94`). El valor no lleva idioma, igual que el que escribe `buildLoginRedirectValue`.
- **Bucles:** el destino ruta nunca es `/login`/`/signup`; `/store-session/continue` y `/auth/*` no pasan por esta rama (la condición es `isAuthRoute`); `/auth/callback`, `/auth/confirm` y `/auth/store-session` ni entran al proxy (matcher). El bucle de sesión inútil (lista de arriba) lo corta la cookie de un salto. Un destino protegido (`/dashboard/stores`) se resuelve en la petición siguiente: ahí el proxy ya lo deja pasar o aplica la compuerta.
- **`deletion_pending`:** la rama nueva está **antes** de la compuerta (igual que la actual). Si el destino es protegido y `deletion_pending=1`, la compuerta de la petición siguiente manda a `/profile/danger` (dos saltos, como hoy con `/dashboard`). Si el destino no es protegido (por ejemplo `/invite/<token>` o una tienda), la compuerta no aplica, igual que hoy para esos caminos.
- **Transacción, eventos, errores:** no aplica (no toca la base).

## 5. Cambios en código existente

| Archivo | Cambio | Por qué |
|---|---|---|
| `app/auth/callback/route.ts` | calcula `safeRedirect` antes de `error`; 7 ramas usan `buildCallbackLoginUrl`; borra la lectura de `:194`; comentario de cabecera: lista de ramas que conservan `redirect` | requisito 1 y 2 |
| `features/auth/utils/build-callback-login-url.ts` (nuevo) | arma la URL de login | no repetir 7 veces `new URL`/`searchParams.set`, y poder probarla sola |
| `proxy.ts` | rama de `:96-101` (destino y cookie de un salto); imports de `resolveSignedInAuthRedirect` y de las constantes de la cookie; actualizar el punto 5 del comentario de cabecera (`:31`) | requisito 3 y 4; decisión D3 |
| `features/auth/constants/auth-redirect-hop.constants.ts` (nuevo) | nombre `lz-auth-redirect-hop`, 30 s y la función `getAuthRedirectHopCookieOptions()` | un solo lugar para proxy y tests; `secure` se evalúa por petición y se prueba solo |
| `features/auth/utils/resolve-signed-in-auth-redirect.ts` (nuevo) | regla de destino y de bucle | pura, probable sin el proxy |

Recorrido de todos los caminos que llegan a `/login`, `/signup` o escriben `redirect` (verificado con `Grep`): `handle-google-login`, `handle-facebook-login`, `handle-signup`, `handle-resend-signup-confirmation` (escriben `redirect` en la ida; no cambian); `proxy.ts:126` (sin sesión, no cambia); `invite/[token]/page.tsx:65,67,83`, `my-orders/page.tsx:34`, `get-store-continue-view.service.ts:52-66`, `start-store-session.service.ts:115` (mandan al login con `redirect`; sin cambio, los cubre la cookie, ver 4.2 y sección 8); `private-shell.tsx:63`, `claim/page.tsx:25` y `(legal)/layout.tsx:9` mandan a `/login` **sin** `redirect` (sin cambio de comportamiento: la rama nueva no se activa). Tampoco hay otras escrituras de pagos, órdenes ni reembolsos involucradas: el trabajo es solo de rutas.

No se tocan: `handle-*.action.ts`, `login-form`/`signup-form`, `lib/supabase/*`, `features/auth/constants/routes.ts`, el matcher.

## 6. Interfaz

Sin pantallas ni componentes nuevos, sin textos nuevos (`messages/*.json` sin cambios). Lo visible: al cancelar con Google el login muestra el mismo aviso de siempre (`info=oauth_cancelled`) y, con `redirect` en la dirección, el destino queda guardado para el siguiente inicio de sesión.

## 7. Permisos

Ninguno nuevo. El callback es público; el proxy decide solo por sesión (`hasValidSession`).

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Cancelar Google/Facebook con `redirect` válido | login con `info=oauth_cancelled&redirect=...` | `buildCallbackLoginUrl` (4.1) |
| `redirect` inseguro en el callback (`//evil.com`, `https://evil.com`, `javascript:`, `\`) | se descarta, el login queda como hoy | `safeAuthRedirectValue` al inicio de `GET` |
| `redirect` ausente o vacío | sin cambios | idem |
| Error en medio del camino con `code` (intercambio, usuario, creación) | también conserva `redirect` | las 7 ramas |
| `redirect` con dirección completa de una tienda en el callback | se reenvía tal cual al login (el login ya sabe resolverlo) | `resolveAuthRedirect` |
| Con sesión, `/es/login?redirect=/dashboard/stores?tab=2` | `/es/dashboard/stores?tab=2` | 4.2 |
| Con sesión, `redirect=https://tienda.lanzate.app/es/s/tienda/checkout` | redirección a esa dirección | 4.2 (`kind: 'url'`) |
| Con sesión, `redirect=/login`, `/signup`, `/es/login`, `/login?redirect=/login`, `/%6Cogin` | `/<locale>/dashboard` | control de bucle (4.2 regla 4) |
| Con sesión, `redirect=//evil.com`, `https://evil.com`, vacío, ausente | `/<locale>/dashboard` | `resolveAuthRedirect` devuelve `null` |
| Con sesión, `redirect=/` | `/<locale>` | 4.2 (la ruta `/` no deja barra doble) |
| Con sesión y `deletion_pending=1`, `redirect=/dashboard` | `/es/dashboard` y luego la compuerta manda a `/profile/danger` | compuerta de `proxy.ts:103-115`, sin cambio |
| `redirect` que ya trae idioma (`/es/profile`) | queda `/es/es/profile` (no existe) | **igual que hoy tras el login** (el formulario antepone el idioma); no se corrige aquí. El proxy y las acciones nunca escriben el idioma dentro del valor |
| **Sesión que el proxy cree válida pero la página no** (invitación, `my-orders`, `/store-session/continue`, traspaso `start`/`issue`): mandan a `/login?redirect=<ellas>` | primer salto: el proxy va a la página y pone la cookie; segundo salto: con la cookie ignora `redirect`, la borra y va a `/dashboard` (bucle cortado) | 4.2, cookie `lz-auth-redirect-hop` (D3) |
| Cookie presente, `redirect` válido, sesión en `/login` | se ignora `redirect`, se borra la cookie, `/<locale>/dashboard` | 4.2 (f) |
| Cookie ausente o vencida (más de 30 s) | como sin cookie: va al destino y la vuelve a poner | 4.2 |
| **Dos pestañas** | la cookie es del navegador, no de la pestaña: lo que una activó afecta a la otra durante 30 s (su `/login?redirect=` va a `/dashboard`). Mismo caso aceptado que (g) | 4.2 (g) |
| **Precarga (`prefetch`)** de un `<Link>` a `/login?redirect=` con sesión | el `Set-Cookie` también se acepta en una precarga y activaría el corte. Hoy no existe un enlace así a la raíz desde páginas con sesión (los de la tienda son entre hosts y no se precargan); queda anotado para quien agregue uno | sin cambio; nota |
| **Invitación sin idioma**: `invite/[token]/page.tsx:65,83` manda a `/login?redirect=` sin idioma | el proxy usa el idioma por defecto (`es`): una persona en `/en` vuelve a `/es/invite/<token>`. Igual que hoy con `/dashboard`, pero ahora se ve en el destino | `locale` de `proxy.ts:93-94`; aceptado, fuera de alcance |
| Destino de otra tienda (otro host) | no se pone la cookie (no viajaría a ese host y solo taparía un `redirect` legítimo después); la tienda no tiene la sesión, así que no hay bucle automático | 4.2 (e) |
| Destino que cae en `/dashboard` (inválido o ausente) | no se pone la cookie | 4.2 (e) |
| Llegó bien al destino y en menos de 30 s abre otra vez `/login?redirect=` con sesión | va a `/dashboard`, no al destino (aceptado) | 4.2 (g) |
| **Tienda en modo sin traspaso** (`AUTH_HANDOFF_SECRET` ausente): quien ya tiene sesión solo en la raíz toca «Iniciar sesión» en una tienda (`storefront-auth-url.ts:81-93`, `/login?redirect=<dirección de la tienda>`) | antes caía en `/dashboard`; ahora vuelve a la tienda **como invitado** (las cookies no se comparten entre hosts), sin aviso y sin bucle (hay que tocar otra vez). Es lo que pide el requisito 3. Con el traspaso activo, `start` resuelve el caso antes del login | prueba manual 11 de la etapa 2; sin cambio de diseño |
| `redirect` con `/LOGIN`, `/es/Login`, `/login;x` o una dirección de tienda cuyo path es `/es/login` | no son destinos (`null`), van a `/dashboard`: el control pasa a minúsculas y usa `startsWith` | `resolveSignedInAuthRedirect` |
| Cancelar OAuth cuando el proveedor no devuelve el parámetro `redirect` | el callback ve solo lo que viene en la dirección; Supabase devuelve la `redirectTo` original con `error=...` agregado, y esa lleva `redirect` | verificar a mano (prueba manual 1) |
| Sin conexión | no aplica: son redirecciones del servidor | -- |
| Concurrencia | no hay estado compartido ni escrituras nuevas | -- |

## 9. Tests

Solo unitarios. **Nunca** `*.integration.test.ts`, nunca `bun run test` sin filtro. Antes de cada filtro, listar lo que agarra (comando de `agent-os/standards/feature-pipeline.md` sección 4). Lo que agarra cada filtro **hoy** (verificado):

| Filtro | Archivos |
|---|---|
| `callback-route` | ninguno todavía; tras la etapa 1: `__tests__/app/auth/callback-route.test.ts` |
| `callback-login-url` | ninguno todavía; tras la etapa 1: `__tests__/features/auth/build-callback-login-url.test.ts` |
| `signed-in-auth-redirect` | ninguno todavía; tras la etapa 2: `__tests__/features/auth/resolve-signed-in-auth-redirect.test.ts` |
| `proxy` | `__tests__/proxy/proxy.test.ts`, `__tests__/proxy/subdomain-routing.test.ts`, `__tests__/features/auth/store-session/proxy-matcher.test.ts` |
| `auth-redirect` | `__tests__/features/auth/resolve-auth-redirect.test.ts` (también agarrará `resolve-signed-in-auth-redirect.test.ts` si se llama así: está bien, ninguno es de base) |
| `route-guards` | `__tests__/features/auth/store-session/route-guards-store-continue.test.ts` |
| `login-redirect` | ninguno hoy; el que existe se llama `build-login-redirect` (`__tests__/features/auth/build-login-redirect.test.ts`): usar `build-login-redirect` |

**Evitar el filtro `oauth`**: agarra `__tests__/features/auth/workflows/oauth-flow.integration.test.tsx` (integración). Evitar también `callback` a secas (agarra `features/profile/__tests__/facebook-callback.test.ts`, de otra cosa). Si algún listado muestra un `.integration.`, correr los archivos uno por uno con `bun test <archivo>`.

**Cómo se prueba el callback sin red ni base** (no había tests): se importa el `GET` real de `@/app/auth/callback/route` y se mockean las costuras con `mock.module` antes del `await import`, siguiendo `__tests__/features/auth/actions/password-sessions.test.ts` y `__tests__/proxy/proxy.test.ts`:
- `@/lib/supabase/server` -> `createClient` devuelve `{ auth: { exchangeCodeForSession, getUser } }` con `mock`s configurables por test.
- `@/features/auth/data` (barril) -> `mockBarrelExports('features/auth/data/index.ts', { getUserBySupabaseId, updateUserData })`.
- `@/features/auth/data/delete-auth-user.data` -> `{ deleteAuthUserData: mock(async () => {}) }`.
- `@/features/auth/services` (barril) -> `mockBarrelExports('features/auth/services/index.ts', { ensureDbUserService })`.
- `@/features/storefront/orders/data/count-claimable-orders-by-email.data` -> `{ countClaimableOrdersByEmailData: mock(async () => 0) }`.
- `next/headers` -> `{ headers: async () => new Headers() }`.
- Se usa `new Request('http://localhost:3000/auth/callback?...')` y se lee `response.headers.get('location')`. `NEXT_PUBLIC_APP_URL=http://localhost:3000` en el test para el caso de dirección completa. No se mockea `next-intl`, `nuqs` ni `@/i18n/navigation` (el callback no los usa).
- Nada toca la red ni `prisma`: el `data` real nunca se importa (`mock.module` reemplaza antes de evaluar).

**Etapa 1**
- `build-callback-login-url.test.ts`: orden `info`/`error`/`message`/`redirect`; sin `redirect` no se agrega; con `//evil.com` o `https://evil.com` no se agrega (defensa extra); dirección completa de la app se conserva codificada; el idioma va en la ruta.
- `callback-route.test.ts`: cada una de las 7 ramas con `redirect=/dashboard/stores?tab=2` (el login lleva `redirect` igual y los parámetros que ya tenía), sin `redirect`, y con `//evil.com`, `https://evil.com`, `javascript:alert(1)` (no se reenvían); camino feliz sin cambio: `accept-terms?redirect=<destino>` para quien necesita términos, `/<locale>/<destino>` para quien no, dirección completa de tienda como redirección absoluta, `claim?count=2&redirect=...` con órdenes reclamables, `/dashboard` sin `redirect`; `locale` inválido cae a `es`.
- Siguen pasando: `resolve-auth-redirect.test.ts`, `build-login-redirect.test.ts`.

**Etapa 2**
- `resolve-signed-in-auth-redirect.test.ts`: ruta con query y hash, dirección de la app y de una tienda (`kind: 'url'`), `/` , `/login`, `/signup`, `/es/login`, `/login/`, `/login?redirect=/login`, `/%6Cogin`, `/a/../login`, `/LOGIN`, `/es/Login`, `/login;x`, dirección completa con `/en/login`, dirección de tienda con path `/es/login`, `//evil.com`, `https://evil.com`, `\`, vacío, `null`, `undefined`.
- `proxy.test.ts` (ampliar, `mockIsAuthenticated = true`): `/es/login?redirect=/dashboard/stores%3Ftab%3D2` -> `/es/dashboard/stores?tab=2`; `/en/signup?redirect=/profile` -> `/en/profile`; dirección completa de tienda -> esa dirección; `/es/login?redirect=/login` -> `/es/dashboard`; `redirect=//evil.com` -> `/es/dashboard`; sin `redirect` -> `/dashboard` (sigue); `redirect=/` -> `/es`; con `redirect` inválido a `/dashboard` la query de la dirección se conserva como hoy (fija D4); con cookie `deletion_pending=1` y `redirect=/dashboard` la respuesta es `/es/dashboard` y una segunda petición a `/es/dashboard` va a `/es/profile/danger`; `/es/store-session/continue` con sesión no es redirección; los 7 casos y los 9 de `login redirect param` y los de tienda ajena siguen verdes.
- **Cookie de un salto** (en `proxy.test.ts`; se lee con `response.cookies.get('lz-auth-redirect-hop')` y el `set-cookie`): (1) **puesta** al redirigir a un destino ruta aceptado, con `httpOnly`, `sameSite=lax`, `path=/`, `max-age=30` (el `secure` no se prueba acá: ver el test de la función más abajo); (2) puesta también con destino dirección del mismo host; (3) **bucle cortado**: `/es/login?redirect=/invite/abc` con `cookie: lz-auth-redirect-hop=1` -> `/es/dashboard`, y la respuesta la borra: `max-age=0` **y** `path=/`, `httpOnly` y `sameSite=lax` (si no coinciden con los de la cookie puesta, el navegador no la reemplaza); (4) **ausente** o **vencida** (no viaja en la petición): sigue yendo al destino; valor distinto de `1` (`0`, vacío) no cuenta; (5) **no se pone** cuando cae a `/dashboard` (inválido, `/login`, `//evil.com`, ausente); (6) no se pone con destino de otro host: petición en `localhost:3000` con `redirect=http://test.localhost:3000/es` (fija la comparación de `host`); (7) secuencia de bucle: petición 1 con sesión a `/es/login?redirect=/invite/abc` -> `/es/invite/abc` con cookie; petición 2 con esa cookie -> `/es/dashboard` y cookie borrada; petición 3 sin cookie con `redirect` válido vuelve a funcionar; (8) con `deletion_pending=1` y la cookie, la rama sigue antes de la compuerta (va a `/es/dashboard`; la petición siguiente a `/es/dashboard` cae en `/profile/danger`).
- `__tests__/features/auth/auth-redirect-hop-constants.test.ts` (nuevo, prueba la función sola): `getAuthRedirectHopCookieOptions()` devuelve `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `maxAge: 30`; `secure` es `false` con `NODE_ENV=test` y `true` con `NODE_ENV=production` (el test cambia `process.env.NODE_ENV` y lo restaura en `afterEach`). Lo agarra el filtro `auth-redirect` (no es de base).
- Siguen pasando: `proxy-matcher.test.ts`, `route-guards-store-continue.test.ts`, `resolve-auth-redirect.test.ts`.

## 10. Decisiones técnicas

- ✅ **D1.** Dos funciones puras en `features/auth/utils/` (`build-callback-login-url.ts`, `resolve-signed-in-auth-redirect.ts`) en vez de lógica dentro del callback y del proxy: se prueban sin mockear nada y el callback/proxy quedan con una línea. Razón: es el patrón de `build-login-redirect.ts`.
- ✅ **D2.** Un destino de ruta nunca puede ser una ruta de autenticación (`isAuthRoute` sobre la ruta sin idioma, también decodificada); un destino que falla cae a `/dashboard`, no a "no hacer nada". Razón: pide el requisito 4; `/dashboard` es lo de hoy.
- ✅ **D3. Bucle con sesión que el proxy cree válida y la página no: cookie de un salto (opción D, decidida por el usuario el 2026-12-07).** Se descartaron A (aceptar), B (excluir `/invite/`) y C (reparar las páginas, zona de equipos). Razón: el proxy solo ve el JWT y cuatro páginas (lista en 4.2) mandan a `/login?redirect=` cuando su verificación falla; la cookie `lz-auth-redirect-hop` (30 s, httpOnly, lax, secure en producción, path `/`) corta el bucle en el segundo salto con ~15 líneas en `proxy.ts` y sin estado en el servidor. No se pone con destinos de otra tienda ni cuando se cae a `/dashboard`. La rama queda antes de la compuerta `deletion_pending`. **Zona de Horacio: avisarle antes.**
- ✅ **D4. No tocar la query al ir a `/dashboard`** (decisión del usuario, 2026-12-07). El comportamiento actual de ese destino queda igual (`clone()` arrastra la query de `/login`). **Decisión diferida:** si más adelante es más prolijo y no afecta el flujo, se limpia (`url.search = ''`). El coordinador agrega la fila al `refactor-log` al commitear.
- ✅ **D5.** Los valores `redirect` con idioma propio (`/es/profile`) no se corrigen: es el comportamiento del resto del flujo y el valor nunca lleva idioma cuando lo escribe la app.
- ✅ **D6.** El callback se prueba importando el `GET` real con `mock.module` de sus cinco costuras (sección 9); no se extrae el cuerpo a un servicio nuevo porque eso es refactor fuera de alcance y cambiaría el camino feliz.

## 11. Coordinación con la hoja de ruta

- **Ítems:** ninguno de `agent-os/audits/launch-roadmap-2026-11.md` (R-01 a R-51) trata esto; no choca con R-11, R-12, R-15 ni R-16. Es un arreglo de pulido de autenticación previo al lanzamiento público (14 al 18 de diciembre).
- **Archivos de zonas ajenas que se modifican** (avisar a Horacio antes y pedirle revisión del PR): `proxy.ts` (ahora también con la cookie `lz-auth-redirect-hop`) y `app/auth/callback/route.ts`. Archivos nuevos dentro de `features/auth/utils/` y `features/auth/constants/`, y tests. No se tocan migraciones, permisos de empleados, `isStockTracked` ni variables de entorno.
- **Estimación y fechas:** ~1,25 jornadas en total (etapa 1 media jornada, etapa 2 ~0,75 con la cookie), más una vuelta de revisión de plan y de código por etapa y la prueba manual. Entra holgado antes del 14/12. Si no entra todo, la etapa 1 (callback) es la mínima: arregla el caso de uso real (cancelar Google en una tienda). La etapa 2 es opcional para el hito: solo afecta a quien abre un enlace viejo de login con sesión.

## 12. Fuera de alcance

- El mensaje de contraseña igual a la actual (`fix/password-change-clear-message`).
- Probar el login con Facebook (el botón sigue deshabilitado).
- El matcher del proxy que no cubre `.png`/`.svg`, y la pasada de tildes de `es.json`.
- Reparar de raíz el bucle de sesión sin fila en `users` o revocada (la cookie de D3 solo lo corta; el bucle viejo `private-shell.tsx:63` -> `/login` -> `/dashboard` queda como hoy).
- Las redirecciones del proxy (`NextResponse.redirect`) descartan las cookies de sesión refrescadas por `updateSession` (quedan en `sessionResponse`). Ya pasa hoy en las otras redirecciones (`proxy.ts:96-101`, `:108-115`, `:118-129`); la rama nueva hereda el patrón y no lo agrava. Si Horacio quiere cerrarlo, son 3 líneas como `proxy.ts:152-154` (`sessionResponse.cookies.getAll().forEach(...)`).
- El bucle `PrivateShell` -> `/login` -> `/dashboard` con sesión realmente inútil: sigue mostrando `ERR_TOO_MANY_REDIRECTS` (ver 4.2).
- Limpiar la query al ir a `/dashboard` (D4, diferido).
- Corregir `redirect` que ya trae idioma.
- Refactor del callback a servicios.

## Cambios por revisión 1

- Hallazgo 1 (importante, bucle de D3): D3 pasa a ✅ opción D (cookie de un salto `lz-auth-redirect-hop`); se lista la clase completa de páginas (invitación, `my-orders`, `get-store-continue-view.service.ts:52-66`, `start-store-session.service.ts:115`) y se aclara que la cookie corta el bucle en el segundo salto (4.2, 8, 10); nombre, atributos, borrado al usarse y exclusión de destinos de otra tienda definidos; rama antes de `deletion_pending`; aviso a Horacio (11); tests de cookie (9).
- Hallazgo 2 (menor, tienda sin traspaso): fila en la sección 8 y punto 11 de la prueba manual de la etapa 2.
- Hallazgo 3 (menor, D4): D4 = no tocar la query; se quita `url.search = ''` del bloque y del test; queda anotada como decisión diferida.
- Hallazgo 4 (menor, doble validación): una validación en el callback y una pasada defensiva en la función, explicada con un comentario (4.1).

## Cambios por revisión 2

- Hallazgo 1 (menor, prueba manual 10): 4.2 aclara que con sesión inútil el bucle `PrivateShell` ya existente sigue (`ERR_TOO_MANY_REDIRECTS` posible, fuera de alcance); la prueba manual 10 se limita a sesión válida con dos aperturas seguidas (tasks.md).
- Hallazgo 2 (menor, cookies de sesión descartadas): anotado en la sección 12 con la salida de 3 líneas para Horacio.
- Hallazgo 3 (menor, casos borde): tres filas nuevas en la sección 8 (dos pestañas, precarga, invitación sin idioma).
- Hallazgo 4 (menor, testeabilidad de `secure`): `hopCookieOptions` pasa a `getAuthRedirectHopCookieOptions()` en el archivo de constantes (4.2 nota (d), sección 5); test propio de la función (sección 9) y se quita `secure` del test del proxy.
- Hallazgo 5 (menor, tests de cookie): el borrado exige `path=/`, `httpOnly`, `sameSite=lax` además de `max-age=0`; el test de otro host nombra `localhost:3000` y `test.localhost:3000`.
- Hallazgo 5 (menor, hoist fuera del `try`): línea en 4.1 que explica que no lanza, y comentario en el callback.
- Sugerencia de tests (pregunta b): `/LOGIN`, `/es/Login`, `/login;x` y dirección de tienda con `/es/login` agregados a los tests de la etapa 2 (9) y a la sección 8.
- Pregunta (e) (Supabase y `redirectTo`): sin cambio; sigue como supuesto verificable con la prueba manual 1 de la etapa 1.
