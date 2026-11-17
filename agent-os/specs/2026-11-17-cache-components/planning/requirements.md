Skill: next-cache-components-adoption

# Cache Components: dimensionado (paso 0)

Fecha: 2026-11-17. Rama: `feature/cache-components` (sobre `chore/next-pipeline`, Next 16.4.6, next-intl 4.6.1).

## 0. Punto de partida

- El dimensionado prendió `cacheComponents: true` en `next.config.ts`, pero el coordinador **lo volvió a sacar**
  (2026-11-17).
  - El dev server del usuario (`localhost:3000`) recarga la configuración al instante. Con el flag prendido, las 4
    páginas con configuración de segmento no compilan y casi todas las rutas muestran errores en dev, lo que deja
    el entorno inservible mientras no se arregle lo obligatorio.
  - **La etapa 1 prende el flag en el mismo cambio** que el codemod, las 4 configuraciones y el pie, así el dev
    server pasa directo de un estado que anda a otro que anda.
  - Regla para el plan: **ningún paso deja el flag prendido con la app rota en dev.**
- El build avisa que falta decidir `partialPrefetching` (ver ❓5).
- No había ningún `"use cache"`, `unstable_cache` ni `cacheTag` en el repo. Las mutaciones invalidan con
  `revalidatePath` (116 archivos en `features/`). `revalidateTag` no se usa.

## 1. Cómo se midió

1. `bunx next build --debug-prerender` en este checkout (log: `scratchpad/build-debug-prerender.log`).
   Se corta en la compilación, antes de prerenderizar, por las 4 configuraciones de segmento incompatibles
   (sección 2.1). No llega a listar rutas.
2. `--debug-build-paths` no sirvió para excluir esas 4 páginas: **en Windows no filtra rutas de `app/`**
   (Next compara rutas con `/` contra rutas con `\`; probado con patrones positivos y con `!negación`). Además
   Turbopack descubre las entradas por su cuenta. Ver hallazgo H2 del informe.
3. Medición real: `git worktree` en el scratchpad (como pide el estándar), con las 4 configuraciones quitadas
   **solo en esa copia** y variables de entorno de mentira (todo apunta a `127.0.0.1:1`; no se usó ni leyó
   ningún `.env`, no se tocó ninguna base). Como la primera causa compartida tapa a las demás, se hicieron 5
   builds "pelando capas" en la copia (cada sonda está en la tabla). La copia ya se borró.
   - Logs: `scratchpad/build-debug-prerender-wt2.log` … `wt6.log` (y `*.routes.txt` con ruta → causa → frame).
4. Lo que queda tapado por `requireAuth` en `PrivateShell` (capas 4 en adelante del área privada) se relevó
   leyendo el código, no con el build. Está marcado como "estático".

**Limitación:** sin base real, los accesos a Prisma fallan con "no se puede conectar". Donde eso cambia el
error reportado está marcado como "a confirmar en el dev overlay".

## 2. Alcance medido

- **Rutas:** 81 `page.tsx` (más `/_not-found`), 10 layouts, 16 `loading.tsx`, 21 route handlers.
- **Bloquean: todas (81 de 81 + `/_not-found`). Prerenderizan: 0.**
- Route handlers: ninguno aparece como bloqueante (todos leen el `request`).

### 2.1 Bloquean la compilación (antes de prerenderizar)

| Causa | Archivo:línea | Zona |
|---|---|---|
| `export const dynamic = 'force-dynamic'` | `app/[locale]/(public)/auth/email-confirmed/page.tsx:4` | pública (Arturo) |
| `export const revalidate = 600` (respaldo ISR de M28) | `app/[locale]/s/[subdomain]/page.tsx:91` | tienda pública |
| `export const revalidate = 600` | `app/[locale]/s/[subdomain]/products/page.tsx:38` | tienda pública |
| `export const revalidate = 600` | `app/[locale]/s/[subdomain]/products/[slug]/page.tsx:242` | tienda pública |

No hay `fetchCache`, `runtime`, `dynamicParams` ni `experimental_ppr`. El único `generateStaticParams`
(`app/[locale]/layout.tsx:58`) devuelve los idiomas: es compatible.

**Sin migrar estas 4, no compila nada**, ni siquiera con la opción incremental. Las 3 de la tienda pública
obligan a tocarla (❓2).

### 2.2 Capas de bloqueo compartidas (build en la copia)

Cada capa tapa a la siguiente. Se ordenan de arriba hacia abajo.

| Capa | Causa | Archivo:línea | Rutas que bloquea | Sonda usada en la copia |
|---|---|---|---|---|
| 1 | `headers()` en el layout raíz, solo para el `lang` del `<html>` | `app/layout.tsx:21` | **todas** (154 errores, 77 rutas + 4 de legales por la capa 6) | — |
| 2 | next-intl lee `headers()`: `NextIntlClientProvider` (versión servidor) llama a `getFormats`/`getConfigNow`/`getTimeZone` → `i18n/request.ts` → `requestLocale` → `headers()`. Con Cache Components, el `setRequestLocale` del layout de `[locale]` **no** le llega a los otros segmentos, así que next-intl cae al header | `features/layout/components/locale-providers.tsx:22` (lo usa `app/[locale]/layout.tsx:73`, que además no le pasa `locale`) | **76 rutas** | `headers()` → mapa vacío |
| 2b | Lo mismo en cada `getTranslations('ns')` / `getLocale()` / `getMessages()` sin `locale` explícito. Ejemplos medidos: `(public)/team/page.tsx:24`, `about/page.tsx:35`, `reset-password/page.tsx:25`, `reset-password/confirmation/page.tsx:40`, `reset-password/update/page.tsx:41`, `signup/confirmation/page.tsx:43`, `app/not-found.tsx:21` | 193 llamadas `getTranslations` sin `locale` en 120 archivos + 14 `getLocale/getMessages/...()` | todas las que rendericen una | pasar `locale`/`formats`/`timeZone`/`now` al provider |
| 3 | `requireAuth()` → `createClient()` → `cookies()` en `PrivateShell` | `features/layout/components/private-shell.tsx:49` (cadena: `require-auth.ts:37` → `validate-auth-status.ts:26` → `lib/supabase/server.ts:30`) | **52 rutas**: todo `(private)` | `i18n/request.ts` con idioma fijo (simula `next/root-params`) |
| 3 | `createClient()` → `cookies()` en el layout de perfiles públicos | `app/[locale]/u/layout.tsx:34` | `/u/[username]` | ídem |
| 3 | `createClient()` + `getLocale()` en el 404 global | `app/not-found.tsx:21,26` | `/_not-found` | ídem |
| 3 | `await params` en el layout de la tienda (y Prisma sin caché en `getStorePublicData`) | `app/[locale]/s/[subdomain]/layout.tsx:60,62` | **8 rutas**: toda la tienda pública | ídem |
| 3 | `new Date()` en un **Client Component** del pie (año del copyright). **Es sync-IO: `instant = false` no lo apaga** | `features/landing/components/industrial/landing-footer.tsx:46` | **13 rutas** públicas con `PublicShell` (landing, about, login, signup×2, reset-password×3, team, account-removed, deletion-status, invite, email-confirmed) | ídem |
| 3 | `usePathname()` fuera de `Suspense` en el header público (solo pega en rutas dinámicas) | `features/landing/components/industrial/landing-header.tsx:56,62,79`, `features/layout/components/language-switcher.tsx:11` | `/invite/[token]` (y cualquier ruta dinámica futura bajo `PublicShell`) | ídem |
| 6 | `new Date()` reportado en páginas legales que leen Prisma sin caché (frame `<anonymous>`; probablemente interno de Prisma o del camino de error sin base). **A confirmar en el dev overlay con la base real** | `(public)/terms-and-conditions`, `privacy-policy`, `cookies` → `get-legal-content.data.ts:13`; `(legal)/accept-terms/page.tsx:19` | 4 rutas | aparece desde la primera medición |

### 2.3 Bloqueos propios de cada página (build, capa 3, rutas no privadas)

| Causa | Archivo:línea |
|---|---|
| `await searchParams` arriba de la página | `(public)/login/page.tsx:31`, `(public)/signup/page.tsx:46` (`params` en :45), `(public)/deletion-status/page.tsx:39` |
| `await params` arriba de la página | `(public)/invite/[token]/page.tsx:37` |
| `useSearchParams()` en Client Component fuera de `Suspense` | `features/auth/components/EmailConfirmedHandler.tsx:30` (`/auth/email-confirmed`) |
| `await params` + `requireAuth` en páginas de impresión (el layout `(print)` no tiene sesión) | `(print)/.../orders/[orderId]/print/page.tsx:12`, `.../refund-receipt/page.tsx:12`, `(print)/.../cash-shifts/[shiftId]/print/page.tsx:23` |

### 2.4 Lo que aparecerá debajo de `PrivateShell` (estático, tapado en el build)

- `features/layout/components/private-shell.tsx:71`: `headers()` (`x-pathname`, para la compuerta de borrado de
  cuenta). Además lee Prisma sin caché: términos (`:83`), suscripción (`:97`), primera tienda (`:104`).
- `app/[locale]/(private)/stores/[subdomain]/layout.tsx`: `await params` (`:70`), `getStoreLayoutDataAction`
  (sesión + permisos, `:72`), `cookies()` del sidebar (`:80`) y `generateMetadata` con `requireAuth` (`:33`).
  Es el layout de **33 páginas** de tienda.
- `app/[locale]/(legal)/layout.tsx:7-8`: `await params` + `requireAuth`.
- Páginas: 47 hacen `await params` arriba, 21 `await searchParams`, 40 llaman a `requireAuth`/`createClient`.
  16 rutas ya tienen `loading.tsx` (cuenta como `Suspense` de la página, no del layout).
- Sync-IO en render: `stores/[subdomain]/analytics/balance/page.tsx:48` (`new Date()`, después de leer
  sesión: probablemente no molesta), `(public)/invite/[token]/page.tsx:53` (ídem).

### 2.5 Qué causas compartidas destraban más

1. **Idioma (capas 1 y 2):** 81 rutas. Una sola decisión (❓4) arregla el `lang` del `<html>` y next-intl a la vez.
2. **Sesión en `PrivateShell` (capa 3):** 52 rutas. Es el bloqueo "legítimo": el área privada depende del
   usuario. Se resuelve con `Suspense` + compuertas o se deja bloqueante a propósito (❓1).
3. **Pie público con `new Date()`:** 13 rutas, y **es obligatorio** aun con la opción incremental.
4. **Layout de la tienda pública:** 8 rutas (❓2).
5. **Layout de tienda privada:** 33 rutas, aparece después de (2).

## 3. Zonas

| Zona | Rutas | Dueño | Nota |
|---|---|---|---|
| Tienda pública (`app/[locale]/s/`) | 8 + layout | Horacio | Regla: no se toca sin OK. **Las 3 `revalidate` obligan a tocarla igual** (❓2). Su caché actual (M28) es ISR de 10 min + `revalidatePath` desde campañas y productos + ruta `/api/storefront/revalidate-campaigns` |
| POS | `(private)/new-sale`, `stores/[subdomain]/operations/cash-registers` (+ `shifts/[shiftId]`), `settings/pos`, `(print)/.../cash-shifts/[shiftId]/print`, impresiones de órdenes | Horacio | Datos de caja y montos: privados |
| Resto del área privada | 45 páginas: productos, stock, vencimientos, perfil, notificaciones, analíticas, empleados, sucursales, ajustes, legales | Arturo | |
| Públicas (`(public)`, `u/`, `(legal)`) | 18 | Arturo (legales, perfil) | |
| **Compartido por todos** | `app/layout.tsx`, `app/[locale]/layout.tsx`, `locale-providers.tsx`, `i18n/request.ts`, `private-shell.tsx`, `public-shell.tsx`, `landing-footer.tsx`, `stores/[subdomain]/layout.tsx`, `app/not-found.tsx`, `next.config.ts` | — | Cualquier cambio acá le cambia el render a todas las zonas: avisar a Arturo antes |

## 4. Opciones de la skill

### A. Incremental (recomendada)

Un primer PR que prende Cache Components y no cambia nada visible:
1. migra las 4 configuraciones de segmento (2.1);
2. corre el codemod `cache-components-instant-false` (pone `export const instant = false` con un
   `// TODO: Cache Components adoption` en cada `page`/`layout` de servidor; ~91 archivos);
3. arregla lo que el codemod no tapa: el `new Date()` del pie (13 rutas) y, si se confirma, el de las legales;
4. `next build` en verde.

Después, una rama/PR por feature sacando los `instant = false` de arriba hacia abajo.

**Por qué:** bloquean 81 de 81 rutas, las causas están en layouts compartidos por las dos zonas, y trabajan dos
personas en paralelo. Un PR chico y reversible deja `dev` funcionando con el flag desde el primer día; los TODO
quedan como cola de trabajo.

### B. Todo en una rama

Prender el flag y arreglar ruta por ruta hasta que el build pase, sin opt-outs. Con 82 rutas y 5 layouts
compartidos, la rama queda abierta semanas, choca con todo lo que se mergee mientras tanto y no se puede
mergear a medias. **No recomendada** para este tamaño.

## 5. Riesgos de seguridad de caché (sección 3 del estándar)

Lo que **nunca** puede quedar en un `"use cache"` sin la tienda/usuario en la clave y el permiso chequeado afuera:

- **Sesión y compuertas de `PrivateShell`:** usuario, cuenta anonimizada, borrado pendiente, términos aceptados,
  suscripción/plan, primera tienda. Si se cachea algo de acá, la clave lleva `dbUser.id` y las compuertas
  (`redirect`) siguen corriendo en cada request, fuera del caché.
- **Layout de tienda privada:** `getStoreLayoutDataAction` mezcla datos de la tienda con permisos del empleado
  (`sidebarAccessContext`) y notificaciones **por usuario** (`recentEvents`, `unreadEventCount`). El filtrado
  por permiso (`canSeeExpiry`, `canSeeOrders`, líneas 84-99) tiene que quedar fuera de cualquier caché.
- **POS y caja:** turnos, montos, arqueos, impresiones de caja y órdenes. No se cachean.
- **Órdenes, clientes, compradores** (`profile/my-orders`, `s/[subdomain]/my-orders`, `orders/[orderId]`,
  `checkout`, `descargas/[token]`): privados por comprador o por token.
- **Tienda pública:** precio, promos y stock se leen "en vivo" por M25/M28. Si se pasa a `"use cache"`, la clave
  lleva la tienda (subdominio) y **cada** acción que hoy hace `revalidatePath` de la tienda tiene que invalidar
  la etiqueta nueva (tabla etiqueta → mutaciones en el plan). Un precio viejo se cobra distinto de lo anunciado
  (M28).
- **next-intl / idioma:** si algo traducido se cachea, el idioma entra como argumento (si no, un usuario en `en`
  ve el texto en `es` cacheado por otro).
- **Lo que sí es candidato a caché** (público, sin usuario): contenido legal (`legalContent` por tipo),
  traducciones, datos públicos de la tienda por subdominio, perfil público `/u/[username]` (sin el header que
  depende de la sesión).
- `instant = false` y `Suspense` son decisiones de render: **no** reemplazan `requireAuth` ni los chequeos de
  permiso de cada página.

## 6. Preguntas ❓

**Respuestas del usuario (2026-11-17):**
- ✅ **❓1:** opción a), opt-out y un PR por feature. **Agrupación aprobada (≈12 PRs), una rama por PR**, cada
  una cortada de `dev` **después de mergear la anterior** (sin ramas apiladas). El PR 1 lleva también el spec y el
  plan.

  | # | PR | Alcance |
  |---|---|---|
  | 1 | Base | Flag prendido con todo en `instant = false` (codemod) + lo obligatorio: las 4 configuraciones de segmento, el `new Date()` de `landing-footer.tsx` y `partialPrefetching` (ver ❓5) |
  | 2 | Idioma | Layout raíz a `app/[locale]/layout.tsx` + `next/root-params` (❓4) |
  | 3 | Públicas | Landing, legales, auth (login, signup, reset, invite, deletion-status, email-confirmed…) |
  | 4 | Shell privado | `PrivateShell` + `/notifications` y `/reply` |
  | 5 | Layout de tienda | Layout de `stores/[subdomain]` + docs, guía, soporte, historial |
  | 6 | Dashboard y `/stores` | |
  | 7 | Perfil | 13 páginas |
  | 8 | Productos | 7 páginas |
  | 9 | Órdenes y analytics | 4 páginas + impresiones |
  | 10 | Operaciones | 8 páginas, incluye caja |
  | 11 | Configuración de tienda | 8 páginas |
  | 12 | POS (`/new-sale`) | |
  | 13 | Tienda pública | Solo con OK explícito (❓2) |
- ✅ **❓2:** opción a). En el primer PR solo se quitan las 3 `revalidate` y la tienda pública queda dinámica con
  `instant = false`. Su adopción real va en un PR propio, con OK explícito.
- ✅ **❓4:** opción a). El layout raíz pasa a `app/[locale]/layout.tsx` y el idioma se lee con
  `next/root-params` en `i18n/request.ts`, con respaldo para acciones y route handlers.
- ✅ **❓7:** opción a). Esqueleto estático en el área privada, feature por feature.
- ✅ **❓3:** opción a). Se quita `dynamic = 'force-dynamic'` de `email-confirmed` y `EmailConfirmedHandler` va
  dentro de `Suspense`.
- ✅ **❓5:** opción b), **`partialPrefetching: true` desde el PR 1** (decisión del usuario, en contra de la
  recomendación). Consecuencias que el plan tiene que cubrir:
  - con el flag prendido, los `<Link>` precargan el App Shell compartido;
  - `prefetch={true}` puede resolver contenido de la URL que esté cacheado;
  - el plan del PR 1 tiene que relevar los `<Link prefetch>` existentes y qué precarga cada uno hoy;
  - la verificación de cada etapa tiene que mirar también la navegación del cliente entre rutas, no solo la carga
    inicial;
  - la skill `next-partial-prefetching-adoption` queda como referencia del planner para esa parte (auditar
    `Link prefetch={true}` y preservar lo que hoy se precarga).
- ✅ **❓6:** el orden es el de la tabla de ❓1.
- ✅ **❓8 (surgió en `reviews/plan-review-1.md`, bloqueante 2):** con Cache Components, `<Activity>` conserva el
  estado de hasta 3 rutas visitadas aunque cambie la cuenta. Decisión: **en el PR 1, cerrar sesión hace una
  recarga completa (`window.location.assign`) en el menú del panel (`user-avatar-menu.tsx`) y en el botón de la
  tienda pública (`storefront-account-menu.tsx`)**. En la tienda pública se toca solo ese botón; el usuario lo
  autoriza explícitamente.
- ✅ **❓9:** opción a). La misma recarga completa también en `storefront-mobile-menu.tsx` (el mismo botón de la
  tienda, en celular), `AccountRemovedHandler.tsx` y `danger-zone-container.tsx`. Las dos últimas son zona de
  Arturo y se le avisa.
- ✅ **❓10:** opción a). En el PR 1, el login exitoso también hace una recarga completa: `LoginForm` y el reclamo
  de pedidos de `handle-login.action.ts`. Es zona de Arturo (auth) y se le avisa.

**❓1. ¿Cómo querés los PRs?**
- a) Un PR primero que prende Cache Components con todo en opt-out (`instant = false`) y arregla solo lo
  obligatorio; después un PR por feature. **(Recomendada)**
- b) Todo en esta rama hasta que no quede ningún opt-out.

**❓2. La tienda pública: ¿entra, y cómo se reemplaza el `revalidate = 600` de M28?**
Entrar entra sí o sí: con el flag prendido esas 3 páginas no compilan.
- a) En el primer PR, solo quitar las 3 `revalidate` y dejar las páginas dinámicas (se renderizan en cada
  visita; los precios siempre frescos, más carga a la base). La tienda queda con `instant = false` y su
  adopción real va en un PR propio más adelante, con tu OK. **(Recomendada: no cambia lo que ve el comprador y
  no inventa invalidaciones nuevas en el primer PR)**
- b) Reemplazar ya el respaldo ISR por `"use cache"` + `cacheLife('minutes')` + etiquetas por tienda, y pasar los
  `revalidatePath` de campañas/productos a `revalidateTag`/`updateTag`. Más rápido para el comprador, pero toca
  M25/M28 y su plan de prueba manual.
- c) Dejar la tienda para el final, con la opción a) como parche mínimo.

**❓3. ¿Qué hacemos con `email-confirmed` (`dynamic = 'force-dynamic'`)?**
- a) Quitar la línea: con Cache Components lo que no se cachea ya es dinámico, y el handler lee la query en el
  cliente; envolver `EmailConfirmedHandler` en `Suspense` (lo pide `useSearchParams`). **(Recomendada)**
- b) Quitarla y dejar la página en `instant = false`.

**❓4. ¿Cómo se resuelve el idioma (capas 1 y 2, las 81 rutas)?**
- a) Pasar el layout raíz a `app/[locale]/layout.tsx` (con `<html lang={locale}>`) y leer el idioma en
  `i18n/request.ts` con `next/root-params`, con respaldo a `requestLocale` para acciones y route handlers (donde
  `root-params` no existe). Hay que reubicar `app/page.tsx` (redirect a `/es`, que el proxy ya cubre),
  `app/not-found.tsx` y `app/global-error.tsx`. Arregla `lang` y las 193 llamadas de next-intl de una vez.
  **(Recomendada)**
- b) Mantener la estructura y pasar `locale` explícito a cada `getTranslations`/`getLocale`/`getMessages`
  (≈200 llamadas en 120 archivos) y al provider. Mucho más ruido y fácil de olvidar en código nuevo.
- c) Dejar todo con `instant = false` y no resolverlo (las rutas siguen bloqueando por idioma).

**❓5. `partialPrefetching`: el build pide decidirlo explícitamente.**
- a) `partialPrefetching: false` por ahora y adoptarlo después con su propia skill
  (`next-partial-prefetching-adoption`), cuando las rutas ya tengan esqueleto. **(Recomendada: un cambio a la vez)**
- b) `true` desde el primer PR.

**❓6. Orden de las features (después del primer PR).**
- a) **(Recomendada)** 1) idioma y layout raíz (❓4) → 2) públicas de marketing y auth (`(public)`, sin sesión, se
  ven en el esqueleto) → 3) `PrivateShell` (sesión en `Suspense`, compuertas intactas) → 4) layout de tienda
  privada → 5) features privadas de a una, empezando por las de solo lectura (docs, guide, support, analytics) y
  dejando POS y caja al final → 6) tienda pública (solo con tu OK, ❓2).
- b) Empezar por el área privada, que es donde se usa la app todos los días.

**❓7. Área privada: ¿se busca esqueleto o se deja bloqueante a propósito?**
- a) Ir a esqueleto estático (header/nav en el shell, datos del usuario en `Suspense`), feature por feature.
  **(Recomendada a mediano plazo)**
- b) Dejar `(private)` con `instant = false` documentado como "bloqueo deliberado" y concentrar la adopción en
  lo público. Más rápido; no mejora la navegación del panel.
