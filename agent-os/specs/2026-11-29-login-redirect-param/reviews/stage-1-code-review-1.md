# Etapa 1: revisión de código, vuelta 1 (2026-12-01)

Archivos revisados (sin commitear): `features/auth/constants/routes.ts`, `features/auth/utils/build-login-redirect.ts` (nuevo), `proxy.ts`.

## Resultado: LISTO

Sin bloqueantes ni importantes. Dos menores, ninguno de esta etapa para corregir ahora.

## 1. Fidelidad al plan

- `LOGIN_REDIRECT_MAX_LENGTH = 1024` en `features/auth/constants/routes.ts:52`, como pide el 4.1.
- `buildLoginRedirectValue` (`build-login-redirect.ts:18-30`) sigue el orden del 4.1 y de «Cambios por revisión 1», puntos 1 y 2:
  1. si la ruta sola pasa de 1024, devuelve `undefined`;
  2. si ruta+query pasa del tope o no es segura, reintenta con la ruta sola;
  3. si la ruta sola no es segura, devuelve `undefined`.
- La función es pura, no usa APIs de Next e importa con `@/`.
- `proxy.ts:103-115` coincide con el bloque del spec: `url.search = ''`, `pathname = /<locale>/login` y `redirect` solo si hay valor. Ya no se escribe `callbackUrl`, y se actualizó el comentario de cabecera (`:29-30`).
- `callbackUrl` ya no aparece en el código de la app. Solo quedan variables locales con ese nombre en `handle-signup.action.ts:66` y `handle-resend-signup-confirmation.action.ts:63` (el `emailRedirectTo` de Supabase), que no tienen relación con esto.
- No hay nada sobrante ni cambios sin anotar. No hace falta «Lo que cambió al implementar».

## 2. Verificación en el código real

- **Sin `/es/es`.**
  - `pathnameWithoutLocale` sale de `getPathnameWithoutLocale` (`proxy.ts:73`, `LOCALE_PATH_REGEX`).
  - `login/page.tsx:34,37` lee `redirect` y lo vuelve a pasar por `safeAuthRedirectValue`.
  - `LoginForm.tsx:65-66` lo resuelve como `kind: 'path'`, y `Form.tsx:153` hace `router.push` con el `useRouter` de `@/i18n/navigation` (`localePrefix: 'always'`), que antepone el idioma una sola vez.
  - La query viaja en el string (`/dashboard/stores?tab=2`) y next-intl solo prefija la ruta.
- **Reclamo de pedidos.** `handle-login.action.ts:119-122` arma `/${locale}/profile/my-orders/claim?redirect=<encode(valor)>`, así que también espera el valor sin idioma.
- **Google y Facebook, y `/auth/callback`.**
  - `page.tsx:77-78` les pasa el mismo valor ya validado.
  - `route.ts:194` lo valida otra vez y `:244` hace `new URL('/${locale}${destinationPath}', origin)`, que acepta una ruta con query.
  - `accept-terms` (`:236-238`) recibe el destino sin idioma.
- **`url.search = ''`.** El login lee `message`, `error`, `info` y `redirect` (`page.tsx:34`). Ningún camino de la app manda a una ruta protegida con un `message`, `error` o `info` pensado para el login: lo busqué con `Grep` y todas las escrituras de esos parámetros apuntan directo a `/login` (`app/auth/callback/route.ts`, `app/auth/confirm/route.ts`). Además, cortar esos parámetros evita mostrar en el login un `message` arbitrario que viene en la URL.
- **`request.nextUrl.search`.**
  - Incluye el `?` y vale `''` cuando la query está vacía.
  - El adaptador de Next 16.4.6 quita los parámetros internos (`_rsc`) antes del proxy (`stripInternalSearchParams`, `node_modules/next/dist/server/web/adapter.js:163`), así que una navegación del cliente con la sesión vencida no mete `_rsc` en el valor.
  - `searchParams.set` codifica bien. Lo comprobé con `NextRequest` real: `/es/dashboard/stores?tab=2&message=x` da `/es/login?redirect=%2Fdashboard%2Fstores%3Ftab%3D2%26message%3Dx`, y al leerlo de vuelta da `/dashboard/stores?tab=2&message=x`.
- **Casos raros** (probados con `bun -e` sobre la función real):

  | Caso | Resultado |
  |---|---|
  | `/dashboard/caf%C3%A9` + `?q=%25` | Se conserva igual. El `%` se codifica como `%25` en la URL de login y se recupera exacto |
  | `\` crudo en la query | Cae a la ruta sola |
  | `//evil.com` y vacío | `undefined` |
  | Ruta de más de 1024 | `undefined` |
  | Ruta+query de más de 1024 | Solo la ruta |
  | `?next=//evil.com` dentro de la query | Se conserva y es seguro: el valor empieza con la ruta protegida |

  - Una URL de login sin `redirect` cae en `/dashboard`, como antes.
  - El valor siempre empieza con un prefijo protegido (`isProtectedRoute`), así que nunca puede empezar con `//` ni con `/\`. `safeAuthRedirectValue` queda como segunda defensa.
  - Los segmentos `..` y `%2e%2e` ya llegan resueltos por el parser de URL.
  - Mayúsculas en el idioma (`/EN/dashboard`): no matchea `[a-z]{2}` y la ruta no es protegida, igual que hoy.
- **Seguridad.** No agrega permisos. Sin transacciones ni base.
- **Convenciones.** Imports con `@/`, constante en `constants/`, nombre en kebab-case y comentarios en inglés. Sin UI ni textos nuevos.

## 3. Hallazgos

1. **menor**: `app/auth/callback/route.ts:62-71` y `:77-80`. Fuera de alcance y anterior a esta rama.
   - Qué pasa: si la persona cancela Google o Facebook, o falla el código, el callback vuelve a `/<locale>/login?info=…` (o `?error=…`) **sin** `redirect`. Si después entra con contraseña, cae en `/dashboard` y no en la página pedida.
   - Propuesta: anotarlo como deuda para una rama aparte (conservar `redirect` en esas URLs de error). Si en la prueba manual 3 se cancela el flujo de Google a propósito, el resultado esperado es `/dashboard`.
2. **menor**: `build-login-redirect.ts:23-27`.
   - Qué pasa: la query de la página pedida viaja entera dentro del valor, incluido un `message=` que tuviera la URL original. Lo pide el spec (sección 9, etapa 1) y no es un parámetro del login: solo vuelve a la página de destino.
   - Propuesta: ninguna. Lo dejo anotado para que el tester lo espere así: `redirect=%2Fdashboard%2Fstores%3Ftab%3D2%26message%3Dx`, sin `message` como parámetro propio.

## 4. Verificación

- `bunx eslint proxy.ts features/auth/utils/build-login-redirect.ts features/auth/constants/routes.ts`: sin errores ni avisos.
- `bunx tsc --noEmit`: 0 errores.
- No corrí tests: los escribe `feature-tester`.

## 5. Documentación

- `tasks.md`, etapa 1: casillas verificadas y estado `en tests`.
- `spec.md`: sin cambios (no hay desvíos).
- Sin UI, así que no va fila en `refactor-log.md`.
- Ninguna nota de `agent-os/audits/*.md` ni de `docs/*.md` cita `callbackUrl` ni esta pendiente.
- El hallazgo 1 de `agent-os/specs/2026-11-28-password-change-sessions/reviews/stage-1-manual-1.md` («nadie lee `callbackUrl`») queda resuelto por esta etapa. No lo edité porque es un informe histórico.

## 6. Preguntas para el usuario

Ninguna.
