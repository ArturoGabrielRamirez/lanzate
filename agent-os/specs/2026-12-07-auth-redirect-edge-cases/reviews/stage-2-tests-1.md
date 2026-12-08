# Etapa 2: tests, vuelta 1

Estado: lista para QA manual.

## Tests escritos
- `__tests__/features/auth/resolve-signed-in-auth-redirect.test.ts` (34 casos): ruta con query y hash; ruta simple; `/` como ruta; dirección completa de la app y de una tienda; descartes (`/login`, `/signup`, `/LOGIN`, `/es/login`, `/es/Login`, `/ES/LOGIN`, `/login/`, `/login;x`, `/login?redirect=/login`, `/login#x`, `/%6Cogin`, `/%6cogin`, `/a/../login`, `/es/%6Cogin`, `/en/signup`, dirección de la app con `/en/login`, tienda con `/es/login`); inseguros (`//evil.com`, `//evil.com/login`, `https://evil.com`, host parecido, `javascript:`, `\`, `/\evil.com`, salto de línea, vacío, `null`, `undefined`); `%ZZ` no lanza. Fija `NEXT_PUBLIC_APP_URL=https://lanzate.app` y lo restaura.
- `__tests__/features/auth/auth-redirect-hop-constants.test.ts` (7 casos): nombre, 30 s, httpOnly/lax/path/maxAge, `secure` false con `test` y `development`, true con `production`, se lee en cada llamada, objeto nuevo por llamada. `NODE_ENV` se cambia y se restaura en `afterEach`.
- `__tests__/proxy/proxy.test.ts` (ampliado, 28 casos nuevos, bloque "signed-in visitor on /login or /signup"; helper `requestWith` con `host` y `cookie`). Fija `NEXT_PUBLIC_APP_URL=http://localhost:3000` y lo restaura.
  - Destino: ruta con query a `/es/dashboard/stores?tab=2`; `/en/signup` a `/en/profile`; hash conservado; `/` a `/es` sin barra doble; dirección completa del mismo host; tienda `test.localhost:3000`.
  - Caída a `/dashboard`: `/login`, `/signup`, `/LOGIN`, `/es/login`, `//evil.com`, `https://evil.com`, vacío y ausente (sin cookie, sin `set-cookie`); la query se conserva como hoy (D4); idioma de la dirección.
  - Cookie `lz-auth-redirect-hop`: puesta con valor 1, httpOnly, lax, path `/`, max-age 30 (sin chequear `secure`) con destino del mismo host (ruta y dirección completa); NO se pone con tienda `localhost:3000` -> `test.localhost:3000` ni al caer en `/dashboard`; con la cookie `1` ignora `redirect`, va a `/<locale>/dashboard` y la borra (max-age=0, path=/, httpOnly, lax); con cookie y sin `redirect` también la borra; valores `0`, `true`, `11` no cortan; secuencia de tres peticiones (destino, corte, destino).
  - Fuera de la rama: `deletion_pending=1` en `/es/profile` va a `/es/profile/danger`; en `/es/login` con `deletion_pending=1` la rama va antes (sigue al destino); `/es/store-session/continue` y `/auth/confirm` no redirigen ni ponen cookie; sin sesión `/es/login?redirect=` no redirige.

## Corridas
- Listado previo de lo que agarra cada filtro: `proxy` -> proxy.test.ts, subdomain-routing.test.ts, proxy-matcher.test.ts; `auth-redirect` -> resolve-auth-redirect, resolve-signed-in-auth-redirect, auth-redirect-hop-constants; `signed-in-auth-redirect` -> 1 archivo; `route-guards` -> route-guards-store-continue; `build-login-redirect` -> 1 archivo. Ningún integration.
- Por ruta completa (`bun test`): 34 pass, 7 pass, 52 pass (proxy.test.ts, 24 previos + 28 nuevos), 0 fail.
- `bun run test <filtro>`: proxy 3/3 archivos, 72 tests; auth-redirect 3/3, 55; signed-in-auth-redirect 1/1, 34; route-guards 1/1, 7; build-login-redirect 1/1, 11. Todo verde.
- `bunx eslint` sobre los 3 archivos: sin salida. `bunx tsc --noEmit`: sin errores en esos archivos.
- dbtests: no aplican (no se escribieron).

## Hallazgos
Ninguno bloqueante. Observación: `isAuthRoute` compara por prefijo, así que un destino como `/login-help` también se descarta y cae a `/dashboard` (inofensivo; hoy no existe esa ruta).

## Prueba manual (usuario, servidor levantado)
Lo que los tests no cubren: navegador real, cookies en las herramientas, tienda en otro host, sesión realmente inútil.
1. Con sesión iniciada, abrir `http://localhost:3000/es/login?redirect=%2Fdashboard%2Fstores`: termina en `/es/dashboard/stores`.
2. Con sesión, `http://localhost:3000/en/signup?redirect=%2Fprofile`: termina en `/en/profile` (sin `/en/en`).
3. Con sesión, `http://localhost:3000/es/login?redirect=%2Fdashboard%2Fstores%3Ftab%3D2`: termina en `/es/dashboard/stores?tab=2`.
4. Con sesión, `...redirect=%2Flogin` y `...redirect=%2Fsignup`: terminan en `/es/dashboard`, sin bucle.
5. Con sesión, `...redirect=https%3A%2F%2Fevil.com`, `...redirect=%2F%2Fevil.com` y `/es/login` sin `redirect`: terminan en `/es/dashboard`.
6. Con sesión, `http://localhost:3000/es/login?redirect=http%3A%2F%2Ftest.localhost%3A3000%2Fes`: termina en esa tienda (necesita la tienda `test` local).
7. Sin sesión, `http://localhost:3000/es/login?redirect=%2Fdashboard`: se ve el login; al iniciar sesión termina en `/es/dashboard`.
8. Con sesión, `http://localhost:3000/es/store-session/continue` (si aplica): pantalla «Elegir cuenta», sin cambios.
9. Cuenta con borrado pendiente (si hay una): `/es/login?redirect=%2Fdashboard` termina en `/es/profile/danger`.
10. Bucle cortado por la cookie. Con sesión válida, abrir dos veces seguidas (menos de 30 s) `http://localhost:3000/es/login?redirect=%2Finvite%2Fcualquiercosa`. La primera va a `/es/invite/cualquiercosa` y deja `lz-auth-redirect-hop` (vence en ~30 s); la segunda va a `/es/dashboard` y la borra (herramientas del navegador, Aplicación, Cookies). No se espera arreglar el `ERR_TOO_MANY_REDIRECTS` con una sesión realmente inútil (por ejemplo `/es/profile/my-orders` con token revocado): ese bucle ya existe y queda fuera de alcance.
11. Tienda sin traspaso de sesión (`AUTH_HANDOFF_SECRET` ausente), con sesión solo en la raíz: tocar «Iniciar sesión» desde una tienda. Vuelve a la tienda como invitado, sin bucle, y no queda `lz-auth-redirect-hop` en la raíz. Con el traspaso activo, la sesión pasa a la tienda antes del login.
12. Con sesión, `...redirect=%2FLOGIN` y `...redirect=%2Fes%2Flogin`: terminan en `/es/dashboard`.
13. Extra (no cubierto por tests): en producción o con HTTPS, confirmar en las herramientas que la cookie sale con `Secure`.
14. Extra: abrir en dos pestañas/dispositivos a la vez el caso 1 y verificar que ninguna queda en bucle (la cookie es por navegador).
