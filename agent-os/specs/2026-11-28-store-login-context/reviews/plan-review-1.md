# Revisión del plan, vuelta 1

Revisa `spec.md` y `tasks.md` (fase A) contra `planning/requirements.md` y el código de `feature/store-login-context` (= `dev` v0.111.10), al 2026-11-28. Es la primera vuelta, así que no hay hallazgos anteriores para verificar.

## Resultado

**BLOQUEADO**: hay un bloqueante (el alcance de «Usar otra cuenta»), y tiene arreglo chico. El resto del plan está bien armado. Las afirmaciones sobre el código se verificaron y son correctas, y la marca más `choose=1` no abre ningún hueco de seguridad.

## Cobertura de requisitos

| Requisito (`requirements.md`) | Spec | Etapa |
|---|---|---|
| 3.1 Login con logo y nombre de la tienda cuando el `redirect` es un `issue` válido de una tienda pública | 4.1, 6 | 1 |
| 3.1 Lo mismo en el registro | 4.1 punto 4, 5 | 1 |
| 3.1 Se saca del `host` del `redirect` ya validado, nunca de un parámetro suelto | 2.1 hallazgo 1, 4.1 punto 1, T8 | 1 |
| 3.1 Solo tiendas visibles (`isStorefrontPublic`); si algo falla, el login de hoy | 4.1 punto 2, 8 | 1 |
| 3.2 Pantalla «Continuar como…» con la raíz logueada, antes de emitir el código | 4.2 (paso 7b y la pantalla) | 3 |
| 3.2 Muestra la tienda y la cuenta (nombre y mail) | 4.2 «Qué muestra» | 3 |
| 3.2 «Continuar como X» sigue el traspaso de hoy | 4.2, T6 | 3 |
| 3.2 «Usar otra cuenta» | 4.2, T7 | 3 (ver hallazgo 1) |
| 3.2 Sin ninguna acción no se emite código | 4.2, 2.1 hallazgo 5, T6, T10 | 3 |
| 3.3 Código sin cambios, `no-store`, sin 400/500, salidas seguras | 4.2 «Validaciones», 4.3 a 4.5, 8 | 2, 3 (ver hallazgo 3) |
| P1 (b) Solo tras cerrar sesión en esa tienda a propósito (marca de `handleStoreLogoutAction`) | 4.0.1, 4.3, 4.4, 4.5, T1 a T3 | 2 (marca), 3 (uso) |
| P2 (a) Cierra la sesión de la raíz y va al login, con aviso | 4.2, T7, 6 (`logoutWarning`) | 3. **Contradice el «en ese navegador»** (hallazgo 1) |
| P3 Logo y nombre, sin color | 4.1 punto 3, 6, 12 | 1 |
| P4 Login, registro y «Continuar como»; términos solo si sale sin costo | 4.1, T11, 6 | 1 (términos opcional), 3 |
| 5 Fuera de alcance: S2, etapa 4, código sellado, cierre del panel | 1, 12 | (no aparecen en las etapas, como corresponde) |

Todo ✅ tiene sección y etapa. Lo único que falla es P2, por cómo se implementa (hallazgo 1).

## Verificación de lo que el plan afirma sobre el código

- `issue-store-session.service.ts:85-87` (`thisAddress` sin `choose`), `:100` (login sin sesión) y `:110` (anonimizada) antes de `:112-122` (términos) y `:124-128` (límite): correcto. El paso 7b entra limpio entre `:110` y `:112`.
- `issueStoreSessionQuerySchema` con `stripUnknown: true` (`issue...service.ts:54`): `choose` se descarta en la etapa 2, así que la etapa 2 sola **no cambia** el traspaso ya mergeado. Correcto.
- `start-store-session.service.ts:111-119` (paso 6, la tienda ya logueada va a `next`) y `:131-141` (paso 8): correcto.
- `store-session-response.ts:52-79` y el patrón de nombre por origen (`:16-23`): correcto.
- `handle-store-logout.action.ts:38-67`, sin parámetros, `signOut({ scope: 'local' })`; los llamadores son `storefront-account-menu.tsx:37` y `storefront-mobile-menu.tsx:34`, y no hay otros (Grep). Correcto.
- `handle-logout.action.ts:51` llama `signOut()` sin opciones: el alcance por defecto de Supabase es **`global`**, como lo dice `logout-scope.test.ts:7`. Esto es la base del hallazgo 1.
- `proxy.ts:81` redirige al panel solo si `isAuthRoute`, y `isAuthRoute`/`isProtectedRoute` usan `startsWith` (`routeGuards.ts:26-28,42-44`). `/store-session/continue` no empieza con `/login`, `/signup` ni `/stores` (la diferencia está en el carácter 7: `-` contra `s`), así que el proxy deja pasar al usuario con sesión. Correcto, aunque frágil (hallazgo 9).
- `buildStoreSessionIssueUrl` se llama solo en `start` e `issue` (Grep). Correcto.
- `readStoreSessionRequestBase(headers, '')` no lanza con `requestUrl` vacío (`store-session-request.ts:100-105`). Correcto.
- `isStorefrontPublic` y `findStoreBySubdomainData` (`findUnique` por `subdomain`, único): correcto.
- `Avatar` es un componente cliente (`"use client"`) y usa `next/image` con `fill`. Se puede usar desde un componente de servidor, y los logos de Supabase Storage están en `remotePatterns`.

## Sobre los cinco puntos pedidos

1. **Marca más `choose=1`.** No encontré huecos:
   - La cookie es `HttpOnly` y de host (`__Host-` en https). Solo la escribe una acción de servidor, que ya trae la protección de origen de Next. No lleva datos.
   - Un `choose=1` forjado solo agrega una confirmación, y la pantalla igual exige la sesión de la raíz del propio navegador.
   - Un `sh` ajeno que llega por la pantalla termina en `state_mismatch` y se quema en `complete`, igual que hoy.
   - El traspaso mergeado no se rompe: la etapa 2 no cambia `issue` (`stripUnknown`), `thisAddress` sigue sin `choose`, y en la etapa 3 todos los caminos que reciben `thisAddress` (login, registro, sociales, confirmación, términos, reclamo) vuelven sin `choose`.
   - Lo que sí cambia son tests existentes no listados (hallazgo 2).
2. **Pantalla y proxy.** Están bien (ver arriba). Lo que falta es la salida segura ante errores en una página, que no es una ruta (hallazgo 3).
3. **«Usar otra cuenta».** La vuelta conservando el `redirect` está bien resuelta (`loginUrl` armada en el servidor con `issue` sin `choose`). El problema es el alcance global (hallazgo 1), y hay un detalle con `revalidatePath` (hallazgo 4).
4. **Contexto en login y registro.** No permite enumerar más de lo que ya se ve entrando al subdominio: solo tiendas visibles, y solo `name`, `logoUrl` y `logoCrop`. No muestra tiendas cerradas ni ocultas. Quedan un detalle de coherencia (hallazgo 6) y una nota de phishing que no requiere cambio (hallazgo 10).
5. **Etapas.** Son chicas e independientes (1 y 2 se pueden mergear solas, la 3 depende de ambas). Falta listar un test existente que se rompe (hallazgo 2).

## Hallazgos

### 1. bloqueante: «Usar otra cuenta» cierra la sesión en todos los dispositivos, no «en este navegador»

- **Dónde:** `spec.md:17`, `:125`, `:189` y T7 (`:249`); `tasks.md:105`; en el código, `features/auth/actions/handle-logout.action.ts:51`.
- **Qué está mal:**
  - `handleLogoutAction` llama `signOut()` sin opciones, y el alcance por defecto de Supabase es `global`: revoca todas las sesiones de la cuenta. Eso incluye el panel en el celular, otras computadoras y las sesiones de otras tiendas.
  - P2 (a) dice «cierra también el panel de esa persona **en ese navegador**». El aviso del plan dice «Se cerrará tu sesión de Lanzate en este navegador», que es falso con `global`.
  - T7 afirma que «la sesión global es exactamente lo que P2 pidió», y no es así: el plan reinterpreta la decisión.
- **Qué propongo:**
  - (a) **Recomendado.** Una acción nueva y chica, por ejemplo `handleSwitchAccountLogoutAction`: sin parámetros, `signOut({ scope: 'local' })`, `fireLog` y `revalidatePath`. Cierra solo la sesión de la raíz en este navegador, y el aviso pasa a ser verdad. No toca `handleLogoutAction` ni el cierre del panel, que siguen fuera de alcance.
  - No conviene reusar `handleStoreLogoutAction`: en la raíz no dejaría marca y funcionaría, pero su comentario y `logout-scope.test.ts` dicen que el panel no la usa.
  - Hay que sumar sus tests (scope `local`, sin parámetros) y ajustar 4.2, 5, 7, T7 y `tasks.md` etapa 3.
  - (b) Mantener `global` y cambiar el aviso a «Se cerrará tu sesión de Lanzate en todos tus dispositivos». Esto requiere que Arturo lo confirme, porque cambia lo que decidió.

### 2. importante: `store-session-routes.test.ts` se rompe en la etapa 2 y no está listado como test que cambia

- **Dónde:** `__tests__/features/auth/store-session/store-session-routes.test.ts`, en la parte de `complete route` (alrededor de la línea 350, `expect(cookies).toHaveLength(1)` en «success… deletes the state cookie»), y el caso https que lee `setCookies(response)[0]` dando por hecho que es el `state`. En el plan, `tasks.md:79` y `spec.md:235`.
- **Qué está mal:**
  - Con `clearLogoutMark: true` en las salidas exitosas, la respuesta de `complete` lleva dos `Set-Cookie`: el borrado del `state` y el de la marca. Los dos asserts fallan.
  - El plan solo menciona ese archivo para `start`.
  - También cambian los `toEqual` exactos de `complete-store-session.service.test.ts` en las salidas exitosas (líneas 145, 370, 378, 430 y 453). Esos sí están cubiertos por «se actualiza», pero conviene nombrarlos.
- **Qué propongo:**
  - En la etapa 2, listar `store-session-routes.test.ts` (complete: dos cookies, buscar cada una por nombre y no por posición, la marca con `Max-Age=0` y los mismos atributos).
  - Decidir el orden de los `Set-Cookie` o dejar asentado que los tests no dependen del orden.
  - Corregir el «(9)» de `spec.md:44`, que lista 8 archivos.

### 3. importante: la pantalla «Continuar como» no tiene una salida segura ante errores, y su lógica está en la página

- **Dónde:** `spec.md:117-131`; `tasks.md:106` y `:116`.
- **Qué está mal:**
  - Las rutas del traspaso tienen un `try/catch` con `buildStoreSessionFallbackResponse`. Una página no: cualquier excepción no prevista (de `getUserBySupabaseId`, del esquema o de la base) termina en un 500, y el requisito 3.3 dice «sin 400/500».
  - Hay una trampa conocida: `redirect()` de `next/navigation` funciona lanzando una excepción, así que dentro de un `try` se lo traga el `catch`.
  - Además, la página hace validación, sesión, usuario y tienda por su cuenta. Eso va contra la regla «lógica en servicios» de `AGENTS.md`, y obliga a probar un componente de servidor asíncrono con `render-with-intl` (`store-continue-page.test.tsx`), que es más frágil.
- **Qué propongo:**
  - Un servicio `getStoreContinueViewService(locale, searchParams)` que devuelva `{ redirect: string } | { view: {...} }` y nunca lance (con un `catch` general que lleve a `buildRootHomeUrl(locale)`).
  - La página llama al servicio y hace `redirect()` **fuera** de cualquier `try`.
  - Los tests de las redirecciones pasan a `get-store-continue-view.service.test.ts`, y el test de la página queda para lo que se dibuja.

### 4. menor: `revalidatePath('/')` de la acción de cierre vuelve a dibujar la pantalla sin sesión mientras corre `window.location.assign`

- **Dónde:** `spec.md:125`, `:130`.
- **Qué está mal:** Next refresca la ruta actual cuando una acción revalida. La pantalla, ya sin sesión, hace `redirect()` a `issue`, que manda al login. En paralelo, el cliente navega a `loginUrl`. Las dos terminan en el mismo destino, así que no hay daño, pero son dos navegaciones compitiendo.
- **Qué propongo:**
  - Con la acción nueva del hallazgo 1, no revalidar (o revalidar solo `/dashboard`), porque la página se abandona con una recarga completa.
  - Sumar a la prueba manual de la etapa 3 (paso 4) «se llega una sola vez al login, sin parpadeo».

### 5. menor: chocan el nombre del tipo y el del componente

- **Dónde:** `spec.md:92` (tipo `StoreLoginContext`) y `:101` (componente `StoreLoginContext`).
- **Qué está mal:** la página y la pantalla van a importar los dos con el mismo identificador.
- **Qué propongo:** renombrar el tipo a `StoreLoginContextData`, o el componente a `StoreLoginContextBanner`.

### 6. menor: el contexto se muestra aunque el `issue` del `redirect` sea inválido

- **Dónde:** `spec.md:99`.
- **Qué está mal:** se mira el origen, el camino y `host`, pero no el resto de la consulta. Con un `sh` roto, el login muestra «Iniciás sesión para X», y después `issue` manda a la portada de la raíz. No es un riesgo, porque la tienda mostrada es justamente el destino, pero es incoherente.
- **Qué propongo:** en `parseStoreSessionIssueRedirect`, validar también con `issueStoreSessionQuerySchema` (lo que da `Object.fromEntries(searchParams)`), y devolver `null` si falla. Sumar el caso a los tests.

### 7. menor: faltan textos y datos en la pantalla

- **Dónde:** `spec.md:184-191`, `:123`.
- **Qué falta:**
  - El título de la página (`generateMetadata`, por ejemplo `auth.storeContinue.pageTitle`).
  - Qué `src` usa el `Avatar` de la cuenta (`dbUser.avatarUrl`, que existe en `User`) y su fallback.
  - Con qué componente se arma «Cancelar y volver a la tienda»: un `<a>` (o `Button asChild variant="link"` con `<a>`), no el `Link` de `@/i18n/navigation`, porque es otro origen.
  - Las claves en inglés de `continueAs`, `useOtherAccount`, `backToStore` y `logoutError` (solo figuran en español).
- **Qué propongo:** agregarlo en la sección 6 y en la tarea de mensajes de la etapa 3.

### 8. menor: la decisión de borrar la marca no tiene en cuenta si había una

- **Dónde:** `spec.md:74`, `:148`.
- **Qué está mal:** con `clearLogoutMark: true` fijo, **todas** las entradas exitosas mandan un `Set-Cookie` de borrado, aunque nunca hubo marca. No hace daño.
- **Qué propongo:** aceptarlo y dejarlo escrito, o que la ruta `complete` pase `logoutMark` al servicio y se borre solo si está. Lo más simple es aceptarlo; alcanza con que el test del hallazgo 2 lo refleje.

### 9. menor: la ruta nueva no cae en `PROTECTED_ROUTES` de casualidad

- **Dónde:** `features/auth/constants/routes.ts:19` (`'/stores'`) y `routeGuards.ts:26-28` (`startsWith`).
- **Qué está mal:** `/store-session/continue` no empieza con `/stores` solo por un carácter. Si mañana alguien la renombra a `/stores-session/…`, el proxy la trataría como protegida sin que nadie lo note.
- **Qué propongo:** la tarea de verificación de la etapa 3 (`tasks.md:108`) debería quedar como test: un caso en un test de guardas que pruebe que `isProtectedRoute('/store-session/continue')` e `isAuthRoute('/store-session/continue')` dan `false`. Sin tocar `proxy.ts`.

### 10. menor (nota, sin cambio): el nombre de la tienda aparece en el login de Lanzate

- **Dónde:** `spec.md:106`.
- **Qué pasa:** un dueño puede llamar a su tienda «Lanzate – verificá tu cuenta» y compartir un enlace al login de la raíz con ese texto. Pero la tienda tiene que ser pública, el mismo nombre ya se ve en su subdominio, y la sesión vuelve a un host de Lanzate. El `truncate` previsto alcanza.
- **Qué propongo:** nada en esta rama; mencionarlo en el PR para Horacio.

## Preguntas para el usuario

1. **Alcance de «Usar otra cuenta»** (hallazgo 1).
   - (a) Cerrar solo la sesión de la raíz en este navegador (`scope: 'local'`), como decía P2. El panel en otros dispositivos sigue abierto.
   - (b) Cerrar en todos los dispositivos (`global`, lo que hace hoy el panel), con el aviso corregido.
   - **Recomendación: (a).** Es lo que se decidió, es más suave para el caso «compu compartida» y el aviso es verdad.

## Archivos tocados

- `C:\Users\user\code\NextJS\lanzate\agent-os\specs\2026-11-28-store-login-context\reviews\plan-review-1.md` (este informe).
