# Login con info de la tienda y elegir cuenta (S1): diseño técnico

Estado: **en implementación**. Plan aprobado el 2026-11-28 (revisiones 1 y 2 aplicadas). Etapa 1 hecha (ff95f500d). Etapa 2 hecha (805b61f5d). Etapa 3 implementada en `feature/store-continue-screen`, en tests (`reviews/stage-3-code-review-1.md` CON OBSERVACIONES, `reviews/stage-3-code-review-2.md` LISTO). Requisitos: `planning/requirements.md` (decisiones P1 a P4 ✅ del 2026-11-28). Etapas: `tasks.md`.
Rama: `feature/store-login-context`. Responsable: Arturo. **Toca la autenticación** (rutas `issue` y `start`, cierre de sesión de la tienda): Horacio revisa el PR antes de mergear, igual que el traspaso.
Parte de: `agent-os/specs/2026-11-26-store-session-handoff/` (`spec.md` y `tasks.md`, hecho y mergeado en `dev` v0.111.10). Las referencias "traspaso 4.x" son secciones de ese `spec.md`.

Vocabulario (el del traspaso): **raíz** = `lanzate.app` (en local `localhost:3000`); **tienda** = `{subdominio}.lanzate.app` (en local `{subdominio}.localhost:3000`); **traspaso** = `start` -> `issue` -> `complete`; **tienda visible** = existe, `deletedAt` vacío y `storefrontEnabled` (`isStorefrontPublic`).

---

## 1. Resumen

- **Se construye:**
  1. El login, el registro (y, si sale sin costo, "aceptar términos") muestran el logo y el nombre de la tienda de la que viene la persona, «Iniciás sesión para {tienda}», cuando el `redirect` es una dirección de `issue` de una tienda visible.
  2. Una pantalla en la raíz «Continuar como {cuenta} / Usar otra cuenta» que `issue` muestra **solo** si la persona cerró sesión en esa tienda a propósito.
  3. La marca de "cerré sesión a propósito": una cookie de la **tienda** que deja `handleStoreLogoutAction` y lee `start`, que se lo avisa a `issue` con un parámetro (`choose=1`).
- **"Usar otra cuenta"** cierra **solo la sesión de la raíz en este navegador** (`signOut({ scope: 'local' })`, con una acción nueva `handleSwitchAccountLogoutAction`, con aviso previo) y lleva al login conservando la vuelta a la tienda.
- **No se construye:** conexión automática sin clic (S2), etapa 4 del traspaso (contraseña), login solo para la tienda sin tocar la raíz, color de la tienda en el login, cambios al código sellado, a `complete` salvo borrar la marca, ni a `handleLogoutAction` (el cierre global del panel).
- **Sin migración de Prisma** y sin variables de entorno nuevas. Todo se apoya en `findStoreBySubdomainData` y `isStorefrontPublic`, que ya existen.
- Falla segura en todo: si algo no se puede resolver, el login se ve como hoy y `issue` entrega como hoy.

## 2. Estado del código de partida

Verificado el 2026-11-28 contra `feature/store-login-context` (= `dev` en `v0.111.10`).

| Tema | Qué hay hoy | Dónde | Qué cambia |
|---|---|---|---|
| `issue` sin sesión de la raíz | Manda a `{raíz}/{locale}/{page}?redirect={dirección de issue completa}` | `features/auth/services/issue-store-session.service.ts:85-86,100` | La dirección que se arma para el `redirect` (`thisAddress`) **no lleva `choose`** (ver 4.2) |
| `issue` con sesión | Sigue directo: usuario en base, anonimizada, términos, límite por cuenta, email, `generateLink`, sella el código | `issue-store-session.service.ts:102-159` | Se agrega el paso 7b (pantalla "Continuar como") entre "anonimizada" y "términos", solo con `choose=1` |
| Esquema de `issue` | `host`, `sh`, `next`, `locale`, `page`, `claimed`. Los desconocidos se descartan (`stripUnknown`) | `features/auth/schemas/store-session.schema.ts` (`issueStoreSessionQuerySchema`) | Suma `choose` opcional (solo el valor `1`) |
| `start` | Valida, límite por IP, tienda visible, si la tienda ya tiene sesión va a `next`, sin secreto usa el enlace de hoy, si no guarda `state` y manda a `issue` | `features/auth/services/start-store-session.service.ts:72-142`; ruta `app/auth/store-session/start/route.ts:17-33` | La ruta lee la marca de cierre y la pasa al servicio (`logoutMark`); el servicio agrega `choose=1` a la dirección de `issue` (paso 8) |
| `complete` | Pasos 1 a 14 de la tabla del traspaso 4.3; `clearStateCookie` solo en 9, 11, 11b, 12, 13 y 14 | `features/auth/services/complete-store-session.service.ts:36-167` | En las salidas **exitosas** (paso 8 con la sesión ya puesta, 11 y 14) también `clearLogoutMark: true` |
| Aplicar la decisión | `applyStoreSessionDecision` escribe o borra la cookie `state`; `no-store` y `no-referrer` | `features/auth/utils/store-session-response.ts:52-79` | Borra también la marca cuando la decisión trae `clearLogoutMark`. Nombre de la cookie por origen, como el del `state` |
| Cierre de sesión de la tienda | `handleStoreLogoutAction`: `signOut({ scope: 'local' })`, `fireLog`, `revalidatePath('/')`; sin parámetros | `features/auth/actions/handle-store-logout.action.ts:38-67`; llamadores `storefront-account-menu.tsx:37`, `storefront-mobile-menu.tsx:34` | Después de un cierre sin error, si el host es una tienda (`parseStoreHost`), deja la cookie de marca |
| Cierre de sesión global | `handleLogoutAction`: `signOut()` sin opciones, alcance `global` por defecto de Supabase (revoca las sesiones de la cuenta en todos los dispositivos) | `features/auth/actions/handle-logout.action.ts:43-72` | **Nada.** La pantalla nueva **no** la usa: "Usar otra cuenta" tiene su propia acción local (4.2) |
| Nombre y atributos de la cookie `state` | `__Host-lz-store-session-state` (https) / `lz-store-session-state` (http), `HttpOnly`, `SameSite=Lax`, `Path=/` | `features/auth/constants/store-session.constants.ts:24-27`, `store-session-response.ts:16-23,60-76` | La marca copia el patrón con otro nombre y otra vida |
| Página de login | Siempre el mismo panel de Lanzate; recibe `?redirect=` y lo valida con `safeAuthRedirectValue` | `app/[locale]/(public)/login/page.tsx:30-35,59-111` | Si el `redirect` es la dirección de `issue` de una tienda visible, muestra el contexto de la tienda dentro del `AuthCard` |
| Página de registro | Igual que el login | `app/[locale]/(public)/signup/page.tsx:46-54,78-124` | Igual que el login |
| Aceptar términos | Server page con `requireAuth()` y `safeAuthRedirectValue(redirect)` | `app/[locale]/(legal)/accept-terms/page.tsx:14-30` | Opcional (P4): el mismo componente de contexto arriba del encabezado |
| Proxy | Un usuario logueado que abre `/login` o `/signup` va a `/dashboard` y se pierde `?redirect=`. `/auth/store-session` está excluido del filtro | `proxy.ts:80-85,153-157`, `features/auth/constants/routes.ts:25` (`AUTH_ROUTES`) | **Nada.** La pantalla nueva **no** va bajo `/login` ni `/signup`, así que el proxy la deja pasar |
| Tienda por subdominio | `findStoreBySubdomainData` devuelve el `Store` completo (con `name`, `logoUrl`, `logoCrop`), sin filtros | `features/stores/data/find-store-by-subdomain.data.ts:20-28` | Se reusa sin cambios, siempre seguido de `isStorefrontPublic` |
| Avatar | `Avatar` global (`src`, `alt`, `fallback`, `cropCoords`, `shape`, `size`); si no hay imagen muestra el fallback | `features/global/components/avatar/avatar.tsx:15-61` | Se usa para el logo de la tienda y la cuenta |
| Constructores de direcciones | `buildStoreSessionIssueUrl`, `buildRootHomeUrl`, `getStoreSessionAppOrigin` | `features/auth/utils/store-session-urls.ts:13-52` | Se suman `buildStoreSessionContinueUrl` y el parámetro opcional `choose` de `buildStoreSessionIssueUrl` |
| Tests que tocan estas piezas | `logout-scope.test.ts`, `start-store-session.service.test.ts`, `issue-store-session.service.test.ts`, `complete-store-session.service.test.ts`, `store-session-response.test.ts`, `store-session-routes.test.ts`, `store-session-urls.test.ts`, `store-session-schema.test.ts` | `__tests__/features/auth/store-session/` | Se actualizan donde cambia la firma o la salida (ver 9); `store-session-routes.test.ts` cambia por `start` **y** por `complete` (dos `Set-Cookie`) |

### 2.1 Hallazgos del relevamiento

1. **El `redirect` del login no se puede usar como dato suelto, pero sí como fuente confiable del host.** La dirección de `issue` ya pasó `safeAuthRedirectValue` (misma regla que todo el inicio de sesión). Falta una segunda comprobación propia: que el origen sea el de la raíz y el camino sea exactamente `/auth/store-session/issue`; recién entonces se lee `host=` y se lo pasa por `parseStoreHost` + tienda visible (4.1). Un `redirect` que apunta a cualquier otra cosa (un camino, una tienda por modo ruta, otra página) no muestra contexto.
2. **La raíz y la tienda son orígenes distintos**: la cookie de marca que deja `handleStoreLogoutAction` vive en el host de la tienda y `issue` (en la raíz) no la ve. Por eso la lee `start` (que corre en la tienda) y se la pasa a `issue` en la dirección (decisión T2). La alternativa de marcarla "del lado de la raíz" no existe sin cookie con dominio compartido, que el traspaso descartó.
3. **La marca no es un control de seguridad.** Un `choose=1` forjado solo agrega una pantalla de confirmación; un `choose` ausente deja el traspaso como hoy. Por eso la cookie no se firma ni se cifra.
4. **Rutas bajo `/login` y `/signup` quedan fuera**: `isAuthRoute` usa `startsWith('/login')` (`routeGuards.ts:42-44`) y mandaría a `/dashboard` a quien ya tiene sesión, que es justamente quien ve la pantalla "Continuar como". La ruta nueva es `/{locale}/store-session/continue` (T4).
5. **Un `<Link>` de Next prefetchea**: si "Continuar como" fuera un `Link`, el prefetch pediría `issue` y generaría un token de Supabase sin que nadie haya tocado nada. Se usa un `<a>` simple (`Button asChild` con `<a>`), igual que `StorefrontAuthLink` en el traspaso.
6. **Modo ruta** (`/{locale}/s/{subdominio}` dentro de la raíz): el menú de la tienda llama la misma `handleStoreLogoutAction`, pero el host es la raíz y `parseStoreHost` da `null`: no se deja marca. Ese modo comparte cookies con el panel y no usa el traspaso; sin cambios.

## 3. Modelo de datos

**No hay cambios de esquema ni migración.** La marca es una cookie del navegador; el contexto se lee de `Store` (`name`, `logoUrl`, `logoCrop`), que ya está. Tampoco hay `scope` nuevo en `public_rate_limits`: la pantalla "Continuar como" aparece antes del límite por cuenta de `issue`, y no crea tokens.

## 4. Reglas del servidor

### 4.0 Piezas comunes

#### 4.0.1 La marca de "cerré sesión a propósito"

| Atributo | Valor | Razón |
|---|---|---|
| Dónde vive | Cookie del **host de la tienda** (`{sub}.lanzate.app`) | La deja una acción que corre en la tienda y la lee `start`, que también corre en la tienda. La raíz nunca la ve |
| Nombre | `__Host-lz-store-logout` en https; `lz-store-logout` en http (local) | Mismo criterio que el `state`: el prefijo `__Host-` exige `Secure`, `Path=/` y sin `Domain`, así que otro subdominio no puede plantarla |
| Valor | `1` | No lleva datos: ni cuenta ni tienda (la cookie ya es de esa tienda) |
| Atributos | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en https, sin `Domain` | `Lax` porque `start` se abre por navegación `GET` de primer nivel (un enlace) |
| Vida | `Max-Age` = 7 días (`STORE_SESSION_LOGOUT_MARK_TTL_S = 604800`) | Cubre "usé la compu de otro / probé con otra cuenta" de esta semana; pasado ese tiempo el traspaso vuelve a ser automático. No es seguridad |
| Quién la escribe | `handleStoreLogoutAction`, después de un `signOut` sin error, solo si el host de la petición es una tienda (`parseStoreHost`) | En modo ruta o en cualquier host sin forma de tienda, no se escribe |
| Quién la lee | La ruta `start` (`request.cookies`), que le pasa `logoutMark: boolean` al servicio | `issue` no la lee nunca |
| Quién la borra | `complete`, cuando termina bien (sesión puesta o ya puesta): vía `clearLogoutMark` en la decisión; `applyStoreSessionDecision` la borra con los mismos atributos y `Max-Age=0` | Después de entrar con éxito, la marca ya cumplió. Si el traspaso falla (vencido, canje fallido) la marca queda: se vuelve a preguntar |
| Si se pisa | Un cierre nuevo la reescribe (renueva los 7 días) | |

El nombre y los atributos salen de **un** helper, `getStoreSessionLogoutMarkCookieName(origin)` (al lado de `getStoreSessionStateCookieName`), usado por la acción, la ruta `start` y `applyStoreSessionDecision`, para que no diverjan.

#### 4.0.2 Constantes nuevas (`features/auth/constants/store-session.constants.ts`)

| Constante | Valor |
|---|---|
| `STORE_SESSION_LOGOUT_MARK_COOKIE` | `{ secure: '__Host-lz-store-logout', insecure: 'lz-store-logout' }` |
| `STORE_SESSION_LOGOUT_MARK_TTL_S` | `604800` |
| `STORE_SESSION_CHOOSE_PARAM` | `'choose'` (valor aceptado: `'1'`) |
| `STORE_SESSION_CONTINUE_ROUTE` | `'/store-session/continue'` (con idioma: `/{locale}/store-session/continue`) |

#### 4.0.3 Tipos (`features/auth/types/store-session.types.ts`)

- `StoreSessionDecision` suma `clearLogoutMark?: boolean`.
- `StartStoreSessionInput` suma `logoutMark: boolean`.
- `StoreLoginContextData = { name: string; logoUrl: string | null; logoCrop: unknown | null }` (lo mínimo y público de la tienda; nada de `id`, `ownerId` ni `taxRate`).

### 4.1 Contexto de la tienda en el login (solo lectura, sin acción)

**Entrada:** el `redirect` que ya reciben las páginas de login, registro y términos (hoy `safeAuthRedirectValue(...)`).
**Permisos:** ninguno (es información pública de una tienda visible; no revela nada que la tienda pública no muestre).

1. `parseStoreSessionIssueRedirect(redirect, options?)` (`features/auth/utils/parse-store-session-issue-redirect.ts`, **pura**, sin APIs de servidor): `new URL(redirect)`; exige `origin` igual al de `NEXT_PUBLIC_APP_URL` y `pathname === STORE_SESSION_ISSUE_ROUTE`; valida el resto de la consulta con `issueStoreSessionQuerySchema` (`Object.fromEntries(searchParams)`, `stripUnknown`) y devuelve `null` si falla (un `sh` roto no muestra contexto: `issue` mandaría a la portada); lee `host` y devuelve `parseStoreHost(host)` (un `StoreHost`) o `null`. Un `redirect` que es un camino (`kind: 'path'`), de otra tienda, de otro camino o con un host inválido da `null`.
2. `getStoreLoginContextService(redirect)` (`features/auth/services/get-store-login-context.service.ts`): llama al punto 1; si da `null`, devuelve `null`. Si no, `findStoreBySubdomainData(store.subdomain)` + `isStorefrontPublic`; devuelve `{ name, logoUrl, logoCrop }` o `null`. Cualquier error (base caída) se atrapa y devuelve `null` (se ve el login de hoy; no se loguea la dirección). Nunca lanza.
3. `StoreLoginContextBanner` (componente de servidor, `features/auth/components/store-login-context-banner.tsx`): recibe `context` y el texto ya traducido; dibuja `Avatar` (logo con `cropCoords`, `shape="square"`, fallback la inicial del nombre) + `Text`/`Title` globales «Iniciás sesión para {nombre}». Sin color de la tienda (P3).
4. Las páginas de login y registro hacen `const storeContext = await getStoreLoginContextService(redirect)` y renderizan el componente arriba del formulario, dentro del `AuthCard`, solo si hay contexto. El `redirect` se sigue pasando igual al formulario y a los botones sociales: **no cambia el camino de vuelta**.

**Transacción y bloqueos:** ninguno (una lectura por `subdomain`, único).
**Efectos:** ninguno. **Errores:** no hay; la ausencia de contexto es el caso normal.
**Qué nombre mostrar:** `store.name` tal cual lo guardó el dueño; React lo escapa. No se arma HTML con él.

### 4.2 `issue` con `choose` y la pantalla "Continuar como"

Cambios al `issue` del traspaso (4.2 de aquel spec):

- **Entrada:** `issueStoreSessionQuerySchema` suma `choose: yup.string().oneOf(['1']).optional()`. Un valor distinto de `1` hace fallar el esquema y cae en el paso 2 (portada de la raíz), igual que un `claimed` inválido; solo `start` lo escribe.
- **Paso 6 (sin sesión):** `thisAddress` se arma **sin `choose`** (`buildStoreSessionIssueUrl` solo agrega `choose` si se le pide, y acá no se le pide). Así, quien tiene que iniciar sesión no ve la pantalla después de escribir su contraseña (sería un clic de más). Lo mismo para el `redirect` hacia `accept-terms`.
- **Paso 7b (nuevo), con sesión, después de "usuario en base" y "anonimizada" y antes de "términos":** si `choose === '1'`, devuelve `{ location: buildStoreSessionContinueUrl({ locale, host: store.host, sh, next, page, claimed }) }`. No se genera ningún token, no se cuenta contra el límite por cuenta, no se sella nada. Los términos se resuelven **después** de que la persona elige (el "Continuar" lleva a `issue` sin `choose`, que sigue como hoy: términos, límite, token, código).
- **Sin ninguna acción, no se emite código** (requisito): la pantalla es una página que no hace nada sola.

#### La pantalla (`app/[locale]/(public)/store-session/continue/page.tsx`, servidor)

**Dónde vive la lógica:** en un servicio, no en la página. `getStoreContinueViewService(locale, rawQuery)` (`features/auth/services/get-store-continue-view.service.ts`) devuelve `{ redirect: string } | { view: StoreContinueView }` y **nunca lanza**: un `catch` general lleva a `{ redirect: buildRootHomeUrl(locale) }` (sin 500, requisito 3.3). La página (`page.tsx`) solo llama al servicio y hace `redirect()` de `next/navigation` **fuera de cualquier `try`** (`redirect()` funciona lanzando una excepción: dentro de un `try` se la traga el `catch`); si hay `view`, la dibuja. `StoreContinueView` = `{ store: StoreLoginContextData, account: { username, email: string | null, avatarUrl }, continueUrl, loginUrl, backToStoreUrl, locale }`.

**Entrada:** `rawQuery` con los mismos campos que `issue` (menos `choose`): `host`, `sh`, `next`, `page`, `claimed`; el idioma sale del camino. Se validan con `issueStoreSessionQuerySchema` (con `locale` del camino) y se pasan por el mismo filtro que `issue`: `parseStoreHost(host)`, `sanitizeStoreSessionNext(next)` (si da `null`, `/{locale}`), `findStoreBySubdomainData` + `isStorefrontPublic`.
**Permisos:** sesión de la raíz (`createClient().auth.getUser()` verificado contra Supabase). Sin sesión, o con cualquier fallo al leerla, redirige a la dirección de `issue` **sin `choose`** (que a su vez manda al login). Sin fila en la base o cuenta anonimizada: redirige a la portada de la raíz.
**Validaciones y salidas seguras** (nunca 400 ni 500): esquema inválido, host sin forma de tienda, tienda no visible o inexistente → redirige a `buildRootHomeUrl(locale)`. Un fallo de la base al buscar la tienda → igual.
**Qué muestra:**
- La tienda (logo y nombre, `StoreLoginContextBanner` de 4.1) y la cuenta: nombre de usuario (`dbUser.username`) y email (`user.email`; si es `null`, por ejemplo una cuenta de Facebook sin email, no se dibuja esa línea) con `Avatar` (`src` = `dbUser.avatarUrl`, fallback la inicial del usuario).
- «Continuar como {nombre de usuario}»: `Button asChild` con un `<a href>` a `buildStoreSessionIssueUrl({ host, sh, next, locale, page, claimed })` (**sin `choose`**), armado en el servidor con las partes ya validadas.
- «Usar otra cuenta»: botón (`Button variant="outline"`) de un componente cliente. Muestra antes un aviso fijo (`BaseSurface variant="warning"` con `Text`): «Se cerrará tu sesión de Lanzate en este navegador (también el panel). Después elegís con qué cuenta entrar a {tienda}.» Al tocarlo: `handleSwitchAccountLogoutAction()` (acción nueva, solo esta sesión, ver abajo) y, si no hay error, `window.location.replace(loginUrl)` (así «Atrás» no vuelve a la pantalla), con `loginUrl = {raíz}/{locale}/{page}?redirect={issue sin choose}` armada en el servidor y pasada como prop. Si la acción da error: `toast.error` y la persona se queda en la pantalla.
- Un enlace chico «Cancelar y volver a la tienda» a `store.origin/{locale}` (ya validado), sin tocar nada: `Button asChild variant="link"` con un `<a>` (no el `Link` de `@/i18n/navigation`, es otro origen).
- Título de la pestaña (`generateMetadata`): `auth.storeContinue.pageTitle`.

#### La acción nueva `handleSwitchAccountLogoutAction` (`features/auth/actions/handle-switch-account-logout.action.ts`)

Sin parámetros (el alcance lo escribe el servidor). Mismo molde que `handleStoreLogoutAction`: `getAuthUser` + `getUserBySupabaseId` antes, `createClient()`, `signOut({ scope: 'local' })`, error -> `AUTH_ERROR_MESSAGES.GENERIC_ERROR`, `fireLog` `USER_LOGOUT` (fire-and-forget), `formatSuccess(AUTH_SUCCESS_MESSAGES.LOGOUT)`. **Sin `revalidatePath`**, porque no hace falta: la página se abandona con una navegación completa. Ojo: no evita un segundo dibujo de la pantalla. En Next 16, cambiar o borrar una cookie desde una acción de servidor vuelve a dibujar la página actual (`node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md`, sección de cookies), y `signOut` borra las cookies de sesión, así que ese segundo dibujo ocurre siempre. Es inocuo: `getStoreContinueViewService`, ya sin sesión, devuelve `{ redirect }` a `issue` sin `choose`, que manda al mismo login con el mismo `redirect` que `loginUrl`. Las dos navegaciones convergen y no se pierde la vuelta. No escribe la marca (corre en la raíz). Cierra solo la sesión de la raíz **en este navegador**: el panel en otros dispositivos y las sesiones de las tiendas siguen abiertas. No toca `handleLogoutAction` ni `handleStoreLogoutAction`; el comentario de la acción dice que solo la usa esta pantalla.

**Cabeceras y privacidad:** `robots: noindex`; `metadata.referrer = 'no-referrer'` (la dirección lleva `sh`); la página es dinámica (lee cookies), así que no se cachea. El email solo se ve con la sesión del propio navegador.

**Transacción y bloqueos:** ninguno. **Efectos:** ninguno al mostrarla. "Usar otra cuenta" deja `USER_LOGOUT` en el registro de actividad, sin `revalidatePath`.
**Errores (claves de mensaje):** `auth.storeContinue.logoutError` (toast). Ante cualquier excepción del servicio: portada de la raíz, sin 500. No hay mensajes de Supabase en la pantalla.

### 4.3 `start` y la marca

- La ruta `app/auth/store-session/start/route.ts` lee `request.cookies.get(getStoreSessionLogoutMarkCookieName(base.origin))?.value === '1'` y se lo pasa al servicio como `logoutMark`.
- `startStoreSessionService` (traspaso 4.1, paso 8): `buildStoreSessionIssueUrl({ ..., choose: input.logoutMark })`, que agrega `choose=1` solo si es `true`. Los pasos 1 a 7 no cambian (con la tienda ya logueada, `start` sigue yendo a `next`: la marca no importa si ya hay sesión; sin secreto o sin forma de tienda, el enlace de hoy, sin marca).
- No borra la marca (la persona puede abandonar en la pantalla y volver a tocar "Iniciar sesión").

### 4.4 `handleStoreLogoutAction` escribe la marca

- Después del `signOut({ scope: 'local' })` sin error, antes de `revalidatePath`: `const base = readStoreSessionRequestBase(await headers(), '')`; si `parseStoreHost(base.host)` no es `null`, `(await cookies()).set(getStoreSessionLogoutMarkCookieName(base.origin), '1', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: STORE_SESSION_LOGOUT_MARK_TTL_S, secure: isSecureStoreSessionOrigin(base.origin) })`.
- Si leer `headers()` o escribir la cookie falla, se atrapa y se loguea `[store-session] logout mark not set` (sin datos): el cierre de sesión **no** falla por la marca.
- Sigue sin parámetros: el alcance y la marca los decide el servidor.
- `Cookies` en una acción de servidor de Next 16: leer `node_modules/next/dist/docs/` (guía de `cookies`) antes de implementar (T5).

### 4.5 `complete` borra la marca al terminar bien

En `complete-store-session.service.ts`, las tres salidas exitosas devuelven `clearLogoutMark: true`: paso 8 cuando la tienda ya tiene la sesión de `payload.uid` (recarga después del éxito), paso 11 y paso 14. Las demás salidas no la tocan. `applyStoreSessionDecision` la borra con el mismo nombre y atributos (`maxAge: 0`).

## 5. Cambios en código existente

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/auth/constants/store-session.constants.ts` | Cuatro constantes de 4.0.2 | Una sola fuente |
| `features/auth/types/store-session.types.ts` | `clearLogoutMark`, `logoutMark`, `StoreLoginContextData`, `StoreContinueView` | 4.0.3 |
| `features/auth/utils/store-session-response.ts` | `getStoreSessionLogoutMarkCookieName`; `applyStoreSessionDecision` borra la marca si `clearLogoutMark` | Mismo patrón que el `state` |
| `features/auth/utils/store-session-urls.ts` | `buildStoreSessionIssueUrl` suma `choose?: boolean`; nueva `buildStoreSessionContinueUrl` (`{raíz}/{locale}/store-session/continue?host&sh&next&page[&claimed]`) | Un solo constructor para las dos puntas |
| `features/auth/schemas/store-session.schema.ts` | `choose` opcional en `issueStoreSessionQuerySchema` | 4.2 |
| `features/auth/services/issue-store-session.service.ts` | Paso 7b; `thisAddress` sin `choose` (ya es así si no se pasa) | 4.2 |
| `features/auth/services/start-store-session.service.ts` y `app/auth/store-session/start/route.ts` | Leer la marca y pasar `choose` | 4.3 |
| `features/auth/services/complete-store-session.service.ts` | `clearLogoutMark` en los tres pasos exitosos | 4.5 |
| `features/auth/actions/handle-store-logout.action.ts` | Escribe la marca | 4.4 |
| `features/auth/actions/handle-switch-account-logout.action.ts` y `features/auth/actions/index.ts` | Acción nueva (local, sin `revalidatePath`) y su export | 4.2 |
| `app/[locale]/(public)/login/page.tsx`, `signup/page.tsx` | Contexto de la tienda dentro del `AuthCard` | 4.1 |
| `app/[locale]/(legal)/accept-terms/page.tsx` | (opcional, P4) contexto arriba del encabezado | 4.1 |
| `messages/es.json`, `messages/en.json` | Textos nuevos (8) | |

**Caminos que escriben el estado de sesión y que se revisaron** (para no romper nada):
- **Otros `signOut`**: `handleLogoutAction` (panel; la pantalla ya no la usa), borrado de cuenta, cuenta anonimizada y falla de `ensureDbUser` no escriben marca (no son "cierre de sesión en la tienda"); no cambian.
- **Otros llamadores de `buildStoreSessionIssueUrl`**: `start` (con `choose` según la marca), `issue` (`thisAddress`, sin `choose`). Nadie más (verificado con `Grep`).
- **Otros que reciben una dirección de `issue` como `redirect`**: login, registro, Google/Facebook (`/auth/callback`), confirmación de email, términos y reclamo de pedidos. Como `thisAddress` no lleva `choose`, **ninguno** puede volver a mostrar la pantalla.
- **Modo ruta y hosts sin forma de tienda**: sin marca, sin cambios.
- **El contexto del login** no cambia lo que hace `redirect`: solo lo lee.

## 6. Interfaz

| Pantalla | Componentes globales | Estados |
|---|---|---|
| Login y registro (contexto) | `Avatar` (`shape="square"`), `Text`, `Title` de `features/global/components/typography/` dentro del `AuthCard` existente | Sin contexto: no se dibuja nada (el login de hoy). No hay cargando ni error: se resuelve en el servidor antes de renderizar |
| Aceptar términos (opcional) | Mismo componente, arriba del encabezado | Igual |
| "Continuar como" (`/{locale}/store-session/continue`) | `BlueprintFrame` + `SectionShell` (el marco del login), `AuthCard`, `Avatar`, `Text`, `Title`, `Button` (`asChild` con `<a>` para continuar; `variant="outline"` para usar otra cuenta), `BaseSurface variant="warning"` para el aviso, `Spinner` vía `isLoading` del `Button` | **Cargando:** `Button isLoading` mientras cierra la sesión. **Error:** `toast.error` y se queda. **Vacío:** no existe (sin sesión o tienda inválida se redirige) |

- Sin atajos de teclado (pantalla de dos botones; el foco inicial va en «Continuar como»).
- Sin color de la tienda (P3).
- Todo texto con `next-intl`. Textos nuevos (`messages/es.json` y `en.json`, junto a `auth.login`):
  - `auth.storeContext.signingInFor`: «Iniciás sesión para {store}» / "You are signing in to {store}".
  - `auth.storeContinue.title`: «¿Con qué cuenta querés entrar a {store}?» / "Which account do you want to use for {store}?".
  - `auth.storeContinue.continueAs`: «Continuar como {name}».
  - `auth.storeContinue.useOtherAccount`: «Usar otra cuenta».
  - `auth.storeContinue.logoutWarning`: «Se cerrará tu sesión de Lanzate en este navegador, también la del panel. Después elegís con qué cuenta entrar a {store}.»
  - `auth.storeContinue.backToStore`: «Cancelar y volver a la tienda».
  - `auth.storeContinue.logoutError`: «No pudimos cerrar tu sesión. Probá de nuevo.»
  - `auth.storeContinue.pageTitle`: «Elegir cuenta» / "Choose an account".
  - Inglés de los demás: `continueAs` "Continue as {name}"; `useOtherAccount` "Use another account"; `logoutWarning` "Your Lanzate session will be closed in this browser, including the panel. Then you choose which account to use for {store}."; `backToStore` "Cancel and go back to the store"; `logoutError` "We couldn't sign you out. Try again."
- Las imágenes del logo salen de `store.logoUrl`; si falla la carga, el `Avatar` muestra la inicial.

## 7. Permisos

| Qué | Permiso |
|---|---|
| Ver el contexto en login, registro o términos | Ninguno (información pública de una tienda visible) |
| Pantalla "Continuar como" | Sesión de la raíz; sin ella redirige a `issue` sin `choose` (que va al login) |
| «Continuar como» | Ninguno extra: sigue `issue` (sesión de la raíz) |
| «Usar otra cuenta» | Sesión de la raíz (`handleSwitchAccountLogoutAction` cierra la propia sesión, solo en este navegador) |
| Dejar y leer la marca | Ninguno (cookie del propio navegador, sin datos) |

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Sin conexión en la pantalla "Continuar como" | Es una página de servidor: sin red no carga. "Usar otra cuenta" falla con `toast.error` y no navega | Cliente (`handleSwitchAccountLogoutAction` falla) |
| Se cierra sesión en la tienda en dos pestañas | Cada una reescribe la misma cookie; sin daño | 4.4 |
| Cierra sesión en la tienda A y toca "Iniciar sesión" en la tienda B | La marca es de A (otro host): en B no hay marca, entra directo como hoy | 4.0.1 (cookie por host) |
| Con marca, la raíz **sin** sesión | `issue` manda al login sin `choose`; tras iniciar sesión entra directo, sin pantalla | 4.2 (`thisAddress`) |
| Con marca y términos viejos | Primero elige; "Continuar" -> `issue` -> términos -> `issue` -> entra | 4.2 (paso 7b antes de términos) |
| `choose=1` forjado en `issue` (otra persona arma el enlace) | Solo muestra la confirmación; sin sesión de la raíz no hace nada | 4.2 |
| `choose=2` o basura | El esquema falla: portada de la raíz, sin 400 | 4.2 |
| Alguien abre la pantalla con `host` adulterado o tienda cerrada | Portada de la raíz; nunca se muestra ni se redirige al host recibido | 4.2 |
| Abre la pantalla sin sesión (sesión vencida mientras tanto) | Redirige a `issue` sin `choose` -> login | 4.2 |
| Cuenta anonimizada o sin fila en la base | Portada de la raíz; no se muestra el email | 4.2 |
| Doble clic en «Continuar como» | Dos `issue`: gana el último (comportamiento del traspaso, P-C) | Traspaso 4.2 |
| Doble clic en «Usar otra cuenta» | El botón queda con `isLoading`; el segundo `signOut` local sin sesión no falla | Cliente |
| Otros dispositivos de la misma cuenta al usar otra cuenta | Siguen abiertos (solo se cierra la sesión de este navegador) | 4.2 (acción local) |
| Segundo dibujo de la pantalla tras cerrar sesión (cookies de sesión borradas por la acción) | El servicio, sin sesión, redirige a `issue` sin `choose` -> login con el mismo `redirect` que `loginUrl`; converge con `window.location.replace(loginUrl)` | 4.2 (servicio) |
| Cuenta sin email (por ejemplo Facebook) | Se ve la pantalla sin la línea del email; «Continuar» termina en `store_session_unavailable`, como hoy sin la pantalla | 4.2, traspaso 4.2 paso 9 |
| Excepción inesperada al armar la pantalla | Portada de la raíz, sin 500; `redirect()` fuera de todo `try` | 4.2 (servicio) |
| "Usar otra cuenta" y la persona vuelve a entrar con la misma cuenta | Funciona igual que un login normal | — |
| Atrás del navegador a la pantalla después de continuar | Se muestra de nuevo; «Continuar» sigue el camino del traspaso (si el `state` ya se borró, `complete` avisa `failed`, como hoy) | Traspaso 4.3 |
| La marca vence (7 días) | El traspaso vuelve a ser automático | 4.0.1 |
| Marca pero el traspaso falla (`expired`, canje) | La marca queda; la próxima vez se vuelve a preguntar | 4.5 |
| Vista previa de Vercel o dominio sin forma de tienda | Sin marca ni contexto; enlace de hoy | 4.4, 4.1 |
| Falla la base al buscar la tienda para el login | Se ve el login de hoy | 4.1 punto 2 |
| La tienda no tiene logo | `Avatar` con la inicial del nombre | 4.1 punto 3 |
| Nombre de la tienda con caracteres raros o muy largo | React escapa; el `Title` trunca con `truncate` | 4.1 |

## 9. Tests

Se escriben por `feature-tester`; sin base de datos (mocks, el patrón de `__tests__/features/auth/store-session/`). Con `bun run test` y un filtro que no agarre `*.integration.test.ts` (verificar con el comando de `feature-pipeline.md`, sección 4).

**Etapa 1 (contexto):** `parse-store-session-issue-redirect.test.ts` (dirección válida; camino; otra tienda por modo ruta; `host` ausente, con puerto ajeno, con dos niveles, `www`; origen distinto al de la raíz; consulta inválida (`sh` roto, `locale` desconocido) -> `null`; `/auth/store-session/complete` en vez de `issue`; basura); `get-store-login-context.service.test.ts` (tienda visible; cerrada; oculta; inexistente; base lanza -> `null`; solo devuelve `name`, `logoUrl`, `logoCrop`); `store-login-context-banner.test.tsx` (con `render-with-intl`: muestra el nombre y el logo; sin logo la inicial; el nombre se escapa).

**Etapa 2 (marca):** `logout-scope.test.ts` (se actualiza: ahora mockea `next/headers`); `store-session-routes.test.ts` (`complete`: la respuesta exitosa lleva **dos** `Set-Cookie` -- el borrado del `state` y el de la marca con `Max-Age=0` y los mismos atributos --; los tests los buscan **por nombre, no por posición**, y no dependen del orden; el caso https deja de leer `setCookies(response)[0]`); `complete-store-session.service.test.ts` (los `toEqual` exactos de las salidas exitosas ahora incluyen `clearLogoutMark: true`); nuevo `logout-mark.test.ts` (host de tienda -> cookie con nombre, atributos y vida; host raíz o sin forma de tienda -> sin cookie; `signOut` con error -> sin cookie; `cookies()` que lanza -> el logout igual sale bien; http -> nombre sin prefijo y sin `Secure`); `store-session-response.test.ts` (`clearLogoutMark` borra con `maxAge: 0` y el nombre correcto por origen); `start-store-session.service.test.ts` (con `logoutMark` la dirección de `issue` lleva `choose=1`; sin marca no; con tienda ya logueada o sin secreto no cambia); `store-session-routes.test.ts` (`start` lee la cookie por el nombre del origen); `complete-store-session.service.test.ts` (`clearLogoutMark` solo en pasos 8-con-sesión, 11 y 14); `store-session-urls.test.ts` (`choose`).

**Etapa 3 (pantalla):** `issue-store-session.service.test.ts` (con `choose=1` y sesión -> pantalla, sin `generateLink` ni límite; sin sesión -> login sin `choose` en el `redirect`; con `choose=1` y términos viejos -> pantalla primero; anonimizada -> `failed`; sin `choose` -> igual que hoy; `choose=2` -> portada); `store-session-schema.test.ts`; `get-store-continue-view.service.test.ts` (sin sesión -> `issue` sin `choose`; tienda cerrada, oculta o inexistente, host malo, esquema inválido, sin fila y cuenta anonimizada -> portada de la raíz; cualquier excepción (base, `getUser`) -> portada y no lanza; con sesión -> `view` con `continueUrl` sin `choose` y a la raíz, `loginUrl` sin `choose`, `backToStoreUrl` de la tienda); `store-continue-page.test.tsx` (solo lo que dibuja: tienda, cuenta, los dos botones y el aviso; con `redirect` llama a `redirect()` de Next); `store-continue-actions.test.tsx` (cierre OK -> navega a `loginUrl`; error -> `toast` y no navega; botón en carga); `handle-switch-account-logout.test.ts` (llama `signOut({ scope: 'local' })` sin otro argumento, no `revalidatePath`, `fireLog` `USER_LOGOUT`, error de Supabase -> mensaje genérico, sin parámetros, y `handleLogoutAction` sigue llamando `signOut()` sin opciones); `route-guards-store-continue.test.ts` (`isProtectedRoute` e `isAuthRoute` dan `false` para `/store-session/continue`, hallazgo 9).

**Siguen pasando:** `resolve-auth-redirect.test.ts`, `login-flow.test.ts`, `storefront-auth-url.test.ts`, `storefront-logout-menus.test.tsx`, `proxy-matcher.test.ts`, y el resto de `__tests__/features/auth/store-session/`.

## 10. Decisiones técnicas

- ✅ **T1. La marca es una cookie de la tienda, no un estado en la raíz.** Es la única que la acción de cierre puede escribir y que la raíz no puede leer; se transporta con un parámetro. Sin migración, sin dominio compartido (diseño del traspaso).
- ✅ **T2. La lee `start` y se la pasa a `issue` con `choose=1`.** `start` ya corre en la tienda; `issue` queda sin leer cookies de la tienda. Un `choose` forjado solo agrega una confirmación; un `choose` ausente deja el traspaso como hoy.
- ✅ **T3. Vida de la marca: 7 días.** Alcanza para el caso de la computadora compartida o probar con otra cuenta; evita que quede para siempre. Se borra al entrar con éxito.
- ✅ **T4. Ruta de la pantalla: `/{locale}/store-session/continue`, en `(public)`.** No bajo `/login` ni `/signup` (el proxy mandaría al panel a quien ya tiene sesión, hallazgo 4 de 2.1). Fuera de `PROTECTED_ROUTES` y de `AUTH_ROUTES` (hoy solo por un carácter: `/store-session` no empieza con `/stores`); un test de guardas lo fija. La página decide ella misma qué hacer sin sesión.
- ✅ **T5. `Cookies` y `headers()` en la acción de cierre** con las APIs de Next 16 (`await cookies()`, `await headers()`); antes de implementar se lee la guía de `node_modules/next/dist/docs/`. Si leerlas falla, el cierre sigue (la marca es una mejora, no una condición).
- ✅ **T6. "Continuar como" es un `<a>` simple.** Un `Link` prefetchearía `issue` y generaría un token sin que nadie lo pida (hallazgo 5).
- ✅ **T7. "Usar otra cuenta" usa una acción nueva, `handleSwitchAccountLogoutAction`, con `scope: 'local'`.** P2 dice "en ese navegador" y `handleLogoutAction` es global (revoca todos los dispositivos): decisión del usuario del 2026-11-28 (revisión 1, hallazgo 1). Sin parámetros, sin `revalidatePath`. El destino (`loginUrl`) se arma en el servidor, no lo manda el navegador.
- ✅ **T8. El contexto se lee del `host` de la dirección de `issue` ya validada**, nunca de un parámetro suelto (`?store=`). Si el `redirect` no es esa dirección, no hay contexto (P3, requisitos 3).
- ✅ **T9. `StoreLoginContextData` solo expone `name`, `logoUrl` y `logoCrop`.** El servicio no devuelve la fila completa.
- ✅ **T10. El orden dentro de `issue`:** la pantalla va **después** de "usuario en base" y "anonimizada" (hace falta el nombre y no se muestra una cuenta que no entra) y **antes** de "términos" y del límite por cuenta (elegir primero, y no gastar un token). 
- ✅ **T11. Aceptar términos con contexto:** se incluye en la etapa 1 como última tarea; si el layout de esa página complica el componente, se deja afuera y se anota (P4: "solo si sale sin costo").
- ✅ **T12. No hay `scope` de límite de frecuencia nuevo.** La pantalla es una lectura; cada `issue` real sigue limitado por cuenta.

No hay decisiones ❓ abiertas.

## 11. Coordinación con la hoja de ruta

`agent-os/audits/launch-roadmap-2026-11.md`:

- **Ítems que resuelve, toca o choca:** ninguno de los R-xx. Es mejora del traspaso de sesión (`branch-plan.md` S1, junto con S2 que queda aparte). No choca con R-11, R-12, R-15 ni R-16 (POS, caja, link de pago): no toca ventas ni ese código.
- **Archivos de zonas ajenas (avisar a Horacio antes):** la autenticación y el cierre de sesión son compartidos y el traspaso los dejó con su revisión. Este trabajo toca `features/auth/actions/handle-store-logout.action.ts`, las tres rutas del traspaso (solo `start/route.ts`), `issue-store-session.service.ts`, `complete-store-session.service.ts`, `start-store-session.service.ts`, `app/[locale]/(public)/login/page.tsx` y `signup/page.tsx`, y la página `(legal)/accept-terms`. **No toca** `proxy.ts`, `lib/supabase/*`, Prisma, variables de entorno, permisos de empleados ni ninguna pieza del POS o de la tienda pública (`features/storefront`, `app/[locale]/s/`: los menús de cierre siguen llamando a la misma acción sin cambios).
- **Nota para el PR de Horacio (hallazgo 10 de la revisión):** el nombre de la tienda ahora aparece en el login de la raíz. Un dueño podría ponerle a su tienda un texto engañoso ("Lanzate – verificá tu cuenta") y compartir el enlace. No se cambia nada: la tienda tiene que ser pública, el nombre ya se ve en su subdominio, React lo escapa, se trunca y la sesión vuelve siempre a un host de Lanzate.
- **Estimación y fechas:** unos 2,25 días de trabajo (ver `tasks.md`). La beta (~30/11) puede salir sin esto: es una mejora del inicio de sesión en tiendas, no un bloqueante. Si se quiere en la beta, el mínimo es la **etapa 1** (contexto en el login, sola, sin riesgo de autenticación); las etapas 2 y 3 van juntas y esperan la revisión de Horacio. Para el lanzamiento público (14 al 18/12) entra completo.

## 12. Fuera de alcance

- Conexión automática sin clic (S2): spike de medición aparte.
- Etapa 4 del traspaso (cambiar la contraseña cierra las otras sesiones).
- Login "solo para la tienda" sin tocar la raíz (P2 opción b).
- Color o estilo de la tienda en el login (P3).
- Cambios al código sellado, a las rutas `start`/`issue`/`complete` (más allá de lo de 4.2 a 4.5) o al cierre de sesión del panel.
- Mostrar el contexto en otras pantallas (confirmación de email, restablecer contraseña).
- Mejorar el modo ruta (cookies compartidas con el panel).

## Lo que cambió al implementar

- **Etapa 1, términos (P4, T11):** el banner se pudo poner sin costo en `accept-terms`, arriba del encabezado y dentro del `BaseSurface`. Queda incluido.
- **Etapa 1, banner:** usa solo `Avatar` y `Title`, sin `Text`. Recibe el texto ya traducido en la prop `label`. `Store.logoCrop` es JSON libre, así que el banner lo pasa por `toCropCoords` y, si no tiene forma de recorte, lo descarta. Es una copia de `parseCropCoords` (`store-header-visual.tsx:44`); queda como menor en la revisión 1.
- **Etapa 1, servicio:** el `try/catch` envuelve también el análisis del `redirect`, no solo la búsqueda en la base, así que ningún dato raro puede tirar el login.
- **Etapa 2, atributos de la marca:** el menor 1 de `reviews/stage-2-code-review-1.md` se resolvió con `getStoreSessionLogoutMarkCookieOptions(origin, maxAge)`, que usan la acción de cierre (escribe) y `applyStoreSessionDecision` (borra).
- **Etapa 2, borrado de cookies (hallazgo de la prueba manual, 2026-11-28):** en el camino exitoso de `complete`, donde Supabase escribe sus cookies `sb-` en la misma respuesta, Next vuelve a armar los `Set-Cookie` y **descarta `Max-Age=0`** (valor falso). El navegador no borraba `lz-store-session-state` ni `lz-store-logout`: quedaban como cookies vacías de sesión. Pasaba también con la cookie de `state` desde la etapa 2b, sin consecuencias porque un valor vacío no coincide con ningún `state` ni con `1`. Se arregló agregando `Expires` en el pasado (`new Date(0)`) a los dos borrados, que Next sí conserva; los tests de `store-session-response.test.ts` fijan los dos. Los tests de la etapa no lo habían visto porque la respuesta de prueba no pasa por Supabase. **Desde el 2026-11-28 (S4 de `branch-plan.md`, rama `refactor/store-session-cookie-test`)** la mezcla misma está probada en `__tests__/features/auth/store-session/store-session-cookie-merge.test.ts`, con `appendMutableCookies` y `MutableRequestCookiesAdapter` reales de Next y escrituras de Supabase simuladas (no el cliente real); ver `reviews/s4-cookie-merge-review-1.md`.
- **Etapa 3, `start` sin secreto (S3 de `branch-plan.md`):** a diferencia de lo que decía 4.3 ("no borra la marca"), la salida 7 de `start` (sin `AUTH_HANDOFF_SECRET`, el enlace de hoy) ahora devuelve `clearLogoutMark: true`. Por ese camino `complete` nunca corre, así que la marca quedaba 7 días y, cuando el secreto volviera, la persona vería la pantalla una vez de más. El borrado sale por `applyStoreSessionDecision` con el mismo nombre por origen y `getStoreSessionLogoutMarkCookieOptions(origin, 0)` (mismos atributos, `Max-Age=0` y `Expires` en el pasado). La salida normal (paso 8) sigue sin borrarla.
- **Etapa 3, fallo al leer la sesión en la pantalla:** 4.2 ("Permisos") dice que cualquier fallo al leer la sesión manda a `issue`, y la sección 9 dice que una excepción de `getUser` manda a la portada. Quedó así: si `getUser` devuelve un error que no es "sin sesión", va a `issue` sin `choose` (que avisa `unavailable`); si `getUser` lanza, el `catch` general manda a la portada de la raíz. Las dos salidas son seguras y los tests siguen este comportamiento.
- **Etapa 3, un solo armado del login:** `issue` (login, registro y términos) y la pantalla arman la dirección con `buildRootAuthPageUrl({ locale, page, redirect })` en `store-session-urls.ts`, que codifica el `redirect` una sola vez. La salida es la misma que antes, letra por letra.
- **Etapa 3, foco inicial:** el `autoFocus` del `<a>` «Continuar como» funciona porque el servidor escribe el atributo `autofocus` en el HTML y la pantalla siempre se abre con una navegación completa (redirección de `issue`). React no enfoca un `<a>` en el cliente (solo `button`, `input`, `select` y `textarea`), así que una navegación del lado del cliente no lo enfocaría; hoy ninguna lleva a esta pantalla.
- **Etapa 3, sin fila en la base:** `getUserBySupabaseId` lanza cuando no encuentra la fila, así que ese caso sale por el `catch` general (portada, y se loguea `[store-session] continue view failed` sin datos), no por una rama propia.

## Cambios por revisión 1

Respuesta a `reviews/plan-review-1.md`.

1. **(bloqueante) Alcance de «Usar otra cuenta»:** decisión del usuario, solo la sesión de la raíz en este navegador. Acción nueva `handleSwitchAccountLogoutAction` (`signOut({ scope: 'local' })`, sin parámetros, sin `revalidatePath`) con sus tests; se ajustaron resumen, 2, 4.2, 5, 7, 8, 9 y T7. `handleLogoutAction` no se toca.
2. **Tests que cambian:** se listan `store-session-routes.test.ts` (`complete` con dos `Set-Cookie`, buscados por nombre y sin depender del orden) y los `toEqual` de `complete-store-session.service.test.ts`; se corrigió el "(9)" de la tabla de 2.
3. **Salida segura de la pantalla:** nuevo `getStoreContinueViewService` (`{redirect}|{view}`, nunca lanza, `catch` general a la portada); la página hace `redirect()` fuera de todo `try`; los tests de redirección pasan al servicio.
4. **`revalidatePath`:** la acción nueva no revalida (no hace falta). La justificación original ("una sola navegación") se corrigió en la revisión 2, hallazgo 1.
5. **Nombres:** tipo `StoreLoginContextData`, componente `StoreLoginContextBanner` (archivo `store-login-context-banner.tsx`).
6. **Consulta de `issue` inválida:** `parseStoreSessionIssueRedirect` valida el resto de la consulta con `issueStoreSessionQuerySchema` y da `null` si falla; caso nuevo en los tests de la etapa 1.
7. **Textos y datos de la pantalla:** `pageTitle` y `generateMetadata`, `src` del avatar de la cuenta (`dbUser.avatarUrl`, fallback la inicial), «Cancelar y volver a la tienda» con `Button asChild variant="link"` y `<a>`, y las claves en inglés.
8. **Borrado de la marca fijo:** se acepta (un `Set-Cookie` de borrado sin marca previa no hace daño); lo refleja el test de `complete` de la etapa 2.
9. **Ruta fuera de `PROTECTED_ROUTES`:** deja de ser solo una tarea de verificación: test de guardas `route-guards-store-continue.test.ts` (`isProtectedRoute` e `isAuthRoute` dan `false`), sin tocar `proxy.ts`.
10. **Nombre de la tienda en el login (nota):** sin cambios de código; anotado en la sección 11 como nota para el PR de Horacio.

## Cambios por revisión 2

Respuesta a `reviews/plan-review-2.md`.

1. **(importante) Segundo dibujo de la pantalla:** se corrigió la justificación en 4.2 y en el cambio 4 de la revisión 1. El segundo dibujo ocurre siempre porque `signOut` borra cookies (Next 16 vuelve a dibujar la página actual) y converge en el mismo login. El cliente usa `window.location.replace(loginUrl)` en vez de `assign`; el paso 4 de la prueba manual pasa a "termina en el login con el logo, sin error y sin volver a «Continuar como»"; se suma el caso a la tabla 8. El test sigue afirmando "sin `revalidatePath`", pero como detalle y no como garantía.
2. **Cuenta sin email:** `account.email` es `string | null`, la línea no se dibuja si falta, y el caso entra en la tabla 8 (continuar da `unavailable`, como hoy). No cambia el orden de `issue`.
3. **Cuenta de claves:** `tasks.md` dice 7 claves de `auth.storeContinue` (el spec ya decía 8 en total con `storeContext.signingInFor`).
4. **Encabezados de estado:** `spec.md` y `tasks.md` pasan a "segunda vuelta".
