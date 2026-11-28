# Login con info de la tienda y elegir cuenta (S1): etapas

Plan aprobado: 2026-11-28 (corregido por las revisiones 1 y 2; la vuelta 3 no se hizo, los cambios de la 2 eran correcciones de texto dictadas por el revisor). Leer primero `spec.md` (diseño) y `planning/requirements.md`. Las referencias "4.x" son secciones de `spec.md`; "traspaso 4.x" son las de `agent-os/specs/2026-11-26-store-session-handoff/spec.md`. Rutas desde la raíz del repo. **Horacio revisa el PR antes de mergear** (toca autenticación y el cierre de sesión de la tienda).

Reglas que valen para todas las etapas (`agent-os/standards/feature-pipeline.md`): imports con `@/`, Prisma solo en `*.data.ts` (acá no hay Prisma nuevo), acciones con `actionWrapper`, Yup, tipos en `types/`, constantes en `constants/`, textos en `messages/es.json` y `messages/en.json`, UI con componentes globales (`agent-os/refactor-log.md`: `Text`, `Title`, `Button`, `Avatar`, `BaseSurface`). Nunca correr un `*.integration.test.ts`. **Sin migración**, sin variables de entorno nuevas, sin tocar `proxy.ts` ni `lib/supabase/*`.

**Reglas de este trabajo**
- Las etapas van **en orden**: 1 -> 2 -> 3. Cada una deja la app funcionando y se puede mergear sola.
- **Seguridad** (la del traspaso): nunca loguear el código, el `hashed_token`, el `state` ni `AUTH_HANDOFF_SECRET`; nunca redirigir a un host que no sea la raíz o una tienda validada con `parseStoreHost` + `isStorefrontPublic`; ningún paso responde 400; `no-store` y `no-referrer` en las rutas del traspaso.
- No cambiar el código sellado, las rutas `complete` (salvo borrar la marca), `handleLogoutAction` ni el proxy.
- Avisar a Horacio antes de empezar la etapa 2 (cierre de sesión de la tienda y `start`).

---

## Etapa 1. Contexto de la tienda en el login, el registro y los términos

Estado: hecha (2026-11-28, ff95f500d). Revisión de código 1: LISTO (`reviews/stage-1-code-review-1.md`); tests: `reviews/stage-1-tests-1.md`, 59 en verde; menor 4 corregido; menor 3 resuelto (avatar `md` y título `sm`); prueba manual: login, registro, términos, sin banner, consulta rota, inglés, tienda sin logo y tienda oculta probados el 2026-11-28; quedó el menor 1 (copia de `toCropCoords`) como deuda y el menor 2 (espacio doble en términos) sin mirar.

**Depende de:** nada.

**Objetivo:** que quien llega al login desde una tienda vea su logo y nombre, sin cambiar a dónde vuelve.

**Tareas**
- [x] `features/auth/types/store-session.types.ts`: `StoreLoginContextData` (`name`, `logoUrl`, `logoCrop`) (4.0.3).
- [x] `features/auth/utils/parse-store-session-issue-redirect.ts` (nuevo, puro): `parseStoreSessionIssueRedirect(redirect, options?)` -> `StoreHost | null`; valida también el resto de la consulta con `issueStoreSessionQuerySchema` (4.1 punto 1). Reusa `parseStoreHost`, `STORE_SESSION_ISSUE_ROUTE` y `getStoreSessionAppOrigin`.
- [x] `features/auth/services/get-store-login-context.service.ts` (nuevo): `getStoreLoginContextService(redirect)` -> `StoreLoginContextData | null` con `findStoreBySubdomainData` + `isStorefrontPublic`; atrapa todo error y devuelve `null` (4.1 punto 2).
- [x] `features/auth/components/store-login-context-banner.tsx` (nuevo, servidor): `StoreLoginContextBanner`: `Avatar` + `Text`/`Title` globales, «Iniciás sesión para {store}» (4.1 punto 3).
- [x] `app/[locale]/(public)/login/page.tsx` y `app/[locale]/(public)/signup/page.tsx`: leer el contexto con el `redirect` ya validado y dibujarlo dentro del `AuthCard`, encima del formulario, solo si existe. No cambiar `redirectTo` de los formularios ni de los botones sociales.
- [x] `messages/es.json` y `messages/en.json`: `auth.storeContext.signingInFor`.
- [x] `app/[locale]/(legal)/accept-terms/page.tsx`: el mismo componente arriba del encabezado, **solo si sale sin costo** (P4, T11); si complica, dejarlo y anotarlo en el informe.

**Criterio de terminado:** con una dirección de `issue` válida como `redirect` se ve el logo y el nombre; con un camino, una tienda cerrada u oculta, un `host` raro o sin `redirect`, el login se ve exactamente como hoy; el camino de vuelta no cambió; `bunx tsc --noEmit` sin errores nuevos; `bunx eslint` limpio en los archivos tocados; tests de la etapa en verde.

**Tests de la etapa** (`__tests__/features/auth/store-session/`)
- `parse-store-session-issue-redirect.test.ts`: dirección válida (local y producción); un camino (`/dashboard`); otra tienda por modo ruta; `host` ausente, de otro nivel, `www`, con puerto ajeno; origen distinto al de la raíz; consulta inválida (`sh` roto) -> `null`; `/auth/store-session/complete`; basura.
- `get-store-login-context.service.test.ts`: tienda visible -> `{ name, logoUrl, logoCrop }` y nada más; cerrada, oculta e inexistente -> `null`; la base lanza -> `null`.
- `store-login-context-banner.test.tsx` (con `__tests__/helpers/render-with-intl.tsx`): nombre y logo; sin logo la inicial; un nombre con `<b>` se muestra como texto.
- Siguen pasando: `resolve-auth-redirect.test.ts`, `login-flow.test.ts`.

**Prueba manual** (local; la tienda `test` en `http://test.localhost:3000`, **sin** sesión de la raíz)
1. Abrir la tienda y tocar «Iniciar sesión»: el login muestra el logo y «Iniciás sesión para {nombre}». Lo mismo con «Crear cuenta» en el registro.
2. Iniciar sesión: se vuelve a la tienda con la sesión puesta, como antes.
3. Abrir `http://localhost:3000/es/login` directo, y con `?redirect=/dashboard`: se ve el login de siempre, sin tienda.
4. Desactivar la tienda pública de esa tienda e intentar el paso 1: el login se ve sin tienda.
5. Idioma inglés: el texto sale en inglés.

**Estimación:** 0,5 día.

---

## Etapa 2. La marca de "cerré sesión a propósito"

Estado: hecha (2026-11-28, 805b61f5d). Prueba manual hecha el 2026-11-28 (marca escrita y leída, `choose=1`, cierre local por tienda y por navegador, cierre global desde la raíz; encontró el bug del borrado, ya corregido con `Expires` en el pasado y verificado en los encabezados). Revisión de código 1: LISTO (`reviews/stage-2-code-review-1.md`); menor 1 (atributos repetidos) resuelto con `getStoreSessionLogoutMarkCookieOptions`; menor 2 (marca escrita aunque no hubiera sesión) aceptado, fijado por un test. Tests: `reviews/stage-2-tests-1.md` (653 en verde en `features/auth/store-session/`).

**Depende de:** nada técnico (se puede hacer antes que la 1); se mergea después para revisarlo junto a la 3 si Horacio lo prefiere. **Avisar a Horacio antes** (cierre de sesión de la tienda y `start`).

**Objetivo:** que cerrar sesión en una tienda deje una marca que `start` lee y le pasa a `issue` (`choose=1`), sin que `issue` la use todavía (el comportamiento visible no cambia).

**Tareas**
- [x] Leer en `node_modules/next/dist/docs/` la guía de `cookies` y `headers` para acciones de servidor (T5) antes de escribir.
- [x] `features/auth/constants/store-session.constants.ts`: `STORE_SESSION_LOGOUT_MARK_COOKIE`, `STORE_SESSION_LOGOUT_MARK_TTL_S`, `STORE_SESSION_CHOOSE_PARAM`, `STORE_SESSION_CONTINUE_ROUTE` (4.0.2).
- [x] `features/auth/types/store-session.types.ts`: `clearLogoutMark` en `StoreSessionDecision`; `logoutMark` en `StartStoreSessionInput` (4.0.3).
- [x] `features/auth/utils/store-session-response.ts`: `getStoreSessionLogoutMarkCookieName(origin)`; `applyStoreSessionDecision` borra la marca (`maxAge: 0`) cuando la decisión trae `clearLogoutMark` (4.5).
- [x] `features/auth/utils/store-session-urls.ts`: `buildStoreSessionIssueUrl` acepta `choose?: boolean` y agrega `choose=1` solo si es `true`.
- [x] `features/auth/actions/handle-store-logout.action.ts`: tras un `signOut` sin error, si el host es una tienda (`readStoreSessionRequestBase(await headers(), '')` + `parseStoreHost`), escribe la marca; si falla, lo atrapa y loguea `[store-session] logout mark not set` (4.4).
- [x] `app/auth/store-session/start/route.ts`: leer la marca y pasar `logoutMark` (4.3).
- [x] `features/auth/services/start-store-session.service.ts`: paso 8 con `choose: input.logoutMark` (4.3).
- [x] `features/auth/services/complete-store-session.service.ts`: `clearLogoutMark: true` en el paso 8 con la sesión ya puesta, el 11 y el 14 (4.5). `home(...)` y las demás salidas no.
- [x] Confirmar que `issue` **ignora** `choose` por ahora (`stripUnknown` lo descarta): no se toca `issue` en esta etapa.

**Criterio de terminado:** cerrar sesión en la tienda deja la cookie con el nombre, los atributos y la vida de 4.0.1 (no en modo ruta ni en hosts sin forma de tienda); `start` agrega `choose=1` cuando hay marca; `complete` la borra al entrar bien; el traspaso se comporta igual que hoy (la persona sigue entrando directo, `issue` aún no pregunta); `tsc` y `eslint` limpios; tests en verde.

**Tests de la etapa** (`__tests__/features/auth/store-session/`)
- `logout-scope.test.ts`: se actualiza (mockea `next/headers`); los casos existentes siguen.
- `store-session-routes.test.ts`: `complete` exitoso lleva **dos** `Set-Cookie` (borrado del `state` y de la marca, `Max-Age=0`, mismos atributos), buscados por nombre y no por posición; el caso https deja de leer `setCookies(response)[0]`.
- `logout-mark.test.ts` (nuevo): host de tienda -> cookie con nombre, `HttpOnly`, `SameSite=Lax`, `Path=/`, 7 días y `Secure` en https; en http, nombre sin prefijo y sin `Secure`; host raíz o sin forma de tienda -> sin cookie; `signOut` con error -> sin cookie y mismo error; `cookies()` o `headers()` lanza -> el cierre igual sale bien.
- `store-session-response.test.ts`: `clearLogoutMark` borra con `maxAge: 0` y el nombre del origen; sin el campo, no toca la cookie.
- `store-session-urls.test.ts`: `choose` solo con `true`.
- `start-store-session.service.test.ts`: con `logoutMark` la dirección de `issue` lleva `choose=1`; sin marca, no; con tienda ya logueada o sin secreto, igual que hoy.
- `store-session-routes.test.ts`: `start` lee la cookie por el nombre del origen y se la pasa al servicio.
- `complete-store-session.service.test.ts`: `clearLogoutMark` solo en los tres pasos exitosos; falso en el resto; los `toEqual` exactos de las salidas exitosas se actualizan.
- Siguen pasando: `proxy-matcher.test.ts`, `storefront-logout-menus.test.tsx`, `issue-store-session.service.test.ts`.

**Prueba manual** (local; Chrome; logueado en la raíz y en la tienda `test`)
1. En la tienda, cerrar sesión. En las herramientas del navegador (Aplicación > Cookies de `test.localhost:3000`) ver `lz-store-logout=1` (HttpOnly, SameSite Lax, vence en 7 días).
2. Tocar «Iniciar sesión» en la tienda: se entra directo, como hoy (todavía no pregunta). La cookie `lz-store-logout` desaparece al terminar.
3. En la barra de direcciones, al pasar por `issue`, la dirección lleva `choose=1` (si querés verlo, con el panel de red).
4. Cerrar sesión desde el panel de la raíz: no aparece ninguna cookie `lz-store-logout` en `localhost:3000`.

**Estimación:** 0,5 día.

---

## Etapa 3. Pantalla «Continuar como…» y «Usar otra cuenta»

Estado: hecha (2026-11-28; prueba manual a medias, ver `reviews/stage-3-manual-1.md`; el resto queda pendiente de Arturo) (tests: `reviews/stage-3-tests-1.md`, 770 en verde en `features/auth/store-session/`). Revisión de código 1: CON OBSERVACIONES (`reviews/stage-3-code-review-1.md`): un importante (la pantalla no usa el marco del login que pide la sección 6 de `spec.md`) y cuatro menores. Revisión de código 2: LISTO (`reviews/stage-3-code-review-2.md`): el importante y los menores 2, 3 y 4 corregidos; el 5 (test de guardas) queda para `feature-tester`. Incluye el cambio S3 de `branch-plan.md` (`start` borra la marca en la salida «sin secreto»), revisado y correcto.

**Depende de:** etapas 1 (componente de contexto) y 2 (marca y `choose`).

**Objetivo:** que `issue`, con la marca, pregunte con qué cuenta entrar antes de emitir el código.

**Tareas**
- [x] `features/auth/schemas/store-session.schema.ts`: `choose` opcional (`oneOf(['1'])`) en `issueStoreSessionQuerySchema` (4.2).
- [x] `features/auth/utils/store-session-urls.ts`: `buildStoreSessionContinueUrl({ locale, host, sh, next, page, claimed })` -> `{raíz}/{locale}/store-session/continue?...` (sin `choose`).
- [x] `features/auth/services/issue-store-session.service.ts`: paso 7b (con `choose === '1'`, después de "usuario en base" y "anonimizada" y antes de "términos") -> `{ location: buildStoreSessionContinueUrl(...) }`; confirmar que `thisAddress` no lleva `choose` (4.2, T10).
- [x] `features/auth/actions/handle-switch-account-logout.action.ts` (nuevo) y su export en `features/auth/actions/index.ts`: `handleSwitchAccountLogoutAction()` sin parámetros, `signOut({ scope: 'local' })`, `fireLog`, **sin `revalidatePath`** (4.2).
- [x] `features/auth/types/store-session.types.ts`: `StoreContinueView` (4.2).
- [x] `features/auth/services/get-store-continue-view.service.ts` (nuevo): `getStoreContinueViewService(locale, rawQuery)` -> `{ redirect } | { view }`, nunca lanza, `catch` general a `buildRootHomeUrl(locale)` (4.2).
- [x] `features/auth/components/store-continue-actions.tsx` (nuevo, cliente): aviso (`BaseSurface variant="warning"` + `Text`), `Button variant="outline" isLoading` «Usar otra cuenta» que llama `handleSwitchAccountLogoutAction()` y navega a `loginUrl` (prop del servidor); `toast.error` si falla (4.2).
- [x] `app/[locale]/(public)/store-session/continue/page.tsx` (nuevo, servidor): solo llama a `getStoreContinueViewService` y hace `redirect()` **fuera de todo `try`**; con `view` dibuja tienda y cuenta (`Avatar` con `dbUser.avatarUrl`, `Text`, `Title`, `StoreLoginContextBanner`), `Button asChild` con `<a>` «Continuar como {usuario}» a `issue` sin `choose`, `StoreContinueActions` y «Cancelar y volver a la tienda» (`Button asChild variant="link"` con `<a>`). `generateMetadata` con `auth.storeContinue.pageTitle`, `robots: noindex` y `referrer: no-referrer` (4.2).
- [x] `messages/es.json` y `messages/en.json`: `auth.storeContinue.*` (7 claves, con `pageTitle`, español e inglés, sección 6 de `spec.md`).
- [ ] (le toca a `feature-tester`; la revisión 1 la desmarcó porque el archivo no existe todavía; `proxy.ts` y las guardas se verificaron a mano y dan `false`) Fijar con un test (`route-guards-store-continue.test.ts`) que `isProtectedRoute('/store-session/continue')` e `isAuthRoute('/store-session/continue')` dan `false`; no se toca `proxy.ts`.

**Criterio de terminado:** con la marca y la raíz logueada, «Iniciar sesión» en la tienda abre la pantalla (tienda + cuenta) y **no** se emite ningún código hasta tocar «Continuar como»; «Usar otra cuenta» cierra la sesión de la raíz y deja en el login con el contexto de la tienda y la vuelta intacta; sin marca el traspaso entra directo como hoy; el login recién hecho no vuelve a preguntar; `tsc` y `eslint` limpios; tests en verde.

**Tests de la etapa** (`__tests__/features/auth/store-session/` y `__tests__/features/auth/`)
- `issue-store-session.service.test.ts`: `choose=1` con sesión -> pantalla, sin `generateLink`, sin límite, sin sellar; sin sesión con `choose=1` -> login con `redirect` sin `choose`; `choose=1` con términos viejos -> pantalla primero; anonimizada o sin fila con `choose=1` -> `failed`; sin `choose` -> igual que hoy; `choose=2` -> portada de la raíz.
- `store-session-schema.test.ts`: `choose` acepta `1`, rechaza `0`, `2` y vacío.
- `store-session-urls.test.ts`: `buildStoreSessionContinueUrl` (con y sin `claimed`; sin `choose`).
- `get-store-continue-view.service.test.ts`: sin sesión -> `issue` sin `choose`; tienda cerrada, oculta o inexistente, host malo, esquema inválido, sin fila y cuenta anonimizada -> portada de la raíz; excepción (base, `getUser`) -> portada y no lanza; con sesión -> `view` con `continueUrl` a la raíz y sin `choose`, `loginUrl` sin `choose`, `backToStoreUrl` de la tienda.
- `store-continue-page.test.tsx` (con `render-with-intl`): solo lo que se dibuja (tienda, cuenta, los dos botones, aviso); con `redirect` llama a `redirect()` de Next.
- `handle-switch-account-logout.test.ts`: `signOut({ scope: 'local' })` sin otro argumento, sin `revalidatePath` (detalle, no garantía), `fireLog` `USER_LOGOUT`, error -> mensaje genérico; `handleLogoutAction` sigue con `signOut()` sin opciones.
- `route-guards-store-continue.test.ts`: `isProtectedRoute` e `isAuthRoute` dan `false` para `/store-session/continue`.
- `store-continue-actions.test.tsx`: cierre OK -> `window.location.replace(loginUrl)`; error -> `toast.error` y no navega; el botón queda en carga.
- Siguen pasando: `login-flow.test.ts`, `proxy-matcher.test.ts`, `complete-store-session.service.test.ts`.

**Prueba manual** (local; la tienda `test`; dos cuentas, A y B)
1. Logueada la cuenta A en la raíz, tocar «Iniciar sesión» en la tienda: entra directo (sin marca).
2. Cerrar sesión en la tienda. Tocar «Iniciar sesión» otra vez: aparece la pantalla con el logo y el nombre de la tienda y la cuenta A. No se entra solo.
3. Tocar «Continuar como A»: se vuelve a la tienda con la sesión de A, y la marca se borra (siguiente «Iniciar sesión» sin sesión de la tienda, entra directo).
4. Repetir 2 y tocar «Usar otra cuenta»: se ve el aviso («en este navegador»); al confirmar se cierra la sesión de la raíz **solo en este navegador** (el panel abierto en otro navegador o dispositivo sigue abierto) y se termina en el login con el logo de la tienda, sin pantalla de error y sin volver a «Continuar como» (puede haber una redirección extra por `issue`, es normal; «Atrás» no vuelve a la pantalla). Iniciar sesión con B: se vuelve a la tienda con la sesión de B, sin la pantalla otra vez.
5. Con la marca puesta y la raíz sin sesión: «Iniciar sesión» lleva al login y, después de entrar, directo a la tienda (sin pantalla).
6. Tocar «Cancelar y volver a la tienda»: vuelve a la tienda sin sesión y sin cerrar nada.
7. Abrir a mano `http://localhost:3000/es/store-session/continue` sin parámetros: lleva a la portada, sin error.
8. Idioma inglés en las dos pantallas. Probar en celular (ancho chico): los botones no se cortan.

**Estimación:** 1,25 días (suma la acción local y el servicio de la vista).

---

## Estimación total

| Etapa | Estimación |
|---|---|
| 1. Contexto en login, registro y términos | 0,5 día |
| 2. Marca de cierre a propósito | 0,5 día |
| 3. Pantalla «Continuar como…» | 1,25 días |
| **Total** | **2,25 días** |

Supuestos: un desarrollador con el traspaso ya conocido; la revisión de Horacio y las pruebas manuales no entran en los 2 días (el cuello de botella de la hoja de ruta es revisar, no escribir); ~4 días productivos por semana; sin sorpresas con `cookies()` en acciones de Next 16. **Para la beta (~30/11)** el mínimo útil es la etapa 1 (sola, sin riesgo de autenticación); las etapas 2 y 3 van juntas y esperan a Horacio.
