# Etapa 2a: revisión de código 2

Fecha: 2026-11-27. Revisor: `feature-code-reviewer`. Rama `feature/store-session-services`, cambios sin commitear sobre `dev` (v0.111.6).

**Alcance:** esta vuelta solo revisa las correcciones de `reviews/stage-2a-code-review-1.md` y busca regresiones que puedan haber traído.

**Archivos revisados:**
- `features/auth/services/{start,issue,complete}-store-session.service.ts`
- `features/auth/utils/store-session-urls.ts`
- `features/auth/data/{burn,generate}-store-session-token.data.ts`
- `features/storefront/utils/storefront-auth-url.ts`
- `features/auth/constants/store-session.constants.ts` y `features/auth/types/store-session.types.ts`
- Lo que importan: `store-session-code.ts`, `store-session-next.ts`, `features/auth/constants/routes.ts`, `lib/supabase/server.ts`, `i18n/request.ts`
- Los cambios de `spec.md` y `tasks.md`

## Verificación

- `bunx tsc --noEmit`: 0 errores, sin necesitar el tsconfig temporal.
- `bunx eslint` sobre los 10 archivos de código de la etapa: limpio.
- `bun test __tests__/features/storefront/storefront-auth-url.test.ts __tests__/features/auth/store-session/`: 233 pasan, 1 `todo` y 0 fallan. Son tests puros, sin base.
- Reproducción con `bun`, sin base, con `NEXT_PUBLIC_APP_URL=http://localhost:3000`. El script estaba en el scratchpad y se borró. Se llamó a `startStoreSessionService` con un host que no es de tienda y `requestOrigin` igual a `"null"`, `"garbage"`, `""` y `"javascript:alert(1)"`. Ninguna llamada lanza: todas caen en el origen de la app y devuelven la salida relativa conocida (`/es/login?redirect=%2Fp`). Con `https://x.lanzate.app` se usa ese origen.
- `buildStorefrontAuthUrl(i) === buildLegacyStorefrontAuthUrl(i)`: `true`. Sigue igual.
- `toKnownLocale` con `hasLocale` da `es`, `en`, `es`, `es`, `es`, `es` para `es`, `en`, `fr`, `undefined`, `''` y `ES`. Es lo mismo que antes.
- `app/api/dev/` no existe y `git log --oneline --all -- app/api/dev/store-session-probe` sale vacío.
- Nadie usa los servicios, los dos `data`, `store-session-urls.ts` ni `buildLegacyStorefrontAuthUrl` fuera de los propios servicios (se buscó en `app/`, `features/`, `lib/`, `proxy.ts` y `__tests__/`).

## Correcciones de la vuelta 1

| # | Qué se pidió | Estado | Dónde |
|---|---|---|---|
| 1 | `findStoreBySubdomainData` en `try/catch` en los tres servicios | Resuelto | `complete:75-87`: quema, `store_session_failed`, sin `clearStateCookie`; el log `store_not_visible` solo sale si la búsqueda anduvo. `start:83-89`: `unavailable` al inicio de la tienda. `issue:66-73`: portada de la raíz. Los logs tienen texto fijo, sin datos |
| 2 | `requestOrigin` solo `http(s)://`; paso 7 con `store.origin` | Resuelto | `start:43`, `start:111` (`legacyDecision({ requestOrigin: store.origin, ... })`). Reproducido arriba |
| 3 | Los términos fallan cerrados | Resuelto | `issue:113-119`: `complete?error=store_session_unavailable`, antes de generar el token. El spec dice lo mismo en 4.2 paso 7 y en "Lo que cambió al implementar" |
| 4 | Salidas absolutas en `issue` | Resuelto | `issue:100` y `issue:121`, con `getStoreSessionAppOrigin()`. 4.0 del spec y la línea de "Lo que cambió" coinciden |
| 5 | Un solo `buildStoreSessionIssueUrl`; `toKnownLocale` con `hasLocale` | Resuelto | `store-session-urls.ts:31-47`, con orden `host, sh, next, locale, page[, claimed]`. Lo usan `start:116` e `issue:85-87` |
| 6 | Valor por defecto `STORE_SESSION_OTP_TYPE`; `DEFAULT_APP_URL` reusado; línea doble | Resuelto | `burn:25`. `storefront-auth-url.ts:1` importa de `routes.ts`, que no importa nada, así que no hay import circular; el valor sigue siendo `https://lanzate.app`. La línea doble ya no está |

## Regresiones buscadas

En `complete`, se revisó cada `await` y cada llamada que puede lanzar después de que el código abre (paso 5):

| Llamada | ¿Puede lanzar? | Resultado |
|---|---|---|
| `burn()` | No: `burnStoreSessionTokenData` atrapa todo | Sin riesgo |
| `findStoreBySubdomainData` | Atrapada (corrección 1) | Sin riesgo |
| `createClient()` (línea 89) | No tiene `try/catch`. `cookies()` no lanza dentro de una ruta. `createServerClient` lanza solo si faltan `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ver hallazgo 1 |
| `storeSessionStateMatches` | No: compara longitudes antes de `timingSafeEqual` | Sin riesgo |
| `currentUserId()` | No: tiene `try/catch` propio | Sin riesgo |
| `signOut` (11b y 13) | Atrapados | Sin riesgo |
| `verifyOtp` | Atrapado. Si lanza, el token pudo canjearse o no; la salida es `expired` | Es el comportamiento del spec |
| `buildStoreRedirect` y `buildStoreHomeUrl` | No lanzan | Sin riesgo |

- `getUserBySupabaseId` está en `issue`, dentro de un `try`, y corre antes de que exista un token.
- En `issue`, `createClient()` (línea 91) tampoco tiene `try/catch`. Corre antes de `generateLink`, así que no deja ningún token vivo.
- `sealStoreSessionCode` corre después de generar el token. Con claves válidas no lanza.

## Resultado

**LISTO.** Los 6 hallazgos de la vuelta 1 están resueltos y no aparecieron bloqueantes ni importantes. Queda 1 menor. La etapa pasa a `en tests`.

## Hallazgos

1. **menor.** `features/auth/services/complete-store-session.service.ts:89`.
   - **Qué pasa:** `await createClient()` es el único punto que puede lanzar después de que el código abre y antes de canjearlo o quemarlo.
   - **Cuándo pasa:** solo si faltan `NEXT_PUBLIC_SUPABASE_URL` o `NEXT_PUBLIC_SUPABASE_ANON_KEY`. En ese caso `burnStoreSessionTokenData` tampoco podría quemar el token, porque usa las mismas variables. Además, el token queda sellado en un código que vence a los 60 segundos y nadie lo lee sin el secreto.
   - **Por qué no lo puede arreglar la ruta:** la ruta de la 2b no conoce el `th`, así que no puede quemar el token. Si se quiere cumplir la regla de oro también en este caso, el arreglo va en el servicio.
   - **Qué propone:**
     - Opcional: envolver `createClient()` en `try/catch` con quema y `store_session_failed`, sin borrar la cookie.
     - Para la 2b, que cada ruta envuelva la llamada al servicio en `try/catch` y redirija a la portada de la raíz o al inicio de la tienda. Así ninguna falla rara termina en 500 (RF-6). El caso que la cubre es "`start` en el host de la app no lanza" en `tasks.md`, etapa 2b.

## Para el tester

Además de los tests de `tasks.md`, sumá un caso por servicio en el que `findStoreBySubdomainData` lance:
- `start`: `unavailable` al inicio de la tienda.
- `issue`: portada de la raíz, sin llamar a `generateStoreSessionTokenData`.
- `complete`: se llama `burnStoreSessionTokenData`, no se llama `verifyOtp`, la salida es `failed` y no hay `clearStateCookie`.

Sumá también estos casos:
- En `issue`, `getLegalContentService` lanza: `complete?error=store_session_unavailable`, sin generar el token.
- En `start`, sin secreto y con `requestOrigin: "null"`: no lanza.

## Documentación

- `tasks.md`: las casillas de la 2a siguen verificadas. El estado pasa a `en tests`.
- `spec.md`: se actualizó la línea `Estado` y se sumó esta revisión. "Lo que cambió al implementar" ya tenía, del implementador, las líneas de las correcciones, y coinciden con el código.
- Sin cambios: `refactor-log.md` (no hay UI), `audits/` y `docs/`.
