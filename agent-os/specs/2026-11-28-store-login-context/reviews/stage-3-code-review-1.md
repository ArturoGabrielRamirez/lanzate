# Etapa 3, revisión de código 1

Fecha: 2026-11-28. Rama: `feature/store-continue-screen` (sin commitear). Revisado contra `spec.md` 4.2, 6, 7 y 8, `tasks.md` (etapa 3) y las reglas del traspaso.

Archivos revisados: `features/auth/schemas/store-session.schema.ts`, `features/auth/utils/store-session-urls.ts`, `features/auth/services/issue-store-session.service.ts`, `features/auth/services/start-store-session.service.ts`, `features/auth/services/get-store-continue-view.service.ts`, `features/auth/actions/handle-switch-account-logout.action.ts`, `features/auth/actions/index.ts`, `features/auth/components/store-continue-actions.tsx`, `features/auth/types/store-session.types.ts`, `app/[locale]/(public)/store-session/continue/page.tsx`, `messages/es.json`, `messages/en.json`. Además se leyeron `proxy.ts`, `features/auth/utils/routeGuards.ts`, `features/auth/constants/routes.ts`, `store-session-response.ts`, la ruta `start`, `handle-store-logout.action.ts`, `getUserBySupabaseId.data.ts`, `AuthCard`, `BaseSurface` y la página de login.

Verificación: `bunx tsc --noEmit` da 0 errores en todo el repo; `bunx eslint` sobre los 10 archivos de código, limpio.

## Resultado: CON OBSERVACIONES

Sin bloqueantes. Un importante (la pantalla no usa el marco del login que pide el plan) y cuatro menores. La seguridad y el comportamiento del traspaso están bien.

## Lo que se verificó

**(1) `issue` con `choose`.**
- El esquema acepta solo `choose: '1'` (`oneOf(['1']).optional()`). `2`, `0` y vacío (`choose=`) hacen fallar el esquema y van a la portada de la raíz. No muestran la pantalla ni dan 400.
- El paso 7b (`issue-store-session.service.ts:113-117`) va después de "usuario en base" y "anonimizada" y antes de los términos, el límite por cuenta, `generateStoreSessionTokenData` y `sealStoreSessionCode`. Con `choose=1` y sesión no se genera token, no se cuenta el límite y no se sella nada.
- Antes del 7b quedan los pasos 1 a 7 de siempre: host raíz, esquema, host de tienda, tienda visible, sin secreto, sin sesión, sin fila y anonimizada. Así que un `choose=1` forjado sin sesión manda al login, y con una cuenta que no entra no se muestra la pantalla.

**(2) Nada vuelve a mostrar la pantalla.** `thisAddress` (línea 86) llama a `buildStoreSessionIssueUrl` sin `choose`. La usan el login y el registro (línea 101) y los términos (línea 128). La dirección de reclamo vuelve a `issue` por el mismo `redirect`. `buildStoreSessionContinueUrl` no tiene parámetro `choose`, y la vista arma `continueUrl` y `loginUrl` con `buildStoreSessionIssueUrl` sin `choose`. Busqué los llamadores con Grep: son `start` (con la marca), `issue` (sin ella) y el servicio de la vista (sin ella). No hay otros.

**(3) El servicio de la vista nunca lanza.**
- Todo el cuerpo está en un `try` con `catch` general que manda a `buildRootHomeUrl(homeLocale)` y loguea un texto fijo sin datos.
- El orden es el correcto: primero el esquema (con el idioma del camino, que pisa un `locale` de la consulta), después `parseStoreHost`, `sanitizeStoreSessionNext` y la tienda visible. Recién entonces lee la sesión.
- Sin sesión, va a `issue` sin `choose`. Si la cuenta está anonimizada, a la portada. Sin fila, `getUserBySupabaseId` lanza y el `catch` manda a la portada.
- La página (`page.tsx:44-45`) llama al servicio y hace `redirect()` fuera de todo `try`. `next.config` no tiene `cacheComponents`, así que leer cookies dentro del `try` del servicio no se traga ningún error de Next.

**(4) «Continuar como» es un `<a>` plano** (`page.tsx:73-75`, `Button asChild`). No hay `Link` ni prefetch hacia `issue`. «Cancelar y volver a la tienda» también es un `<a>`, a `buildStoreHomeUrl(store.origin, locale)`, con el origen ya validado por `parseStoreHost` y la tienda visible.

**(5) `handleSwitchAccountLogoutAction`.**
- No tiene parámetros. Llama a `signOut({ scope: 'local' })` y a nada más de Supabase.
- No llama a `revalidatePath`. Deja `fireLog` `USER_LOGOUT` sin esperar la respuesta (fire-and-forget).
- Ante un error de Supabase lanza `AUTH_ERROR_MESSAGES.GENERIC_ERROR`, que pasa por `actionWrapper`. En la consola solo queda el error de Supabase, igual que en la acción de la tienda.
- No escribe la marca. `handleLogoutAction` y `handleStoreLogoutAction` no aparecen en el diff.
- El cliente usa `window.location.replace(view.loginUrl)`. Esa dirección se arma en el servidor con `page` validado (`login` o `signup`) y no lleva `choose`. Si la acción da error, muestra `toast.error(t('logoutError'))` y no navega.
- El botón queda en carga con `isPending || isLeaving`.

**(6) Datos sensibles.**
- La vista expone de la tienda solo `name`, `logoUrl` y `logoCrop`.
- De la cuenta expone `username`, `email` (o `null`) y `avatarUrl`. La línea del email se dibuja solo si existe.
- Los logs son textos fijos. `metadata.referrer = 'no-referrer'` (la dirección lleva `sh`) y `robots` en `noindex`/`nofollow`. La página es dinámica porque lee cookies y `searchParams`.

**(7) El cambio S3 en `start`.** Correcto y seguro.
- La salida 7 (sin secreto) devuelve el enlace de hoy más `clearLogoutMark: true`.
- La ruta `start` aplica toda decisión con `applyStoreSessionDecision(decision, base.origin)`. Ese origen es el mismo que usa la acción de cierre para escribir la marca: los dos salen de `readStoreSessionRequestBase` sobre los encabezados.
- El borrado usa `getStoreSessionLogoutMarkCookieName(origin)` y `getStoreSessionLogoutMarkCookieOptions(origin, 0)`: `httpOnly`, `sameSite: 'lax'`, `path: '/'`, `secure` según el origen, `maxAge: 0` y `expires: new Date(0)`. Son los mismos atributos con los que se escribe, más `Expires` en el pasado. Eso sobrevive a la mezcla con las cookies `sb-` que puede escribir el `getUser` del paso 6 (S4).
- Los demás pasos de `start` no cambian. El paso 8 sigue sin borrar la marca, como pide 4.3.
- Lo anoté en «Lo que cambió al implementar» y en `branch-plan.md` (S3 resuelta).

**(8) El proxy no manda la pantalla a `/dashboard`.**
- `isAuthRoute` compara `startsWith('/login' | '/signup')` y `isProtectedRoute` compara `startsWith` con `PROTECTED_ROUTES`. `/store-session/continue` no empieza con ninguna, tampoco con `/stores` (`/store-` no es `/stores`).
- En la raíz, `extractSubdomain` da `null`, así que no hay reescritura.
- Después de «Usar otra cuenta», `/login?redirect=...` ya sin sesión se muestra como siempre.
- `proxy.ts` no se tocó.

**Textos.** Las 7 claves de `auth.storeContinue` están en es y en en, al lado de `auth.storeContext`, con los textos de la sección 6.

**Convenciones.** Imports con `@/` y sin Prisma nuevo. La acción usa `actionWrapper`, los tipos van en `types/` (`StoreContinueView`, `StoreContinueViewResult`, `StoreContinueActionsProps`) y los archivos están en kebab-case. El cliente importa la acción desde el barrel, como hacen los menús de la tienda.

## Hallazgos

1. **importante.** `app/[locale]/(public)/store-session/continue/page.tsx:48-49`. La sección 6 del spec pide `BlueprintFrame` + `SectionShell` (el marco del login) + `AuthCard`. La página usa un `div` y un `BaseSurface` con clases a mano: `border border-border bg-card p-6`. Esas clases repiten lo que ya dan la variante por defecto de `BaseSurface` (`bg-card border border-border`) y `padding="lg"` (`p-6`). La persona pasa de esta pantalla al login, que tiene otro marco. El cambio no está anotado ni justificado. **Qué cambiar:** armar la página como el login (`MotionScope` > `BlueprintFrame` > `SectionShell` > `AuthCard`, con el banner y los botones como `children`). Si se prefiere la tarjeta compacta, que lo confirme el usuario (ver pregunta) y en ese caso usar las props de `BaseSurface` (`padding="lg"`, sin repetir borde ni fondo) en lugar de las clases.

2. **menor.** `features/auth/components/store-continue-actions.tsx:43`. La clase `text-warning` no existe como utilidad de Tailwind: `globals.css` define `--warning` y `--color-warning-text`, pero no `--color-warning`. El ícono queda del color del texto común. **Qué cambiar:** `text-warning-text`, el mismo color que usa `Text tone="warning"` (`typography.tsx:57`).

3. **menor.** `features/auth/services/get-store-continue-view.service.ts:66` copia el armado `${appOrigin}/${locale}/${page}?redirect=${encodeURIComponent(issueAddress)}` de `issue-store-session.service.ts:101`. Si una de las dos copias cambia, el login de «Usar otra cuenta» y el de `issue` dejan de coincidir, y la convergencia del segundo dibujo que describe 4.2 depende de que coincidan. **Qué cambiar:** sumar en `store-session-urls.ts` un constructor (por ejemplo `buildRootAuthPageUrl({ locale, page, redirect })`) y usarlo en los dos lados.

4. **menor.** `page.tsx:73-75`. La sección 6 dice "el foco inicial va en «Continuar como»" y eso no está implementado. **Qué cambiar:** `autoFocus` en el `<a>` (pasa por el `Slot` del `Button`), o sacar la frase del spec si no se quiere.

5. **menor (tasks).** La última tarea de la etapa (`route-guards-store-continue.test.ts`) estaba marcada, pero el archivo no existe, y escribir tests le toca a `feature-tester`. La desmarqué en `tasks.md`. Las guardas sí dan `false` (punto 8).

**Para `feature-tester`:**
- `start-store-session.service.test.ts` (los casos "no secret", líneas 285 y 344) sigue pasando porque no compara la decisión entera. Hay que sumar que la salida sin secreto trae `clearLogoutMark: true` y que las demás salidas de `start` no lo traen.
- En `store-session-routes.test.ts`, `start` sin secreto tiene que emitir el borrado de la marca con `Max-Age=0` y `Expires` en el pasado.
- En `get-store-continue-view.service.test.ts`, que `getUser` devuelva un error lleva a `issue` sin `choose`, y que `getUser` lance lleva a la portada (ver «Lo que cambió al implementar» en `spec.md`).
- Tiene que existir `route-guards-store-continue.test.ts`.

## Preguntas para el usuario

1. **Aspecto de la pantalla «Continuar como…».** El plan pedía el marco del login (encabezado tipo plano, `BlueprintFrame`, y la tarjeta `AuthCard`). Lo implementado es una tarjeta sola, centrada y angosta.
   - a) Igual al login, con el mismo marco, para que el salto al login no cambie el aspecto.
   - b) Tarjeta compacta como está, que se parece a la pantalla de elegir cuenta de Google. Se anota como cambio del plan.

   Recomiendo a): es lo que decía el plan aprobado y la persona pasa de esta pantalla al login.

## Documentación actualizada

- `tasks.md`: estado de la etapa 3 con el resultado de esta revisión; la tarea del test de guardas, desmarcada.
- `spec.md`: encabezado de estado; tres líneas nuevas en «Lo que cambió al implementar»: S3 en `start`, fallo de `getUser` y la cuenta sin fila.
- `agent-os/refactor-log.md`: fila de la pantalla nueva y de `StoreContinueActions`, con el pendiente del marco.
- `agent-os/branch-plan.md`: S1 en curso, con sus tres ramas; S3 resuelta.
