# Cache Components: etapas

Diseño en `spec.md`. Una etapa = un PR = una rama `feature/cache-components-<n>-<slug>`, cortada de `dev`
**después de mergear la anterior** (sin ramas apiladas). El PR 1 lleva también `spec.md`, `tasks.md` y
`planning/requirements.md`.

**Nivel de detalle:** las etapas 1 y 2 están completas. Las etapas 3 a 13 están a nivel de alcance, rutas, patrón
y riesgos; **antes de implementar cada una se detalla** (tareas, archivos exactos, criterio de hecha, tabla de
verificación y filas confirmadas de la tabla de caché) con una vuelta corta de `next-planner` ↔
`next-plan-reviewer`.

**Criterio común de "hecha"** (todas las etapas, además del propio):
- build completo en verde: `bunx next build --debug-prerender` en un worktree del scratchpad, con entorno de
  mentira (spec 9.1). **No** usar `--debug-build-paths` (no filtra `app/` en Windows);
- `dev` sin `Error: Route "..."` en las rutas de la etapa; `get_errors` y `get_compilation_issues` limpios;
- verificación en el navegador de carga inicial **y** navegación del cliente (spec 9.2), con las revisiones de
  `<Activity>` de spec 6.3;
- `bunx tsc --noEmit` sin errores nuevos, `bunx eslint` sobre los archivos tocados, y los tests de la etapa en
  verde. **Nunca `bun run test` completo** (`scripts/run-unit-tests.ts` no excluye los `*.integration.test.*`, y
  muchos escriben en la base de `.env`, que es la de producción):
  - correr solo filtros de la etapa (`bun run test <filtro>`);
  - antes, listar qué archivos toma cada filtro con
    `bun -e "for (const f of new Bun.Glob('**/*.test.{ts,tsx}').scanSync('.')) if (f.includes('<filtro>') && !f.includes('node_modules')) console.log(f)"`;
  - si aparece un `.integration.`, correr los demás archivos uno por uno con `bun test <archivo>`. Por ejemplo, el
    filtro `auth` toma cuatro `.integration.`;
- `grep -rn "TODO: Cache Components adoption"` sin resultados en los archivos de la feature, salvo los que la etapa
  deja documentados a propósito.

---

## Etapa 1. Base: flags prendidos con todo en opt-out

Estado: pendiente
Rama: `feature/cache-components-1-base`
Estimación: 6 a 8 h en total: ~3 h de cambios (incluye ❓9, ❓10 y sus tests), ~1,5 h de build y verificación en
dev, ~2 h de la comparación de producción (dos builds con `.env` real).
**Se puede hacer en dos sentadas:** la primera, grupos A a E (revisable y probable a mano en una sesión); la
segunda, el grupo F. El grupo F va siempre antes de abrir el PR.

Objetivo: `cacheComponents: true` y `partialPrefetching: true` con todas las rutas en `instant = false`, el build
en verde y el render igual que hoy. Cambian dos cosas visibles: `<Activity>` conserva el estado de las rutas
visitadas, y cerrar sesión, el cierre por cuenta borrada y el login con contraseña recargan la página completa
(❓8, ❓9, ❓10; spec 6.2).

**Regla de la etapa** (spec 10.1): ningún guardado deja `dev` roto. Todo el grupo A anda con el flag apagado;
`"use cache"` y `cacheLife` entran **en el mismo parche** que prende el flag (C2), que se prueba primero en el
worktree del build (D1-D3) y llega al checkout del usuario recién con el build en verde (D4).

### Tareas

**A. Cambios que andan con el flag apagado** (cualquier orden; `dev` sigue andando después de cada guardado)
- [ ] A1. `app/[locale]/(public)/auth/email-confirmed/page.tsx`: quitar `export const dynamic = 'force-dynamic'` y
      actualizar el comentario que lo explica. Envolver `<EmailConfirmedHandler />` en `<Suspense>` con fallback
      `Skeleton` (shadcn) del tamaño del `Item` final.
- [ ] A2. `app/[locale]/s/[subdomain]/page.tsx:91`, `app/[locale]/s/[subdomain]/products/page.tsx:38`,
      `app/[locale]/s/[subdomain]/products/[slug]/page.tsx:242`: quitar `export const revalidate = 600` y los
      comentarios que lo describen como respaldo ISR (dejar una línea que diga que la página es dinámica hasta la
      etapa 13). Nada más de esas páginas.
- [ ] A3. `features/landing/components/industrial/landing-footer.tsx`: prop `year: number` (tipo en
      `features/landing/types/`), sin `new Date()`.
- [ ] A4. Nuevo `features/layout/utils/get-copyright-year.ts`: `export async function getCopyrightYear()` que
      devuelve `new Date().getFullYear()`, **sin** `"use cache"` ni `cacheLife` todavía (entran con el parche de C2).
      `features/layout/components/public-shell.tsx`: `async`, `await getCopyrightYear()` y lo pasa al pie.
      `app/[locale]/u/layout.tsx`: ídem.
- [ ] A5. `app/[locale]/(public)/terms-and-conditions/page.tsx`, `privacy-policy/page.tsx`, `cookies/page.tsx` y
      `app/[locale]/(legal)/accept-terms/page.tsx`: `await connection()` (de `next/server`) como primera línea del
      componente, con el comentario de destrabe de la skill
      (`// TODO: Cache Components adoption. Added to unblock the build: ...`).
- [ ] A6. Cierre de sesión con recarga completa (spec 6.2, ❓8 y ❓9):
      - `features/layout/components/user-avatar-menu.tsx`: en `handleLogout`, después de
        `await handleLogoutAction()`, `window.location.assign(LAYOUT_HOME_ROUTE)` en lugar de `router.push`. Quitar
        `useRouter` si queda sin uso.
      - `features/storefront/components/storefront-account-menu.tsx`: `` window.location.assign(`/s/${subdomain}`) ``
        en lugar de `router.push(...)` + `router.refresh()`. Quitar `useRouter` si queda sin uso.
      - `features/storefront/components/storefront-mobile-menu.tsx`: lo mismo, dentro del `startTransition`
        (**se conserva `useTransition`**: `isPending` deshabilita el botón hasta que arranca la recarga). Quitar
        `useRouter` si queda sin uso. **Con el anterior, es lo único que se toca de la tienda pública.**
      - `features/auth/components/AccountRemovedHandler.tsx`: `window.location.assign` a
        `` `${getPathname({ href: '/login', locale })}?message=account_deleted` `` (`getPathname` de
        `@/i18n/navigation`, `locale` de `useLocale()`), en lugar de `router.replace`. Quitar `useRouter` si queda sin
        uso.
      - `features/profile/components/danger-zone-container.tsx`: la misma URL con `window.location.assign`, dentro
        del mismo `setTimeout`, en lugar de `router.push`. Sacar `router` de las dependencias del `useCallback`, y el
        `useRouter`, si quedan sin uso.
- [ ] A7. Login con contraseña con recarga completa (spec 6.2, ❓10). **No tocar
      `features/global/components/form/Form.tsx`** ni otros formularios.
      - `features/auth/actions/handle-login.action.ts`: quitar el `redirect(claimRedirect)` y su `import`; devolver
        `claimRedirect: string | null` en el payload de `formatSuccess` (junto a `user` y `session`), con el tipo en
        `features/auth/types/`. Quitar los comentarios que explican el `redirect()` fuera de `actionWrapper`.
      - `features/auth/components/LoginForm.tsx`: dejar de pasar `successRedirect`; en `handleLogin`, guardar
        `result.payload?.claimRedirect` en un `useRef` (limpiarlo al empezar cada intento); pasar siempre
        `onSuccess`, que navega con `window.location.assign` a: el `claimRedirect` guardado; si no hay, la URL de
        `redirectTarget.kind === 'url'`; si no, `getPathname({ href: redirectTarget?.value ?? '/dashboard', locale })`.
      - Actualizar el JSDoc de `LoginForm` (hoy dice que el destino lo maneja el router).
- [ ] A8. Confirmar en el log de dev que todo sigue andando con el flag apagado (landing, email-confirmed, legales,
      tienda pública, perfil público, 404). El coordinador puede commitear este estado: buildea sin el flag.

**B. Auditoría de precargas (Partial Prefetching, paso 1)**
- [ ] B1. Repetir el relevamiento de spec 5.1 sobre el árbol actual (`prefetch` en `features/`, `app/`, `lib/`,
      `i18n/`; wrappers de `Link`; `router.prefetch`). Si aparece algún `prefetch={true}` efectivo nuevo, **parar**
      y avisar: cambia el plan (hace falta la línea base `instant()` antes de prender el flag).

**C. Codemod y parche del flag (al final, en este orden)**
- [ ] C1. Árbol limpio (el coordinador commitea A antes, o se usa `--force` si lo indica).
      `bunx @next/codemod@latest cache-components-instant-false ./app`. Si responde que no conoce la
      transformación, repetir con `@canary`. Anotar el número de archivos (esperado ~91). `0 ok` = ruta mal:
      revisar y **no seguir**. Revisar que no tocó archivos `"use client"`. Con el flag apagado, `dev` sigue igual.
- [ ] C2. Preparar en el scratchpad un parche con dos cambios, y nada más:
      - `next.config.ts`: `cacheComponents: true` y `partialPrefetching: true` en el nivel superior;
      - `features/layout/utils/get-copyright-year.ts`: `"use cache"` como primera línea del cuerpo de la función y
        `cacheLife('hours')` (import de `next/cache`).
      Comprobarlo con `git apply --check`.

**D. Build en el worktree con el flag, y después el flag en el checkout del usuario**
- [ ] D1. Worktree en el scratchpad con el estado de A + C1 (commit del coordinador, o copia **solo** de los
      archivos de la etapa, spec 5.4). Aplicar ahí el parche de C2 con `git apply`. Build completo con
      `--debug-prerender` y entorno de mentira (spec 9.1).
- [ ] D2. Por cada error, abrir su link de `/docs/messages/` y aplicar la receta solo en la llamada reportada
      (previsto en spec 10.1: header público con `usePathname()` en `/invite/[token]`). El arreglo se hace **en el
      checkout del usuario** como un cambio más del grupo A (anda con el flag apagado) y se copia al worktree.
- [ ] D3. Repetir hasta `exit=0`. Guardar la tabla de rutas en el informe. Desarmar el worktree (spec 9.1).
- [ ] D4. Recién con el build en verde: aplicar el parche de C2 en el checkout del usuario con **un solo**
      `git apply` (los dos archivos en la misma tanda). Recargar `dev` y mirar el log: sin errores de configuración
      de segmento, sin sync-IO, sin `please enable the feature flag`. Si hay error, recargar una vez; si sigue,
      `git apply -R` del mismo parche **antes** de investigar.
- [ ] D5. `grep -n "export const instant" app/layout.tsx` (el raíz tiene su opt-out; cubre `/_not-found`).

**E. Verificación en dev (verificador)**
- [ ] E1. Tabla "Etapa 1" de spec 9.2, incluidas las tres filas de Activity (menú, borrador en el buscador del
      POS, hoja móvil). Lo que Activity deje abierto se anota para su etapa; no se corrige acá.
- [ ] E2. **No cerrar ni iniciar sesión** con la sesión del estándar (en `/es/login` no se envía el formulario).
      **No abrir `/es/account-removed`**: cierra la sesión al montarse (spec 9.2). Los cierres por borrado de cuenta
      se verifican con sus tests y leyendo el código.
- [ ] E3. Escribir en el informe los pasos exactos de la prueba manual de spec 9.2 (pasos 1 a 8), para el usuario.

**F. Comparación de producción `partialPrefetching` true vs false (verificador, antes del PR)** (spec 5.4).
Puede ir en una segunda sentada, después de la prueba manual de A-E, pero siempre antes de abrir el PR.
- [ ] F1. Dos worktrees en el scratchpad (`wt-pp-off`, `wt-pp-on`) con el estado de la etapa (commit de la etapa,
      o copia **solo** de los archivos de la etapa). En `wt-pp-off`, `partialPrefetching: false`; es la única
      diferencia.
- [ ] F2. Pedir al coordinador que el usuario copie los `.env*` a los dos (hasta entonces, `BLOQUEADO`).
      `bun install --frozen-lockfile`, `bunx prisma generate`, `bunx next build`; `next start -p 3101` (off) y
      `-p 3102` (on). Solo lectura sobre la base.
- [ ] F3. Con la sesión de `agent-browser` (las cookies de `localhost` valen en los dos puertos) y red Slow 4G,
      hacer el recorrido de spec 5.4 en los dos. Por clic: precargas `_rsc` antes del clic (cantidad y tamaño), qué
      aparece al hacer clic, recargas completas. Tabla en `reviews/stage-1-verify-<n>.md`.
- [ ] F4. En 3102: `/es` con el año en el pie y sin `next-request-in-use-cache` en el log de `next start`.
- [ ] F5. Si alguna navegación que en 3101 es instantánea espera al servidor en 3102: parar y devolverlo al
      coordinador con la mitigación (PR 1 con `partialPrefetching: false`) como pregunta para el usuario.
- [ ] F6. Apagar los dos servidores, `git worktree remove --force` de los dos, borrar las carpetas (`\\?\` si hace
      falta).

### Archivos
- `next.config.ts`
- `app/[locale]/(public)/auth/email-confirmed/page.tsx`
- `app/[locale]/s/[subdomain]/page.tsx`, `products/page.tsx`, `products/[slug]/page.tsx`
- `features/layout/utils/get-copyright-year.ts` (nuevo)
- `features/landing/components/industrial/landing-footer.tsx`, su tipo en `features/landing/types/`
- `features/layout/components/public-shell.tsx`, `app/[locale]/u/layout.tsx`
- `app/[locale]/(public)/{terms-and-conditions,privacy-policy,cookies}/page.tsx`,
  `app/[locale]/(legal)/accept-terms/page.tsx`
- `features/layout/components/user-avatar-menu.tsx`, `features/storefront/components/storefront-account-menu.tsx`,
  `features/storefront/components/storefront-mobile-menu.tsx`
- `features/auth/components/AccountRemovedHandler.tsx`, `features/profile/components/danger-zone-container.tsx`
- `features/auth/components/LoginForm.tsx`, `features/auth/actions/handle-login.action.ts`, tipo del payload en
  `features/auth/types/`
- Las ~91 `page`/`layout` de `app/` que toca el codemod (una línea de comentario + `export const instant = false`)
- Si D2 lo pide: el componente del header público (`<Suspense>` con TODO de destrabe)
- **No se toca:** `features/global/components/form/Form.tsx`

### Tests (los escribe el verificador)
- Pie: muestra el año que recibe por prop.
- `__tests__/features/auth/components/email-confirmed-handler.test.tsx` sigue pasando.
- Menú del avatar, menú de cuenta y menú móvil de la tienda: al cerrar sesión llaman a `handleLogoutAction` y
  después a `window.location.assign` con el destino de hoy (`/` y `/s/<subdomain>`), no a `router.push` ni a
  `router.refresh`. Menú móvil: botón deshabilitado mientras la transición está pendiente.
- `AccountRemovedHandler` y `danger-zone-container` (anonimizada, timers falsos): `signOut` y después
  `window.location.assign('/es/login?message=account_deleted')`. Detalle en spec 9.3.
- `__tests__/features/auth/components/login-form.test.tsx` (**nunca** en `login-form.integration.test.tsx`):
  `/es/dashboard` por defecto; ruta de `redirectTo` con idioma; `claimRedirect` del payload tal cual; URL de otra
  tienda; error → no navega. Quitar los mocks de `next-intl` y `@/i18n/navigation` (regla de `AGENTS.md`; además el
  mock no tiene `getPathname`) y hacer que el mock de `toast.promise` llame a `success` (spec 9.3).
  - Sin el mock de `next-intl`, los asserts de las líneas 76 y 102 buscan el texto real en español.
  - `window.location.assign` se reemplaza con `spyOn(window.location, 'assign')` y se restaura en `afterEach`.
    Sin eso, happy-dom puede navegar a `localhost:3000`, que es el dev server del usuario.
- `handle-login.action.ts`: con pedidos para reclamar devuelve `claimRedirect` y no lanza `NEXT_REDIRECT`. **Solo
  test unitario**, sin `*.dbtest.ts` de respaldo (`signInWithPassword` iría al Supabase real). Mocks
  obligatorios:
  - el cliente de Supabase;
  - `countClaimableOrdersByEmailData`;
  - `ensureDbUserService`, que viene de un barril: con `mockBarrelExports`;
  - **`fireLog`**: sin mock inserta en `activity_log` de producción;
  - **`next/cache`**: `revalidatePath` lanza un error fuera de una request.
- Los menús (`user-avatar-menu`, `storefront-account-menu`, `storefront-mobile-menu`) y `danger-zone-container`
  importan acciones del barril `@/features/auth/actions`: se mockea con `mockBarrelExports`, también con
  `spyOn(window.location, 'assign')`.

### Criterio de hecha
- Criterio común.
- Ningún guardado dejó `dev` roto: el parche del flag llegó al checkout del usuario después del build en verde del
  worktree (el informe del implementador dice en qué orden se aplicó y si hizo falta `git apply -R`).
- Build `exit=0` sin `Error occurred prerendering page`.
- Verificación en el navegador de la tabla "Etapa 1" de spec 9.2, incluidas la navegación del cliente panel →
  tiendas → productos → orden → POS y las filas de Activity.
- Comparación de producción (F) sin regresiones de navegación, o con la decisión del usuario sobre la mitigación.
- Prueba manual del usuario (spec 9.2, pasos 1 a 7) con dos cuentas en la misma pestaña:
  - después de cerrar sesión no se ve nada de A;
  - el cierre de sesión del panel, del menú de cuenta de la tienda y del menú móvil de la tienda (ancho de celular)
    es una recarga completa, y los de la tienda vuelven a su inicio;
  - el login con contraseña es una recarga completa hacia `/es/dashboard`, y hacia el destino de `?redirect=` si lo
    hay;
  - con una cuenta de comprador de prueba con pedidos para reclamar (solo si existe), recarga completa hacia
    `/es/profile/my-orders/claim`; si no existe, anotado como no probado a mano;
  - el resultado del paso 7 ("atrás" antes de entrar) anotado y, si se vio algo de A, llevado al usuario.
- Cierres por borrado de cuenta: tests en verde; prueba manual solo con cuenta descartable (paso 8), o anotada como
  no probada a mano.
- `dev` del usuario con los dos flags prendidos y sin errores nuevos en el log.
- Arturo avisado de los archivos compartidos y de su zona (spec 8: incluye `AccountRemovedHandler`,
  `danger-zone-container`, `LoginForm` y `handle-login.action.ts`) antes de abrir el PR.

---

## Etapa 2. Idioma: layout raíz en `[locale]` y `next/root-params`

Estado: pendiente
Rama: `feature/cache-components-2-idioma`
Estimación: 1 sesión (4 a 6 h)

Objetivo: el layout raíz y next-intl dejan de leer `headers()`. Destraba las capas 1 y 2 (81 rutas) sin cambiar
nada visible salvo que `<html lang>` sale del parámetro.

### Tareas

**A. next-intl con el parámetro raíz**
- [ ] A1. Nuevo `i18n/resolve-request-locale.ts`: función pura `resolveRequestLocale({ explicitLocale, readRootLocale, readRequestLocale })`
      con el orden de spec 10.2 (explícito → raíz → header → `routing.defaultLocale`), validando con `hasLocale`.
- [ ] A2. `i18n/request.ts`: usa `resolveRequestLocale` con `locale` de `next/root-params` y `requestLocale` de
      next-intl. Mantener la carga de `messages`.

**B. Layout raíz**
- [ ] B1. `app/[locale]/layout.tsx`: pasa a ser el layout raíz. Agrega `<html lang={...} suppressHydrationWarning className="scroll-smooth">`,
      `<body>` con las fuentes Geist, `import '@/app/globals.css'`, `ThemeProvider` y `export const viewport`
      (todo lo de `app/layout.tsx`). **En el cuerpo del layout, el idioma sale de `await locale()` de
      `next/root-params`, no de `await params`** (spec 10.2). `generateMetadata` puede seguir con `params`. Pasa
      `locale` a `LocaleProviders`. Quita su `instant = false` y el TODO.
- [ ] B2. Borrar `app/layout.tsx`.
- [ ] B3. Borrar `app/page.tsx` y confirmar que `/` redirige a `/es` o al idioma detectado (cookie `NEXT_LOCALE` o
      `Accept-Language`), igual que hoy (middleware de next-intl en `proxy.ts`).
- [ ] B4. `features/layout/types/`: ajustar `LocaleProvidersProps` / props del layout si hace falta (`locale`
      obligatorio).

**C. 404**
- [ ] C1. Nuevo `app/[locale]/[...rest]/page.tsx`: `notFound()`, con `instant = false` + TODO.
- [ ] C2. Nuevo `app/[locale]/[...rest]/not-found.tsx`: el contenido de `app/not-found.tsx` (shell privado o
      público según la sesión) sin `LocaleProviders` ni `getMessages`.
- [ ] C3. Borrar `app/not-found.tsx`.
- [ ] C4. `next.config.ts`: `globalNotFound: true` **dentro** del objeto `experimental` que ya existe (junto a
      `serverActions`). Nuevo `app/global-not-found.tsx` (spec 10.2): `<html lang="es">` + `<body>` propios,
      `globals.css` y fuentes, tema fijo con estilos propios como `global-error.tsx` (no hay `ThemeProvider`),
      `export const metadata` con `title` bilingüe, texto bilingüe y link a `/`.
- [ ] C5. Actualizar los comentarios que nombran `app/not-found.tsx` (`features/layout/components/public-shell.tsx`,
      `private-shell.tsx`, `locale-providers.tsx`) y la fila de `agent-os/refactor-log.md` que cita
      `app/not-found.tsx` para las URLs sin ruta.

**D. Comprobaciones**
- [ ] D1. `bunx next typegen` y `bunx tsc --noEmit` (tipos de `next/root-params`).
- [ ] D2. En el log de dev, una server action que llama `getLocale()` cae en el respaldo del header sin error (las
      acciones de `features/auth/actions/` escriben datos: no dispararlas contra la base; alcanza con observar una
      que el usuario dispare en su prueba manual, o confirmarlo en el test de A1 + lectura del código de next-intl).
      Anotar el resultado.
- [ ] D3. Build completo con `--debug-prerender` (spec 9.1). Esperado: desaparecen los errores de `app/layout.tsx`
      y de `LocaleProviders`; siguen las rutas en `instant = false`. En la tabla de rutas, `/auth/callback` sigue
      como route handler.

### Archivos
- `i18n/request.ts`, `i18n/resolve-request-locale.ts` (nuevo)
- `app/[locale]/layout.tsx`; borrados: `app/layout.tsx`, `app/page.tsx`, `app/not-found.tsx`
- `app/[locale]/[...rest]/page.tsx`, `app/[locale]/[...rest]/not-found.tsx`, `app/global-not-found.tsx` (nuevos)
- `next.config.ts`
- `features/layout/components/locale-providers.tsx`, `features/layout/types/*` (si cambian props)
- Comentarios: `features/layout/components/{public-shell,private-shell}.tsx`; `agent-os/refactor-log.md`

### Tests (los escribe el verificador)
- `resolveRequestLocale`: explícito gana; parámetro raíz válido; parámetro raíz que lanza → header; header inválido
  o ausente → `es`.

### Criterio de hecha
- Criterio común.
- Tabla "Etapa 2" de spec 9.2 verificada: `lang` correcto en `/es` y `/en`, textos en el idioma, 404 con y sin
  sesión y con estado 404, `/` al idioma detectado, `/api/no-existe` y `/foo.png` en `global-not-found`,
  `/auth/callback` sigue como route handler, favicon, 404 de la tienda pública igual que hoy.
- El log de dev no muestra `headers()` desde `app/layout.tsx` ni desde `LocaleProviders`, ni el insight
  `instant-shell-url-data` en el layout raíz.
- `grep -rn "TODO: Cache Components adoption" "app/[locale]/layout.tsx"` sin resultados.

---

## Etapa 3. Públicas

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 a 2 sesiones

- **Rutas:** `(public)/layout` + landing, about, team, terms-and-conditions, privacy-policy, cookies, login,
  signup, signup/confirmation, reset-password, reset-password/confirmation, reset-password/update, invite/[token],
  deletion-status, account-removed, auth/email-confirmed; `u/layout` + `/u/[username]`.
- **Patrón previsto:** sin sesión → esqueleto completo en landing, about, team y legales. Legales: el `connection()`
  de la etapa 1 se reemplaza por una lectura cacheada nueva por `docType` con etiqueta e `updateTag` en
  `publish-legal-content.action.ts` (spec 4: no cachear `getLegalContentData`; los demás lectores de la lista de spec 4 siguen sin caché; la acción mantiene su `revalidatePath`). `searchParams`/`params` de login,
  signup, deletion-status e invite a hijos en `<Suspense>`. `u/layout`: la cabecera según sesión en `<Suspense>`.
  Header público (`usePathname`) en `<Suspense>` si lo pide la ruta dinámica.
- **Riesgos:** salto de diseño en las cabeceras (fallbacks del mismo alto); el perfil público como candidato a
  caché necesita relevar sus mutaciones (spec 4).

## Etapa 4. Shell privado

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 a 2 sesiones

- **Rutas:** `(private)/layout` + `PrivateShell`; `/notifications`, `/reply`, `(private)/legal`; `(legal)/layout` +
  `/accept-terms`.
- **Patrón previsto:** marco (header, nav, providers que no dependen del usuario) en el esqueleto; `requireAuth` y
  las 4 compuertas (`login`, `account-removed`, `profile/danger`, `accept-terms`) en un componente dentro de
  `<Suspense>` que corre en cada request; `x-pathname` leído ahí. Suscripción y primera tienda: sin caché.
  Refuerzo opcional: evaluar `key={dbUser.id}` alrededor del contenido de `PrivateShell` para reiniciar el estado
  (también el de las rutas ocultas por `<Activity>`) cuando cambia la cuenta (spec 6.2). Ya no depende de ❓10: la
  recarga del login entra en la etapa 1.
- **Riesgos:** que una compuerta quede fuera del camino de render (seguridad, spec 6 punto 4); que el
  `AccessManagerProvider` necesite datos del usuario arriba del esqueleto; el 404 con sesión
  (`[...rest]/not-found.tsx`) usa `PrivateShell`.

## Etapa 5. Layout de tienda

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 a 2 sesiones

- **Rutas:** `stores/[subdomain]/layout` + `docs`, `guide`, `support`, `history`.
- **Patrón previsto:** `await params` fuera del cuerpo del layout; marco de tienda en el esqueleto;
  `getStoreLayoutDataAction` (permisos + notificaciones por usuario) en `<Suspense>` y **sin caché**; cookie del
  sidebar sin bloquear el esqueleto; `generateMetadata` con `requireAuth` según `blocking-prerender-metadata-runtime`.
- **Riesgos:** 33 páginas dependen de este layout: revisar hermanas; ancho del sidebar en el primer pintado.

## Etapa 6. Dashboard y `/stores`

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 sesión

- **Rutas:** `/dashboard`, `/stores`, `stores/[subdomain]` (inicio de la tienda).
- **Patrón previsto:** `<Suspense>` por bloque con los skeletons existentes (`StoreCardsSkeleton`, `StoreHomeSkeleton`).

## Etapa 7. Perfil

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 a 2 sesiones

- **Rutas:** `profile/layout` + 13 páginas (`profile`, account, billing/(history), billing/my-plan, danger, docs,
  email, my-orders, my-orders/claim, password, settings, settings/notifications, support).
- **Patrón previsto:** `<Suspense>`; `searchParams` al hijo en historial de facturación y mis pedidos. Sin caché de
  datos de facturación ni pedidos.

## Etapa 8. Productos

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 a 2 sesiones

- **Rutas:** products/(list), products/[productId], products/[productId]/variants/[variantId], categories, expiry,
  expiry/reports, promotions.
- **Patrón previsto:** `<Suspense>` con los skeletons de detalle existentes; `params` al hijo. Caché solo si se
  justifica, con tienda en la clave y permiso afuera; relevar mutaciones (muchas acciones de productos).

## Etapa 9. Órdenes y analytics

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 sesión

- **Rutas:** orders/(list), orders/[orderId], analytics, analytics/balance; `(print)/layout`,
  `(print)/.../orders/[orderId]/print`, `.../refund-receipt`.
- **Patrón previsto:** `<Suspense>`; sin caché (órdenes y montos). Impresiones: probablemente `instant = false`
  con motivo (no tienen esqueleto útil). `new Date()` de `analytics/balance` después de la sesión: revisar.

## Etapa 10. Operaciones

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 a 2 sesiones

- **Rutas:** operations/(home), branches/(list), branches/[branchId], cash-registers,
  cash-registers/shifts/[shiftId], employees, purchase-orders, suppliers; `(print)/.../cash-shifts/[shiftId]/print`.
- **Patrón previsto:** `<Suspense>`; caja, turnos y arqueos sin caché. Impresión de turno: probablemente bloqueo
  documentado. Zona mixta (caja de Horacio; empleados y sucursales de Arturo).

## Etapa 11. Configuración de tienda

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 sesión

- **Rutas:** settings/alerts, appearance, danger, general, legal, payments, payments/mp-account, pos.
- **Patrón previsto:** `<Suspense>` por formulario con sus skeletons existentes. `settings/general` usa
  `getLocale()`: ya resuelto por la etapa 2.

## Etapa 12. POS

Estado: pendiente (a detallar antes de implementar)
Estimación preliminar: 1 sesión

- **Rutas:** `/new-sale`.
- **Patrón previsto:** `<Suspense>`; sin caché de datos de venta, precios ni stock. Va último entre las privadas
  por riesgo operativo. Decidir con el usuario qué estado del POS se conserva con `<Activity>` al salir y volver
  (carrito, buscador, diálogo de cobro) y cuál se reinicia (spec 6.3).

## Etapa 13. Tienda pública

Estado: pendiente (a detallar antes de implementar; **requiere OK explícito del usuario**, ❓2)
Estimación preliminar: 2 sesiones

- **Rutas:** `s/[subdomain]/layout` + home, products, products/[slug], checkout, my-orders, orders/[orderId],
  profile, descargas/[token].
- **Patrón previsto:** `"use cache"` por subdominio con `cacheLife('minutes')` y etiqueta `storefront:<subdomain>`
  en los datos públicos (reemplaza el respaldo ISR de M28); `revalidateStorefront` /
  `revalidateCampaignStorefronts` pasan a `updateTag` / `revalidateTag`. Checkout, órdenes, perfil y descargas del
  comprador: `<Suspense>` sin caché. Relevar acciones de ajustes de la tienda que hoy no invalidan (spec 4).
  404 propio de la tienda para URLs inexistentes del subdominio (spec 10.2, comportamiento conocido).
- **Riesgos:** precio viejo cobrado distinto de lo anunciado (M28); stock sigue en vivo (M25); plan de prueba
  manual propio.
