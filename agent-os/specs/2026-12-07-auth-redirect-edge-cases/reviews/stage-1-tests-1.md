# Etapa 1: tests, vuelta 1

Estado: lista para QA manual.

## Tests escritos
- `__tests__/features/auth/build-callback-login-url.test.ts` (12 casos): orden info/error/message/redirect; solo los presentes; valores vacíos; redirect nulo/vacío; descarta `//evil.com`, `https://evil.com`, `/\evil.com` crudo, `javascript:`, host parecido; conserva dirección completa de la app; query con `&` y `#` como un solo valor codificado; locale y origin.
- `__tests__/app/auth/callback-route.test.ts` (60 casos): GET real con seams mockeadas. Las 8 salidas al login (cancelado x2, oauth_error, missing_code, exchange_failed, user_fetch_failed, user_creation_failed, unexpected_error) cada una con redirect de ruta, dirección de tienda, sin redirect y con `//evil.com`/`https://evil.com`/`javascript:`; `deleteAuthUserData` una sola vez; email duplicado; locale en/inválido. Camino feliz: `/es/profile`, `/es/dashboard`, dirección de tienda tal cual, redirect inseguro -> dashboard, claim con count y redirect (con y sin), accept-terms con redirect (terms 0 y sin birthDate), primer ingreso sin borrar usuario.

## Corridas
- Filtros listados antes: `build-callback-login-url`/`callback-login-url` -> solo build-callback-login-url.test.ts; `callback-route` -> solo __tests__/app/auth/callback-route.test.ts; `auth-redirect` -> resolve-auth-redirect.test.ts; `build-login-redirect` -> build-login-redirect.test.ts.
- Por ruta completa (`bun test <ruta>`): 12 pass / 60 pass, 0 fail.
- `bun run test` con esos filtros: todo verde (12, 60, 14, 11).
- `bunx eslint` sobre los dos archivos: sin salida. `bunx tsc --noEmit`: sin errores en ellos.
- dbtests: no aplican (no se escribieron).

## Notas
- Los tests fijan `NEXT_PUBLIC_APP_URL=https://lanzate.app` (y lo restauran) porque `.env` local trae `http://localhost:3000` y la regla de direcciones completas lo lee al llamar.

## Hallazgos
Ninguno.

## Prueba manual (usuario, servidor levantado)
1. Cerrar sesión. Abrir `http://localhost:3000/es/dashboard/stores`: el login queda con `?redirect=%2Fdashboard%2Fstores`. «Continuar con Google» y cancelar en Google: vuelve a `/es/login` con el aviso de cancelado y la dirección conserva `redirect=%2Fdashboard%2Fstores`. Iniciar con correo: termina en `/es/dashboard/stores`. (Confirma además que Supabase devuelve la dirección original con `error=` agregado; si no, avisar.)
2. Abrir `/es/login` directo y cancelar: vuelve sin `redirect`.
3. Pegar `http://localhost:3000/auth/callback?locale=es&redirect=%2Fprofile&error=access_denied`: termina en `/es/login?info=oauth_cancelled&redirect=%2Fprofile`.
4. Pegar `...callback?locale=es&redirect=https%3A%2F%2Fevil.com&error=access_denied`: `/es/login?info=oauth_cancelled` sin `redirect`.
5. Pegar `...callback?locale=es&redirect=%2Fprofile&error=server_error` y `...callback?locale=es&redirect=%2Fprofile` (sin code): el login conserva `redirect=%2Fprofile` con aviso de error.
6. Google de punta a punta desde `/es/login?redirect=%2Fprofile`: termina en `/es/profile`.
7. Facebook no se puede probar (botón deshabilitado); queda cubierto por el test.
