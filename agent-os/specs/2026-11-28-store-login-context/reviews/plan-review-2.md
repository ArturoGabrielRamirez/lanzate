# Revisión del plan, vuelta 2

Revisa `spec.md` (con «Cambios por revisión 1») y `tasks.md` contra `planning/requirements.md`, `reviews/plan-review-1.md` y el código de `feature/store-login-context` (= `dev` v0.111.10), al 2026-11-28.

## Resultado

**BLOQUEADO**, por un hallazgo importante y sin bloqueantes. El hallazgo es nuevo y tiene arreglo chico: la razón por la que se sacó `revalidatePath` no se cumple en Next 16. La recomendación vino de mi revisión 1 (hallazgo 4), así que el error es de la revisión, no del plan. Los otros nueve hallazgos de la vuelta 1 están resueltos de verdad. La acción local resuelve el bloqueante y respeta P2 (a).

## Verificación de la vuelta 1

| # | Hallazgo v1 | Estado | Comprobación |
|---|---|---|---|
| 1 | «Usar otra cuenta» era global | **Resuelto** | `handleSwitchAccountLogoutAction` con `signOut({ scope: 'local' })`, sin parámetros (spec 4.2, T7, `tasks.md:106`). Sigue el molde real de `handle-store-logout.action.ts:110-139`: `getAuthUser` y `getUserBySupabaseId(...).catch(() => null)` antes, error que da `GENERIC_ERROR`, `fireLog`, `formatSuccess`. `handleLogoutAction` (`handle-logout.action.ts:51`) no se toca. El aviso «en este navegador» ahora es verdad. Se agrega el export en `features/auth/actions/index.ts`, que hoy exporta las dos acciones de cierre en `:9-10`. |
| 2 | Tests que cambian | **Resuelto** | `store-session-routes.test.ts`: el éxito de `complete` (`:365` `toHaveLength(1)`) y el caso https (`:400` `setCookies(response)[0]`) están listados, y se buscan por nombre (`tasks.md:75`). El caso vencido (`:479`, `toHaveLength(1)`) no se rompe, porque esa salida no lleva `clearLogoutMark`. Está bien que no figure. Se corrigió el «(9)». |
| 3 | Salida segura de la pantalla | **Resuelto** | `getStoreContinueViewService` devuelve `{redirect}\|{view}` y nunca lanza, con un `catch` general que lleva a `buildRootHomeUrl`. La página hace `redirect()` fuera de todo `try`. Los tests de redirección pasan al servicio. |
| 4 | `revalidatePath` | **Mal resuelto** (por la revisión 1) | Ver el hallazgo 1 de esta vuelta. |
| 5 | Choque de nombres | **Resuelto** | El tipo es `StoreLoginContextData` y el componente `StoreLoginContextBanner`. |
| 6 | Contexto con `issue` inválido | **Resuelto** | `parseStoreSessionIssueRedirect` valida con `issueStoreSessionQuerySchema` (`store-session.schema.ts:166-173`). El esquema solo importa `yup`, constantes y `@/i18n/routing`, así que la función sigue siendo pura. Hay que usar `validateSync` (como `issue-store-session.service.ts:54`), porque la función es sincrónica. Es un detalle de implementación y no lo cuento como hallazgo. |
| 7 | Textos y datos | **Resuelto** | Están `pageTitle` y `generateMetadata`, el `Avatar` con `dbUser.avatarUrl` (que existe: `schema.prisma:312`) y `username` (`:287`), `Button asChild variant="link"` con `<a>`, y las claves en inglés. Queda un detalle en la cuenta de claves (hallazgo 3). |
| 8 | Borrado fijo de la marca | **Resuelto** | Se acepta y queda escrito, y el test de `complete` lo refleja. |
| 9 | Ruta fuera de `PROTECTED_ROUTES` | **Resuelto** | `route-guards-store-continue.test.ts` es nuevo (hoy no hay test de guardas en `__tests__`, Grep). `isProtectedRoute` e `isAuthRoute` (`routeGuards.ts:26-44`) son puras. |
| 10 | Nombre de la tienda en el login | **Resuelto** | Queda como nota para el PR en la sección 11. |

## Cobertura de requisitos

| Requisito (`requirements.md`) | Spec | Etapa |
|---|---|---|
| 3.1 Logo y nombre en el login si el `redirect` es un `issue` válido de una tienda pública | 4.1, 6 | 1 |
| 3.1 Lo mismo en el registro | 4.1 punto 4, 5 | 1 |
| 3.1 Del `host` del `redirect` ya validado, nunca de un parámetro suelto | 2.1 hallazgo 1, 4.1 punto 1, T8 | 1 |
| 3.1 Solo tiendas visibles; si algo falla, el login de hoy | 4.1 punto 2, 8 | 1 |
| 3.2 Pantalla «Continuar como…» con la raíz logueada, antes de emitir el código | 4.2 (paso 7b y la pantalla), T10 | 3 |
| 3.2 Tienda y cuenta (nombre y mail) | 4.2 «Qué muestra» | 3 |
| 3.2 «Continuar como X» sigue el traspaso | 4.2, T6 | 3 |
| 3.2 «Usar otra cuenta» | 4.2 (acción nueva), T7 | 3 |
| 3.2 Sin ninguna acción no se emite código | 4.2, 2.1 hallazgo 5, T6 | 3 |
| 3.3 Código sin cambios, `no-store`, sin 400/500, salidas seguras | 4.2 (servicio que nunca lanza), 4.3 a 4.5, 8 | 2, 3 |
| P1 (b) Solo tras cerrar sesión en esa tienda a propósito | 4.0.1, 4.3 a 4.5, T1 a T3 | 2 (marca), 3 (uso) |
| P2 (a) Cierra la raíz **en ese navegador** y va al login, con aviso | 4.2, T7, 6 (`logoutWarning`), 8 | 3 |
| P3 Logo y nombre, sin color | 4.1 punto 3, 6, 12 | 1 |
| P4 Login, registro y «Continuar como»; términos solo si sale sin costo | 4.1, T11 | 1 y 3 |
| 5 Fuera de alcance (S2, etapa 4, código sellado, cierre del panel) | 1, 12 | No aparece en ninguna etapa, como corresponde |

Todos los ✅ tienen sección en el spec y etapa en `tasks.md`. Ya no hay ninguna contradicción con P2.

## Hallazgos

### 1. importante: sacar `revalidatePath` no evita que la pantalla se vuelva a dibujar, porque cerrar sesión ya cambia cookies

- **Dónde:** `spec.md:133` («Sin `revalidatePath` … revalidar la volvería a dibujar sin sesión y competiría con `window.location.assign`»), `spec.md:296` (cambio 4), `tasks.md:106`, `tasks.md:122` («sin `revalidatePath`» como afirmación del test) y `tasks.md:131` (prueba manual: «se llega **una sola vez** al login, sin parpadeo»).
- **Qué está mal:**
  - En Next 16, modificar una cookie desde una acción de servidor vuelve a dibujar la página actual y sus layouts. Lo dice la guía local:
    - `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md:510`: «When you set or delete a cookie in a Server Action, Next.js re-renders the current page and its layouts».
    - `.../02-guides/server-actions.md:47`, con el mismo texto.
  - `signOut({ scope: 'local' })` borra las cookies de sesión con `cookieStore.set(...)`, a través de `setAll` de `lib/supabase/server.ts:40-44`. La pantalla se vuelve a dibujar con o sin `revalidatePath`.
  - En ese segundo dibujo, `getStoreContinueViewService` ya no ve sesión y devuelve «`issue` sin `choose`». La página hace `redirect()` hacia `issue`, que manda al login. En paralelo, el cliente ejecuta `window.location.assign(loginUrl)`.
  - Es exactamente la carrera de dos navegaciones que el cambio quería evitar. Las dos terminan en el mismo login con el mismo `redirect`, así que no hay riesgo de seguridad ni se pierde la vuelta.
  - Pero la razón escrita en el spec es falsa. El test «sin `revalidatePath`» fija algo que no cambia el comportamiento. Y el paso 4 de la prueba manual («una sola vez, sin parpadeo») puede fallar sin que el diseño del plan permita arreglarlo, lo que mandaría la etapa de vuelta al implementador sin salida.
- **Qué propongo**, de menor a mayor cambio:
  - (a) **Recomendado.** Aceptar que las dos navegaciones convergen y dejarlo escrito:
    - En 4.2 y en «Cambios por revisión 1», reemplazar la justificación. El segundo dibujo ocurre siempre (por la cookie de sesión borrada) y termina en el mismo login, porque el servicio, sin sesión, manda a `issue` sin `choose`.
    - `revalidatePath` queda afuera solo porque no hace falta. El test puede seguir afirmándolo, pero como detalle, no como garantía.
    - Usar `window.location.replace(loginUrl)` en vez de `assign`, así «Atrás» no vuelve a la pantalla.
    - En la prueba manual, cambiar el paso 4 a «termina en el login con el logo de la tienda, sin pantalla de error y sin volver a "Continuar como"».
  - (b) Si se quiere una sola navegación de verdad: que el cliente no navegue después de un cierre exitoso y deje que mande el segundo dibujo (`issue` sin `choose` y después el login). Así desaparece `loginUrl` del cliente. El costo es depender de un comportamiento implícito de Next y de un salto de más por `issue`. No lo recomiendo.
  - En los dos casos, en 8, agregar el caso «el segundo dibujo de la pantalla tras cerrar sesión» como manejado por el servicio.

### 2. menor: la cuenta sin email ve la pantalla y después falla al continuar

- **Dónde:** `spec.md:119` (`account: { username, email, avatarUrl }`), `spec.md:125`; en el código, `issue-store-session.service.ts:131` (paso 9: sin email da `store_session_unavailable`), que queda **después** del paso 7b.
- **Qué está mal:**
  - Para una cuenta de Facebook sin email, `user.email` es `null`. El plan no dice qué muestra la pantalla en ese caso, y el tipo da por hecho un `string`.
  - Además, al tocar «Continuar como», `issue` termina en `unavailable`. Es lo mismo que pasa hoy sin la pantalla, así que no es una regresión, pero el caso no figura.
- **Qué propongo:** tipar `email: string | null`, no dibujar la línea del email cuando falta, y sumar el caso a la tabla 8 («sin email: se ve la pantalla, y continuar da el aviso de no disponible, como hoy»). No cambiar el orden de `issue`.

### 3. menor: la cuenta de claves de `auth.storeContinue` no da 8

- **Dónde:** `tasks.md:111` («`auth.storeContinue.*` (8 claves con `pageTitle`)»), `spec.md:173` («Textos nuevos (8)»).
- **Qué está mal:** `storeContinue` tiene 7 claves: `title`, `continueAs`, `useOtherAccount`, `logoutWarning`, `backToStore`, `logoutError` y `pageTitle`. Con `storeContext.signingInFor` son 8 en total, así que el spec está bien y `tasks.md` está mal.
- **Qué propongo:** en `tasks.md:111`, poner «7 claves de `auth.storeContinue`».

### 4. menor: los encabezados de estado siguen diciendo «primera vuelta»

- **Dónde:** `spec.md:3`, `tasks.md:3`.
- **Qué propongo:** pasarlos a «segunda vuelta, corregido por la revisión 1».

## Problemas nuevos introducidos por la corrección

Busqué en los cinco puntos pedidos:

- **`handleSwitchAccountLogoutAction`:** el problema es el del hallazgo 1. Por lo demás:
  - Corre en la raíz, así que no deja marca, y el spec lo dice.
  - No choca con `logout-scope.test.ts`: es otro archivo con sus propios `mock.module`, y `bun run test` corre cada archivo en su propio proceso.
  - Volver a afirmar que «`handleLogoutAction` sigue con `signOut()` sin opciones» repite lo que ya cubre `logout-scope.test.ts:139-145`. No hace daño.
- **`getStoreContinueViewService`:**
  - El orden (esquema, host, tienda visible y después sesión) hace que el «sin sesión, a `issue` sin `choose`» use solo partes ya validadas. Está bien.
  - Para «sin fila o anonimizada» manda a la portada de la raíz, mientras que `issue` manda a `complete?error=store_session_failed` (`:107-110`). Es una diferencia de destino, pero solo se llega así abriendo la pantalla a mano, porque `issue` ya hizo esos chequeos antes del paso 7b. Lo acepto.
- **`parseStoreSessionIssueRedirect` con el esquema:**
  - En la etapa 1 el esquema todavía no tiene `choose`, y `stripUnknown` lo descarta. En la etapa 3, un `choose=2` forjado en el `redirect` da `null` y se ve el login de hoy. No rompe nada.
  - `thisAddress` sigue sin `choose` (`issue-store-session.service.ts:85-87`).
- **Test de guardas:** no toca `proxy.ts`, y las funciones son puras. Está bien.
- **Tests existentes que cambian:** la lista está completa, según el Grep de `toHaveLength` y `[0]` en `store-session-routes.test.ts`. Solo cambian los dos casos de éxito de `complete` (`:365` y `:400`). Los de `start` (`:181` y `:229`) no cambian, porque `start` no toca la marca.

## Preguntas para el usuario

Ninguna de producto. El hallazgo 1 se resuelve con la opción (a), sin cambiar ninguna decisión.

## Archivos tocados

- `C:\Users\user\code\NextJS\lanzate\agent-os\specs\2026-11-28-store-login-context\reviews\plan-review-2.md` (este informe).
