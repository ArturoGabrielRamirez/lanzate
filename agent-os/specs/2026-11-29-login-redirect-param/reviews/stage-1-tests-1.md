# Etapa 1: informe de tests, vuelta 1

Resultado: **LISTO** (0 bloqueantes). Informe del tester, guardado por el coordinador. Verificado por el coordinador: `build-login-redirect` 11 tests, `proxy` 36 tests (3 archivos), `resolve-auth-redirect` 14 tests, todos en verde; `eslint` limpio sobre los archivos tocados.

## Tests escritos (sin base ni red)
| Archivo | Casos | Qué cubre |
|---|---|---|
| `__tests__/features/auth/build-login-redirect.test.ts` (nuevo) | 11 | Ruta sola; ruta+query (`?tab=2`, y con `message=x`); el valor sin prefijo de idioma; `%` conservado; `\` crudo en la query cae a la ruta sola; ruta+query > 1024 cae a la ruta sola; exactamente 1024 se acepta; ruta sola > 1024 devuelve `undefined`; `//evil.com`, `/\evil.com` y vacío devuelven `undefined`; el resultado pasa por `resolveAuthRedirect` como `kind: 'path'` |
| `__tests__/proxy/proxy.test.ts` (ampliado) | +9 | Contra el `proxy` real (`createMockRequest` ahora manda el header `host`): `/en/dashboard` → `/en/login?redirect=%2Fdashboard` con `redirect` como único parámetro; nunca `callbackUrl`; el idioma queda en la ruta de login y fuera del valor; la query de la página viaja dentro del valor; `message` y `error` de la URL original no son parámetros de login; `%25` conservado; ruta sola > 1024 sin `redirect`; ruta+query > 1024 usa la ruta sola; ruta pública no redirige |

`__tests__/proxy/subdomain-routing.test.ts` prueba copias locales de las funciones: no cuenta como red de seguridad.

## Hallazgos
Ninguno bloqueante. Deuda anotada, fuera de alcance: cancelar Google o Facebook (o que falle el código) termina en `/dashboard` (`app/auth/callback/route.ts:62-80`).

## Prueba manual (Arturo; servidor en `http://localhost:3000`; empezar siempre sin sesión)
1. **Español con correo:** abrir `http://localhost:3000/es/dashboard/stores?tab=2`. Va a `/es/login?redirect=%2Fdashboard%2Fstores%3Ftab%3D2`, con `redirect` como único parámetro y sin `callbackUrl`. Iniciar sesión con correo: termina en `/es/dashboard/stores?tab=2`, sin `/es/es`.
2. **Inglés con correo:** `http://localhost:3000/en/profile` va a `/en/login?redirect=%2Fprofile`; al iniciar sesión termina en `/en/profile`, sin `/en/en`.
3. **Google:** repetir el 1 y el 2 con «Continuar con Google». Si se cancela en Google, termina en `/dashboard` (deuda anotada).
4. **Parámetros ajenos:** sin sesión, `http://localhost:3000/es/dashboard?message=hola` va a login con solo `redirect=%2Fdashboard%3Fmessage%3Dhola`; el login no muestra ese mensaje.
5. **Sin redirect válido (opcional):** `/es/dashboard/` seguido de 1100 letras va a `/es/login` sin `redirect`; al iniciar sesión termina en `/dashboard`.
6. **Facebook:** si está configurado, repetir el 1.
