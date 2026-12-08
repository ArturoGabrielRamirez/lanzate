# Tareas: el login no pierde el destino al cancelar, y quien ya tiene sesión llega adonde pedía

Plan aprobado: 2026-12-07 (dos vueltas de revisión, solo menores, resueltos). Plan corregido tras la revisión 1 (decisiones D3 = cookie de un salto y D4 = no tocar la query, del 2026-12-07). Rama `fix/auth-redirect-edge-cases`. Diseño en `spec.md`. Dos etapas, cada una se puede mergear sola y deja la app andando. Zona de Horacio (autenticación): avisarle antes de tocar `proxy.ts` y `app/auth/callback/route.ts`.

Reglas de tests para todas las etapas: solo unitarios. Nunca `*.integration.test.ts`, nunca `bun run test` sin filtro. Antes de cada filtro, listar lo que agarra con el comando de `agent-os/standards/feature-pipeline.md` (sección 4). Hoy: `proxy` -> `__tests__/proxy/proxy.test.ts`, `__tests__/proxy/subdomain-routing.test.ts`, `__tests__/features/auth/store-session/proxy-matcher.test.ts`; `auth-redirect` -> `__tests__/features/auth/resolve-auth-redirect.test.ts`; `build-login-redirect` -> `__tests__/features/auth/build-login-redirect.test.ts`; `route-guards` -> `__tests__/features/auth/store-session/route-guards-store-continue.test.ts`. Filtros de los tests nuevos: `callback-route`, `callback-login-url`, `signed-in-auth-redirect` (hoy sin archivos). **No usar los filtros `oauth` (agarra `oauth-flow.integration.test.tsx`) ni `callback` a secas (agarra `features/profile/__tests__/facebook-callback.test.ts`, de otra cosa).**

## Etapa 1: cancelar o fallar el login con Google no pierde el destino

Estado: hecha (2026-12-07, ab7824f82; revisión de código 1: LISTO, `reviews/stage-1-code-review-1.md`; tests: `reviews/stage-1-tests-1.md`, 12 + 60 + 14 + 11 en verde; prueba manual aprobada salvo cancelar en Google en vivo, `reviews/stage-1-manual-1.md`)
**Depende de:** nada
**Objetivo:** todas las redirecciones al login del callback de OAuth conservan `redirect` cuando es seguro.

**Tareas**
- [x] `features/auth/utils/build-callback-login-url.ts` (nuevo): `buildCallbackLoginUrl(origin, locale, { info?, error?, message? }, safeRedirect)`; escribe `info`, `error`, `message` y al final `redirect` (pasado de nuevo por `safeAuthRedirectValue`).
- [x] `app/auth/callback/route.ts`: calcular `safeRedirect = safeAuthRedirectValue(url.searchParams.get('redirect')) ?? null` justo después de `locale`; quitar la lectura de `:194` y usar la variable. Dejar un comentario de una línea: sale del `try`, pero no lanza (`resolveAuthRedirect` captura sus `new URL`). La única validación del callback es esta; `buildCallbackLoginUrl` solo repite la pasada idempotente por defensa (también con comentario).
- [x] `app/auth/callback/route.ts`: las 7 ramas (`:61-66`, `:68-72`, `:75-82`, `:91-97`, `:102-108`, `:173-179`, `:246-252`) usan `buildCallbackLoginUrl` con los mismos `info`/`error`/`message` de hoy.
- [x] `app/auth/callback/route.ts`: actualizar el comentario de cabecera (qué ramas conservan `redirect`).
- [x] `Grep` de `/login` en `app/auth/callback/route.ts`: no queda ninguna redirección al login armada a mano.

**Criterio de terminado:** `/auth/callback?locale=es&redirect=%2Fdashboard%2Fstores&error=access_denied` redirige a `/es/login?info=oauth_cancelled&redirect=%2Fdashboard%2Fstores`; con `redirect=//evil.com` redirige a `/es/login?info=oauth_cancelled` (sin `redirect`); el camino feliz no cambió; `bunx tsc --noEmit` y `bunx eslint` sin errores nuevos; tests de la etapa verdes.

**Tests de la etapa** (los escribe `feature-tester`)
- `__tests__/features/auth/build-callback-login-url.test.ts` (nuevo): orden de parámetros, con y sin `redirect`, `//evil.com` y `https://evil.com` descartados, dirección completa de la app conservada, idioma en la ruta.
- `__tests__/app/auth/callback-route.test.ts` (nuevo): importa el `GET` real con `mock.module` de `@/lib/supabase/server`, `@/features/auth/data` (con `mockBarrelExports`), `@/features/auth/data/delete-auth-user.data`, `@/features/auth/services` (con `mockBarrelExports`), `@/features/storefront/orders/data/count-claimable-orders-by-email.data` y `next/headers` (como en `spec.md` sección 9; sin red ni base). Casos: las 7 ramas con `redirect` válido, sin `redirect`, y con `//evil.com`, `https://evil.com` y `javascript:alert(1)`; camino feliz (a `accept-terms?redirect=`, a `/<locale><destino>`, a dirección completa de tienda, a `claim?count=2&redirect=...`, a `/dashboard` sin `redirect`); `locale` inválido cae a `es`.
- Siguen pasando: `resolve-auth-redirect.test.ts`, `build-login-redirect.test.ts`.
- Comandos: `bun test __tests__/app/auth/callback-route.test.ts`, `bun test __tests__/features/auth/build-callback-login-url.test.ts` (por ruta completa), más `bun run test auth-redirect` y `bun run test build-login-redirect` (listar antes lo que agarran).

**Prueba manual** (la hace el usuario)
1. Cerrar sesión. Abrir `http://localhost:3000/es/dashboard/stores`: el login queda con `?redirect=%2Fdashboard%2Fstores`. Pulsar «Continuar con Google» y **cancelar** en la pantalla de Google: vuelve a `/es/login` con el aviso de «cancelado» y la dirección todavía lleva `redirect=%2Fdashboard%2Fstores`. Iniciar sesión con correo: termina en `/es/dashboard/stores`.
2. Repetir sin pasar por una ruta protegida (abrir `/es/login` directo) y cancelar: la dirección vuelve sin `redirect`, igual que hoy.
3. Pegar en la barra `http://localhost:3000/auth/callback?locale=es&redirect=%2Fprofile&error=access_denied`: termina en `/es/login?info=oauth_cancelled&redirect=%2Fprofile`.
4. Pegar `http://localhost:3000/auth/callback?locale=es&redirect=https%3A%2F%2Fevil.com&error=access_denied`: termina en `/es/login?info=oauth_cancelled`, **sin** `redirect`.
5. Pegar `http://localhost:3000/auth/callback?locale=es&redirect=%2Fprofile&error=server_error` y `http://localhost:3000/auth/callback?locale=es&redirect=%2Fprofile` (sin `code`): el login conserva `redirect=%2Fprofile` con su aviso de error.
6. Iniciar sesión con Google de punta a punta (sin cancelar) desde `/es/login?redirect=%2Fprofile`: termina en `/es/profile` (camino feliz sin cambios).
7. Facebook no se puede probar (el botón está deshabilitado hasta verificar la empresa): queda cubierto por el test del callback, que no distingue proveedor.

## Etapa 2: con sesión, `/login?redirect=` lleva al destino pedido

Estado: hecha (2026-12-07, 8f6690d97; revisión de código 1: LISTO, `reviews/stage-2-code-review-1.md`; tests: `reviews/stage-2-tests-1.md`, 34 + 7 + 72 + 55 en verde; prueba manual aprobada salvo 9 y 11, `reviews/stage-2-manual-1.md`)
**Depende de:** nada (se puede mergear antes o después de la 1; toca `proxy.ts`, que la etapa 1 no toca)
**Objetivo:** quien ya tiene sesión y abre `/login` o `/signup` con un `redirect` aceptado va a ese destino, sin bucles; si no, a `/dashboard` como hoy.

**Tareas**
- [x] `features/auth/utils/resolve-signed-in-auth-redirect.ts` (nuevo): `resolveSignedInAuthRedirect(raw)` según `spec.md` 4.2 (usa `resolveAuthRedirect`, `getPathnameWithoutLocale`, `isAuthRoute`; descarta destinos de `/login` y `/signup` crudos y decodificados; devuelve `{ kind: 'path', pathname, search, hash }`, `{ kind: 'url', value }` o `null`).
- [x] `features/auth/constants/auth-redirect-hop.constants.ts` (nuevo): `AUTH_REDIRECT_HOP_COOKIE = 'lz-auth-redirect-hop'`, `AUTH_REDIRECT_HOP_MAX_AGE_SECONDS = 30` y la función `getAuthRedirectHopCookieOptions()` (`httpOnly`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'` evaluado en cada llamada, `path: '/'`, `maxAge: 30`); no una constante de módulo.
- [x] `proxy.ts:96-101`: usar la función; con la cookie presente (`'1'`) ignorar `redirect`; `url` -> `NextResponse.redirect(value)`; `path` -> `new URL(`/${locale}${path}${search}${hash}`, request.nextUrl.origin)` (`/` no deja barra doble); si hay destino y es del mismo host, poner la cookie con `getAuthRedirectHopCookieOptions()`; `null` -> `/<locale>/dashboard` **sin tocar la query** (como hoy, D4) y, si venía la cookie, borrarla con `{ ...getAuthRedirectHopCookieOptions(), maxAge: 0 }`. No se pone la cookie al caer en `/dashboard` ni con destino de otra tienda.
- [x] `proxy.ts`: actualizar el punto 5 del comentario de cabecera (`:31`) y el comentario del bloque (por qué existe la cookie).
- [x] Confirmar leyendo el código que la compuerta `deletion_pending` (`proxy.ts:103-115`) queda sin cambios y **después** del bloque, y que `/store-session/continue` y `/auth/*` no pasan por la rama (no son `AUTH_ROUTES`).
- [x] En el informe: confirmar que las cuatro páginas de la clase de D3 (`invite/[token]/page.tsx`, `profile/my-orders/page.tsx`, `get-store-continue-view.service.ts:52-66`, `start-store-session.service.ts:115`) no se tocaron, y avisar que `proxy.ts` es zona de Horacio.

**Criterio de terminado:** con sesión, `/es/login?redirect=%2Fdashboard%2Fstores%3Ftab%3D2` va a `/es/dashboard/stores?tab=2`; `/en/signup?redirect=%2Fprofile` va a `/en/profile`; `redirect=/login`, `//evil.com`, `https://evil.com`, vacío o ausente va a `/<locale>/dashboard` (query como hoy); la segunda vuelta con la cookie va a `/<locale>/dashboard` y la borra; sin bucles; tsc y eslint sin errores nuevos; tests de la etapa verdes.

**Tests de la etapa**
- `__tests__/features/auth/resolve-signed-in-auth-redirect.test.ts` (nuevo): ruta con query y hash, dirección de la app y de una tienda, `/`, `/login`, `/signup`, `/es/login`, `/login/`, `/login?redirect=/login`, `/%6Cogin`, `/a/../login`, `/LOGIN`, `/es/Login`, `/login;x`, dirección completa con `/en/login`, dirección de tienda con path `/es/login`, `//evil.com`, `https://evil.com`, `\`, vacío, `null`, `undefined`.
- `__tests__/proxy/proxy.test.ts` (ampliar, con `mockIsAuthenticated = true`): los casos de `spec.md` sección 9 (ruta, dirección de tienda, `/login`, inseguro, sin `redirect`, `/` -> `/es`, con `redirect` inválido la query se conserva como hoy (fija D4), cookie `deletion_pending=1` con segunda petición a `/es/profile/danger`, `/es/store-session/continue` no redirige); los casos existentes siguen verdes.
- `__tests__/proxy/proxy.test.ts`, bloque de la **cookie de un salto** (spec sección 9): cookie puesta al redirigir (con `httpOnly`, `sameSite=lax`, `path=/`, `max-age=30`); bucle cortado con la cookie presente (va a `/es/dashboard` y la borra con `max-age=0`, `path=/`, `httpOnly` y `sameSite=lax`); cookie ausente, vencida o con valor distinto de `1` (sigue al destino); no se pone cuando el destino cae en `/dashboard`; no se pone con destino de otra tienda (`localhost:3000` -> `test.localhost:3000`); secuencia de tres peticiones (destino, corte, destino otra vez); con `deletion_pending=1` la rama sigue antes de la compuerta.
- `__tests__/features/auth/auth-redirect-hop-constants.test.ts` (nuevo): `getAuthRedirectHopCookieOptions()` sola; `secure` `false` con `NODE_ENV=test` y `true` con `production` (cambia `process.env.NODE_ENV` en el test y lo restaura); `httpOnly`, `sameSite`, `path`, `maxAge`.
- Siguen pasando: `proxy-matcher.test.ts`, `route-guards-store-continue.test.ts`, `resolve-auth-redirect.test.ts`, `build-login-redirect.test.ts`.
- Comandos: `bun test __tests__/features/auth/resolve-signed-in-auth-redirect.test.ts`, `bun test __tests__/features/auth/auth-redirect-hop-constants.test.ts`, `bun run test proxy` (agarra solo los 3 archivos listados arriba; revisar el listado), `bun run test route-guards`, `bun run test auth-redirect`.

**Prueba manual** (la hace el usuario)
1. Con sesión iniciada, abrir `http://localhost:3000/es/login?redirect=%2Fdashboard%2Fstores`: termina en `/es/dashboard/stores`.
2. Con sesión, abrir `http://localhost:3000/en/signup?redirect=%2Fprofile`: termina en `/en/profile` (idioma de la dirección, sin `/en/en`).
3. Con sesión, abrir `http://localhost:3000/es/login?redirect=%2Fdashboard%2Fstores%3Ftab%3D2`: termina en `/es/dashboard/stores?tab=2` (con la query).
4. Con sesión, abrir `http://localhost:3000/es/login?redirect=%2Flogin` y `...redirect=%2Fsignup`: termina en `/es/dashboard`, sin bucle.
5. Con sesión, abrir `http://localhost:3000/es/login?redirect=https%3A%2F%2Fevil.com` y `...redirect=%2F%2Fevil.com`: termina en `/es/dashboard`. `http://localhost:3000/es/login` (sin `redirect`) también: `/es/dashboard`, como hoy.
6. Con sesión, abrir `http://localhost:3000/es/login?redirect=http%3A%2F%2Ftest.localhost%3A3000%2Fes` (dirección de una tienda local): termina en esa tienda.
7. Sin sesión, `http://localhost:3000/es/login?redirect=%2Fdashboard`: se ve el login (no cambia), y al iniciar sesión termina en `/es/dashboard`.
8. Con sesión, abrir `http://localhost:3000/es/store-session/continue` (si aplica a tu cuenta): se ve la pantalla «Elegir cuenta», sin cambios.
9. Con una cuenta con borrado pendiente (si tenés una a mano): `http://localhost:3000/es/login?redirect=%2Fdashboard` termina en `/es/profile/danger` (compuerta intacta).
10. **Bucle cortado por la cookie.** Con sesión iniciada, abrir `http://localhost:3000/es/login?redirect=%2Finvite%2Fcualquiercosa` dos veces seguidas en menos de 30 s (sesión **válida**). La primera va a `/es/invite/cualquiercosa` y deja la cookie; la segunda va a `/es/dashboard` y la borra. En las herramientas del navegador (Aplicación, Cookies) se ve `lz-auth-redirect-hop` con vencimiento a ~30 s y desaparece al usarse. **No se espera** que desaparezca `ERR_TOO_MANY_REDIRECTS` con una sesión realmente inútil (token revocado con JWT vigente, por ejemplo abriendo `/es/profile/my-orders`): ese bucle `PrivateShell` -> `/login` -> `/dashboard` ya existe hoy y sigue (fuera de alcance); lo nuevo es solo que esta rama corta en el segundo salto.
11. **Tienda sin traspaso de sesión** (`AUTH_HANDOFF_SECRET` ausente, como hoy en Vercel hasta el merge a `main`): con sesión solo en la raíz, tocar «Iniciar sesión» desde una tienda. Esperado: vuelve a la tienda como invitado (sin bucle) y no queda la cookie `lz-auth-redirect-hop` en la raíz (el destino es otro host). Con el traspaso activo, la sesión pasa a la tienda antes del login.
12. Con sesión, abrir `http://localhost:3000/es/login?redirect=%2FLOGIN` y `...redirect=%2Fes%2Flogin`: termina en `/es/dashboard`.

## Estimación

| Etapa | Archivos de código | Estimación |
|---|---|---|
| 1 | 2 (`build-callback-login-url.ts`, `app/auth/callback/route.ts`) | 0,5 jornada |
| 2 | 3 (`resolve-signed-in-auth-redirect.ts`, `auth-redirect-hop.constants.ts`, `proxy.ts`) | 0,75 jornada (el test de la función de opciones es pequeño; no cambia la estimación) |
| **Total** | 5 archivos de código, 4 de tests nuevos y 1 ampliado | **~1,25 jornadas**, más una vuelta de revisión de plan y de código por etapa |

Supuestos: Supabase devuelve a `redirectTo` la dirección original con `error=...` agregado (si no, la prueba manual 1 lo muestra y se vuelve a hablar); `mock.module` de las cinco costuras alcanza para importar el `GET` sin tocar la base (si algún import transitivo evalúa `lib/prisma`, se mockea esa costura también); el `NextRequest` de los tests acepta cookies con `headers: { cookie: 'deletion_pending=1' }`.

## Riesgos

- **Bucle con sesión que el proxy cree válida y la página no** (invitación, `my-orders`, `/store-session/continue`, traspaso `start`/`issue`): resuelto con la cookie de un salto `lz-auth-redirect-hop` (D3 ✅, opción D). Riesgo residual: en los 30 s siguientes a llegar bien al destino, un `/login?redirect=` con sesión va a `/dashboard`.
- **Fuera de alcance, anotado:** con sesión realmente inútil el bucle `PrivateShell` -> `/login` -> `/dashboard` sigue; y las redirecciones del proxy descartan las cookies de sesión refrescadas (ya pasa hoy; son 3 líneas si Horacio lo quiere cerrar).
- **Query al ir a `/dashboard`:** no se toca (D4 ✅, diferido).
- **Redirección abierta:** todo valor pasa por `resolveAuthRedirect`; lo cubren los tests de las dos etapas con `//evil.com`, `https://evil.com`, `javascript:` y `\`.
- **Filtros de tests que agarran integración:** `oauth` agarra `oauth-flow.integration.test.tsx`; usar solo los filtros de este archivo o la ruta completa.
- **Zona de Horacio:** `proxy.ts` y `app/auth/callback/route.ts`; avisarle y que revise el PR.
