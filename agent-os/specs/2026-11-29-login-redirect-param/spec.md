# El login vuelve a donde estabas, y una tienda no sirve a otra: diseño técnico

Rama: `fix/login-redirect-param` (desde `dev` v0.112.1). Requisitos: `planning/requirements.md` (sin preguntas abiertas).

## 1. Resumen

- `proxy.ts` deja de escribir `callbackUrl` (nadie lo lee) y escribe `redirect`, con la ruta **sin prefijo de idioma** (así la entienden el formulario, Google/Facebook y el callback, y no se duplica `/es/es/...`) y sin arrastrar los parámetros de la dirección original.
- En un host de tienda, `/s/<otra>` y `/xx/s/<otra>` redirigen a la raíz de la tienda propia (misma ruta de idioma). La lógica va en una **función pura** nueva, que el proxy llama. `/s/<propia>` y el modo ruta del host raíz no cambian.
- El invitado en pantalla ancha (≥ 1024 px) ve un botón redondo con menú desplegable (componente nuevo `StorefrontGuestMenu`, hermano de `StorefrontAccountMenu`) en lugar del icono suelto.
- No se tocan: base de datos, variables de entorno, traspaso de sesión (`/auth/store-session/*`), `lib/supabase/*`, ni el drawer de pantalla angosta.
- Tres etapas independientes (redirect, host de tienda, invitada).

## 2. Estado del código de partida

| Qué | Dónde | Hoy | Qué cambia |
|---|---|---|---|
| Redirect de ruta protegida | `proxy.ts:101-108` | `url = request.nextUrl.clone()` (conserva todos los parámetros), `callbackUrl = pathname` (con idioma) | Se arma una URL de login limpia con `redirect=<ruta sin idioma>` |
| Lectura del `redirect` en el login | `app/[locale]/(public)/login/page.tsx:34,37` | Lee `redirect`, lo pasa por `safeAuthRedirectValue`; lo manda a `LoginForm`, Google, Facebook y al enlace de registro | Sin cambios |
| Éxito del login con ruta | `LoginForm.tsx:65-67` -> `Form.tsx:22,90,153` | `successRedirect` = la ruta; `Form` hace `router.push` con `useRouter` de `@/i18n/navigation` (next-intl), que **antepone el idioma** | Sin cambios. Por eso el `redirect` tiene que venir **sin** idioma |
| Reclamo de pedidos tras el login | `handle-login.action.ts:117-124,138-140` | Arma `/${locale}/profile/my-orders/claim?redirect=<redirectTo>` | Sin cambios (ya espera una ruta sin idioma) |
| Google / Facebook | `handle-google-login.action.ts:55-58` (igual Facebook, `:55`) | Mandan `redirect` (ya validado) al callback | Sin cambios |
| Callback OAuth | `app/auth/callback/route.ts:194,215,237,242-244` | Lee `redirect`, vuelve a `/${locale}${destinationPath}`; pasa por `accept-terms` con la ruta sin idioma | Sin cambios (misma convención: ruta sin idioma) |
| Regla de seguridad | `features/auth/utils/resolve-auth-redirect.ts:24-73` | Acepta rutas del sitio (no `//`, sin `\` ni control) y direcciones https del dominio y sus subdominios | Sin cambios. El proxy la usa para validar lo que escribe |
| Ruta sin idioma | `features/auth/utils/routeGuards.ts:76-87`, `LOCALE_PATH_REGEX` (`features/auth/constants/validation.constants.ts:11`) | Ya existe `getPathnameWithoutLocale` | Se reusa |
| Rutas protegidas | `features/auth/constants/routes.ts:19` | `/dashboard`, `/profile`, `/stores`, `/new-sale`, `/reply`, `/legal` | Sin cambios |
| Exclusión del reescrito | `features/subdomain/utils/shouldExcludeFromSubdomainRouting.ts:23-24` | `/s/*` y `/xx/s/*` nunca se reescriben (en un host de tienda se sirve cualquier tienda) | Sin cambios en el archivo; la decisión nueva va **antes**, en una función aparte |
| Subdominio | `features/subdomain/utils/extractSubdomain.ts:40-97` | `extractSubdomain(request)` lee el `host`; `null` en host raíz / `www` / `vercel.app` sin `---` | Se reusa tal cual |
| Paso 0 del proxy | `proxy.ts:42-60` | Si hay subdominio y la ruta no está excluida: reescribe a `/<locale>/s/<sub><resto>` | Se agrega, antes, el chequeo de otra tienda |
| Control de cuenta (con sesión) | `storefront-header.tsx:158-175`, `storefront-account-menu.tsx:26-86` | Botón redondo (`StorefrontButton size="icon"` + `rounded-full`) con `StorefrontDropdownMenu*` | Sin cambios; es el modelo visual |
| Control de invitada, ancho | `storefront-header.tsx:178-185` | `StorefrontButton variant="ghost" size="icon" asChild` + `StorefrontAuthLink` con `aria-label="Iniciar sesión"` **fijo en español** | Se reemplaza por `StorefrontGuestMenu` |
| Control de invitada, angosto | `storefront-header.tsx:186-191`, `storefront-mobile-menu.tsx:22-123` | Botón redondo + drawer (Inicio, Productos, Iniciar sesión) | Sin cambios |
| Textos | `messages/es.json:7274-7283`, `en.json:7264-7273` (`storefront.header.mobileMenu`, `accountMenu`) | Existe `mobileMenu.login` y `accountMenu.title` | Se agrega `accountMenu.login` |
| Tests relacionados | `__tests__/proxy/proxy.test.ts`, `__tests__/features/auth/store-session/proxy-matcher.test.ts`, `__tests__/features/storefront/storefront-logout-menus.test.tsx`, `__tests__/features/auth/resolve-auth-redirect.test.ts` | Ver sección 9 | `proxy.test.ts` se amplía; `__tests__/proxy/subdomain-routing.test.ts` **no prueba código real** (copia las funciones adentro): no sirve de red de seguridad |

Verificado con `Grep`: `callbackUrl` aparece solo en `proxy.ts:106` (el resto son copias en `.claude/worktrees` y `backup`, no se tocan). `shouldExcludeFromSubdomainRouting` y `extractSubdomain` solo los llama `proxy.ts`.

## 3. Modelo de datos

Sin cambios. Sin migración, sin variables de entorno nuevas.

## 4. Reglas del servidor

No hay acciones nuevas; el "servidor" acá es el proxy.

### 4.1 Ruta protegida sin sesión (etapa 1)

- **Función pura nueva:** `features/auth/utils/build-login-redirect.ts`
  - `buildLoginRedirectValue(pathnameWithoutLocale: string, search: string): string | undefined`.
  - Arma `pathnameWithoutLocale + search` (la query **de esa misma página**, p. ej. `/dashboard/stores?tab=2`) y la pasa por `safeAuthRedirectValue`. Orden: (1) si la ruta sola supera `LOGIN_REDIRECT_MAX_LENGTH` (1024, constante en `features/auth/constants/routes.ts`, mismo tope que `STORE_SESSION_NEXT_MAX_LENGTH`) devuelve `undefined` (no se agrega `redirect`); (2) si ruta+query supera el tope **o** no pasa `safeAuthRedirectValue` (p. ej. un `\` crudo en la query), se reintenta con la ruta sola; (3) si la ruta sola tampoco pasa, `undefined`.
  - Pura, sin APIs de Next: sirve en el proxy y se prueba sin base.
- **Cambio en `proxy.ts:101-108`:**
  ```ts
  const url = request.nextUrl.clone();
  url.search = '';                       // nothing of the original address travels as a login param
  url.pathname = `/${locale}/login`;
  const redirect = buildLoginRedirectValue(pathnameWithoutLocale, request.nextUrl.search);
  if (redirect) url.searchParams.set('redirect', redirect);
  return NextResponse.redirect(url);
  ```
- **Por qué sin idioma:** `Form.tsx:153` usa el `router` de next-intl, que antepone el idioma; si el valor llevara `/es/...` quedaría `/es/es/...`. El callback OAuth (`route.ts:244`), `handle-login.action.ts:122` y `buildLegacyStorefrontAuthUrl` (`storefront-auth-url.ts:15-19,86`) ya usan la misma convención. `pathnameWithoutLocale` ya está calculado en `proxy.ts:71` con `getPathnameWithoutLocale`.
- **Qué se conserva y qué no:** de la dirección original solo viaja, **dentro** del valor de `redirect`, la query de la página pedida (para volver exactamente ahí). Los parámetros de la URL de login quedan limpios: nada de `message`, `error`, `info` ni otros arrastrados por `clone()`.
- **Permisos:** ninguno nuevo. **Transacción/bloqueos:** no aplica. **Efectos:** ninguno. **Errores:** si el valor no es seguro, se redirige a `/<locale>/login` sin `redirect` (vuelve a `/dashboard`, como hoy).
- **Google y Facebook:** `page.tsx:77-78` les pasa el mismo `redirect` ya validado; el callback lo recibe sin idioma. Nada que cambiar; se verifica en la prueba manual.
- **No cambia** `proxy.ts:80-85` (usuario con sesión que abre `/login` va a `/dashboard`, ignora `redirect`): queda fuera de alcance.

### 4.2 Otra tienda en un host de tienda (etapa 2)

- **Función pura nueva:** `features/subdomain/utils/getForeignStoreRedirectPath.ts`
  - `getForeignStoreRedirectPath(pathname: string, subdomain: string): string | null`.
  - Si `pathname` coincide con `^(?:/([a-z]{2}))?/s/([^/]*)(?:/.*)?$` y el segmento de tienda (decodificado con `decodeURIComponent` en `try`) **no** es `subdomain`, **ambos comparados en minúsculas** (`segment.toLowerCase() === subdomain.toLowerCase()`): devuelve la raíz de la tienda propia: `/<locale>` si la ruta traía un idioma que está en `routing.locales`, o `/${routing.defaultLocale}` si no traía idioma o no es válido (`/ab/s/otra` va a `/es`, no a `/ab`). Si es la propia, o no es una ruta `/s/...`: `null`.
  - Segmento vacío (`/s/`) cuenta como otra tienda.
  - Exportada desde `features/subdomain/utils/index.ts`.
- **Cambio en `proxy.ts`, antes de `:45`:**
  ```ts
  if (subdomain) {
    const ownRoot = getForeignStoreRedirectPath(pathname, subdomain);
    if (ownRoot) {
      const url = request.nextUrl.clone();
      url.pathname = ownRoot;
      url.search = '';   // the query of another store's page means nothing here
      return NextResponse.redirect(url);
    }
  }
  ```
- **Cómo se obtiene el subdominio:** `extractSubdomain(request)`, el mismo valor que ya usa `proxy.ts:43`. En el host raíz es `null` y el bloque no corre: el modo ruta no cambia.
- **Sin bucles:** el destino (`/es`, `/en`) no matchea `/s/...`, así que la segunda vuelta cae en el reescrito normal del paso 0 (`proxy.ts:45-60`) y sirve la tienda propia. `/s/<propia>` devuelve `null` y sigue excluida del reescrito como hoy.
- **Estado de la redirección:** 307 (el default de `NextResponse.redirect`), temporal: no se cachea en el navegador.
- **Sesión:** no se llama a `updateSession` en esta redirección (no sirve contenido); la sesión se refresca en el pedido siguiente, que sí pasa por el reescrito.
- **Qué rutas quedan igual:** `/auth/*`, `/api/*`, `/_next/*`, archivos estáticos (no empiezan con `/s/`), y el matcher (`config.matcher`) no cambia.
- **Permisos / transacción / errores:** no aplica.

### 4.3 Control de invitada (etapa 3)

Solo interfaz (sección 6). `StorefrontAuthLink` ya arma el enlace correcto (traspaso de sesión en host de tienda, `redirect` relativo en modo ruta).

## 5. Cambios en código existente

| Archivo | Cambio | Por qué |
|---|---|---|
| `proxy.ts` | Importa `buildLoginRedirectValue` y `getForeignStoreRedirectPath`; reescribe `:101-108`; agrega el bloque de otra tienda antes de `:45`; actualiza el comentario de cabecera (paso 0) | Etapas 1 y 2 |
| `features/auth/utils/build-login-redirect.ts` (nuevo) | Función pura del 4.1 | Probable sin el proxy |
| `features/auth/constants/routes.ts` | `LOGIN_REDIRECT_MAX_LENGTH = 1024` | Tope de largo; constantes en `constants/` |
| `features/subdomain/utils/getForeignStoreRedirectPath.ts` (nuevo) y `utils/index.ts` | Función pura del 4.2 y su export | Etapa 2 |
| `features/storefront/components/storefront-guest-menu.tsx` (nuevo) | Control de invitada | Etapa 3 |
| `features/storefront/components/storefront-header.tsx` | Reemplaza `:178-185` por `<StorefrontGuestMenu />`; quita los imports `UserRound`, `StorefrontAuthLink` y `StorefrontButton` (quedan sin uso); actualiza el comentario de cabecera `:9-13` | Etapa 3 |
| `messages/es.json`, `messages/en.json` | `storefront.header.accountMenu.login` | Texto del ítem; reemplaza el `aria-label` fijo en español |

Caminos que escriben una ruta de vuelta y se revisaron (no cambian): `LoginForm`, `handle-login.action.ts`, Google, Facebook, `accept-terms`, `claim`, `signup` (`page.tsx:87` arrastra el `redirect` al registro, sigue sin idioma), `StorefrontAuthLink`. No hay otra escritura de `callbackUrl`.

## 6. Interfaz

- **`StorefrontGuestMenu`** (cliente, sin props, un solo componente por archivo):
  - Disparador: `StorefrontDropdownMenuTrigger asChild` > `StorefrontButton type="button" size="icon"` con `className="overflow-hidden rounded-full font-bold"` (idéntico al de `StorefrontAccountMenu`, `:46-51`) y `UserRound` (`h-4 w-4`, igual que el botón de cuenta `storefront-account-menu.tsx:56`, para que el botón sea idéntico). `aria-label` = `t('title')` de `storefront.header.accountMenu` («Mi cuenta»).
  - Contenido: `StorefrontDropdownMenuContent align="end" className="w-48"` con un único ítem: `StorefrontDropdownMenuItem asChild` > `StorefrontAuthLink page="login"` con icono `LogIn` y el texto `accountMenu.login` («Iniciar sesión» / «Log in»).
  - Opciones: **solo «Iniciar sesión»**. En pantalla ancha, Productos ya está en la barra del encabezado (`storefront-header.tsx:118-143`, `lg:flex`) y el menú de cuenta con sesión tampoco repite navegación; el drawer sí tiene Inicio y Productos porque en pantalla angosta no hay barra. Coherente con ambos.
  - Componentes: solo `StorefrontButton`, `StorefrontDropdownMenu*` (`features/storefront/components/ui/`) y `StorefrontAuthLink` (`<a>` ya existente, mismo uso que el drawer). Ningún elemento nativo propio ni global del admin. Verificar con los grep de la sección 8 de `agent-os/audits/storefront-ui-components.md`.
- **Estados:** vacío/cargando/error no aplican (menú estático). Antes de hidratar, `StorefrontAuthLink` ya devuelve un enlace del mismo host. Teclado: el de Radix (Enter/Espacio abre, flechas, Esc cierra); la tienda no tiene atajos globales propios.
- **Textos nuevos** (con tilde, paridad es/en), en `storefront.header.accountMenu`, al lado de `logout`: `login`: «Iniciar sesión» / «Log in».
- **Tipos:** el componente no recibe props, así que no hay tipo nuevo en `features/storefront/types/`. Si el implementador le agrega una prop, el tipo va en `storefront.types.ts`.

## 7. Permisos

Ninguno. El proxy y la tienda son públicos; «Iniciar sesión» no pide permiso.

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde |
|---|---|---|
| Ruta protegida con query (`/en/dashboard/orders?id=3`) | `redirect=/dashboard/orders?id=3`; vuelve a esa página | `build-login-redirect.ts`, 4.1 |
| Dirección original con `message=` / `error=` / `info=` | No se arrastran a la URL de login | `url.search = ''` en `proxy.ts` |
| Ruta pedida sin idioma (`/dashboard`) | `locale` = idioma por defecto; `redirect=/dashboard`; sin duplicar | `proxy.ts:77-78` + `getPathnameWithoutLocale` |
| Ruta+query no segura (`\` crudo) o más larga de 1024 | Se reintenta con la ruta sola | `build-login-redirect.ts` |
| Ruta sola más larga de 1024, o no segura | Sin `redirect` (cae en `/dashboard`) | `build-login-redirect.ts` |
| `/ab/s/otra` (idioma no soportado) en host de tienda | 307 a `/es` | 4.2 |
| Host con mayúsculas (`Lo-De-Mauri.localhost`) | Se compara en minúsculas: `/s/lo-de-mauri` es la propia | 4.2 |
| Sesión vencida a mitad de sesión | Igual que sin sesión: vuelve a la página pedida tras iniciar | 4.1 |
| Usuario con sesión abre `/login?redirect=` | Va a `/dashboard` (no cambia, fuera de alcance) | `proxy.ts:81-85` |
| Usuario con cuenta con términos pendientes | El callback pasa por `accept-terms` con el destino sin idioma y vuelve | `callback/route.ts:234-239` |
| `lo-de-mauri.localhost:3000/en/s/test` | 307 a `/en`, sirve «lo-de-mauri» | 4.2 |
| `/s/otra` sin idioma en host de tienda | 307 a `/es` (idioma por defecto) | 4.2 |
| `/s/<propia>/...` en su host | Sin cambio: `null`, excluida del reescrito, `router.push('/s/<propia>')` anda | 4.2 |
| Mayúsculas / `%`-codificado en el segmento (`/s/Lo-De-Mauri`) | Se compara decodificado y en minúsculas: cuenta como la propia | 4.2 |
| Segmento de tienda con `%` inválido | `decodeURIComponent` falla: se compara el texto crudo (cuenta como otra y redirige) | 4.2 |
| Host raíz `localhost:3000/es/s/test` | `subdomain === null`: no corre el bloque; modo ruta igual que hoy | 4.2 |
| Bucle de redirecciones | Imposible: el destino no matchea `/s/` | 4.2 |
| Redirección de la tienda dentro de una redirección del traspaso de sesión | `/auth/store-session/*` no pasa por el proxy (matcher) | `proxy.ts:153-158` |
| Invitada en pantalla angosta | Drawer sin cambios (`lg:hidden`) | `storefront-header.tsx:186-191` |
| Invitada: clic en «Iniciar sesión» | `StorefrontAuthLink` lleva al traspaso (host de tienda) o al login con `redirect` (modo ruta) | `storefront-auth-url.ts:58-72` |
| Sin conexión | No aplica: son navegaciones completas | - |

## 9. Tests

Siempre unitarios (sin base). Nunca `*.integration.test.ts`, nunca `bun run test` sin filtro. **Antes de usar un filtro**, listar lo que agarra con el comando de `feature-pipeline.md` sección 4. Lo que agarra cada filtro hoy (verificado con ese comando; sin ningún `.integration.`):

| Filtro | Archivos |
|---|---|
| `proxy` | `__tests__/proxy/proxy.test.ts`, `__tests__/proxy/subdomain-routing.test.ts`, `__tests__/features/auth/store-session/proxy-matcher.test.ts` |
| `subdomain` | `__tests__/proxy/subdomain-routing.test.ts` (más lo que se cree con ese nombre en la etapa 2) |
| `storefront-logout` | `__tests__/features/storefront/storefront-logout-menus.test.tsx` |
| `auth-redirect` | `__tests__/features/auth/resolve-auth-redirect.test.ts` |

Los archivos nuevos hay que volver a listarlos antes de correr (un nombre nuevo puede entrar en filtros viejos).

| Etapa | Tests nuevos | Tienen que seguir pasando |
|---|---|---|
| 1 | `__tests__/features/auth/build-login-redirect.test.ts` (query conservada, sin idioma, largo > 1024, `//evil`, vacío). Ampliar `__tests__/proxy/proxy.test.ts`: `/en/dashboard` -> `location` con `redirect=%2Fdashboard` y sin `callbackUrl`; `/es/dashboard/stores?tab=2&message=x` -> `redirect=%2Fdashboard%2Fstores%3Ftab%3D2%26message%3Dx` y **solo** ese parámetro; el valor pasa por `resolveAuthRedirect` (`kind: 'path'`); componerlo con `getPathnameWithoutLocale` + idioma no da `/es/es` | `proxy.test.ts` (los 7 existentes), `proxy-matcher.test.ts`, `resolve-auth-redirect.test.ts` |
| 2 | `__tests__/features/subdomain/get-foreign-store-redirect-path.test.ts` (tabla de casos de la sección 8). Ampliar `proxy.test.ts` con pedidos de `lo-de-mauri.localhost:3000` (se arma `NextRequest` con el header `host`, que `extractSubdomain` lee): `/en/s/test` -> 307 a `/en`; `/s/test` -> `/es`; `/en/s/lo-de-mauri` -> sin redirección; sin subdominio `/en/s/test` -> sin redirección; destino no genera segunda redirección | `proxy.test.ts`, `proxy-matcher.test.ts` |
| 3 | `__tests__/features/storefront/storefront-guest-menu.test.tsx`, con `render-with-intl` (sin mockear `next-intl`): el botón tiene el nombre «Mi cuenta», al abrirlo aparece «Iniciar sesión» como enlace (`href` contiene `/login` o `/auth/store-session/start`), no hay «Cerrar sesión» | `storefront-logout-menus.test.tsx` |

Además por etapa: `bunx tsc --noEmit` y `bunx eslint <archivos tocados>`.

## 10. Decisiones técnicas

- ✅ **`redirect` sin idioma.** Razón: `Form` usa el router de next-intl (antepone idioma) y todo el resto (callback, claim, `StorefrontAuthLink`) ya usa rutas sin idioma.
- ✅ **Query de la página pedida viaja dentro del `redirect`, con tope de 1024.** Razón: volver "exactamente a donde estabas" incluye filtros y pestañas; los parámetros de la URL de login (`message`, `error`…) no se arrastran. Si pasa del tope, solo la ruta.
- ✅ **Lógica en funciones puras** (`build-login-redirect.ts`, `getForeignStoreRedirectPath.ts`) y el proxy solo las llama. Razón: se prueban sin el proxy y sin base.
- ✅ **Destino de otra tienda: `/<idioma>`** (raíz de la tienda propia vía el reescrito), 307, sin query. Razón: es lo que pide el requisito y evita bucles.
- ✅ **Sin `updateSession` en la redirección de otra tienda.** Razón: no sirve contenido; el siguiente pedido refresca.
- ✅ **El menú de invitada tiene un solo ítem** («Iniciar sesión»). Razón: la barra ya muestra Productos en pantalla ancha y el menú de cuenta no repite navegación. «Crear cuenta» queda fuera (el drawer tampoco lo tiene).
- ✅ **Componente nuevo `StorefrontGuestMenu`** en vez de agregar un modo invitada a `StorefrontAccountMenu`. Razón: el de cuenta tiene logout y `useTransition`; mezclarlos vuelve confuso el uno y el otro.
- ✅ **No se toca `shouldExcludeFromSubdomainRouting.ts`.** Razón: los chequeos nuevos van antes y no cambian lo que se excluye.

No hay decisiones ❓.

## 11. Coordinación con la hoja de ruta

- Leído `agent-os/audits/launch-roadmap-2026-11.md`: ninguna de las filas R-xx nombra el proxy, el redirect de login ni el control de cuenta de la tienda. Este trabajo **no resuelve ni choca** con R-10, R-11, R-12, R-15 ni R-16 (R-15 toca el storefront y el POS, pero otros archivos).
- **Archivos de zonas ajenas** (avisar antes):
  - Tienda pública (zona de Horacio): `features/storefront/components/storefront-header.tsx` (modificado), `features/storefront/components/storefront-guest-menu.tsx` (nuevo).
  - Compartida (auth/proxy/subdominios, no es POS ni tienda): `proxy.ts`, `features/auth/utils/build-login-redirect.ts` (nuevo), `features/auth/constants/routes.ts`, `features/subdomain/utils/getForeignStoreRedirectPath.ts` (nuevo) y `utils/index.ts`.
  - `messages/es.json` y `messages/en.json` (un solo texto, al lado de `logout`): zona común.
  - Sin migraciones ni variables de entorno.
- **Estimación y fechas:** cerca de 1,5 jornadas en total (sección de estimaciones de `tasks.md`); es un `fix`, sin dependencia de otros hitos. Si no entra todo, el mínimo para lanzar es la **etapa 1** (el login vuelve a donde estabas) y la **etapa 2** (seguridad de aislamiento entre tiendas); la etapa 3 es de pulido visual.

## Cambios por revisión 1

1. Ruta+query no segura (p. ej. `\`): se reintenta con la ruta sola; caso de test con `\` (4.1, sección 8, `tasks.md` etapa 1).
2. El tope de 1024 también vale para la ruta sola: si la supera, no se agrega `redirect`; caso de test (4.1, `tasks.md`).
3. El idioma de `/xx/s/<otra>` se valida contra `routing.locales`; si no es válido, `routing.defaultLocale` (4.2, caso `/ab/s/otra`).
4. Subdominio y segmento se comparan ambos en minúsculas; caso de test con mayúsculas en el host (4.2).
5. `tasks.md` etapa 2: el test nuevo se corre por ruta completa (el filtro `foreign` también agarra `__tests__/features/cash-registers/close-foreign-cash-shift-dialog.test.tsx`).
6. Icono del disparador de invitada `h-4 w-4`, como el botón de cuenta (sección 6).

## 12. Fuera de alcance

- Mensaje de «contraseña igual a la actual».
- Que el proxy lea `redirect` cuando el usuario con sesión abre `/login` (`proxy.ts:81-85`).
- Rediseño de la tienda más allá del control de invitada; «Crear cuenta» en el menú; cambiar anchos o breakpoints.
- Actualizar `__tests__/proxy/subdomain-routing.test.ts` (prueba copias locales de las funciones; se anota como deuda, no se arregla acá).
- El traspaso de sesión y `lib/supabase/*`.
