# Revisión de código, etapa 1, vuelta 1

Revisa la etapa 1 de `tasks.md` (contexto de la tienda en el login, el registro y los términos) contra `spec.md` (4.0.3, 4.1, 6, 8, T8, T9, T11), `AGENTS.md` y `agent-os/refactor-log.md`, al 2026-11-28, sobre los cambios sin commitear de `feature/store-login-context`.

Archivos revisados:
- **Nuevos:** `features/auth/utils/parse-store-session-issue-redirect.ts`, `features/auth/services/get-store-login-context.service.ts`, `features/auth/components/store-login-context-banner.tsx`.
- **Modificados:** `features/auth/types/store-session.types.ts`, `app/[locale]/(public)/login/page.tsx`, `app/[locale]/(public)/signup/page.tsx`, `app/[locale]/(legal)/accept-terms/page.tsx`, `messages/es.json`, `messages/en.json`.
- **Leídos por lo que importan:** `store-session.schema.ts`, `store-session-urls.ts`, `store-session-host.ts`, `resolve-auth-redirect.ts`, `is-storefront-public.ts`, `find-store-by-subdomain.data.ts`, `issue-store-session.service.ts` y `app/auth/store-session/issue/route.ts`, `Avatar`, `Title`, `AuthCard`, `next.config` (`remotePatterns`).

## Resultado

**LISTO**. Sin bloqueantes ni importantes; cuatro menores, ninguno de seguridad.

Verificación:
- `bunx tsc --noEmit`: 0 errores (ni siquiera los preexistentes de `__tests__` aparecen hoy).
- `bunx eslint` sobre los 7 archivos `.ts`/`.tsx`: limpio.
- `messages/es.json` y `messages/en.json` parsean como JSON.
- Tests de la etapa: todavía no existen (los escribe `feature-tester`).

## Seguimiento de los caminos

**De dónde sale el host (T8).** Sale solo de un `redirect` que ya pasó por cinco filtros, en este orden:
1. `safeAuthRedirectValue`, la misma regla de siempre, en las tres páginas.
2. `new URL(redirect)`: un camino como `/dashboard` lanza y da `null`.
3. `url.origin === getStoreSessionAppOrigin()`: una tienda en modo ruta o una dirección de otra tienda dan `null`.
4. `pathname === STORE_SESSION_ISSUE_ROUTE`, exacto: `/auth/store-session/complete` da `null`.
5. `issueStoreSessionQuerySchema.validateSync(Object.fromEntries(searchParams), { stripUnknown: true })` y `parseStoreHost(query.host)`. Un `sh` roto, un `locale` o `page` desconocidos, un `host` con puerto ajeno, con dos niveles o `www` dan `null`.

La consulta se lee igual que en la ruta `issue` (`Object.fromEntries(request.nextUrl.searchParams)`, `issue/route.ts:23`). Con un `host` repetido, el login muestra la misma tienda a la que `issue` va a volver. Nunca se usa un parámetro suelto.

**Qué se expone (T9).** `getStoreLoginContextService` arma a mano `{ name, logoUrl, logoCrop }` y nunca devuelve la fila `Store` completa. Exige `isStorefrontPublic` (abierta y con tienda pública activa). Al cliente (`Avatar`, `"use client"`) le llegan solo `src`, `alt`, `fallback` y `cropCoords`. No viaja ningún `id`, `ownerId` ni `taxRate`.

**Falla segura.** Todo el cuerpo del servicio está en un `try/catch` que devuelve `null`. Cubre que la base se caiga y también un `NEXT_PUBLIC_APP_URL` raro (`getStoreSessionAppOrigin` ya tiene respaldo y `parseStoreHost` devuelve `null`). No se loguea la dirección. Sin contexto, las páginas no dibujan nada: es el login de hoy.

**El camino de vuelta no cambia.** Las tres páginas siguen pasando el mismo `redirect`/`redirectTo` a `LoginForm`, `SignupForm`, `GoogleAuthButton`, `FacebookAuthButton`, al enlace a registro y a `AcceptTermsButton`. El diff solo suma lecturas y el banner.

**Casos concretos:**

| Caso | Resultado |
|---|---|
| Sin `redirect` | `null`, sin tocar la base |
| `?redirect=/dashboard` | `null` en el `new URL`, sin base |
| Dirección de `issue` de una tienda visible | Banner con logo y nombre |
| Tienda cerrada, oculta o inexistente | `null` |
| `issue` con `sh` roto o `choose` | `null`, o se ignora con `stripUnknown` |
| Nombre con `<b>` | React lo escapa: se ve como texto |
| Sin logo | La inicial del nombre (`charAt(0).toUpperCase()`, con `'?'` de respaldo) |
| `logoCrop` con otra forma | `toCropCoords` lo descarta y la imagen se ve con `object-cover` |

**Aceptar términos (P4, T11).** Salió sin costo: el banner va arriba del encabezado, dentro del `BaseSurface`. Ver el hallazgo 2, sobre el espaciado.

**Convenciones.**
- Imports con `@/`.
- Prisma solo a través de `findStoreBySubdomainData` (`*.data.ts`).
- El tipo vive en `types/`.
- La clave `auth.storeContext.signingInFor` está en es y en en, al lado de `auth.login`.
- Solo componentes globales: `Avatar` y `Title`.
- No hay acciones nuevas, así que no aplica `actionWrapper`.
- No se tocó la tienda pública, `proxy.ts` ni `lib/supabase/*`.

## Hallazgos

1. **menor**. `features/auth/components/store-login-context-banner.tsx:13-26`
   - **Qué pasa:** `toCropCoords` copia línea por línea a `parseCropCoords` de `features/stores/components/store-header-visual.tsx:44-49`. Las dos validan el JSON libre de `Store.logoCrop`/`bannerCrop` contra `CropCoords`.
   - **Propuesta:** no hace falta tocarlo en esta etapa. Si se toca el banner por otro motivo, sacar la función a `features/global/utils/media/` (por ejemplo `parse-crop-coords.ts`, al lado de `crop-css`) y usarla en los dos lugares. Si no, anotarlo como deuda.
2. **menor**. `features/auth/components/store-login-context-banner.tsx:36` y `app/[locale]/(legal)/accept-terms/page.tsx:48`
   - **Qué pasa:** el banner trae su propio `mb-6`. En el login y el registro está bien, porque `BaseCardContent` no separa a sus hijos. En términos, el `BaseSurface` ya tiene `gap-6`, así que entre el banner y el encabezado quedan 48 px en vez de 24.
   - **Propuesta:** que el banner acepte `className` (y lo combine con `cn`) y que términos le pase `mb-0`. La otra opción es sacar el margen del banner y ponerlo desde el login y el registro.
3. **menor**. `features/auth/components/store-login-context-banner.tsx:39,46`
   - **Qué pasa:** el banner usa `Avatar size="lg"` (80 px) y `Title size="lg"`, que es un `h2` del mismo tamaño que el título del `AuthCard` («Iniciar sesión», también `Title size="lg"`, `AuthCard.tsx:57`). Quedan dos encabezados iguales seguidos. En celular, «Iniciás sesión para {tienda}» se va a truncar pronto.
   - **Propuesta:** es criterio visual, a confirmar en la prueba manual (paso 1 y celular). Lo que sugiero es `Avatar size="md"` y `Title size="sm"` (o `Text` con peso), para que sea contexto y no un segundo título.
4. **menor**. `features/auth/utils/parse-store-session-issue-redirect.ts:30`
   - **Qué pasa:** `new URL(options.appUrl)` está fuera del `try`. Con un `appUrl` inválido, la función "pura" lanza en vez de devolver `null`. Hoy no tiene consecuencias: solo lo pasan los tests y el servicio atrapa todo.
   - **Propuesta:** meterlo en el `try` o resolver el origen con el mismo patrón que `readAppUrl` de `store-session-host.ts`. El tester puede fijarlo con un caso.

**Nota (no es hallazgo de la etapa):** `Store.logoUrl` se valida con `yup.string().url()` (`features/stores/schemas/schemaFactory.ts:74`), así que no queda limitado a Supabase Storage.
- Una dirección `.svg` ajena se dibujaría con `<img>` en el login de la raíz. No puede correr scripts, y con la política de referrer por defecto solo se envía el origen: no viaja `sh`.
- Si no es SVG, `next/image` la rechaza por `remotePatterns` y en producción cae a la inicial.
- El mismo comportamiento ya existe en el panel y en la tienda. Va como nota para el PR de Horacio, junto a la del nombre de la tienda (spec §11).

## Preguntas para el usuario

Ninguna de producto. El hallazgo 3 (tamaño del banner) se decide mirando la prueba manual. La recomendación es el tamaño más chico.

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-28-store-login-context/reviews/stage-1-code-review-1.md` (este informe)
- `agent-os/specs/2026-11-28-store-login-context/tasks.md`: estado de la etapa 1 a `en tests`
- `agent-os/specs/2026-11-28-store-login-context/spec.md`: línea de estado y sección «Lo que cambió al implementar»
- `agent-os/refactor-log.md`: fila del historial por `StoreLoginContextBanner`
