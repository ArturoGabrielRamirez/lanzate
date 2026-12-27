# Etapa 2a: revisión de código 1

Fecha: 2026-11-27. Revisor: `feature-code-reviewer`. Rama `feature/store-session-services`, cambios sin commitear sobre `dev` (v0.111.6).

Archivos revisados: `features/auth/data/generate-store-session-token.data.ts`, `features/auth/data/burn-store-session-token.data.ts`, `features/auth/services/guard-store-session-rate.service.ts`, `start-store-session.service.ts`, `issue-store-session.service.ts`, `complete-store-session.service.ts`, `features/auth/utils/store-session-urls.ts`, `features/auth/constants/store-session.constants.ts`, `features/auth/types/store-session.types.ts`, `features/storefront/utils/storefront-auth-url.ts`, y los cambios de `spec.md` y `tasks.md`. Además, lo que importan: `store-session-code.ts`, `store-session-next.ts`, `store-session-host.ts`, `store-session.schema.ts`, `find-store-by-subdomain.data.ts`, `getUserBySupabaseId.data.ts`, `needs-terms-acceptance.ts`, `hit-public-rate-limit.data.ts`, `client-ip-hash.ts`, `lib/supabase/{admin,server}.ts`.

## Verificación

- `bunx tsc --noEmit`: 0 errores (sin necesitar el tsconfig temporal).
- `bunx eslint` sobre los 10 archivos de código de la etapa: limpio.
- `bun test __tests__/features/storefront/storefront-auth-url.test.ts __tests__/features/auth/store-session/`: 233 pasan, 0 fallan (son puros, sin base). `buildStorefrontAuthUrl` sigue dando lo mismo: solo delega en `buildLegacyStorefrontAuthUrl`.
- `app/api/dev/` no existe y `git log --oneline --all -- app/api/dev/store-session-probe` sale vacío.
- Nadie importa los servicios, los dos `data` nuevos, `store-session-urls.ts` ni `buildLegacyStorefrontAuthUrl` fuera de los propios servicios. `proxy.ts` y `app/` sin cambios.
- Los tests de la etapa 2a (servicios y guardia) todavía no existen: son del tester.

## Resultado

**CON OBSERVACIONES.** 1 importante y 5 menores. Ningún bloqueante de seguridad: el orden de pasos, la columna "Quema", el borrado de la cookie `state`, las redirecciones y los registros coinciden con 4.1, 4.2 y 4.3. Lo importante es que una falla de la base hace que los tres servicios lancen en vez de redirigir; en `complete` eso además deja el token vivo, contra la regla de oro.

## Lo que se comprobó paso por paso (sin hallazgo)

**`start` (4.1).** Pasos 1 a 8 en el orden del spec. Paso 1 y paso 7 usan el enlace de hoy, con `next` saneado y `locale`/`page` por defecto si no son válidos. El paso 2 manda a `{tienda}/{idioma por defecto}?auth_notice=store_session_failed`. El paso 4 usa el límite por IP. El paso 5 usa `findStoreBySubdomainData` + `isStorefrontPublic`. El paso 6, si `getUser` lanza, sigue como sin sesión. El aviso de falta de secreto sale una vez por proceso. El paso 8 lleva `host` normalizado, `sh = hash(state)` y `setStateCookie`. Toda redirección a la tienda usa `store.origin` de `parseStoreHost`, que es el mismo host que la petición.

**`issue` (4.2).**
- Pasos 1 a 12 en orden.
- Antes del paso 4, toda salida va a la portada de la raíz. Ninguna salida usa el `host` recibido sin pasar `parseStoreHost` y la regla de tienda visible: `toComplete` se arma recién después del paso 4.
- `isAuthSessionMissingError` manda al login. Cualquier otro error, o una excepción, da `unavailable`.
- Si falta la fila de la base da `failed` y lo loguea. Una cuenta anonimizada da `failed`.
- `needsTermsAcceptance` es la del panel y manda a `accept-terms?redirect=` con esta misma dirección.
- El límite por cuenta usa `sha256(user.id)` en hex. Si no hay email da `unavailable`.
- Un 429 da `wait`. Un error da `unavailable`. Si el `userId` es otro, quema y da `unavailable` (agregado razonable, anotado en el spec).
- `claimed` se suma con `withQueryParam`.
- El código se sella con `h = store.host`, `sh`, `th`, `uid`, `n`, `l`, `iat` y `exp = now + 60 s`.

**`complete` (4.3), contra la tabla:**

| Paso | ¿Quema? | `clearStateCookie` | Salida | OK |
|---|---|---|---|---|
| 1 esquema | no | no | inicio `failed` (portada de la raíz si el host no es tienda) | sí |
| 2 `error` | no | no | inicio con ese aviso | sí |
| 3 sin claves | no | no | `unavailable` | sí |
| 4 no abre | no | no | `failed` | sí |
| 6 host | sí | no | `failed` / portada de la raíz; loguea `host_mismatch` | sí |
| 7 no visible | sí | no | `failed` | sí (ver hallazgo 1 si la base falla) |
| 8 `state` | sí | no | mismo `uid` → `next`; si no, `failed` | sí |
| 9 vencido | sí | sí | `expired` | sí |
| 11 mismo `uid` | sí | sí | `next` | sí |
| 11b otra persona | no | (sigue) | `signOut({ scope: 'local' })` en el cliente del host | sí |
| 12 `verifyOtp` falla o lanza | no | sí | `expired` | sí |
| 13 `uid` distinto | no | sí | `signOut` local + `failed` | sí |
| 14 bien | no | sí | `buildStoreRedirect(n, store.origin)`, y si da `null`, el inicio | sí |

- `verifyOtp` no se llama si falla la firma, el host, la visibilidad, el `state` o el vencimiento.
- La quema usa un cliente aparte, con clave anónima, que no persiste nada, y revoca con `admin.signOut(access_token, 'local')`. No escribe cookies de la tienda.
- Los registros llevan solo el motivo y `error.code`/`status`. Nunca el token, el hash, el email, el `state` ni el secreto.
- Toda salida "→ `next`" pasa por `sanitizeStoreSessionNext` (en `issue`) y por `buildStoreRedirect` (en `complete` y `start`).
- `parseStoreHost`: la 2a no se apoya solo en él. En `issue` y `complete`, antes de entregar o canjear, siempre está también la regla de tienda visible, así que el menor conocido de la etapa 1 sigue sin impacto.

**Guardia.** `hits > límite` → `limited` (la llamada 61 por IP y la 31 por cuenta). Sin IP o sin secreto no cuenta. Si la base falla, deja pasar y loguea (T14).

**Variables de entorno con `!` en `burn-store-session-token.data.ts:28-29`.** Es el mismo patrón que `lib/supabase/admin.ts` y `lib/supabase/server.ts`, y el proyecto no tiene un módulo de validación de entorno. Además está dentro del `try`: si faltara la variable, `createClient` lanza, se atrapa y devuelve `false`. No es hallazgo. Lo único mejor sería reusar un cliente de `lib/supabase`, pero el plan prohíbe tocar esa carpeta.

## Hallazgos

1. **importante.** `features/auth/services/complete-store-session.service.ts:75`, `start-store-session.service.ts:84` e `issue-store-session.service.ts:66`.
   - **Qué pasa:** `findStoreBySubdomainData` no atrapa nada (`prisma.store.findUnique`). Si la base no responde, los tres servicios lanzan. En la etapa 2b la ruta respondería 500.
   - **Por qué importa:** contradice RF-6 ("nunca… en una página de error en blanco") y la regla de 4.0 ("toda salida es una redirección"). En `complete` además rompe la regla de oro: el código ya abrió (paso 5), y el token queda vivo sin quemarse ni canjearse. No se puede arreglar en la ruta, porque la ruta no conoce el `th`.
   - **Qué cambiar:** envolver la búsqueda en `try/catch` en los tres servicios y loguear `[store-session] <paso>: store lookup failed`, sin datos:
     - `complete`: tratar la falla como tienda no visible. Quemar y volver al inicio con `failed` (o `unavailable`), sin borrar la cookie.
     - `start`: volver al inicio de la tienda con `store_session_unavailable`.
     - `issue`: ir a la portada de la raíz, porque la tienda no se pudo validar y no hay que redirigir ahí.
   - **Test:** el tester suma un caso por servicio con `findStoreBySubdomainData` que lanza. En `complete`, verificar que se llama `burnStoreSessionTokenData` y no `verifyOtp`.

2. **menor.** `features/auth/services/start-store-session.service.ts:44-46` (y el paso 7, línea 105).
   - **Qué pasa:** `legacyDecision` usa `input.requestOrigin || appOrigin`. `readStoreSessionRequestBase` devuelve `origin: "null"` cuando `x-forwarded-proto` es raro (ya lo anotaba `stage-1-code-review-2.md`). `"null"` no es vacío, así que `currentUrl = "null/es"` y `buildLegacyStorefrontAuthUrl` lanza `ERR_INVALID_URL`. Lo reproduje con `bun -e`, sin base. En la 2b sería un 500.
   - **Impacto:** solo lo provoca quien falsea su propia cabecera, y en Vercel la pone la plataforma.
   - **Qué cambiar:**
     - En el paso 7, usar `store.origin`: el host ya se validó y es lo correcto.
     - En el paso 1, aceptar `requestOrigin` solo si empieza con `http://` o `https://`. Si no, usar el origen de la app.
     - Opcional: envolver `buildLegacyStorefrontAuthUrl` en `try/catch`, con la portada de la raíz como salida.

3. **menor.** `features/auth/services/issue-store-session.service.ts:109-114`.
   - **Qué pasa:** si `getLegalContentService('TERMS')` lanza, `publishedTermsVersion` queda `undefined` y `needsTermsAcceptance` solo mira la fecha de nacimiento. Es decir, los términos fallan abiertos. El spec (4.2 paso 7) no dice qué hacer en ese caso. La probabilidad es baja, porque `getUserBySupabaseId` acaba de andar contra la misma base.
   - **Qué cambiar:** que la falla dé `complete?error=store_session_unavailable`, para fallar cerrado como el resto de `issue`, o dejarla así a propósito. Por ahora quedó anotada en "Lo que cambió al implementar" como comportamiento actual; si se cambia, corregir esa línea.

4. **menor.** `features/auth/services/issue-store-session.service.ts:97` y `:116`.
   - **Qué pasa:** las salidas al login y a `accept-terms` son relativas (`/{locale}/login?redirect=…`). Funciona solo porque la ruta de la 2b las resuelve contra `NEXT_PUBLIC_APP_URL`. Si esa variable faltara, `new URL(rel, undefined)` lanza. En cambio, `getStoreSessionAppOrigin()`, que ya se usa al lado, cae en `DEFAULT_APP_URL`. Además, 4.0 dice que el de `start` es "el único caso en que sale relativa", y ahora hay dos.
   - **Qué cambiar:** armarlas absolutas con `${getStoreSessionAppOrigin()}/${locale}/${page}?redirect=…` (lo mismo para `accept-terms`). Así queda una sola salida relativa, la de `start`, como dice 4.0. Después, borrar la línea correspondiente de "Lo que cambió al implementar".

5. **menor (duplicación).**
   - **`start` e `issue` arman igual la dirección de `issue`:** `start-store-session.service.ts:110-115` e `issue-store-session.service.ts:78-84` construyen la misma URL (`host`, `sh`, `next`, `locale`, `page`; `issue` agrega `claimed`). Conviene un `buildStoreSessionIssueUrl({ host, sh, next, locale, page, claimed? })` en `store-session-urls.ts`, para que los dos lados no puedan divergir. Es importante porque la dirección que arma `start` tiene que ser la que `issue` se reconstruye para el `redirect`.
   - **`toKnownLocale` repite lo que ya hay:** `store-session-urls.ts:19-21` hace lo mismo que `hasLocale(routing.locales, raw)` de `next-intl`, que ya usa `i18n/request.ts:22`. Conviene usarlo adentro.

6. **menor (prolijidad).**
   - `features/auth/data/burn-store-session-token.data.ts:24`: el valor por defecto `'magiclink'` está escrito a mano. Conviene que sea `STORE_SESSION_OTP_TYPE`.
   - `features/storefront/utils/storefront-auth-url.ts:4`: este archivo ahora es de la etapa, y sigue con su propio `DEFAULT_APP_URL`. Conviene reusar el de `features/auth/constants/routes.ts`, como sugería la revisión 2 de la etapa 1.
   - `generate-store-session-token.data.ts:3-4`: hay una línea en blanco doble.

## Documentación

- **`spec.md` §10.1 y tablas.** Se revisaron contra lo medido y no se inventaron datos:
  - A2: P-A anda con `magiclink` y P-B confirma el uso único.
  - A3: no llegó ningún mail.
  - A4: P-C invalida el primer token (el segundo `generateLink` dio 200). P-D dio 200 sin 429. P-E invalida el enlace de recuperación de contraseña. P-F no se midió.
  - La tabla de 4.2, las filas de §8 y la viñeta de §11 dicen lo mismo.
- **Correcciones del revisor:**
  - El encabezado de la tabla de 4.2 decía "P-C y P-D", pero incluye P-E.
  - A3 citaba la "prueba manual 8"; el correo es la 9.
  - §3 y T1 todavía decían "se confirma con P-B/P-A": ahora dicen "confirmado".
  - Se actualizó la línea `Estado` del spec.
  - En "Lo que cambió al implementar" se sumaron la falla abierta de términos (hallazgo 3) y la nota de RF-7.
- **`planning/requirements.md` RF-7.** Se agregó la nota de P-E que pedía A4 ("si P-E da que se invalida, una nota en RF-7"). Nadie la había puesto.
- **`tasks.md`.** Las casillas de la 2a están verificadas: los dos `data`, la ruta temporal (ya borrada), el punto de control, el guardia, los tres servicios y el borrado. El estado queda `en revisión`.
- **Sin cambios:** `refactor-log.md` (no hay UI), `audits/` y `docs/`. La etapa no conecta nada y no cierra ninguna nota.
