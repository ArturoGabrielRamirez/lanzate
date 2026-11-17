# Revisión del plan, vuelta 2

Fecha: 2026-11-17. Rama: `feature/cache-components` (Next 16.4.6, flag apagado).
Revisado: `planning/requirements.md` (con ❓9 y ❓10 respondidas), `spec.md`, `tasks.md`, `reviews/plan-review-1.md`.
Skill cargada con `Skill`: `next-cache-components-adoption`. `next-partial-prefetching-adoption` como referencia
(ya leída en la vuelta 1; contrasté sus afirmaciones contra la doc instalada).
Doc consultada en `node_modules/next/dist/docs/01-app/`:
- `02-guides/`: `preserving-ui-state.md`, `adopting-partial-prefetching.md`;
- `03-api-reference/03-file-conventions/`: `02-route-segment-config/instant.md`, `not-found.md`;
- `03-api-reference/04-functions/`: `next-root-params.md`, `use-router.md`, `cacheLife.md`;
- `03-api-reference/05-config/01-next-config-js/`: `cacheComponents.md`, `partialPrefetching.md`;
- `04-glossary.md`.

## 1. Resultado

**CON OBSERVACIONES.** Los 10 hallazgos de la vuelta 1 están resueltos como dice la sección 14 del spec. No hay
problemas de seguridad de caché del servidor. Pero hay **2 hallazgos bloqueantes**: las decisiones ✅ ❓9 y ❓10 del
usuario todavía no están en el plan. El spec las sigue tratando como preguntas abiertas, y la etapa 1 las deja
condicionales. Es el mismo riesgo de seguridad de la vuelta 1: con `<Activity>`, una cuenta ve datos de otra.
El plan se puede aprobar después de incorporarlas en la vuelta 3.

## 2. Verificación hecha

### 2.1 Hallazgos de la vuelta 1 (sección 14 del spec)

| # | Estado | Dónde lo comprobé |
|---|---|---|
| 1 | Resuelto | `tasks.md:40-68`: el grupo A no tiene ninguna directiva. `getCopyrightYear` entra sin `"use cache"` (A4), y la directiva y `cacheLife` entran con el flag en un solo `git apply` (C2-C3). Comprobé: (a) `instant.md:23`: `instant` "only works when cacheComponents is enabled", así que con el flag apagado el codemod no rompe nada; (b) `partialPrefetching.md:36`: `partialPrefetching` sin `cacheComponents` hace fallar la validación de la configuración, así que los dos flags juntos en C2 están bien; (c) `PublicShell` solo lo usan Server Components (`app/[locale]/(public)/layout.tsx:46`, `app/not-found.tsx:40`), y el pie solo lo renderizan `public-shell.tsx:28` y `u/layout.tsx:58`: pasarlo a `async` no rompe a nadie. Queda un detalle de orden (hallazgo 4) |
| 2 | Resuelto en lo decidido en ❓8 | Sección 6 nueva. 6.1 coincide con `cacheComponents.md:47-51` y `preserving-ui-state.md:19` ("up to 3 routes"). 6.2 coincide con `preserving-ui-state.md:253-257`. 6.3 coincide con `:35-72` (`useLayoutEffect`, `onNavigate`) y `use-router.md:160-180` (`bfcacheId` como último recurso). Lo que faltaba de ❓9/❓10: hallazgos 1 y 2 |
| 3 | Resuelto | Sección 5.4 y grupo F (`tasks.md:102-116`). Compara builds de producción con `partialPrefetching` true y false; lo único que cambia entre los dos worktrees es el flag. Usa los puertos 3101 y 3102, el usuario copia los `.env`, recorre las mismas rutas, y si hay regresión se detiene y le pregunta al usuario. Además verifica el `"use cache"` con `next start`. Es válido tener `cacheComponents: true` con `partialPrefetching: false` |
| 4 | Resuelto | Sección 4 del spec. Repetí el `grep`: la única escritura sigue siendo `features/legal/data/update-legal-content.data.ts:24` (`prisma.legalContent.upsert`) |
| 5-10 | Resueltos | Sección 9.2, etapa 2 (`/` al idioma detectado, `/api/no-existe`, `/auth/callback`); sección 10.2 (`locale()` en el cuerpo, `globalNotFound` dentro de `experimental`, tema fijo, `metadata.title`, 404 de la tienda como comportamiento conocido); `cacheLife('hours')`; respaldo `@canary` y `0 ok` |

### 2.2 APIs nuevas de esta vuelta, contra la doc instalada

| API | Resultado |
|---|---|
| `useRouter().bfcacheId` | Existe. `use-router.md:160-180`; `preserving-ui-state.md:21` lo da como "migration tool" y recomienda resets por patrón. El spec (6.3) lo usa como último recurso, igual que la doc |
| `cacheLife('hours')` | Existe. `cacheLife.md:144`: stale 5 min, revalidate 1 h, expire 1 día. Coincide con el spec |
| `experimental.globalNotFound` | Existe. `not-found.md:62-69` |
| `locale()` de `next/root-params` | Existe. `next-root-params.md:16`: el nombre sale de la carpeta `[locale]`. `:49` y `:390-397`: no funciona en Client Components, Server Actions ni Route Handlers, y lanza un error. El respaldo de `resolveRequestLocale` es correcto |
| App Shell por sesión (spec 5.2) | Coincide con `partialPrefetching.md:55` y `adopting-partial-prefetching.md:87` |
| Caché del cliente vaciado por `cookies().set` (spec 6.2) | Coincide con `04-glossary.md:51` |
| "Next no precarga en dev" (spec 5.3) | Coincide con lo citado en la vuelta 1 (`instant.md`) |

No encontré APIs inventadas ni de otra versión.

### 2.3 Caminos de inicio y cierre de sesión (punto 2 del coordinador)

`grep` de `signOut(`, `handleLogoutAction`, `signInWith*`, `setSession`, `exchangeCodeForSession`, `verifyOtp`,
`signUp(`, `auth.updateUser` y `onAuthStateChange` en `features/`, `app/` y `lib/` (sin `__tests__`):

| Camino | Navega con | Cubierto |
|---|---|---|
| Cierre de sesión del panel (`user-avatar-menu.tsx:70`) | `router.push` → recarga | ❓8, A6 |
| Cierre de sesión de la tienda (`storefront-account-menu.tsx:42`) | `router.push` + `refresh` → recarga | ❓8, A6 |
| Cierre de sesión de la tienda en celular (`storefront-mobile-menu.tsx:39-44`) | `router.push` + `refresh` (de `next/navigation`) | **❓9, no está en el plan** |
| `AccountRemovedHandler.tsx:35-41` (`supabase.auth.signOut()` en el cliente) | `router.replace('/login?message=account_deleted')` (de `@/i18n/navigation`) | **❓9, no está en el plan** |
| `danger-zone-container.tsx:62-68` (`signOut()` en el cliente) | `setTimeout(() => router.push('/login?message=account_deleted'))` (de `@/i18n/navigation`) | **❓9, no está en el plan** |
| Login con contraseña: `LoginForm` → `Form.tsx:147` | `router.push(successRedirect)` | **❓10, no está en el plan** |
| Login con reclamo de pedidos (`handle-login.action.ts:138-140`) | `redirect()` de `next/navigation`, fuera de `actionWrapper` | **❓10, no está en el plan** |
| Login con destino de otra tienda (`LoginForm.tsx:66`) | `window.location.assign` | Ya hoy |
| Google y Facebook (`GoogleAuthButton.tsx:81`, `FacebookAuthButton.tsx:84`) → `app/auth/callback` | `window.location.href` + route handler | Navegación completa |
| Confirmación de mail (`EmailConfirmedHandler`) y recuperación de contraseña (`PasswordResetHandler.tsx:91`, `setSession`) | La pestaña llega desde el link del mail: es una carga de documento | Sin estado previo que conservar (hallazgo 6) |
| `handle-signup.action.ts:101` (sesión inmediata solo si Supabase no pide confirmación) | `router.push('/signup/confirmation')` | Configuración anómala; hallazgo 6 |
| Cambio de contraseña, cambio de mail, borrado (reautenticación), `handle-setup-password` | Misma cuenta | No es cambio de cuenta |
| Aceptar invitación (`invitation-accept-form.tsx:40,52`) | Misma cuenta logueada | No es cambio de cuenta |
| `ensure-db-user.service.ts:103` (cierra la sesión si falla la creación) | Dentro de la acción de login, que termina en error | No navega |
| `onAuthStateChange` | No hay ninguno en la app | — |
| `app/api/test-only/set-session` | Solo para tests | Fuera de alcance |

No encontré otros caminos de login ni de cambio de cuenta fuera de los de ❓9 y ❓10.

`Form.tsx` lo usan 20 formularios (`import { Form }` desde `@/features/global/components…`), y 5 pasan
`successRedirect`. Su `onSuccess` no recibe la respuesta (`Form.tsx:148`). Hay tests de login en
`__tests__/features/auth/components/login-form.test.tsx` (mockea `useRouter`, no comprueba la navegación) y en
`login-form.integration.test.tsx`, que **no se puede correr** (estándar, sección 4).

### 2.4 Seguridad de caché (sección 3 del estándar)

- **Funciones cacheadas:** en las etapas 1 y 2 solo se cachea `getCopyrightYear()`: no recibe argumentos y no lee
  la request. La fila legal (etapa 3) usa una función nueva que recibe `docType`. La fila de la tienda (etapa 13)
  tiene `subdomain` en la clave. Todas son candidatas y se vuelven a revisar al detallar su etapa.
- **Clave:** ninguna fila cachea datos privados. La lista "Lo que no se cachea" sigue completa.
- **Invalidación:** repetí el `grep` de escrituras de `legalContent` y sigue habiendo una sola, que está en la tabla.
  La etapa 13 deja pendiente relevar las acciones de ajustes de la tienda (spec 4); eso es correcto para una fila
  candidata.
- **Partial Prefetching:** el App Shell de las rutas con sesión se guarda en el cliente por sesión, y
  `cookies().set` (login y logout) vacía ese caché (`04-glossary.md:51`). Si se agregan las recargas de ❓9 y ❓10,
  el caché RSC no queda de una cuenta a la otra.

Ningún hallazgo de caché del servidor.

### 2.5 Cobertura, verificabilidad, zonas y tamaño

- **Cobertura:** sin cambios respecto de la vuelta 1. Las 81 páginas y los 10 layouts están en alguna etapa.
- **Verificabilidad:**
  - las etapas 1 y 2 tienen tabla de navegador, build y prueba manual;
  - el grupo F agrega la medición de producción;
  - falta la verificación de ❓9 y ❓10 (hallazgos 1, 2 y 5).
- **Zonas:** la sección 8 lista los archivos de ❓9 y ❓10 como "si se aprueba". Ahora están aprobados:
  - `AccountRemovedHandler.tsx`, `danger-zone-container.tsx`, `LoginForm.tsx` y `handle-login.action.ts`: zona de
    Arturo;
  - `storefront-mobile-menu.tsx`: tienda pública, con OK del usuario en ❓9.
- **Tamaño:**
  - la etapa 1 ya era de 5 a 7 h, y con ❓9 y ❓10 suma unos 5 archivos chicos y sus tests;
  - entra en una sesión larga, si el grupo F (medición de producción) puede hacerse en otro momento sin bloquear el
    resto (ver hallazgo 7).

## 3. Hallazgos

### 1. `bloqueante` (seguridad, Activity): ❓9 aprobada pero no incorporada

**Dónde:**
- `spec.md:41` (tabla de decisiones, sin fila 9);
- `spec.md:289-298` y `spec.md:618-626` (la siguen tratando como pregunta abierta);
- `spec.md:348-355` ("si se aprueba ❓9");
- `tasks.md:65-66` y `tasks.md:129`;
- `tasks.md:134-135` (los tests no la cubren).

**Qué está mal:** el usuario ya respondió ❓9a (`requirements.md:211-213`). Si se implementa la etapa 1 tal como
está, los otros tres cierres de sesión siguen navegando en el cliente, y el estado de la cuenta que cerró sesión
queda oculto con `<Activity>`.

**Qué propongo:**
1. Agregar la fila ❓9 a la tabla de la sección 1. Pasar 6.2, punto 1 de "sin cubrir" a "decidido". Sacar ❓9 de la
   sección 13 y quitar el "si se aprueba" de la sección 8 y de `tasks.md:129`.
2. En A6, tareas firmes:
   - `features/storefront/components/storefront-mobile-menu.tsx:39-44`: lo mismo que el menú de cuenta,
     `window.location.assign(\`/s/${subdomain}\`)` sin `router.push` ni `refresh`. Quitar `useRouter` y
     `useTransition` solo si quedan sin uso: hoy `isPending` deshabilita el botón, así que conviene mantener la
     transición para que el botón siga deshabilitado hasta que arranque la recarga.
   - `features/auth/components/AccountRemovedHandler.tsx:41` y
     `features/profile/components/danger-zone-container.tsx:68`: `window.location.assign(...)` en lugar de
     `router.replace` / `router.push`.
     - Hoy el destino lo arma `useRouter` de `@/i18n/navigation`, que le agrega el idioma (`localePrefix: 'always'`,
       `i18n/routing.ts:26`).
     - Con `window.location`, armar la misma URL con `getPathname({ href: '/login', locale })` de
       `@/i18n/navigation` (`i18n/navigation.ts:7`) y `useLocale()`, más `?message=account_deleted`.
     - Si se manda `/login` pelado, el proxy redirige según la cookie de idioma: hay una vuelta de más y el idioma
       puede cambiar.
     - En `danger-zone-container.tsx`, sacar `router` de las dependencias del `useCallback` si queda sin uso.
3. Sumar a 9.3 y a los tests de la etapa 1 los tres componentes: hacen `signOut` / `handleLogoutAction` y después
   `window.location.assign` con el destino con idioma, no `router.*`.
4. Sección 8: pasar `storefront-mobile-menu.tsx` (tienda pública) y los dos de Arturo a la lista firme de la etapa 1,
   con aviso a Arturo.

### 2. `bloqueante` (seguridad, Activity): ❓10 aprobada pero no incorporada

**Dónde:**
- `spec.md:274-298` (6.2, "Inicio de sesión" y punto 2);
- `spec.md:349-350`;
- `spec.md:424-426` (paso manual 5, todavía "opcional");
- `tasks.md:65-66` y `tasks.md:254` (la etapa 4 todavía depende de "lo que se decida en ❓10").

**Qué está mal:** el usuario aprobó ❓10a (`requirements.md:214-215`). Hoy el login con contraseña navega en el
cliente por dos caminos:
- `Form.tsx:147`: `router.push(successRedirect)`;
- `handle-login.action.ts:138-140`: `redirect()` de server action.

Si la sesión de A venció y B entra en esa pestaña, las rutas de A siguen ocultas con su estado. El plan no dice cómo
hacerlo sin tocar `Form.tsx`, que lo usan 20 formularios.

**Qué propongo (sin tocar `Form.tsx`):**
1. **`LoginForm.tsx`:**
   - dejar de pasarle `successRedirect` a `<Form>` y usar siempre `onSuccess`, que hoy ya se usa para el destino
     `url` (`LoginForm.tsx:66`);
   - el destino final se resuelve así:
     1. el del reclamo de pedidos, si la acción lo devolvió;
     2. si `redirectTarget.kind === 'url'`, `redirectTarget.value` (como hoy);
     3. si no, `getPathname({ href: successRedirect ?? '/dashboard', locale })`, para obtener la misma URL con
        idioma que arma hoy `router.push` de `@/i18n/navigation`.
   - Como `onSuccess` no recibe la respuesta (`Form.tsx:148`), el `handleLogin` del propio `LoginForm`
     (`LoginForm.tsx:84-97`), que sí tiene `result`, guarda el destino del reclamo en un `useRef`, y `onSuccess` lo
     lee.
2. **`handle-login.action.ts`:**
   - reemplazar el `redirect(claimRedirect)` de `:138-140` por devolver el destino en la respuesta exitosa (por
     ejemplo `claimRedirect` en el payload de `formatSuccess`; el tipo va en `features/auth/types/`);
   - quitar el `import { redirect }` si queda sin uso y el comentario de `:136-137`;
   - `claimRedirect` ya trae el idioma (`/${locale}/profile/my-orders/claim…`): se usa tal cual, sin `getPathname`.
3. **Qué no cambia:**
   - `Form.tsx` y los otros 19 formularios. La regla queda escrita en la tarea: el cambio de login vive solo en
     `LoginForm` y en la acción;
   - Google y Facebook (`window.location.href` → `/auth/callback`, un route handler) ya son navegaciones completas;
     el reclamo de pedidos por esa vía lo resuelve el callback;
   - el revalidado `revalidatePath(AUTH_DASHBOARD_ROUTE)` de la acción queda igual. Es inofensivo con la recarga.
4. **Spec:**
   - sacar ❓10 de la sección 13 y sumar la fila a la tabla de la sección 1;
   - en la etapa 4, la `key` por usuario de 6.2, punto 3 pasa a ser opcional (refuerzo), no una dependencia de
     ❓10.
5. **Tests (9.3 y `tasks.md`):**
   - en `login-form.test.tsx` (nunca en `login-form.integration.test.tsx`): login exitoso → `window.location.assign`
     a `/<locale>/dashboard`; con destino `path` → la ruta con idioma; con `claimRedirect` en la respuesta → ese
     destino; con destino `url` → la URL; en todos los casos, sin `router.push`;
   - test unitario de la acción, solo si se puede sin base, o un `*.dbtest.ts`: con pedidos para reclamar devuelve el
     destino y no lanza `NEXT_REDIRECT`.
6. **Prueba manual:** el paso 5 de 9.2 deja de ser opcional. Después de entrar con B, el login tiene que ser una
   recarga completa (petición de documento), y "atrás" no muestra nada de A.

### 3. `importante`: el verificador no puede abrir `/account-removed` con la sesión del estándar

**Dónde:** `spec.md:393-395` y la tabla "Etapa 1" de 9.2. Pasa a ser importante cuando se incorpore el hallazgo 1.

**Qué está mal:**
- `AccountRemovedHandler` cierra la sesión en su `useEffect` apenas se monta (`AccountRemovedHandler.tsx:35-43`).
  Si el verificador visita `/es/account-removed` para "ver que anda", cierra la sesión de `agent-browser` y bloquea
  el resto de la verificación y del grupo F.
- `danger-zone-container.tsx` solo cierra sesión cuando la cuenta ya está anonimizada. No hay forma segura de
  dispararlo contra la base de producción.

**Qué propongo:** en 9.2, junto a "El verificador nunca cierra sesión":
- **prohibido** visitar `/account-removed` con la sesión del estándar;
- los dos cierres por borrado de cuenta se verifican **solo con tests unitarios** y leyendo el código;
- la prueba manual del usuario, si quiere hacerla, usa una cuenta descartable, porque borrar una cuenta escribe en la
  base de producción. Si no hay cuenta descartable, se anota como no probado a mano.

### 4. `menor`: el build de la etapa 1 corre después de prender el flag en el `dev` del usuario

**Dónde:** `tasks.md:85-94` (C3 antes de D1) y `spec.md:525-527`.

**Qué está mal:**
- Si el build encuentra algo que el opt-out no cubre, se arregla con el flag ya prendido en el `dev` del usuario, y
  esa ruta muestra el error mientras tanto. El caso previsto es `blocking-prerender-client-hook` por el
  `usePathname()` del header en `/invite/[token]`, que es un Client Component, sin opt-out posible.
- Eso choca con la regla "ningún paso deja el flag prendido con la app rota en dev". El `git apply -R` lo mitiga,
  pero obliga a ir y volver.

**Qué propongo:**
- aplicar primero el parche de C2 **en el worktree del build** y correr D1-D2 ahí;
- todo arreglo que aparezca (por ejemplo, un `<Suspense>` alrededor del header) anda también con el flag apagado:
  se agrega al grupo A en el checkout del usuario;
- recién con el build en verde, C3 aplica el parche en el checkout del usuario.

### 5. `menor`: la prueba manual y la tabla de verificación no cubren ❓9 y ❓10

**Dónde:** `spec.md:414-426` y `tasks.md:145-146` (criterio de hecha).

**Qué propongo:** sumar a la prueba manual del usuario:
- cierre de sesión desde el menú móvil de la tienda (ancho de celular): recarga completa y vuelve al inicio de la
  tienda;
- login con contraseña: recarga completa hacia `/es/dashboard`, y hacia el destino de `?redirect=` si lo hay;
- con una cuenta de comprador que tenga pedidos para reclamar (solo si existe una de prueba): recarga completa hacia
  `/es/profile/my-orders/claim`.

Sumar los mismos puntos al criterio de hecha de la etapa 1.

### 6. `menor`: dejar escritos los caminos de sesión que no se cambian

**Dónde:** `spec.md:274-287`.

**Qué propongo:** anotar en 6.2 que no se tocan, con el motivo:
- `PasswordResetHandler` y `EmailConfirmedHandler` arrancan la sesión en una pestaña que llega desde el mail, como
  carga de documento: no hay estado previo que conservar;
- la sesión inmediata de `handle-signup.action.ts:101` solo aparece si Supabase no pide confirmación (configuración
  anómala);
- cambio de contraseña, cambio de mail, `handle-setup-password` y aceptar invitación son la misma cuenta.

Así el revisor de código no lo vuelve a levantar.

### 7. `menor`: tamaño de la etapa 1

**Dónde:** `tasks.md:28-30`.

**Qué propongo:** subir la estimación (los cambios de ❓9 y ❓10 y sus tests suman alrededor de 1 h) y dejar escrito
que el grupo F puede hacerse en una segunda sentada, siempre antes del PR. Así la etapa sigue siendo revisable y
probable a mano en una sesión.

### Lo que está bien y no requiere cambios

- Orden de la etapa 1 sin estados rotos (salvo el detalle del hallazgo 4).
- Activity: la sección 6 sigue la doc; la revisión por etapa (6.3) usa las recetas de `preserving-ui-state.md`.
- Grupo F: la comparación de producción es correcta y respeta la sección 4 del estándar (worktrees, puertos, `.env`
  del usuario, limpieza).
- Tabla de caché y lista de lo que no se cachea: sin problemas.
- Etapa 2: sin cambios desde la vuelta 1 y alineada con `next-root-params.md` y `not-found.md`.

## 4. Preguntas para el usuario

Ninguna. ❓9 y ❓10 ya están respondidas, y la forma de implementarlas sin tocar `Form.tsx` se resuelve leyendo el
código.

## 5. Archivos tocados

- `agent-os/specs/2026-11-17-cache-components/reviews/plan-review-2.md` (nuevo).
