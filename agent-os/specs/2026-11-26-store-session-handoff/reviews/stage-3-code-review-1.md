# Etapa 3: revisión de código, vuelta 1

Fecha: 2026-11-27. Rama: `feature/store-session-connect` (cambios sin commitear sobre `dev` v0.111.8).

**Resultado: CON OBSERVACIONES.** Hay un hallazgo importante (1) y varios menores. Además se encontró de dónde sale la cookie con `Domain lanzate.app` que se vio en producción (hallazgo 2). Ya quedó documentado: no hay que cambiar código y el diseño B no cambia. La etapa sigue `en revisión`.

## Qué se revisó

Archivos de la etapa (salen de `git status` y `git diff`):
- **Nuevos:** `features/auth/actions/handle-store-logout.action.ts` y `features/storefront/components/storefront-session-notice.tsx`.
- **Modificados:**
  - `features/storefront/utils/storefront-auth-url.ts` y `features/storefront/types/storefront.types.ts` (comentario);
  - `features/auth/actions/index.ts` y `features/auth/constants/store-session.constants.ts`;
  - `storefront-account-menu.tsx` y `storefront-mobile-menu.tsx`;
  - `app/[locale]/s/[subdomain]/layout.tsx`, `my-orders/page.tsx` y `profile/page.tsx`;
  - `messages/es.json` y `messages/en.json`;
  - las tres notas de auditoría, `spec.md`, `tasks.md` y `planning/requirements.md`.

Los PDF de `agent-os/legal/` no son de esta etapa.

También se leyeron:
- `storefront-auth-link.tsx`, `get-request-origin.ts`, `storefront-header.tsx` y `shouldExcludeFromSubdomainRouting.ts`;
- `proxy.ts`, `lib/supabase/*` y `start-store-session.service.ts`;
- `store-session.schema.ts`, `store-session-next.ts`, `resolve-auth-redirect.ts` y `handle-logout.action.ts`;
- `locale-providers.tsx` (donde se monta el `Toaster`);
- en `node_modules`, `@supabase/ssr` (cookies por defecto y `combineChunks`) y `parseCookie` de Next.

## Verificación

- **`bunx tsc --noEmit`**, con un tsconfig temporal que excluye `.next` y un `.d.ts` con las referencias a `next`: **0 errores** en todo el repo. Los dos archivos temporales se borraron.
- **`bunx eslint`** sobre los 11 archivos de código tocados: limpio.
- **`bun run test auth/store-session`:** el filtro toma 16 archivos y ninguno es `.integration.`. Pasan los 16 archivos y los 519 tests.
- **Tests afectados por el cambio de contrato**, corridos uno por uno con `bun test <archivo>`:
  - `__tests__/features/storefront/storefront-auth-url.test.ts`: 4 pasan y fallan 3, los tres casos de "store on its own subdomain". Es lo esperado y los reescribe el tester.
  - No hay otros afectados. Pasan `get-request-origin.test.ts` (6), `__tests__/features/auth/pages.test.tsx` (8), `features/storefront/__tests__/buyer-orders-pages.test.ts` (8), `storefront-order-action-session` (6), `buyer-orders-action-session` (2), `checkout-session-outcome` (4), `claim-actions` (4), `claim-panel` (4), `claimed-orders-banner` (4), `resolve-auth-redirect` (14), `login-flow` (7) y `password-reset-confirm-route` (5).
  - También pasan los dos de ventas que mockean el barril `@/features/auth/actions`: `offline-cash-shift-sync` (10) y `offline-order-sync-sale-event` (6).

## Comprobaciones contra el spec

**`buildStorefrontAuthUrl`:**
- Mismo host: usa `buildLegacyStorefrontAuthUrl`, igual que antes.
- Host que `parseStoreHost` acepta: arma `{origin}/auth/store-session/start?next={pathname+search}&locale&page`.
- Cualquier otro host: el enlace de antes.
- `parseStoreHost` solo lee `NEXT_PUBLIC_APP_URL` y `NEXT_PUBLIC_ROOT_DOMAIN`, así que se puede usar en el navegador. `store-session.constants.ts` no importa nada del servidor.

**Llamadores** (`grep`): hay dos y no quedan caminos que armen a mano el login de la tienda.
- `StorefrontAuthLink` lo usan el encabezado, el menú móvil, el checkout con cuenta requerida, el aviso de sesión del checkout y el banner de después de comprar.
- `getStorefrontLoginUrlForRequest` lo usan Mis pedidos y Perfil cuando no hay sesión.

Los `/login?redirect=` escritos a mano que quedan (`invite`, `profile/my-orders` del panel, perfil público) son de la raíz, no de la tienda.

**`next` y el tope del código:**
- `start` exige `next` de hasta 1024 caracteres en el esquema e `issue` lo vuelve a exigir.
- `sanitizeStoreSessionNext` corre en `start` (paso 3) y en `issue`.
- Lo que arma el navegador ya viene codificado: `pathname` y `search` de `URL` usan `%XX` y quedan en ASCII. Con 1024 caracteres ASCII, el código sellado mide unos 2 mil caracteres y no llega al tope de 4096.
- Un `\` en la query (`URL` no lo codifica) hace que `sanitizeStoreSessionNext` devuelva `null`, y la vuelta cae en `/{locale}`. No abre nada.
- Un `next` de más de 1024 caracteres hace fallar el esquema: ver hallazgo 3.

**`handleStoreLogoutAction`:**
- Es igual a `handleLogoutAction` línea por línea, salvo `signOut({ scope: 'local' })`, el nombre del log y el comentario. Sin parámetros, con `actionWrapper`, `fireLog` de `USER_LOGOUT`, `revalidatePath('/')` y los mismos mensajes.
- `handle-logout.action.ts` no cambió.
- **`signOut` en la app** (`grep`): quedan sin tocar el global del panel (`handle-logout.action.ts:51`), `AccountRemovedHandler.tsx:38`, `danger-zone-container.tsx:65` y `ensure-db-user.service.ts:103`. Los `local` de `complete-store-session.service.ts` son de la etapa 2a.
- **`handleLogoutAction` en la tienda** (`grep`): ya no aparece en `features/storefront` ni en `app/[locale]/s`. Solo lo usan `logout-button.tsx` y `user-avatar-menu.tsx`.

**Casos de producto del cierre de sesión:**
- **Comprador que además es dueño y cierra sesión en la tienda:** `local` revoca solo la sesión de ese host. La raíz sigue abierta, como se espera.
- **Al revés, cierra en la raíz (global) y después carga la tienda con la cookie vieja:**
  - el proxy (`updateSession` → `getClaims`) no decide nada en la tienda;
  - el encabezado (`storefront-header.tsx:52-62`), el checkout, Mis pedidos, Perfil y la compra (`getAuthUser`) usan `getUser()`, que consulta a Supabase. Con la sesión revocada, `getUser` devuelve `AuthSessionMissingError` y `user` queda en `null`;
  - la tienda no usa el cliente de Supabase del navegador (`grep` de `lib/supabase/client`, `getSession` y `onAuthStateChange` en `features/storefront` y `app/[locale]/s`: nada).

  La tienda la muestra como invitada y no hay error: el `try/catch` del encabezado lo cubre. Si después toca "Iniciar sesión", el `getUser` de `start` (paso 6) da `null` y el traspaso sigue normal. **No es un problema.**

**`StorefrontSessionNotice`:**
- Se usa `toast` de `sonner` como en `storefront-copy-button.tsx` y `mercadopago-connect-card.tsx`, que también avisa desde un efecto según la query al volver de otra página. No pinta nada propio, así que no hace falta un componente `Storefront*`.
- El `Toaster` está en `LocaleProviders`, después de `{children}`. El aviso va dentro de un `Suspense`, que se hidrata en una pasada posterior, así que cuando corre el efecto el `Toaster` ya está suscrito. Igual conviene mirarlo en la prueba manual 8, la primera que muestra el aviso.
- **Bucle o aviso doble:** no hay.
  - El `ref` evita repetir el aviso con el doble efecto de desarrollo, y volver a llamar a `router.replace` no hace daño.
  - Al limpiar la query, `notice` pasa a `null` y el `ref` vuelve a `null`, así que un segundo fallo después vuelve a avisar.
  - `usePathname` da el camino del navegador (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-pathname.md:115-117`). En el subdominio es `/es`, y `router.replace('/es')` queda en el mismo host.
- **Valor desconocido sin limpiar:** está bien. Nadie de la app pone otro valor y no muestra nada. Limpiarlo sería sumar lógica sin beneficio.

**`my-orders` y `profile`:**
- Ya no mandan al login cuando falta la fila: van a `/{locale}/s/{subdominio}`. En el subdominio, `/es/s/test` no se reescribe (`shouldExcludeFromSubdomainRouting`, patrón `/[a-z]{2}/s/`) y se ve la tienda.
- No hay bucle: la portada no exige sesión.
- Lo que se ve no es del todo coherente (hallazgo 5).

**Textos:**
- Los cuatro están en los dos idiomas, al lado de `storefront.header`, y coinciden con §6.
- En español usan voseo ("Tocá", "Probá", "Esperá") y no tienen guion largo.
- Hay una diferencia en inglés con la etiqueta del botón (hallazgo 4).

**Notas de auditoría:**
- `pos-manual-test-plan.md:1502`, `sales-full-audit-2026-10-28.md:1078` y `sales-bajo-checkout-unused-settings.md:24, 59, 108, 360 y 380` cubren lo que pedía el hallazgo 7 de la revisión 2b.
- Son fieles a lo que pasa ahora: las cookies se crean sin `Domain`, la sesión se traspasa y en las vistas previas sigue el enlace de antes.
- Faltaba la línea 436 de `sales-bajo-checkout-unused-settings.md` ("De dónde sale el `Domain lanzate.app`…"). La completó esta revisión, junto con la explicación del hallazgo 2.

**Reglas del proyecto:**
- Imports con `@/`, sin `any`, solo funciones.
- Tipos en `types/` (solo cambió un comentario).
- `STORE_SESSION_NOTICE_MESSAGE_KEYS` está en `constants/` (hallazgo 6).
- No se usa Prisma.

## Hallazgos

1. **Importante.** `features/storefront/utils/storefront-auth-url.ts:44`, junto con `features/storefront/components/storefront-auth-link.tsx:27`.

   **El `auth_notice` viaja en el `next` y, cuando el segundo intento sale bien, avisa de nuevo del fallo.**
   - Cuando el traspaso falla, la persona llega a `{tienda}/es?auth_notice=store_session_failed`. El aviso le dice "Tocá «Iniciar sesión» de nuevo" y limpia la query con `router.replace`, que solo cambia la query.
   - El enlace del encabezado de escritorio (`StorefrontAuthLink`) es un componente de cliente dentro del layout. Arma su `href` con `useSyncExternalStore(subscribeNoop, () => window.location.href)` y solo se vuelve a pintar si cambia `usePathname()`.
   - Un `router.replace` que solo cambia la query no vuelve a pintar el layout ni cambia el `pathname`. Por eso el `href` sigue con `next=/es?auth_notice=store_session_failed`.
   - Resultado: la persona hace lo que le pide el aviso, el traspaso sale bien y `complete` la devuelve a `next` (paso 14), es decir, a `/es?auth_notice=store_session_failed`. Ya con sesión, ve otra vez "No pudimos iniciar tu sesión en esta tienda".
   - Se dedujo leyendo el código; la prueba manual 8 lo confirmaría.
   - Aunque el enlace se volviera a armar, cualquier `next` que lleve `auth_notice` (por ejemplo, alguien que guardó esa dirección) tiene el mismo efecto.

   **Propuesta:**
   - En `buildStorefrontAuthUrl`, sacar `STORE_SESSION_NOTICE_PARAM` de la query de `current` antes de armar `next` (también vale para la rama de siempre, sin costo).
   - Opcional, como defensa: hacer lo mismo en el servidor, en el `next` que `start` sanea.
   - El tester puede sumar un caso a `storefront-auth-url.test.ts`: `currentUrl` con `?auth_notice=store_session_failed&x=1` arma `next=/es?x=1`.

2. **Importante para la prueba en producción. Se resuelve en la documentación y no vuelve al implementador.** Origen de la cookie con `Domain lanzate.app`.
   - **El código actual no pone `Domain` en ningún lado.** Se buscó `cookieOptions`, `domain:` y `Domain=` en todo el repo (sin `node_modules`, `.next` ni `agent-os`): no aparece en `lib/supabase/*`, `proxy.ts` ni `next.config`. `vercel.json` solo tiene crons. Los valores por defecto de `@supabase/ssr` (`node_modules/@supabase/ssr/dist/module/utils/constants.js`) son `path`, `sameSite`, `httpOnly` y `maxAge`, sin dominio. La única otra cookie escrita a mano en el proxy o el servidor (`deletion_pending`) tampoco lo pone. Supabase y Vercel no escriben cookies en nuestro dominio: GoTrue responde en `supabase.co`, y quien escribe las cookies `sb-…` es `@supabase/ssr` desde nuestro código. `NEXT_LOCALE` no sirve de explicación: no se llama `sb-…-auth-token.N` y next-intl tampoco le pone dominio.
   - **Lo explica el historial.** Entre el 12 y el 29 de diciembre de 2025, `features/middleware/utils/supabase.ts` escribía las cookies de Supabase con `domain: 'lanzate.app'` y después con `'.lanzate.app'`. Son los commits `fc96de229` y `eb7985a0e`, y el archivo se borró en `5779137cd`. Esas cookies duran 400 días (`maxAge` de `@supabase/ssr`), así que vencen hacia febrero de 2027, y el código actual nunca las borra: tanto al escribir como al borrar usa cookies sin `Domain`. Un navegador que inició sesión en `lanzate.app` en esas fechas, como los del equipo, todavía las manda a la raíz y a todas las tiendas. Eso es lo que se vio en producción. "Salir en `lanzate.app` también saca la sesión de la tienda" también cierra: el cierre era global.
   - **El diseño B no cambia.** Para usuarios nuevos las sesiones son independientes por host.
   - **Riesgo en esos navegadores:**
     - una tienda sin sesión propia lee la sesión vieja;
     - Next se queda con la última cookie repetida (`parseCookie` hace `Map.set`). Chrome ordena las del mismo `Path` de la más vieja a la más nueva, así que gana la propia;
     - si las dos tienen distinta cantidad de trozos, `combineChunks` (`@supabase/ssr/dist/module/utils/chunker.js:59-76`) puede pegar `.0` y `.1` de una con `.2` de la otra, y la sesión aparece como cerrada.

     Eso ensuciaría la prueba en producción de Arturo.
   - **Hecho en esta revisión:**
     - `spec.md` §10.1 tiene un riesgo nuevo, A8.
     - "Pruebas a mano → En producción" pide antes borrar las cookies `sb-…` de dominio `.lanzate.app`, o usar un perfil nuevo de Chrome.
     - Las notas de `sales-bajo-checkout-unused-settings.md` (fila de la línea 108, hallazgo de la 380 y pendiente de la 436) tienen la explicación, con la fecha y el enlace.
   - Ver la pregunta 1.

3. **Menor.** `features/storefront/utils/storefront-auth-url.ts:44`. **Un `next` de más de 1024 caracteres termina en el aviso de falla sin siquiera intentar.**
   - `start` valida `next` con `.max(1024)` en el esquema. Si no pasa, sale por el paso 2: la portada con `store_session_failed`, no la vuelta a `/{locale}`.
   - Un `?fbclid=…`, `?gclid=…` o una búsqueda larga con filtros puede pasar ese largo. La persona ve "No pudimos iniciar tu sesión" y queda en la portada. Ahí el segundo intento funciona, pero el primero falla sin razón visible.
   - **Propuesta:** en `buildStorefrontAuthUrl`, si `pathname + search` mide más de `STORE_SESSION_NEXT_MAX_LENGTH`, mandar solo `pathname` (y si tampoco entra, `/{locale}`). Con un test.

4. **Menor.** `messages/en.json:7042-7045`. **En inglés, los avisos dicen "Tap “Sign in”", pero el botón de la tienda se llama "Log in"** (`storefront.header.mobileMenu.login`, línea 7032).
   - En escritorio, el botón es un ícono de persona sin texto (su `aria-label` es "Iniciar sesión", escrito a mano y fuera de alcance según §12). Así que "tocá «Iniciar sesión»" solo nombra algo visible en el menú móvil.
   - **Propuesta:** en inglés, usar "Log in" para que coincida. El español puede quedar igual, o decir "Tocá el ícono de tu cuenta…" si el usuario lo prefiere (pregunta 2).

5. **Menor.** `app/[locale]/s/[subdomain]/my-orders/page.tsx:67`, `profile/page.tsx:73`. **Si falta la fila de la persona, se vuelve a la portada en silencio y el encabezado la sigue mostrando con sesión.**
   - El encabezado pone `user = data.user` (`storefront-header.tsx:56`) antes de que `getUserBySupabaseId` lance. Por eso muestra el menú de cuenta, y "Mis pedidos" o "Perfil" vuelven a la portada sin explicar nada.
   - No hay bucle, y el caso es raro: `issue` no entrega sesión sin fila (4.2 paso 7). Solo pasa si la fila desaparece después o si la base falla un momento.
   - En el subdominio, la dirección queda `/es/s/test` en lugar de `/es`. Funciona, pero es menos prolija.
   - **Propuesta (opcional):** redirigir a la portada con `?auth_notice=store_session_failed` para que se vea un aviso. Esto exige antes el arreglo del hallazgo 1. Si no, dejarlo como está.

6. **Menor, no hace falta cambiarlo.** `features/auth/constants/store-session.constants.ts:97`.
   - `STORE_SESSION_NOTICE_MESSAGE_KEYS` traduce un valor de autenticación a una clave de mensajes de la tienda (`storefront.sessionNotice.*`). Encajaría igual de bien en `features/storefront/constants/`, junto a su único consumidor.
   - Dejarlo en `auth` tiene la ventaja de que la lista de avisos y su tabla viven en el mismo archivo, y si se agrega un aviso no se olvida la clave.
   - **Propuesta:** dejarlo. Si se mueve, que sea con el tipo `Record<StoreSessionNotice, …>`, para que TypeScript avise si falta una clave (hoy `as const` no lo exige).

## Preguntas para el usuario

1. **Cookies viejas con `Domain=.lanzate.app` (hallazgo 2).** Lo más probable es que solo estén en navegadores del equipo que usaron producción en diciembre de 2025.
   - a) Borrarlas a mano antes de la prueba en producción, como ya dice el spec, y nada más.
   - b) Sumar después, en una rama propia con Horacio porque toca `proxy.ts`, un borrado único de las cookies `sb-*` con `Domain=.lanzate.app`.
   - c) Averiguar primero si en diciembre de 2025 había compradores reales en producción.

   **Recomendación:** a), y c) solo si había usuarios reales en esas fechas.
2. **Texto de los avisos (hallazgo 4).**
   - a) Solo corregir el inglés a "Log in".
   - b) Además, en español y en inglés, nombrar el ícono ("Tocá el ícono de tu cuenta para iniciar sesión de nuevo").

   **Recomendación:** a). El menú móvil sí dice "Iniciar sesión", y el texto ya fue aprobado en el plan.

## Qué tiene que cambiar el implementador

- **Hallazgo 1 (obligatorio):** sacar `auth_notice` del `next` en `buildStorefrontAuthUrl` (y, si quiere, también en el servidor).
- **Hallazgos 3 y 4 (recomendados, son chicos):** el tope de `next` del lado del navegador, y "Log in" en inglés.
- **Hallazgos 5 y 6:** opcionales.

## Documentación actualizada en esta revisión

- `tasks.md`: se verificaron las casillas. Todas las marcadas están hechas, y la de A1 sigue abierta porque es para antes de mergear. La etapa queda `en revisión` con referencia a este informe.
- `spec.md`: la línea `Estado` y la lista de revisiones de la cabecera; el riesgo A8 en §10.1; la preparación de "En producción" (borrar las cookies viejas).
- `agent-os/audits/sales-bajo-checkout-unused-settings.md`: la explicación de la cookie `Domain lanzate.app` en las líneas 108, 380 y 436.
- `agent-os/refactor-log.md`: sin cambios. `StorefrontSessionNotice` no pinta nada y no reemplaza ningún componente.
- `docs/*.md`: nada que actualizar (`grep`).
