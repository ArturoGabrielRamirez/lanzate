# Casos borde del redirect de login: requisitos

Rama: `fix/auth-redirect-edge-cases` (desde `dev` v0.115.0). Sigue al spec `../2026-11-29-login-redirect-param/` (ya mergeado, etapas 1 a 3): quedaron dos huecos que se anotaron como fuera de alcance. Decisión de Arturo del 2026-12-07 (✅): tratarlos en una rama aparte. El mensaje de «misma contraseña» va en otra rama (`fix/password-change-clear-message`).

## 1. Qué hay hoy (verificado en el código)
- `features/auth/actions/handle-google-login.action.ts:57` y `handle-facebook-login.action.ts:57` arman la dirección de vuelta del proveedor como `/auth/callback?locale=<l>&redirect=<destino seguro>`. Cuando la persona cancela o el proveedor falla, esa misma dirección vuelve con `error=...` agregado, así que **`redirect` ya viaja en la dirección que recibe el callback**.
- `app/auth/callback/route.ts:53-73`: ante `error` (cancelación u otro) y en `:75-82` (falta `code`), `:91-97` (intercambio fallido), `:102-108` (no se pudo leer el usuario), `:173-179` (no se pudo crear el usuario) y `:246-252` (error inesperado) arma `/<locale>/login?...` **sin `redirect`**. `redirect` solo se lee más abajo (`:194`), en el camino feliz. Resultado: quien cancela con Google desde una página que pedía login vuelve al login sin destino, y al iniciar sesión por otra vía cae en `/dashboard`.
- `proxy.ts:96-101`: una persona con sesión que abre una ruta de autenticación (`AUTH_ROUTES = ['/login', '/signup']`, `features/auth/constants/routes.ts:25`) es redirigida siempre a `/<locale>/dashboard`, aunque la dirección traiga `?redirect=...` (por ejemplo un enlace de «volver a la tienda» o un marcador viejo).
- `resolveAuthRedirect` / `safeAuthRedirectValue` (`features/auth/utils/resolve-auth-redirect.ts`) ya validan `redirect`: aceptan rutas del sitio (sin `//`, sin `\` crudo) y direcciones de la app o sus subdominios, y devuelven `kind: 'path' | 'url'`. `buildLoginRedirectValue` (`features/auth/utils/build-login-redirect.ts`) es el que arma el valor desde el proxy.
- `/store-session/continue` (pantalla «Elegir cuenta») ni es ruta protegida ni de autenticación, y tiene un test que lo fija (`__tests__/features/auth/store-session/route-guards-store-continue.test.ts`).

## 2. Problemas
1. **Cancelar o fallar el login con Google/Facebook pierde el destino.** Se vuelve al login sin `redirect`.
2. **Una persona con sesión que abre `/login?redirect=...` o `/signup?redirect=...` va a `/dashboard`** en lugar del destino pedido.

## 3. Decisiones
- ✅ Se tratan los dos en esta rama; comparten `resolveAuthRedirect` y el proxy.
- ✅ Todo `redirect` que se reenvíe o se use pasa por `safeAuthRedirectValue` / `resolveAuthRedirect`: nunca otro sitio.
- ✅ Sin migraciones ni variables de entorno nuevas; sin tocar el traspaso de sesión ni `lib/supabase/*`.
- Zona de Horacio: toca `proxy.ts` y `app/auth/callback/route.ts` (autenticación): avisarle y que revise el PR.

## 4. Requisitos
1. En `app/auth/callback/route.ts`, todas las redirecciones al login por cancelación, error del proveedor, falta de `code`, intercambio fallido, usuario no leído, usuario no creado y error inesperado conservan `redirect` **solo si** `safeAuthRedirectValue` lo acepta (sin duplicar el prefijo de idioma: el valor es una ruta sin locale, como hoy). Los parámetros que ya se escriben (`info`, `error`, `message`) no cambian.
2. El camino feliz del callback no cambia.
3. En `proxy.ts`, una persona con sesión en `/login` o `/signup` con `?redirect=<valor aceptado por resolveAuthRedirect>`:
   - ruta del sitio → redirige a esa ruta con el idioma de la dirección actual;
   - dirección completa de la app o de una tienda → redirige a esa dirección;
   - valor ausente, vacío o no aceptado → `/<locale>/dashboard` como hoy.
4. Sin bucles de redirección: el destino de `redirect` nunca puede ser `/login` ni `/signup` (si lo es, `/dashboard`); no se altera `/store-session/continue` ni `/auth/*`.
5. No se pierde la lógica existente del proxy: la compuerta de borrado pendiente (`deletion_pending`) sigue aplicándose a las rutas protegidas; si el destino es una ruta protegida, la compuerta decide en la siguiente petición.
6. Tests unitarios: callback (ramas de error con y sin `redirect`, con valores inseguros), proxy (con sesión y `redirect` de tipo ruta, de tipo dirección, inseguro, apuntando a `/login`), más los que ya existen.

## 5. Preguntas abiertas
- ❓ ¿Cómo se prueba `app/auth/callback/route.ts` sin red ni base? (`createClient` y los accesos a datos se mockean; el plan define el enfoque y revisa si ya hay tests del callback.) No bloquea la decisión de producto.

## 6. Fuera de alcance
- Mensaje de contraseña igual a la actual (otra rama).
- Reprobar el login con Facebook (botón deshabilitado hasta verificar la empresa).
- El matcher del proxy que no cubre rutas `.png`/`.svg`, y la pasada de tildes de `es.json`.
