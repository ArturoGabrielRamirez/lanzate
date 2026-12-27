# Etapa 1: revisión de código, vuelta 1

Fecha: 2026-12-07. Rama `fix/auth-redirect-edge-cases`, sin commitear.
Archivos revisados: `features/auth/utils/build-callback-login-url.ts` (nuevo) y `app/auth/callback/route.ts` (`git diff`). También lo que importan: `features/auth/utils/resolve-auth-redirect.ts`.

## Resultado

**LISTO.** Sin hallazgos bloqueantes, importantes ni menores. La etapa pasa a `en tests`.

## Qué se verificó

### Las 7 ramas de vuelta al login
Comparadas una por una contra el `git diff`. Todas usan `buildCallbackLoginUrl(url.origin, locale, {...}, safeRedirect)` con los mismos valores que antes:

| Rama | Antes | Ahora |
|---|---|---|
| cancelación | `info=oauth_cancelled` | igual |
| otro error del proveedor | `error=oauth_error`, `message=errorDescription \|\| 'OAuth authentication failed'` | igual |
| falta `code` | `error=missing_code`, `message='Authorization code not provided'` | igual |
| intercambio fallido | `error=exchange_failed`, `message='Failed to complete authentication'` | igual |
| usuario no leído | `error=user_fetch_failed`, `message='Failed to retrieve user information'` | igual |
| usuario no creado | `error=user_creation_failed`, `message=email_already_exists \| account_creation_failed` | igual; `deleteAuthUserData` sigue antes |
| error inesperado | `error=unexpected_error`, `message='An unexpected error occurred during authentication'` | igual |

Orden de parámetros: la función escribe `info`, `error`, `message` y al final `redirect`, el mismo orden que antes más `redirect` al cierre. Todos los `message` son textos no vacíos (el de `oauth_error` tiene fallback), así que el `if (params.message)` no pierde ninguno.

`grep login` en `route.ts`: no queda ningún `new URL(`/${locale}/login`...)` armado a mano; solo comentarios y el import.

### `safeRedirect` una sola vez
- Se calcula después de `locale` y antes de `if (error)`, con la misma expresión que antes (`safeAuthRedirectValue(url.searchParams.get('redirect')) ?? null`); la lectura vieja de dentro del `try` se borró.
- El camino feliz (`claimParams.set('redirect', ...)`, `destinationPath = safeRedirect ?? '/dashboard'`, `accept-terms?redirect=`, `resolveAuthRedirect(destinationPath)`) usa la misma variable, con el mismo tipo (`string | null`) y el mismo valor: la entrada es la misma URL y la función es pura. Comportamiento sin cambios.
- **El hoist no puede lanzar:** `resolveAuthRedirect` solo hace una regex, `startsWith` y los dos `new URL` dentro de su propio `try/catch` (`resolve-auth-redirect.ts:38-43`). Leer `process.env` no lanza. El comentario de una línea lo dice.
- La doble validación está comentada en los dos lados (`route.ts:63-64` y `build-callback-login-url.ts:26`). La segunda pasada es idempotente: para rutas devuelve el mismo texto; para direcciones completas, `url.toString()` de algo ya normalizado da lo mismo.

### Nada inseguro se reenvía
Probado con `bun -e` sobre la función real (pura, sin base):

| `redirect` | Login resultante |
|---|---|
| `/dashboard/stores` | `/es/login?info=oauth_cancelled&redirect=%2Fdashboard%2Fstores` |
| `//evil.com` | `/es/login?info=oauth_cancelled` |
| `https://evil.com` | `/es/login?info=oauth_cancelled` |
| `\\evil.com` (barra invertida cruda) | `/es/login?info=oauth_cancelled` |
| `javascript:alert(1)` | `/es/login?info=oauth_cancelled` |
| vacío / ausente | `/es/login?info=oauth_cancelled` |
| `https://lanzate.app/es/x` | se conserva (dirección de la app) |
| `/a?b=1&c=2#h` | se conserva, bien codificado como un solo valor |

Con `locale=en` y `error`+`message`: `/en/login?error=oauth_error&message=x+y&redirect=%2Fp`. Coincide con el criterio de terminado de `tasks.md`.

### Seguridad, transacciones, caminos de escritura
- Route Handler público, sin permisos (spec 7). No toca la base ni agrega escrituras: no hay transacciones ni bloqueos que revisar.
- El único dato nuevo que viaja es `redirect`, y siempre pasa por `safeAuthRedirectValue`.

### Convenciones
- Imports con `@/`; el import nuevo está en el orden de ESLint. La función se importa por ruta directa, igual que `resolve-auth-redirect` (ninguna de las dos está en el barrel `features/auth/utils/index.ts`): consistente.
- Archivo en kebab-case, función pura sin APIs de Next, JSDoc en inglés, firma idéntica a la de `spec.md` 4.1.
- Sin UI ni textos nuevos: no corresponde fila en `agent-os/refactor-log.md`.
- No duplica lógica existente: reutiliza `safeAuthRedirectValue`.

### Fidelidad al plan
Todas las tareas de la etapa están hechas tal como dice `spec.md` 4.1 y la sección 5. Nada sobra ni falta. No hace falta `## Lo que cambió al implementar` en `spec.md`.

## Verificación
- `bunx eslint app/auth/callback/route.ts features/auth/utils/build-callback-login-url.ts`: sin errores ni avisos.
- `bunx tsc --noEmit`: 0 errores.

## Documentación
- `tasks.md`: casillas de la etapa 1 verificadas; `Estado: en tests`.
- `spec.md`: sin cambios (no hay diferencias con el plan).
- `refactor-log.md`: no aplica.
- `agent-os/audits/*.md` y `docs/*.md`: no hay notas que citen esta deuda. La única mención ("cancelar Google vuelve al login sin `redirect`") está en los informes de `2026-11-29-login-redirect-param/reviews/` (`stage-1-code-review-1.md:58-59`, `stage-1-manual-1.md:17`, `stage-1-tests-1.md:14`); son historial y no se editan.

## Para el tester
- Recordar los filtros prohibidos de `tasks.md` (`oauth`, `callback` a secas).
- La rama `user_creation_failed` llama a `deleteAuthUserData` antes de redirigir: en el test del callback, el mock tiene que estar y conviene comprobar que se llama una vez.

## Preguntas para el usuario
Ninguna.

## Archivos tocados
- `agent-os/specs/2026-12-07-auth-redirect-edge-cases/tasks.md` (línea `Estado`)
- `agent-os/specs/2026-12-07-auth-redirect-edge-cases/reviews/stage-1-code-review-1.md` (este informe)
