# Cache Components y Partial Prefetching: plan técnico

Skill del trabajo: `next-cache-components-adoption` (estrategia por PRs con opt-out inicial, "incremental").
Referencia para la parte de precarga: `next-partial-prefetching-adoption`.
Requisitos y mapa de bloqueos: `planning/requirements.md` (dimensionado del 2026-11-17).
Vuelta 3 del plan: resuelve `reviews/plan-review-2.md` (sección 14; la vuelta 2 resolvió `plan-review-1.md`).

Next 16.4.6, next-intl 4.6.1. Doc instalada consultada (`node_modules/next/dist/docs/01-app/`):
- `02-guides/`: `migrating-to-cache-components`, `adopting-partial-prefetching`, `internationalization`, `streaming`,
  `preserving-ui-state`;
- `03-api-reference/01-directives/use-cache.md`;
- `03-api-reference/03-file-conventions/`: `02-route-segment-config/{instant,prefetch}.md`, `not-found.md`
  (`global-not-found`);
- `03-api-reference/04-functions/`: `{next-root-params,connection,revalidatePath,revalidateTag,updateTag,cacheLife,use-router}.md`;
- `03-api-reference/05-config/01-next-config-js/{cacheComponents,partialPrefetching}.md`;
- `04-glossary.md` ("Client cache").

---

## 1. Objetivo y alcance

**Objetivo.** Prender `cacheComponents` y `partialPrefetching` sin que `dev` deje de andar en ningún momento, y
después adoptar Cache Components feature por feature: cada ruta pasa de "bloquea" (`ƒ` con `instant = false`) a
un esqueleto estático (`◐`) con lo que depende de la sesión o de la URL en `<Suspense>`, y con caché solo donde el
dato es público o la clave lo separa por tienda/usuario/idioma.

**Lo que sí cambia con el PR 1** (no es "nada visible", ver sección 6): las rutas visitadas quedan ocultas con
`<Activity>` y conservan su estado al volver, y cerrar sesión, el cierre por cuenta borrada y el login con contraseña
pasan a recargar la página completa.

**Decisiones del usuario que este plan aplica** (sección 6 de los requisitos):

| ❓ | Decisión ✅ | Dónde se aplica |
|---|---|---|
| 1 | Opt-out primero (codemod) y un PR por feature. 13 PRs, una rama por PR, cada una cortada de `dev` después de mergear la anterior. El PR 1 lleva el spec y el plan | `tasks.md`: una etapa = un PR |
| 2 | En el PR 1 solo se quitan las 3 `revalidate = 600` de la tienda pública; queda dinámica con `instant = false`. Su adopción real va en el PR 13 con OK explícito | Etapa 1 y etapa 13 |
| 3 | Se quita `dynamic = 'force-dynamic'` de `email-confirmed` y `EmailConfirmedHandler` va en `<Suspense>` | Etapa 1 |
| 4 | El layout raíz pasa a `app/[locale]/layout.tsx`; el idioma se lee con `next/root-params` en `i18n/request.ts`, con respaldo para acciones y route handlers | Etapa 2 |
| 5 | `partialPrefetching: true` desde el PR 1 (en contra de la recomendación) | Etapa 1 (sección 5) |
| 6 | El orden es el de la tabla de ❓1 | Orden de etapas |
| 7 | Área privada: esqueleto estático feature por feature | Etapas 4 a 12 |
| 8 | En el PR 1, cerrar sesión hace recarga completa (`window.location.assign`) en `user-avatar-menu.tsx` y en `storefront-account-menu.tsx` (en la tienda pública, solo ese botón) | Etapa 1 (sección 6) |
| 9 | La misma recarga completa en `storefront-mobile-menu.tsx` (el mismo botón de la tienda, en celular; conserva `useTransition`), `AccountRemovedHandler.tsx` y `danger-zone-container.tsx` (destino con idioma vía `getPathname` + `?message=account_deleted`). Los dos últimos son zona de Arturo: se le avisa | Etapa 1 (sección 6.2) |
| 10 | El login con contraseña exitoso hace recarga completa, **sin tocar `Form.tsx`**: `LoginForm` deja de pasar `successRedirect` y navega desde `onSuccess` con `window.location.assign`; el destino del reclamo de pedidos lo devuelve `handle-login.action.ts` (sin `redirect()`) y `LoginForm` lo guarda en un `useRef`. Zona de Arturo: se le avisa. La `key` por usuario de la etapa 4 pasa a refuerzo opcional | Etapa 1 (sección 6.2) |

**Alcance.** Las 81 páginas, los 10 layouts, `app/not-found.tsx` y `app/page.tsx` de `app/`. Los 21 route
handlers quedan fuera (ninguno bloquea; ver sección 12).

**Nivel de detalle.** Las etapas 1 (Base) y 2 (Idioma) están detalladas hasta archivo y tarea. Las etapas 3 a 13
están a nivel de alcance, rutas, patrón previsto y riesgos; se detallan (con una vuelta corta de plan) al llegar a
cada una, porque dependen de lo que dejen las anteriores (por ejemplo, el esqueleto de `PrivateShell` define qué
pueden mostrar las páginas privadas).

---

## 2. Cómo se trabaja cada etapa (flujo de la skill)

1. Rama `feature/cache-components-<n>-<slug>` cortada de `dev` después de mergear la anterior.
2. **Arriba hacia abajo**: primero el layout más alto de la feature, después sus páginas. Sacar un
   `instant = false` de una hoja no sirve si un ancestro todavía lo tiene (gana el más alto).
3. Por ruta: sacar el opt-out → recargar en `dev` → si el overlay muestra error, abrir el link
   `https://nextjs.org/docs/messages/<slug>` del error y aplicar esa receta → verificar en el navegador
   (esqueleto primero, después el contenido del `<Suspense>`) → revisar las rutas hermanas si se tocó código
   compartido.
4. Un `instant = false` que se deja a propósito pierde el `// TODO: Cache Components adoption` y lleva un comentario
   con el motivo (ver `references/per-page-decisions.md` de la skill). Los `await connection()` agregados para
   destrabar el build (etapa 1) se revisan en la etapa de su feature.
5. No se comenta cada `<Suspense>` ni cada `"use cache"`: solo el "por qué" cuando no se ve en el código.
6. **Activity** (sección 6.3): en cada ruta que se toca, revisar menús desplegables, popovers, diálogos y mensajes
   de formularios al salir y volver.
7. Cierre de etapa: build en verde (sección 9.1), dev sin errores en las rutas de la etapa, verificación en el
   navegador de carga inicial **y** navegación del cliente, `grep -rn "TODO: Cache Components adoption"` sin
   resultados en los archivos de la feature (salvo lo que se deja documentado).

---

## 3. Mapa de rutas y patrón por etapa

Leyenda de patrones:
- **OPT** = `export const instant = false` del codemod (con su `// TODO: Cache Components adoption`).
- **SUS** = la lectura dinámica (`cookies`, `headers`, `params`, `searchParams`, sesión, Prisma sin caché) baja a
  un hijo dentro de `<Suspense>`; `params`/`searchParams` se pasan como promesa y se esperan en el hijo.
- **UC** = `"use cache"` con su clave (argumentos) + `cacheLife` + `cacheTag`, siempre en la tabla de la sección 4.
- **CONN** = `await connection()` antes de una lectura que no puede ir al esqueleto (destrabe de sync-IO).
- **BLOCK** = `instant = false` que queda a propósito, con motivo escrito.

### Etapa 1. Base (PR 1)

| Ruta / archivo | Patrón | Motivo |
|---|---|---|
| Las 91 `page`/`layout` de servidor de `app/` | OPT (codemod) | Todo bloquea hoy (81/81). Opt-out en cada segmento para poder sacarlos de a uno |
| `app/layout.tsx` (raíz) | OPT (codemod) | Cubre también `/_not-found` (ruta sintética, no tiene archivo propio) |
| `/[locale]/auth/email-confirmed` | quitar `dynamic = 'force-dynamic'` + SUS alrededor de `EmailConfirmedHandler` + OPT | ❓3. `useSearchParams()` fuera de `Suspense` |
| `/[locale]/s/[subdomain]`, `/products`, `/products/[slug]` | quitar `revalidate = 600` + OPT | ❓2a. Sin esto no compila nada |
| Pie público (`IndustrialLandingFooter`) en 13 rutas de `PublicShell`, en `/u/[username]` y en el 404 | UC del año (sin clave, `cacheLife('hours')`) pasado como prop desde el servidor. **La directiva entra en el mismo cambio que el flag** (sección 10.1) | `new Date()` en render es sync-IO: `instant = false` no lo apaga |
| `/terms-and-conditions`, `/privacy-policy`, `/cookies`, `/accept-terms` | CONN arriba de la página (con TODO) + OPT | El build reportó `new Date()` (camino de error de Prisma sin base). Se reemplaza por UC en la etapa 3 (solo las 3 públicas) |
| Menú de usuario del panel (`user-avatar-menu.tsx`), menú de cuenta y menú móvil de la tienda (`storefront-account-menu.tsx`, `storefront-mobile-menu.tsx`), `AccountRemovedHandler.tsx`, `danger-zone-container.tsx` | cerrar sesión con recarga completa | ❓8 y ❓9: `<Activity>` conserva estado entre cuentas (sección 6) |
| `LoginForm.tsx` y `handle-login.action.ts` | login con recarga completa (sin tocar `Form.tsx`) | ❓10 (sección 6.2) |

### Etapa 2. Idioma (PR 2)

| Ruta / archivo | Patrón | Motivo |
|---|---|---|
| `app/layout.tsx` → `app/[locale]/layout.tsx` (nuevo layout raíz) | `<html lang>` con `await locale()` de `next/root-params` en el cuerpo del layout; sin `headers()` ni `await params` en el cuerpo. Se le saca el OPT | Capa 1: 81 rutas |
| `i18n/request.ts` | idioma con `next/root-params`, respaldo a `requestLocale` | Capas 2 y 2b: 76 rutas + 193 `getTranslations` |
| `LocaleProviders` | recibe `locale` explícito | Capa 2 |
| `app/not-found.tsx` | se reparte en `app/[locale]/[...rest]/` (404 con sesión) y `app/global-not-found.tsx` (URLs sin idioma) | Sin layout raíz en `app/` no puede existir `app/not-found.tsx` |
| `app/page.tsx` | se borra (hoy ya es inalcanzable: el proxy redirige `/` antes) | Una página sin layout raíz no compila |
| Resto de las rutas | siguen con OPT | — |

### Etapas 3 a 13 (alcance; se detallan al llegar)

| Etapa | Rutas | Patrón previsto |
|---|---|---|
| 3. Públicas | `(public)/layout` + 17 páginas (landing, about, team, legales, login, signup ×2, reset ×3, invite, deletion-status, account-removed, email-confirmed); `u/layout` + `/u/[username]` | Esqueleto completo en landing/about/team/legales (sin sesión). Legales: CONN → UC de `legalContent` por tipo. `login`/`signup`/`deletion-status`: `searchParams` a un hijo SUS. `invite/[token]`: `params` a SUS. `u/layout`: sesión (cabecera) en SUS. Header público (`usePathname`) en SUS si aparece `blocking-prerender-client-hook` |
| 4. Shell privado | `(private)/layout` + `PrivateShell`, `/notifications`, `/reply`, `(private)/legal`, `(legal)/layout` + `/accept-terms` | Header/nav en el esqueleto; sesión y **todas las compuertas** (`redirect`) en un componente dentro de SUS que corre en cada request. `x-pathname` sale de `headers()` dentro del SUS. Nada de la sesión se cachea. Evaluar el reinicio de estado por usuario (sección 6.2, punto 3) |
| 5. Layout de tienda | `stores/[subdomain]/layout` + `docs`, `guide`, `support`, `history` | Marco de la tienda en el esqueleto; `getStoreLayoutDataAction` (permisos, notificaciones por usuario) en SUS; cookie del sidebar en SUS o con valor por defecto en el esqueleto. `generateMetadata` con `requireAuth`: revisar el error `blocking-prerender-metadata-runtime` |
| 6. Dashboard y `/stores` | `/dashboard`, `/stores`, `stores/[subdomain]` (inicio de tienda) | SUS por bloque de datos |
| 7. Perfil | `profile/layout` + 13 páginas | SUS; las que leen `searchParams` (historial de facturación, mis pedidos) con promesa al hijo |
| 8. Productos | 7 páginas de `products/**` | SUS; `params` de producto/variante al hijo. Candidatos a UC solo con tienda en la clave y permiso afuera |
| 9. Órdenes y analytics | `orders/(list)`, `orders/[orderId]`, `analytics`, `analytics/balance`; `(print)/layout` + impresiones de órdenes (2) | SUS. Órdenes y montos: **sin caché**. Impresiones: probablemente BLOCK documentado (sin esqueleto útil) |
| 10. Operaciones | 8 páginas de `operations/**` (incluye caja y turnos) + impresión de turno | SUS. Caja, turnos y montos: **sin caché**. Impresión de turno: probablemente BLOCK |
| 11. Configuración de tienda | 8 páginas de `settings/**` | SUS por formulario |
| 12. POS | `/new-sale` | SUS; sin caché de datos de venta. Último por riesgo. Revisar qué estado del POS conviene conservar o reiniciar con Activity (sección 6.3) |
| 13. Tienda pública | `s/[subdomain]/layout` + 8 páginas | Solo con OK explícito (❓2). UC por subdominio que reemplaza el respaldo ISR de M28; `revalidatePath` de la tienda → etiquetas. Checkout, órdenes, perfil y descargas del comprador: SUS sin caché. 404 propio de la tienda (sección 10.2) |

Nota de agrupación: `(legal)/accept-terms` y `(private)/legal` van a la etapa 4 y no a la 3 porque dependen de la
sesión con el mismo patrón que `PrivateShell`. Las legales públicas (términos, privacidad, cookies) sí van a la 3.

---

## 4. Tabla de caché

Solo lo que este plan cachea. Las filas de etapas 3 a 13 son **candidatas**: se confirman (o se descartan) al
detallar la etapa, repitiendo el `grep` de escrituras.

| dato | función | clave (argumentos) | `cacheLife` | etiqueta | mutaciones que la invalidan (archivo) | etapa |
|---|---|---|---|---|---|---|
| Año del copyright del pie | `getCopyrightYear()` (nuevo, `features/layout/utils/get-copyright-year.ts`) | ninguna (no depende de tienda, usuario ni idioma) | `'hours'` (stale 5 min, revalidate 1 h, expire 1 día): el 1 de enero el año viejo dura como mucho ~1 h con visitas, o hasta el primer request después de 1 día sin visitas | ninguna | ninguna: cambia solo con el calendario; `cacheLife` lo renueva | 1 |
| Documento legal publicado: **solo** términos, privacidad y cookies (páginas públicas) | nueva función de lectura **solo para render**, p. ej. `getPublishedLegalContentData(docType)` | `docType` | `'days'` o `'max'` (a decidir en la etapa 3) | `legal-content:<docType>` | `features/legal/actions/publish-legal-content.action.ts` (única escritura: `publishLegalContentService` → `update-legal-content.data.ts`, `prisma.legalContent.upsert`). Verificado: no hay otra escritura de `legalContent` en `features/`, `app/`, `lib/`, `scripts/` ni `prisma/` (fuera de la migración que crea la tabla). Invalida con `updateTag` (es una server action) **y mantiene** su `revalidatePath('/', 'layout')` actual | 3 (candidata) |
| Datos públicos de la tienda por subdominio | `getStorePublicData` (`features/stores/data/get-store-public-data.data.ts`) u otra de solo lectura pública | `subdomain` (+ `locale` si devuelve texto traducido) | `'minutes'` (equivale al respaldo de 10 min de M28) | `storefront:<subdomain>` | Hoy invalidan por `revalidatePath` vía `revalidateStorefront` / `revalidateCampaignStorefronts`: `features/products/actions/{create,update,delete,delete-product-by-subdomain,duplicate,bulk-update-products,update-variant,delete-variant}-*.action.ts`, `features/product-import/actions/finish-product-import.action.ts`, `features/sale-events/actions/{create,update,pause,resume,archive}-sale-event.action.ts`, `features/stores/actions/{activate-store-theme,delete-store}.action.ts`, `app/api/storefront/revalidate-campaigns/route.ts`, `app/api/stores/close-abandoned/route.ts`. **A relevar en la etapa 13**: acciones de ajustes de la tienda (general, apariencia, pagos) que hoy no llaman a `revalidateStorefront` porque la tienda es dinámica | 13 (candidata, solo con OK) |
| Perfil público `/u/[username]` (sin la cabecera de sesión) | a definir | `username` | a definir | `user-profile:<username>` | **A relevar en la etapa 3**: acciones del perfil (datos, avatar, privacidad, seguir/dejar de seguir) | 3 (candidata) |

**Lectores de `legalContent` que siguen sin caché** (usan `getLegalContentService` → `getLegalContentData`):
- `publish-legal-content.service.ts:18`: calcula la versión nueva al publicar;
- `private-shell.tsx:21`: la compuerta de términos;
- `accept-terms.action.ts:7`: guarda la versión aceptada (con una versión cacheada podría registrar una aceptación
  vieja);
- `(private)/legal/page.tsx:12`: el editor, que después de publicar tiene que mostrar lo nuevo;
- `invite/[token]/page.tsx:19` y `(legal)/accept-terms/page.tsx:12`.

**Trampa detectada en la etapa 3:** si se cachea `getLegalContentData`, la publicación calcularía la versión con un
valor viejo y la compuerta dejaría pasar sin aceptar. Por eso la lectura cacheada es una función **nueva**, usada
solo por las 3 páginas públicas; todo lo de la lista anterior sigue sin caché.

**Lo que no se cachea en ninguna etapa** (sección 3, punto 2 del estándar): sesión, compuertas y permisos de
`PrivateShell`; `getStoreLayoutDataAction` (permisos del empleado + notificaciones por usuario); órdenes, caja,
turnos, arqueos, montos, impresiones; datos del comprador (`my-orders`, `orders/[orderId]`, `checkout`,
`descargas/[token]`, `profile` de la tienda); el número de versión de términos y todos los lectores de la lista
anterior.

---

## 5. Partial Prefetching desde el PR 1 (❓5)

### 5.1 Auditoría de precargas (paso 1 de `next-partial-prefetching-adoption`)

Relevado el 2026-11-17 sobre `features/`, `app/`, `lib/`, `i18n/`, `components/`, `stories/` y `scripts/`, y
confirmado por la revisión 1:
- `<Link prefetch>` / `prefetch={true}` / `prefetch={false}`: **0**. Hay 22 archivos con `next/link` y 110 con el
  `Link` de `@/i18n/navigation`; ninguno pasa `prefetch` ni lo reenvía por props (no hay `LinkProps` reexportado;
  `ComponentProps<typeof Link>` solo se usa para tipar `href`).
- `router.prefetch()`: **0** en código de la app (solo en mocks de `__tests__/`).
- Lo único con `prefetch` está en `backup/features/header/**`, que no es parte de la app.

**Conclusión:** no hay ninguna precarga completa heredada que preservar. Según la skill, sin `prefetch={true}`
efectivo se saltea el conjunto de tests `instant()` de línea base (pasos 2 y 3) y se pasa directo a prender el flag
(paso 4). Tampoco hay `export const prefetch = 'partial'` que limpiar con `remove-partial-prefetch`.

### 5.2 Qué cambia al prenderlo

- Hoy todos los links usan el default: en rutas dinámicas, Next precarga hasta el `loading.tsx` más cercano.
- Con el flag, cada link precarga el **App Shell** de la ruta, uno por ruta y compartido por todos los links a esa
  ruta. Las rutas que leen `cookies()`/`headers()` generan un App Shell con datos de sesión que Next cachea **por
  sesión** en el cliente (precarga en runtime, con costo de servidor).
- Mientras todo esté en `instant = false`, el App Shell de casi todas las rutas va a ser chico. Lo que hay que
  vigilar: que el esqueleto de cada `loading.tsx` siga apareciendo al instante al hacer clic, como hoy.

### 5.3 Qué se verifica en cada etapa

- Carga inicial **y** navegación del cliente entre rutas de la etapa (y hacia ellas desde el menú).
- En dev, el Navigation Inspector de las DevTools de Next ("Pause on navigations") congela la UI precargada de la
  ruta destino: se usa para ver la estructura de lo que llega instantáneo.
- Insights de precarga en el log de dev y en la pestaña Insights del overlay: `instant-shell-url-data`
  (`params`/`searchParams` leídos fuera de `<Suspense>`) se resuelve con el mismo patrón SUS.
- **Limitación:** Next no precarga en desarrollo (`instant.md`). En dev solo se prueba que nada se rompe, no que la
  navegación siga siendo instantánea. Por eso la etapa 1 tiene una comparación de producción propia (5.4), y las
  etapas que cambian lo que se precarga la repiten si la etapa lo indica al detallarse.
- Los `TODO(per-link-prefetch)` y la optimización por link (paso 7 de la skill) quedan fuera de este trabajo.

### 5.4 Comparación de producción del PR 1 (`partialPrefetching` true vs false)

El flag llega a `dev` y a producción con el PR 1, así que se confirma antes de abrir el PR (paso 6 de la skill de
Partial Prefetching: "Confirm on the production run"; sección 4 del estándar para builds de producción).

**Quién y cuándo:** `next-verifier`, después de verificar la etapa en `dev` y antes del PR.

**Preparación:**
- Dos `git worktree` en el scratchpad desde `HEAD` de la rama de la etapa: `wt-pp-off` y `wt-pp-on`.
  - Si la etapa ya está commiteada, alcanza con el worktree.
  - Si no, se copian a cada worktree **solo** los archivos de la etapa (`tasks.md`, etapa 1, "Archivos", más los que
    tocó el codemod según `git diff --name-only HEAD -- app`). Nunca archivos de otras sesiones.
- En `wt-pp-off`, `next.config.ts` con `partialPrefetching: false`. Es la única diferencia entre los dos.
- El usuario copia los `.env*` a los dos worktrees (un hook bloquea a los agentes). Hasta entonces: `BLOQUEADO`.
- En cada uno: `bun install --frozen-lockfile`, `bunx prisma generate`, `bunx next build` y
  `bunx next start -p 3101` (off) / `-p 3102` (on).
  - El build y la navegación usan la base real **solo para leer**: no se crea, edita ni borra nada.
- Sesión: la de `agent-browser` del estándar. Las cookies de `localhost` no dependen del puerto, así que la sesión de
  `localhost:3000` vale en 3101 y 3102. Si cae en `/login`, `BLOQUEADO` (nunca escribir credenciales).
- Red lenta (Slow 4G) en el navegador para que la diferencia se vea.

**Recorrido (igual en 3101 y en 3102):**
1. `/es` → `/es/login` (públicas, sin sesión, en una sesión aparte de `agent-browser` sin cookies).
2. Con sesión: `/es/dashboard` → `/es/stores` → `/es/stores/optimization-store` → productos → un producto → órdenes
   → una orden → `/es/new-sale`.

**Qué se anota por cada clic** (tabla en `reviews/stage-1-verify-<n>.md`):
- precargas antes del clic: cantidad y tamaño de las respuestas `_rsc` de precarga (lista de red);
- qué aparece al hacer clic: el `loading.tsx` o el contenido al instante, o una espera en blanco;
- recargas completas o errores de consola.

**Criterio:**
- Ninguna navegación que en 3101 muestra el `loading.tsx` (o el contenido) al instante espera al servidor en 3102.
- En 3102, `/es` muestra el año en el pie y el log de `next start` no tiene `next-request-in-use-cache` (verifica el
  único `"use cache"` del PR con `next start`, sección 7, punto 1).
- Si hay regresión: se para y se le lleva al usuario la mitigación del riesgo 2 (PR 1 con `partialPrefetching: false`).
  No se cambia sin su OK, porque ❓5 es decisión suya.

**Al terminar:** apagar los dos `next start`, `git worktree remove --force` de los dos y borrar las carpetas
(prefijo `\\?\` si las rutas son largas).

---

## 6. Activity: estado conservado entre rutas y entre cuentas

### 6.1 Qué cambia

Con `cacheComponents: true`, Next deja de desmontar la ruta anterior al navegar en el cliente: la oculta con
`<Activity mode="hidden">` y conserva **hasta 3 rutas** con su estado de React y del DOM (`cacheComponents.md`,
"Navigation with Activity"; `preserving-ui-state.md`). Al volver, se ve como se dejó. Las rutas más viejas se
descartan y se renderizan de cero. Al ocultarse, los efectos de la ruta corren su limpieza (polling, suscripciones)
y vuelven a correr al mostrarse.

Consecuencias visibles desde el PR 1:
- menús desplegables, popovers y hojas que estaban abiertos al salir pueden seguir abiertos al volver;
- borradores de formularios, buscadores y filtros conservan lo escrito;
- mensajes de `useActionState` o de error quedan visibles al volver;
- un diálogo que quedó abierto no vuelve a correr su efecto de inicio (por ejemplo, el foco) al reabrirse.

### 6.2 Estado y autenticación (seguridad)

`preserving-ui-state.md`, "State and authentication": el estado local **sobrevive a un cambio de usuario** si la
navegación es del cliente. Esto incluye los layouts que se ocultan: si se pasa del grupo `(private)` a `(public)`
navegando en el cliente, el `PrivateShell` de la cuenta A (con el panel del asistente, el tour y las ventas a medio
hacer de las rutas conservadas) puede quedar oculto y reaparecerle a B en la misma pestaña. En un equipo compartido
(caja, POS con empleados que se turnan) eso muestra datos de una cuenta en otra.

**Regla para todos los cambios de esta sección:** la navegación con `window.location.assign` es la receta de
`preserving-ui-state.md` ("State and authentication") para que la pestaña arranque de cero. El destino tiene que
ser la misma URL que arma hoy cada componente. Donde hoy la arma `useRouter` de `@/i18n/navigation` (que agrega el
idioma, `localePrefix: 'always'` en `i18n/routing.ts:26`), se arma con `getPathname({ href, locale })` del mismo
módulo (`i18n/navigation.ts:7`). Si se mandara la ruta sin idioma, el proxy redirigiría según la cookie de idioma:
una vuelta de más, y el idioma podría cambiar.

**Cierre de sesión (decisiones ❓8 y ❓9, PR 1).**
- `features/layout/components/user-avatar-menu.tsx:68-73`: después de `await handleLogoutAction()`,
  `window.location.assign(LAYOUT_HOME_ROUTE)` en lugar de `router.push(LAYOUT_HOME_ROUTE)`. El destino es el mismo
  (`/`): el proxy lo lleva al idioma de la cookie, como hoy. Si `useRouter` queda sin uso, se quita el import.
- `features/storefront/components/storefront-account-menu.tsx:40-46`: `` window.location.assign(`/s/${subdomain}`) ``
  en lugar de `router.push(...)` + `router.refresh()` (la recarga ya trae todo fresco).
- `features/storefront/components/storefront-mobile-menu.tsx:39-44` (❓9, el mismo botón en celular): igual que el
  menú de cuenta, `` window.location.assign(`/s/${subdomain}`) `` sin `router.push` ni `router.refresh`. **Se conserva
  `useTransition`**: `isPending` deshabilita el botón, y así sigue deshabilitado hasta que arranca la recarga. Se
  quita `useRouter` (de `next/navigation`) si queda sin uso. Con el menú de cuenta, es lo único que se toca de la
  tienda pública.
- `features/auth/components/AccountRemovedHandler.tsx:41` (❓9): en lugar de
  `router.replace('/login?message=account_deleted')`, `window.location.assign` a
  `` `${getPathname({ href: '/login', locale })}?message=account_deleted` ``, con `locale` de `useLocale()`
  (`next-intl`). Se quita `useRouter` si queda sin uso. Siguen igual el `supabase.auth.signOut()`, el
  `localStorage.clear()` y el `sessionStorage.clear()` previos.
- `features/profile/components/danger-zone-container.tsx:68` (❓9): dentro del mismo `setTimeout` de
  `REDIRECT_DELAY_MS`, `window.location.assign` a la misma URL que el anterior, en lugar de `router.push(...)`. Se
  saca `router` de las dependencias del `useCallback`, y el `useRouter`, si quedan sin uso. `useDeletionPoll` no
  cambia: llama a este mismo `handleAnonymized`.
- El comportamiento ante un error de `handleLogoutAction` no cambia (hoy navega igual): fuera de alcance.
- `features/dashboard/components/logout-button.tsx` no se toca: nadie lo renderiza y no navega.

**Inicio de sesión con contraseña (decisión ❓10, PR 1).** Hoy navega en el cliente por dos caminos:
`Form.tsx:147` (`router.push(successRedirect)`) y `handle-login.action.ts:138-140` (`redirect()` de server action
cuando el comprador tiene pedidos para reclamar). El cambio vive **solo en `LoginForm` y en la acción**:
- **`Form.tsx` no se toca** (lo usan 20 formularios; 5 pasan `successRedirect`), ni los otros 19 formularios.
- `features/auth/actions/handle-login.action.ts`:
  - deja de llamar a `redirect(claimRedirect)` (`:136-140`). El destino del reclamo se devuelve en el payload de
    `formatSuccess`, junto a `user` y `session`, como `claimRedirect: string | null`;
  - el tipo del payload va en `features/auth/types/` (por ejemplo `LoginActionPayload`);
  - se quitan el `import { redirect }` y los comentarios que explican el `redirect()` fuera de `actionWrapper`;
  - `claimRedirect` ya trae el idioma (`/${locale}/profile/my-orders/claim…`): se usa tal cual, sin `getPathname`;
  - `revalidatePath(AUTH_DASHBOARD_ROUTE)` queda igual (inofensivo con la recarga).
- `features/auth/components/LoginForm.tsx`:
  - deja de pasarle `successRedirect` a `<Form>` y pasa siempre `onSuccess`;
  - `handleLogin` (`:84-97`), que sí recibe `result`, guarda `result.payload?.claimRedirect` en un `useRef` (lo
    limpia al empezar cada intento), porque el `onSuccess` de `Form` no recibe la respuesta (`Form.tsx:148`);
  - `onSuccess` resuelve el destino en este orden y siempre navega con `window.location.assign`:
    1. el `claimRedirect` guardado en el `useRef`, si hay;
    2. si `redirectTarget.kind === 'url'`, `redirectTarget.value` (como hoy, `LoginForm.tsx:66`);
    3. si no, `getPathname({ href: redirectTarget?.value ?? '/dashboard', locale })`: la misma URL con idioma que
       arma hoy `router.push` de `@/i18n/navigation`. `locale` es el que `LoginForm` ya calcula y le pasa a la
       acción (`:58`).
  - Cambio visible menor: en el camino del reclamo, hoy el `redirect()` corta la respuesta; ahora aparece el toast de
    login exitoso un instante antes de la recarga, como en el camino normal.
- **No cambian** Google y Facebook (`GoogleAuthButton.tsx:81`, `FacebookAuthButton.tsx:84`): `window.location.href`
  → `app/auth/callback` (route handler) ya son navegaciones completas, y el reclamo de pedidos por esa vía lo resuelve
  el callback.

El `cookies().set` de Supabase en la acción de login vacía el caché de cliente de Next (payloads RSC,
`04-glossary.md`), pero **no** el estado de React de las rutas ocultas: por eso la recarga.

**Caminos de sesión que no se tocan, y por qué** (relevados en `plan-review-2.md`, 2.3; el revisor de código no
los vuelve a levantar):
- `PasswordResetHandler` (`setSession`, `:91`) y `EmailConfirmedHandler`: la pestaña llega desde el link del mail
  como carga de documento; no hay estado previo que conservar.
- La sesión inmediata de `handle-signup.action.ts:101` (`router.push('/signup/confirmation')`): solo existe si
  Supabase no pide confirmación de mail, que es una configuración anómala del proyecto.
- Cambio de contraseña, cambio de mail, reautenticación del borrado, `handle-setup-password` y aceptar invitación
  (`invitation-accept-form.tsx`): siguen siendo la misma cuenta.
- `ensure-db-user.service.ts:103` cierra la sesión dentro de la acción de login, que termina en error: no navega.
- No hay `onAuthStateChange` en la app. `app/api/test-only/set-session` es solo para tests.

**Riesgo residual conocido.** Si la sesión de A vence o se revoca sin cerrar sesión, el proxy (`proxy.ts:104`) o
`PrivateShell` (`private-shell.tsx:50`) llevan a `/login` con navegación del cliente, y las rutas de A quedan
ocultas. Cuando B entra, la recarga del login las descarta. Lo que la recarga no cubre es que alguien, en `/login` y
**antes** de entrar, apriete "atrás" hacia una ruta de A. La prueba manual (9.2, paso 7) lo observa. Si se ve
contenido de A, se le lleva al usuario en el punto de control de la etapa 1.

**Refuerzo opcional, etapa 4:** la doc propone dar una `key` por usuario (`<Form key={userId} />`). Una
`key={dbUser.id}` alrededor del contenido de `PrivateShell` remontaría todo lo de adentro ante un cambio de cuenta,
venga de donde venga la navegación. Ya no depende de ❓10: se evalúa al detallar la etapa 4 y solo entra si suma
algo a la recarga.

### 6.3 Qué se revisa en cada etapa (3 a 13)

Según `preserving-ui-state.md`, ruta por ruta, al detallar la etapa:
- menús desplegables, popovers y hojas de navegación (transitorios): se cierran al ocultarse, con la limpieza de
  `useLayoutEffect` o con `onNavigate` del `Link`;
- diálogos con lógica de inicio: estado derivado de la URL o reinicio explícito;
- formularios: limpiar al enviar (`onSubmit`) y los mensajes de estado viejos;
- `useRouter().bfcacheId` como `key` solo como último recurso.
En la etapa 1 no se arregla nada de esto (salvo el cierre y el inicio de sesión): se verifica y se anota lo que se vea (9.2).

---

## 7. Seguridad de caché (sección 3 del estándar)

| Punto | Cómo se cumple en este plan |
|---|---|
| 1. Funciones cacheadas sin `cookies()`/`headers()`/sesión/`requireAuth`, y todo lo que distingue un dato entra como argumento | Etapas 1 y 2 cachean solo el año (sin entrada, sin lecturas). Toda función con `"use cache"` vive en un archivo propio de solo lectura y recibe la clave por argumento (`docType`, `subdomain`, `username`). Después de la etapa 2, las funciones cacheadas que traduzcan textos leen el idioma con `next/root-params`, que Next agrega solo a la clave; antes de la etapa 2 **no** se cachea nada que traduzca (next-intl leería `headers()`). El revisor sigue la cadena de llamadas de cada función cacheada hasta Prisma. Toda etapa con `"use cache"` se verifica también con `next start` (el error `next-request-in-use-cache` aparece en runtime, no en el build); en la etapa 1, dentro de la comparación de producción (5.4) |
| 2. Lo privado no se cachea "para todos" | Lista cerrada en la sección 4 ("Lo que no se cachea"). Si una etapa privada propone cachear algo, la clave lleva tienda (y usuario si aplica) y el permiso se chequea antes, fuera del caché; va a la tabla y al revisor |
| 3. Toda mutación invalida | Tabla de la sección 4 con archivo por mutación. Server actions usan `updateTag` (lectura de la propia escritura); route handlers usan `revalidateTag(tag, 'max')` o `{ expire: 0 }` si el dato no puede servirse viejo (precio de la tienda). Cada etapa con caché repite el `grep` de escrituras del modelo antes de cerrar el plan de la etapa |
| 4. `instant = false` y `<Suspense>` no reemplazan permisos | Ningún cambio de este plan mueve ni saca un `requireAuth`, una compuerta de `PrivateShell` ni un chequeo de permiso. En la etapa 4 las compuertas (`redirect` a login, `account-removed`, `profile/danger`, `accept-terms`) siguen corriendo en cada request, dentro del `<Suspense>`, antes de mostrar contenido privado. El proxy sigue haciendo su chequeo optimista |
| 5. Tienda pública (M28) no se toca salvo que la etapa lo diga | La etapa 1 solo quita las 3 `revalidate = 600` (❓2a) y cambia el cierre de sesión del menú de cuenta (❓8). La tienda pasa a renderizarse en cada visita, que es igual o más fresco que hoy; `revalidateStorefront` y `/api/storefront/revalidate-campaigns` quedan como están. Nada más de `app/[locale]/s/` ni `features/storefront` cambia hasta la etapa 13, que necesita OK explícito |
| Además: datos de una cuenta en otra por `<Activity>` (no es caché del servidor, pero es la misma regla) | Sección 6.2: en el PR 1, recarga completa en los cinco cierres de sesión (❓8, ❓9) y en el login con contraseña (❓10); los caminos que no se tocan, con su motivo; riesgo residual de "atrás" antes del login, observado en la prueba manual. Tests de cada componente (9.3) y prueba manual con dos cuentas en la misma pestaña (9.2) |

---

## 8. Zonas de Arturo y tienda pública: archivos que se tocan

### Etapa 1
- **Compartido por todos** (avisar a Arturo antes):
  - `next.config.ts`;
  - `app/layout.tsx` y `app/[locale]/layout.tsx` (solo la línea del codemod);
  - `features/layout/components/public-shell.tsx`;
  - `features/landing/components/industrial/landing-footer.tsx` y su tipo en `features/landing/types/`;
  - nuevo `features/layout/utils/get-copyright-year.ts`;
  - `features/layout/components/user-avatar-menu.tsx` (cierre de sesión);
  - `app/not-found.tsx` (pasa el año al pie si lo renderiza fuera de `PublicShell`; hoy usa `PublicShell`, así que
    probablemente no cambia).
- **Zona de Arturo:**
  - todas las `page`/`layout` de `(public)`, `(legal)`, `(private)` (fuera de POS) y `u/` reciben la línea del codemod
    (`// TODO` + `export const instant = false`). Es un cambio mecánico que no altera el render;
  - `app/[locale]/(public)/auth/email-confirmed/page.tsx` (quitar `force-dynamic`, `<Suspense>`);
  - `app/[locale]/(public)/{terms-and-conditions,privacy-policy,cookies}/page.tsx` y
    `app/[locale]/(legal)/accept-terms/page.tsx` (`await connection()`);
  - `app/[locale]/u/layout.tsx` (pasa el año al pie);
  - `features/auth/components/AccountRemovedHandler.tsx` y `features/profile/components/danger-zone-container.tsx`
    (❓9: cierre por cuenta borrada con recarga);
  - `features/auth/components/LoginForm.tsx`, `features/auth/actions/handle-login.action.ts` y el tipo nuevo del
    payload en `features/auth/types/` (❓10: login con recarga);
  - tests: `__tests__/features/auth/components/login-form.test.tsx` y los tests nuevos de los dos componentes de
    borrado de cuenta (9.3).
  - Aviso a Arturo antes de abrir el PR, con esta lista (❓9 y ❓10 lo piden).
- **Tienda pública** (OK dado en ❓2a, ❓8 y ❓9):
  - `app/[locale]/s/[subdomain]/page.tsx`, `products/page.tsx`, `products/[slug]/page.tsx` (quitar `revalidate`);
  - la línea del codemod en las 9 `page`/`layout` de `s/`;
  - `features/storefront/components/storefront-account-menu.tsx` y
    `features/storefront/components/storefront-mobile-menu.tsx` (solo el cierre de sesión).
- **No se toca:** `features/global/components/form/Form.tsx` ni ninguno de los otros formularios que lo usan.
- **POS** (Horacio): la línea del codemod en `new-sale`, caja, turnos, `settings/pos` e impresiones.

### Etapa 2
- **Compartido por todos:** `app/layout.tsx` (se borra), `app/[locale]/layout.tsx` (pasa a ser el raíz),
  `app/page.tsx` (se borra), `app/not-found.tsx` (se borra), `i18n/request.ts`, nuevo
  `i18n/resolve-request-locale.ts`, `features/layout/components/locale-providers.tsx`,
  `features/layout/types/*` si cambian las props, `next.config.ts` (`experimental.globalNotFound`), nuevos
  `app/global-not-found.tsx`, `app/[locale]/[...rest]/page.tsx` y `app/[locale]/[...rest]/not-found.tsx`.
- **Zona de Arturo:** ninguna página propia; cambia el render de todas por ser el layout raíz.
- **Tienda pública:** ningún archivo; cambia su `<html lang>` (pasa a salir del parámetro, como el resto).

### Etapas 3 a 13
Se listan al detallar cada etapa. Ya se sabe: 3, 4, 5, 6, 7, 8, 9 (salvo impresiones de órdenes), 11 (salvo
`settings/pos`) son zona de Arturo; 10 mezcla (caja/turnos de Horacio, empleados/sucursales de Arturo); 12 y 13 son
de Horacio.

---

## 9. Verificación

### 9.1 Build de cada etapa

- **No usar `--debug-build-paths`**: en Windows no filtra rutas de `app/` (hallazgo H2 del dimensionado).
- Build **completo** con `bunx next build --debug-prerender` en un `git worktree` dentro del scratchpad (nunca en el
  checkout del usuario: el dev server corre ahí). Con las variables de entorno de mentira del dimensionado (todo a
  `127.0.0.1:1`, sin leer `.env`), igual que `scratchpad/run-wt-build.sh`; ese script vive en el scratchpad y puede
  borrarse: si no está, rearmarlo con las mismas variables. Así el build no toca la base de producción.
- Criterio: `exit=0`, sin `Error occurred prerendering page` ni errores de bloqueo. Guardar la tabla de rutas
  (glifos `ƒ` / `◐` / `○`) en el informe del verificador.
- Si un resultado depende de la base (una ruta que solo falla sin conexión), se repite con los `.env` que copie el
  usuario, en modo solo lectura (`next build` no escribe datos).
- Al terminar: `git worktree remove --force` y borrar la carpeta (prefijo `\\?\` si las rutas son largas).
- **Etapa 1: el flag se prende primero en el worktree** (10.1, paso 4). El build corre con el parche de los flags
  aplicado en el worktree, no en el checkout del usuario; el `dev` del usuario recibe el parche recién con el build
  en verde.
- La etapa 1 suma la comparación de producción de 5.4 (otros dos worktrees, con `.env` real).

### 9.2 Navegador (dev del usuario, `localhost:3000`)

Siempre: `get_errors` y `get_compilation_issues` de `/_next/mcp`, consola limpia (`console --clear` antes), y el
log de dev sin `Error: Route "..."`. Sesión fija de `agent-browser` del estándar. Solo lectura.
**El verificador nunca cierra ni inicia sesión** con la sesión del estándar (se perdería el login): las pruebas de
cierre y de inicio de sesión son pasos manuales del usuario. En `/es/login` solo mira la página, no envía el
formulario.

**Prohibido abrir `/es/account-removed` (o `/en/...`) con la sesión del estándar:** `AccountRemovedHandler` cierra
la sesión en su `useEffect` apenas se monta, y eso bloquearía el resto de la verificación y el grupo F. Los dos
cierres por borrado de cuenta (`AccountRemovedHandler`, `danger-zone-container`) se verifican **solo con tests
unitarios** (9.3) y leyendo el código. `danger-zone-container` solo cierra sesión con una cuenta ya anonimizada, y
borrar una cuenta escribe en la base de producción: la prueba manual, si el usuario la quiere, va con una cuenta
descartable (paso 6 de la prueba manual). Si no hay cuenta descartable, se anota como "no probado a mano".

**Etapa 1** (el render no cambia; cambian Activity, el cierre y el inicio de sesión):

| Ruta | Esqueleto / qué se ve | Qué mirar |
|---|---|---|
| `/es` (landing) y `/en` | Igual que antes. Pie con "© 2026 - Todos los derechos reservados." / en inglés | Año correcto en el pie; sin errores de sync-IO ni de `"use cache"` |
| `/es/login`, `/es/signup`, `/es/reset-password` | Igual que antes | Pie y header públicos; formularios andan |
| `/es/terms-and-conditions`, `/es/privacy-policy`, `/es/cookies` | Igual que antes (contenido desde la base) | El contenido legal llega completo |
| `/es/auth/email-confirmed` (sin query) | Marco de la página; dentro, el fallback de `<Suspense>` un instante y después el estado de error ("enlace inválido") | No usar `message` con "other email" + `requestId`: dispara un `fetch` que escribe en la base |
| `/es/auth/email-confirmed?message=Email%20confirmed` | Ídem, termina en el estado "completo" | Sin `requestId`: no escribe nada |
| `/es/u/<usuario de prueba>` | Igual que antes; pie con el año | Cabecera según sesión |
| `/es/no-existe` | 404 con el shell según la sesión, como hoy; pie con el año si es el público | `/_not-found` sigue andando |
| `/es/dashboard` → clic a `/es/stores` → clic a `optimization-store` → Productos → una orden → `/es/new-sale` | Igual que antes | Navegación del cliente sin pantallas en blanco ni recargas completas (en dev no hay precarga: la velocidad se mide en 5.4) |
| Tienda pública de `optimization-store` (`http://optimization-store.localhost:3000/es`, `/products`, un producto) | Igual que antes | Precios y promos actuales; sin errores de configuración de segmento |
| **Activity, menú:** en `/es/stores/optimization-store/products`, abrir el menú del avatar (o un menú de acciones de la lista) sin elegir nada, navegar con un link del header a otra ruta y volver con "atrás" | Se anota si el menú sigue abierto al volver | Esperado con Activity. No se arregla en la etapa 1; se anota para la etapa de esa feature (6.3) |
| **Activity, borrador:** en `/es/new-sale`, escribir un texto en el buscador de productos (sin agregar nada al carrito ni cobrar), ir a `/es/dashboard` y volver con "atrás" | El texto sigue escrito | Confirma que Activity está activo. Si escribir dispara una acción que escribe en la base (mirar la red), no seguir y anotarlo |
| **Activity, hoja móvil:** en ancho de celular, abrir la navegación (barra inferior / menú) y tocar un link | Al volver atrás, el menú está cerrado | Si queda abierto, se anota (6.3) |

**Prueba manual del usuario, etapa 1 (dos cuentas en la misma pestaña):** necesita una segunda cuenta de prueba; el
verificador escribe los pasos exactos en su informe.
1. Con la cuenta A en `localhost:3000`: abrir `/es/new-sale` y escribir algo en el buscador; abrir el asistente
   (Lanzatito) y escribir un mensaje sin enviarlo; ir a `/es/dashboard`.
2. Cerrar sesión desde el menú del avatar. **Tiene que verse una recarga completa** (la pestaña muestra que carga
   el documento; en la red, una petición de documento a `/`), y terminar en la landing.
3. Entrar con la cuenta B en la misma pestaña. Ir a `/es/new-sale` y abrir el asistente: el buscador vacío y sin
   el mensaje de A. "Atrás" no muestra nada de A.
   El login de B (paso 3) es con contraseña: **tiene que verse una recarga completa** (petición de documento a
   `/es/dashboard`), no una navegación del cliente.
4. Tienda pública (`optimization-store.localhost:3000/es`): con una cuenta de comprador, abrir el menú de cuenta,
   "Cerrar sesión": recarga completa y vuelve al inicio de la tienda sin sesión.
5. Lo mismo en ancho de celular (DevTools, modo dispositivo): entrar de nuevo con el comprador, abrir el menú móvil
   de la tienda (el avatar redondo), "Cerrar sesión": el botón queda deshabilitado mientras cierra, hay recarga
   completa y vuelve al inicio de la tienda sin sesión.
6. Login con destino: sin sesión, abrir `/es/login?redirect=/profile/my-orders` (el mismo formato que arman hoy
   `my-orders/page.tsx:33` o `invite/[token]`: ruta **sin** idioma) y entrar: recarga completa hacia
   `/es/profile/my-orders`. Si existe una cuenta de
   comprador **de prueba** con pedidos para reclamar, entrar con ella: recarga completa hacia
   `/es/profile/my-orders/claim` (con `?redirect=` si se entró con uno). Si no existe, se anota como no probado a
   mano; lo cubre el test (9.3).
7. Sesión vencida (riesgo residual de 6.2): con la cuenta A en un panel, borrar las cookies de sesión desde las
   herramientas del navegador y navegar con un link del panel (lleva a `/login`).
   - Antes de entrar, apretar "atrás" una vez: anotar si aparece contenido de A. Si aparece, se lleva al usuario en
     el punto de control de la etapa.
   - Volver a `/login`, entrar con B (recarga completa) y abrir la ruta de A: no aparece nada de A.
8. (Solo con una cuenta descartable, nunca con la del estándar ni con una real.) Borrado de cuenta: es un flujo que
   escribe en la base y necesita que la cuenta llegue a estar anonimizada; si el usuario lo quiere probar, al
   terminar tiene que verse una recarga completa a `/es/login?message=account_deleted` (con el idioma en el que
   estaba). Si no, queda "no probado a mano" y lo cubren los tests.

**Etapa 2** (cambia el layout raíz; lo visible sigue igual salvo el `lang`):

| Ruta | Qué tiene que verse |
|---|---|
| `/es` y `/en` | `<html lang="es">` / `<html lang="en">` en el HTML servido (ver con `curl -s` o el DOM). Textos en el idioma correcto. Favicon y `apple-icon` presentes en `<head>` |
| `/en/login` → cambiar idioma con el `LanguageSwitcher` a `es` | La página pasa a `/es/login` con textos en español y `lang="es"` |
| `/es/dashboard`, `/en/dashboard` | Header, menú y textos en el idioma; sin `Error: Route "..."` por `headers()` en `LocaleProviders` ni en `app/layout.tsx` |
| `/en/stores/optimization-store/products` → navegar a un producto | Textos en inglés en lista y detalle (las páginas usan `getTranslations()` sin `locale`) |
| `/es/no-existe` y `/en/no-existe` | 404 con el shell que corresponde a la sesión (privado si hay sesión), en el idioma de la URL, con estado HTTP 404 |
| `/` | Redirige a `/es` o al idioma detectado (cookie `NEXT_LOCALE` o `Accept-Language`): `localeDetection` está prendido por defecto en next-intl. Es lo mismo que hoy |
| `/api/no-existe` | La página de `global-not-found` (bilingüe, simple), con estado 404. `/api/*` está fuera del matcher del proxy |
| Una URL fuera de `[locale]` que no exista y que el proxy no reescriba (por ejemplo `/foo.png`) | La página de `global-not-found` |
| `/auth/callback` | Sigue siendo route handler (la carpeta estática `app/auth/` le gana a `[locale]`): se confirma en la tabla de rutas del build y leyendo el código. **No** dispararlo con un `code` real |
| `http://optimization-store.localhost:3000/es/no-existe` | 404 de Lanzate (shell público o privado), igual que hoy: el proxy reescribe a `/es/s/optimization-store/no-existe`, nadie de `s/[subdomain]` lo toma y cae en `[...rest]`. Comportamiento conocido; el 404 propio de la tienda va en la etapa 13 |
| Tienda pública de `optimization-store` en `/en` | Textos en inglés; `lang="en"` |

Esqueleto vs. contenido: en la etapa 2 casi todo sigue en `instant = false`; lo que cambia es que el layout raíz
ya no bloquea. Con el Navigation Inspector, la carga de `/es` debería mostrar `<html>` + los providers en el
esqueleto (antes no había esqueleto).

**Etapas 3 a 13:** cada una define su tabla al detallarse, con el mismo formato: URL, qué está en el esqueleto
(capturado con el Navigation Inspector o con la red lenta) y qué llega después, más la navegación del cliente
hacia las rutas de la etapa y entre ellas, y las revisiones de Activity de 6.3. Etapas con `"use cache"`: además,
una mutación en `optimization-store` (solo si la etapa lo pide) y la lectura siguiente mostrando el dato nuevo.

### 9.3 Tests

- Etapa 1:
  - `__tests__/features/auth/components/email-confirmed-handler.test.tsx` tiene que seguir pasando (el componente
    no cambia; cambia la página que lo envuelve);
  - pie: el año se muestra desde la prop;
  - menú del avatar, menú de cuenta y menú móvil de la tienda: al cerrar sesión llaman a `handleLogoutAction` y
    después a `window.location.assign` con el destino de hoy (`/` y `/s/<subdomain>`), no a `router.push` ni a
    `router.refresh`; el menú móvil deja el botón deshabilitado mientras la transición está pendiente;
  - `AccountRemovedHandler`: al montarse llama a `signOut` del cliente de Supabase (mockeado), limpia
    `localStorage`/`sessionStorage` y llama a `window.location.assign('/es/login?message=account_deleted')`
    (renderizado con el idioma `es` de `render-with-intl`);
  - `danger-zone-container`: con `getDeletionStatusAction` mockeado devolviendo `isAnonymized: true`, llama a
    `finalizeAccountDeletionAction`, a `signOut` y, pasado `REDIRECT_DELAY_MS` (timers falsos), a
    `window.location.assign('/es/login?message=account_deleted')`;
  - `__tests__/features/auth/components/login-form.test.tsx` (**nunca** en `login-form.integration.test.tsx`, que no
    se puede correr): login exitoso → `window.location.assign('/es/dashboard')`; con `redirectTo` de tipo ruta → esa
    ruta con idioma; con `claimRedirect` en el payload → ese destino tal cual; con `redirectTo` de tipo URL → la URL;
    con error → no navega. Para que `onSuccess` corra, el mock de `sonner` tiene que llamar al `success` de
    `toast.promise` con la respuesta (hoy lo descarta). Ese archivo hoy mockea `next-intl` y `@/i18n/navigation`,
    contra la regla de `AGENTS.md`, y el mock no exporta `getPathname`: se quitan los dos mocks y se usa
    `render(..., { pathname: '/es/login' })` de `render-with-intl` (que ya importa);
  - En `login-form.test.tsx`: sin el mock de `next-intl`, los asserts (líneas 76 y 102) buscan el texto real en
    español. `window.location.assign` se reemplaza con `spyOn(window.location, 'assign')` y se restaura en
    `afterEach`, para que happy-dom no navegue a `localhost:3000`. Lo mismo vale para los tests de los menús y de
    `danger-zone-container`, que además mockean el barril `@/features/auth/actions` con `mockBarrelExports`;
  - `handle-login.action.ts`: **solo test unitario**, sin `*.dbtest.ts` de respaldo, porque `signInWithPassword` iría
    al Supabase real. Con pedidos para reclamar devuelve `claimRedirect` en el payload y no lanza `NEXT_REDIRECT`.
    Mocks obligatorios:
    - el cliente de Supabase;
    - `countClaimableOrdersByEmailData`;
    - `ensureDbUserService`, que viene de un barril: con `mockBarrelExports`;
    - `fireLog`, que sin mock inserta en `activity_log` de producción;
    - `next/cache`, porque `revalidatePath` lanza fuera de una request.
- Etapa 2: test unitario de `resolveRequestLocale` (idioma del parámetro raíz; respaldo al header si
  `next/root-params` falla; idioma inválido → `es`).
- Tests de la etapa con filtros (`bun run test <filtro>`). **Nunca `bun run test` completo**:
  `scripts/run-unit-tests.ts` no excluye los `*.integration.test.*` (43 archivos, 38 con Prisma, algunos con
  `deleteMany`), que escriben en la base de `.env`, la de producción. Antes de cada filtro se listan los archivos
  que toma. Si aparece un `.integration.`, se corren los demás uno por uno con `bun test <archivo>`; por ejemplo,
  el filtro `auth` toma cuatro.
- `bunx tsc --noEmit` (después de `bunx next typegen` en la etapa 2, para que existan los tipos de
  `next/root-params`) y `bunx eslint` sobre los archivos tocados.

---

## 10. Diseño de las etapas 1 y 2

### 10.1 Etapa 1: flags prendidos, todo en opt-out

**Regla:** ningún guardado deja `dev` roto, ni con el flag apagado ni prendido. `"use cache"` y `cacheLife` solo
existen con `cacheComponents` (`use-cache.md`; la skill: "the pre-flag build errors with `please enable the
feature flag cacheComponents`"), así que **entran en el mismo cambio que prende el flag**.

**Orden de trabajo:**
1. **Grupo A, todo lo que anda igual con el flag apagado**, en cualquier orden:
   - quitar las 4 configuraciones de segmento;
   - `<Suspense>` en `email-confirmed`;
   - el pie recibe `year` por prop; `getCopyrightYear()` **sin directiva** (una función `async` que devuelve el
     año); `PublicShell` y `u/layout` la llaman y pasan el año;
   - los `connection()` de las legales;
   - el cierre de sesión y el login con recarga (sección 6.2).
   El coordinador puede commitear este estado: buildea con el flag apagado.
2. **Grupo C, el codemod:** las líneas `instant = false` no hacen nada con el flag apagado; `dev` sigue igual.
3. **Grupo C, el parche del flag**, preparado en el scratchpad: `next.config.ts` (`cacheComponents: true`,
   `partialPrefetching: true`) y `get-copyright-year.ts` (`"use cache"` + `cacheLife('hours')`), y nada más.
4. **Grupo D, build primero en el worktree** (no en el checkout del usuario):
   - worktree del scratchpad con el estado de los pasos 1 y 2 (commit del coordinador, o copia **solo** de los
     archivos de la etapa, como en 5.4), y el parche aplicado ahí con `git apply`;
   - build completo con `--debug-prerender` (9.1);
   - todo arreglo que pida el build (por ejemplo, un `<Suspense>` alrededor del header público por
     `blocking-prerender-client-hook` en `/invite/[token]`) también anda con el flag apagado: se hace en el checkout
     del usuario como un cambio más del grupo A, se copia al worktree y se repite el build;
   - así el `dev` del usuario nunca muestra un error que el opt-out no cubre.
5. **Recién con el build en verde**, el mismo parche se aplica en el checkout del usuario con un único `git apply`.
   Los dos archivos se escriben en la misma tanda y el dev server los toma juntos.
6. Si después de aplicarlo el overlay muestra un error, se recarga una vez (puede ser la recompilación a medias).
   Si sigue, `git apply -R` del mismo parche antes de investigar: `dev` vuelve al estado del paso 2.

**Configuraciones de segmento (migration guide):**
- `force-dynamic` → se quita (lo no cacheado ya es dinámico con Cache Components). El comentario de la página que
  explica `force-dynamic` se actualiza.
- `revalidate = 600` → se quita sin reemplazo en este PR (❓2a). Las páginas quedan con el `instant = false` del
  codemod.

**`EmailConfirmedHandler`:** la página lo envuelve en `<Suspense>` con un fallback de `Skeleton` de shadcn del
tamaño del `Item` del estado final (evitar salto de diseño: guía de streaming, CLS). El componente no cambia.

**Año del pie:** `IndustrialLandingFooter` (cliente) recibe `year: number` por prop y deja de llamar a
`new Date()`. `getCopyrightYear()` termina siendo una función con `"use cache"` y `cacheLife('hours')` que devuelve
el año. `PublicShell` pasa a `async` (solo la usan Server Components: `(public)/layout.tsx` y `app/not-found.tsx`)
y lo pasa al pie; `app/[locale]/u/layout.tsx` también. Es el arreglo "[cache]" que propone el error
`blocking-prerender-current-time`; no es un límite temporal, así que no lleva TODO.

**Legales:** `await connection()` como primera línea de las 4 páginas, con el comentario de la skill:
`// TODO: Cache Components adoption. Added to unblock the build: remove this boundary to re-trigger the error and review the documented options.`
Motivo: el build sin base cae en el camino de error de Prisma, que usa `new Date()`; con `connection()` la
página no se prerenderiza y el build no depende de la base. En la etapa 3 se reemplaza por la lectura cacheada en
las 3 públicas; `accept-terms` se revisa en la etapa 4.

**Cierre de sesión e inicio de sesión:** sección 6.2.

**Codemod:** `bunx @next/codemod@latest cache-components-instant-false ./app`. Si responde que no conoce la
transformación, `bunx @next/codemod@canary cache-components-instant-false ./app` (así lo muestra
`migrating-to-cache-components.md:94`). Tiene que reportar ~91 archivos; `0 ok` = ruta equivocada: revisar y no
seguir. No toca los `not-found`, `error`, `loading` ni route handlers, ni archivos `"use client"`.

**`next.config.ts`:** `cacheComponents: true` y `partialPrefetching: true` en el nivel superior (no en
`experimental`).

**Lo que puede aparecer en el build (paso 4, en el worktree) y su respuesta prevista:**
- `blocking-prerender-client-hook` por `usePathname()` del header público en `/invite/[token]`: si el opt-out no lo
  cubre, `<Suspense>` según la página del error alrededor del componente que lo usa (con el TODO de destrabe).
- Otro `new Date()`/`Math.random()` reportado: arreglarlo según el link del error, solo en la llamada reportada.
- Al final, confirmar `grep -n "export const instant" app/layout.tsx` (el raíz tiene su opt-out: cubre `/_not-found`).

### 10.2 Etapa 2: idioma desde el parámetro raíz

**Layout raíz.** `app/[locale]/layout.tsx` absorbe lo de `app/layout.tsx`:
`<html lang={locale} suppressHydrationWarning className="scroll-smooth">`, `<body>` con las fuentes Geist,
`globals.css`, `ThemeProvider` y `viewport`.
- En el cuerpo del layout, el idioma sale de `await locale()` de `next/root-params` (como el ejemplo de
  `next-root-params.md`), no de `await params`: con Partial Prefetching prendido, leer `params` fuera de
  `<Suspense>` dispara `instant-shell-url-data`.
- `generateMetadata` puede seguir con `params` (o usar `locale()` también).
- Se mantienen `generateStaticParams`, la validación con `notFound()` y `setRequestLocale`.
- Se le saca el `instant = false` (es el objetivo de la etapa).
- `app/layout.tsx` se borra. Los `ThemeProvider` duplicados (raíz y `LocaleProviders`) se dejan como están: sacar
  uno es otro cambio.

**`i18n/request.ts`.** Orden para resolver el idioma:
1. `locale` explícito (cuando alguien llama `getTranslations({ locale })`);
2. `await locale()` de `next/root-params` (Server Components);
3. si eso lanza (server actions y route handlers, donde `next/root-params` no existe), `await requestLocale`
   (header `x-next-intl-locale` que pone el proxy);
4. si no es válido, `routing.defaultLocale`.

La lógica va en una función pura `resolveRequestLocale` (`i18n/resolve-request-locale.ts`) que recibe los tres
lectores, para poder probarla sin mockear next-intl. El implementador confirma en el log de dev que una server
action que llama `getLocale()` (lista en `features/auth/actions/*`, `features/billing/actions/create-subscription-checkout.action.ts`)
cae en el paso 3 sin error; si `next/root-params` no lanza sino que devuelve otra cosa en acciones, se ajusta y se
anota.

**`LocaleProviders`.** El layout le pasa `locale` (hoy no lo hace). `formats`, `now` y `timeZone` no se fijan: con
`request.ts` resuelto sin `headers()`, el provider los obtiene de `getConfig` sin bloquear (no se setea `now`,
para no meter un `new Date()`).

**404.**
- `app/[locale]/[...rest]/page.tsx` llama `notFound()` (patrón de next-intl para que las URLs con idioma y sin ruta
  caigan dentro de `[locale]`).
- `app/[locale]/[...rest]/not-found.tsx` es el 404 actual de `app/not-found.tsx` (shell privado si hay sesión,
  público si no) sin el `LocaleProviders` (ya lo pone el layout). El `[...rest]/page.tsx` lleva el
  `instant = false` con TODO, como el resto: el 404 lee la sesión.
- `app/global-not-found.tsx`, para URLs fuera de `[locale]` que nadie reescribe (`/api/no-existe`, `/foo.png`):
  - se habilita con `globalNotFound: true` **dentro** del objeto `experimental` que ya existe en `next.config.ts`
    (junto a `serverActions`);
  - se salta todos los layouts (`not-found.md`), así que trae su `<html lang="es">` y `<body>`, importa
    `globals.css` y las fuentes, y **fija el tema** con estilos propios, como `global-error.tsx` (fondo `#1a1614`,
    texto `#f5f0ec`): `ThemeProvider` no está;
  - exporta `metadata` con un `title` bilingüe ("Página no encontrada / Page not found");
  - simple y bilingüe, con un link a `/`.
- `app/[locale]/not-found.tsx` (los `notFound()` de las páginas) no cambia.
- `app/page.tsx` se borra: `/` lo redirige el middleware de next-intl (el matcher del proxy lo incluye), a `/es` o
  al idioma detectado.
- **Comportamiento conocido (no es regresión):** en la tienda pública, una URL inexistente
  (`sub.lanzate.app/es/foo` → `/es/s/sub/foo`) cae en `[...rest]` y muestra el 404 de Lanzate con su shell, como hoy
  con `app/not-found.tsx`. Un 404 propio de la tienda queda para la etapa 13.

**Qué no cambia:** las 193 llamadas `getTranslations('ns')` y los `getLocale()` siguen igual: ahora resuelven sin
`headers()`. `PrivateShell` sigue leyendo `x-pathname` (etapa 4).

---

## 11. Riesgos

| Riesgo | Mitigación |
|---|---|
| Un guardado intermedio de la etapa 1 deja `dev` roto | Orden de 10.1: el grupo A anda con el flag apagado; el parche del flag se prueba primero en el worktree del build, y llega al checkout del usuario recién con el build en verde, en un solo `git apply`; si algo falla, `git apply -R` antes de investigar |
| `partialPrefetching` cambia lo que se precarga y la navegación del panel se siente más lenta (App Shells chicos mientras todo esté en opt-out) | Comparación de producción true vs false antes del PR 1 (5.4). Si hay regresión, se le propone al usuario el PR 1 con `partialPrefetching: false` (❓5 es decisión suya) |
| Más invocaciones de servidor por precargas de rutas con sesión (App Shell por sesión) | Se ve en la cantidad de precargas de 5.4 y se mide en el paso C. Si pesa, `export const prefetch = 'force-disabled'` en rutas poco visitadas (decisión del usuario) |
| **`<Activity>` muestra estado de una cuenta a otra en la misma pestaña** | Recarga completa en los cinco cierres de sesión y en el login con contraseña en el PR 1 (❓8, ❓9, ❓10; 6.2). Residual: "atrás" en `/login` antes de entrar, después de una sesión vencida; se observa en la prueba manual (paso 7) y se lleva al usuario si aparece. `key` por usuario en `PrivateShell` como refuerzo opcional en la etapa 4 |
| El login deja de navegar a su destino (cambia de `router.push` / `redirect()` a `onSuccess` + `useRef`) | Tests de `login-form.test.tsx` por cada destino (9.3) y pasos 3 y 6 de la prueba manual. `Form.tsx` no cambia, así que los otros 19 formularios no se ven afectados |
| Verificar el cierre por cuenta borrada corta la sesión de `agent-browser` o escribe en la base de producción | Prohibido abrir `/account-removed` con la sesión del estándar; esos dos cierres se verifican con tests y lectura del código; prueba manual solo con cuenta descartable (9.2) |
| `<Activity>` deja menús, diálogos o mensajes abiertos al volver | Se anota en la etapa 1 y se corrige en la etapa de cada feature (6.3) |
| La tienda pública pierde el respaldo ISR de 10 minutos (más carga a la base) | Aceptado en ❓2a. Hoy el layout raíz ya la hace dinámica por `headers()`, así que en la práctica no cambia; la etapa 13 la recupera con `"use cache"` |
| `next/root-params` no se comporta como dice la doc en server actions | Respaldo en `resolveRequestLocale` + test + confirmación en el log de dev (10.2) |
| Al mover el layout raíz cambian los 404, los íconos de `app/` o el `global-error` | Tabla de verificación de la etapa 2 cubre 404 con y sin idioma, `/api/no-existe`, `/`, `/auth/callback`, favicon. `global-error.tsx` ya trae su propio `<html>` |
| Un `"use cache"` lee sesión a través de una función que llama | Revisión de la cadena (sección 7, punto 1) + verificación con `next start` en etapas con caché (en la 1, dentro de 5.4) |
| Cachear la lectura legal rompe el cálculo de versión al publicar o la aceptación de términos | Función nueva solo para las 3 páginas públicas; los demás lectores siguen sin caché (sección 4) |
| Etapas largas chocan con trabajo de Arturo en los mismos archivos | Una rama por PR cortada de `dev` al día; avisar antes de tocar archivos compartidos (sección 8) |
| El build con entorno de mentira no ve problemas que solo aparecen con base | Repetir con `.env` del usuario si una ruta depende de la base (9.1); la comparación de 5.4 y el paso C usan entorno real |

## 12. Fuera de alcance

- Route handlers (`app/api/**`, `app/auth/callback`): no bloquean y `next/root-params` no existe ahí.
- Optimización por link (`TODO(per-link-prefetch)`, paso 7 de la skill de Partial Prefetching) y
  `next-cache-components-optimizer` (agrandar esqueletos más allá de la adopción).
- Tests e2e con `@next/playwright` `instant()`: no hay precargas heredadas que preservar; quedan como mejora
  posterior.
- Corregir en la etapa 1 los menús y diálogos que Activity deja abiertos: se anotan y van con su feature (6.3).
- El manejo de error de `handleLogoutAction` en los menús (hoy navega igual aunque falle).
- Pasar el pie o el header a otro diseño, sacar el `ThemeProvider` duplicado, el código muerto que aparezca (por
  ejemplo `features/layout/components/landing-footer.tsx`, que solo exporta el barrel y no renderiza nadie, y
  `features/dashboard/components/logout-button.tsx`, que nadie renderiza): se anotan, no se tocan.
- La carpeta `backup/`.

## 13. Preguntas abiertas (para el coordinador)

Ninguna. ❓9 y ❓10 están respondidas e incorporadas (secciones 1 y 6.2).

Observación, no pregunta: el riesgo residual de 6.2 ("atrás" en `/login` antes de entrar, después de una sesión
vencida) se observa en la prueba manual de la etapa 1 (9.2, paso 7). Solo si se ve contenido de A pasa a ser una
pregunta para el usuario en ese punto de control.

## 14. Revisiones: cómo se resolvió cada hallazgo

### Revisión 1 (`reviews/plan-review-1.md`)

| # | Gravedad | Resolución |
|---|---|---|
| 1 | bloqueante | Aceptado. `getCopyrightYear` entra sin directiva en el grupo A; `"use cache"` + `cacheLife` entran con el flag en un único `git apply` (10.1; `tasks.md` A4 y C3; desde la vuelta 3, C2 y D1-D4) |
| 2 | bloqueante | Aceptado con la decisión ❓8: sección 6 nueva (Activity, cierre e inicio de sesión), cierre de sesión con recarga en el PR 1, verificación de Activity y prueba manual con dos cuentas (9.2), revisión por etapa (6.3). Caminos que quedan: ❓9 y ❓10 |
| 3 | importante | Aceptado: comparación de producción true vs false en la etapa 1, antes del PR (5.4; `tasks.md` grupo F) |
| 4 | menor | Aceptado: fila legal limitada a las 3 públicas, lista de lectores sin caché y `revalidatePath` que se mantiene (sección 4) |
| 5 | menor | Aceptado: `/` al idioma detectado; filas nuevas `/api/no-existe` y `/auth/callback` (9.2) |
| 6 | menor | Aceptado: `locale()` de `next/root-params` en el cuerpo del layout raíz (10.2) |
| 7 | menor | Aceptado: `globalNotFound` dentro del `experimental` existente; tema fijo y `metadata.title` (10.2) |
| 8 | menor | Aceptado con cambio: `cacheLife('hours')` en vez de `'days'` (sección 4) |
| 9 | menor | Aceptado: respaldo `@canary` y `0 ok` = parar (10.1) |
| 10 | menor | Aceptado: anotado como comportamiento conocido (10.2) y en la tabla de la etapa 2 (9.2); 404 propio en la etapa 13 |

No se rechazó ningún hallazgo.

### Revisión 2 (`reviews/plan-review-2.md`)

| # | Gravedad | Resolución |
|---|---|---|
| 1 | bloqueante | Aceptado (❓9 ✅). Fila 9 en la tabla de la sección 1 y en el mapa de la etapa 1. 6.2: `storefront-mobile-menu.tsx` con `window.location.assign` conservando `useTransition`; `AccountRemovedHandler.tsx` y `danger-zone-container.tsx` con la URL armada por `getPathname({ href: '/login', locale })` + `?message=account_deleted`, sin `router` en las dependencias del `useCallback`. Sección 8: los tres pasan a la lista firme de la etapa 1, con aviso a Arturo. Tests de los tres (9.3; `tasks.md` A6 y "Tests"). ❓9 sale de la sección 13 |
| 2 | bloqueante | Aceptado (❓10 ✅), sin tocar `Form.tsx`. 6.2: `handle-login.action.ts` deja `redirect()` y devuelve `claimRedirect` en el payload (tipo en `features/auth/types/`); `LoginForm` deja de pasar `successRedirect`, guarda el destino del reclamo en un `useRef` desde `handleLogin` y navega desde `onSuccess` con `window.location.assign` (reclamo → URL de otra tienda → `getPathname` de la ruta o `/dashboard`). Tests en `login-form.test.tsx`, nunca en `login-form.integration.test.tsx`; test de la acción sin base o como `*.dbtest.ts` (9.3). La `key` por usuario de la etapa 4 pasa a refuerzo opcional. ❓10 sale de la sección 13. Agregado propio: `login-form.test.tsx` hoy mockea `next-intl` y `@/i18n/navigation` (contra `AGENTS.md`) sin `getPathname`, y su mock de `toast.promise` nunca llama a `success`: 9.3 indica quitar esos mocks y hacer que el de `sonner` llame a `success` |
| 3 | importante | Aceptado: 9.2 prohíbe abrir `/account-removed` con la sesión del estándar; los dos cierres por borrado de cuenta se verifican con tests y lectura del código; prueba manual solo con cuenta descartable (paso 8), si no "no probado a mano". También en la fila de riesgos (11) y en `tasks.md` E2 |
| 4 | menor | Aceptado: 10.1 pasos 3 a 5 y 9.1. El parche del flag se aplica y se buildea primero en el worktree; los arreglos que pida el build (que andan con el flag apagado) entran en el checkout como cambios del grupo A; el parche llega al checkout del usuario recién con el build en verde (`tasks.md` grupo D) |
| 5 | menor | Aceptado: prueba manual con login con recarga (paso 3), menú móvil de la tienda (paso 5), login con `?redirect=` y reclamo de pedidos si hay cuenta de prueba (paso 6), sesión vencida (paso 7). Los mismos puntos en el criterio de hecha de la etapa 1 |
| 6 | menor | Aceptado: 6.2, "Caminos de sesión que no se tocan, y por qué" |
| 7 | menor | Aceptado: la etapa 1 sube a 6 a 8 h, y el grupo F (comparación de producción) puede hacerse en una segunda sentada, siempre antes del PR (`tasks.md`) |

No se rechazó ningún hallazgo.

### Revisión 3 (`reviews/plan-review-3.md`): resuelta por el coordinador

Se llegó al máximo de 3 vueltas. Los 4 hallazgos son correcciones de texto sin desacuerdo, así que el
coordinador las aplicó directamente sobre `spec.md` y `tasks.md`:

| # | Gravedad | Cómo se resolvió |
|---|---|---|
| 1 | importante | Nunca `bun run test` completo: solo filtros de la etapa, listando antes los archivos y corriendo uno por uno si aparece un `.integration.` (criterio común de `tasks.md` y sección 9.3) |
| 2 | importante | `handle-login.action.ts`: solo test unitario, sin `*.dbtest.ts` de respaldo, con mocks de Supabase, `countClaimableOrdersByEmailData`, `ensureDbUserService` (con `mockBarrelExports`), `fireLog` y `next/cache` |
| 3 | menor | Asserts con el texto real en español, `spyOn(window.location, 'assign')` restaurado en `afterEach`, y `mockBarrelExports` para `@/features/auth/actions` en los tests de menús y `danger-zone-container` |
| 4 | menor | Referencia corregida a "10.1, paso 4" |
