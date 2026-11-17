# Auditoría del bundle del cliente — 2026-11-17

Skill: `next-bundle-optimizer`, **modo auditoría** (no se cambió código de la app).
Rama: `feature/next-optimizations` · Next 16.4.6 (Turbopack).

## Alcance y método

- **Alcance:** toda la app (107 rutas), JS que se manda al navegador.
- **Snapshot:** `audit-before-2026-11-17` (`next analyze --output --snapshot ...`), exportado con
  `next analyze export` a JSONL comprimido (510.105 registros).
- **Métrica:** bytes comprimidos **atribuidos** por el analizador a cada archivo fuente dentro de los
  chunks `[client-fs]` de los grupos `bootstrap` y `render_dependent` de cada ruta. Cada chunk se cuenta
  una sola vez por ruta.
- **Qué tipo de evidencia es:** evidencia de build. No es una medición de red ni de tiempos. Para afirmar
  ahorros reales hace falta medir en el navegador (next-dev-loop) antes y después de cada cambio.

### Ojo con los totales por ruta

`render_dependent` significa "puede hacer falta en el primer render **o más tarde**". En las rutas públicas
(por ejemplo `/[locale]/login`, unos 782 KB) cerca de 370 KB corresponden a los grupos de `app/not-found.tsx`,
que usa `PrivateShell` y por eso trae el header privado, el asistente IA, la navegación, etc. Esos grupos
solo se cargan si se muestra un 404, así que **los totales por ruta son un techo**, no lo que el navegador
descarga siempre. Los candidatos de abajo sí están en el camino de render de sus rutas, porque los traen
layouts o componentes que se montan siempre.

### Panorama (techo, KB comprimidos)

| Grupo de rutas | Inicial (bootstrap + render_dependent) |
|---|---|
| `/[locale]/stores/[subdomain]/*` (33 rutas del panel de tienda) | 1.149 – 1.331 |
| `/[locale]/dashboard` | 1.139 |
| `/[locale]/new-sale` (POS) | 936 |
| `/[locale]/stores` | 909 |
| Perfil, auth y páginas públicas | 600 – 820 |
| Tienda pública `/[locale]/s/[subdomain]/*` | 636 – 799 |

Lo común a todas las rutas (bootstrap de Next + React) son 164 KB.

## Candidatos (de mayor a menor impacto)

### 1. `sha256` en el barrel de utils arrastra los polyfills de `crypto` de Node — ~123 KB, 35 rutas

- **Fuente:** `features/global/utils/hash.ts` importa `createHash` de `node:crypto`. Lo reexporta
  `features/global/utils/index.ts` (línea 17).
- **Cadena (sincrónica, del grafo):** componentes cliente que importan algo del barrel →
  `features/global/utils/index.ts <locals>` → `hash.ts` → `next/dist/compiled/crypto-browserify`
  (+ `stream-browserify`, `util`, `buffer`).
  - `store-basic-info-step.tsx` importa `slugify` ← create-store-form ← `store-stats.tsx` (dashboard) y `create-store-button`
  - `basic-info-step.tsx` importa `slugify` ← formulario de producto ← `store-header-toolbar.tsx` (layout de tienda)
  - `product-reviews.tsx` importa `formatNumber`
- **Bytes atribuidos:** crypto-browserify 101,0 + stream-browserify 11,9 + util 9,5 ≈ **122 KB** en cada una
  de las 35 rutas (`/dashboard`, `/stores` y las 33 de `/stores/[subdomain]`). `buffer` (6,9 KB) se queda
  igual porque también lo trae `@supabase/storage-js`.
- **Alcanzabilidad:** el único importador de `crypto-browserify` en el cliente es `hash.ts`, y el único
  importador de `hash.ts` en el cliente es el barrel. Quitar la reexportación corta todos los caminos.
- **Arreglo propuesto:** borrar `export { sha256 } ...` del barrel. El único uso (`app/api/mercadopago/route.ts`)
  ya importa directo desde `@/features/global/utils/hash`. Opcional: agregar `import 'server-only'` en
  `hash.ts` para que no vuelva a pasar.
- **Riesgo:** bajo. Sin cambio visible.
- **Comprobaciones:** typecheck; snapshot "después" que confirme que `crypto-browserify` no aparece en
  ningún output del cliente; abrir `/dashboard` y una ruta `/stores/[subdomain]` con next-dev-loop.

### 2. `zod` entra al cliente por el barrel de schemas de productos — ~28 KB, 33 rutas

- **Fuente:** `options-variants-step.tsx:60` importa `simpleVariantSchema` desde `@/features/products/schemas`.
  El barrel también exporta `scan-product.schema.ts`, el schema zod del escaneo con IA, que se usa del
  lado servidor.
- **Cadena:** `options-variants-step.tsx` → `features/products/schemas/index.ts <locals>` →
  `scan-product.schema.ts` → `zod/v4`.
- **Bytes atribuidos:** zod ≈ 27,7 KB (medido en `/dashboard`), presente en 33 rutas.
- **Arreglo propuesto:** importar `simpleVariantSchema` directo de `@/features/products/schemas/product.schema`
  y/o sacar `scan-product.schema` del barrel (sus usos ya importan directo).
- **Riesgo:** bajo. Sin cambio visible. Antes de dar por hecho el ahorro hay que confirmar que ningún otro
  componente cliente use zod.

### 3. Formulario de crear producto montado en el layout de la tienda — ~22 KB + dependencias, 33 rutas

- **Cadena:** `store-header-toolbar.tsx` (header de todas las rutas `/stores/[subdomain]`) →
  `products/components/create-form/index.ts` → `create-product-form-dialog.tsx` / `create-product-form.tsx`
  → los 5 pasos, incluido `options-variants-step.tsx` (8,7 KB solo).
- **Bytes atribuidos:** archivos de `create-form` y `shared/product-form` ≈ 21,8 KB, más lo que solo usa
  este formulario (parte de react-hook-form, validaciones, cámara/escáner, etc.).
- **Arreglo propuesto:** cargar el contenido del diálogo con `next/dynamic` / `import()` recién cuando el
  usuario lo abre. El botón se queda donde está. Mismo patrón para `create-store-form` en `/dashboard` y
  `/stores`.
- **Cambio de comportamiento:** el primer "Crear producto" puede tardar un instante en abrir. **Necesita
  tu OK.** Hay que cortar los tres caminos (`store-header-toolbar`, `product-list-container`,
  `add-product-button-gate`) para que el ahorro sea real.

### 4. Asistente IA: vistas del chat + Markdown en todo el área privada — hasta ~60 KB

- **Cadena:** `private-shell.tsx` (layout de `(private)`) monta `AiAssistantPanel`, que importa en forma
  sincrónica todas las vistas (`chat-thread-view`, `conversation-*`, `quota-*`). `chat-message-list.tsx`
  importa `react-markdown` (micromark, mdast, hast…).
- **Bytes atribuidos en `/dashboard`:** markdown ≈ 56,7 KB; vistas del panel ≈ 6,2 KB (`features/ai-assistant`
  completo ≈ 25 KB).
- **Arreglo propuesto:** dejar sincrónicos el disparador (la mascota y la burbuja) y cargar las vistas del
  chat con `import()` la primera vez que se abre el panel.
- **Cambio de comportamiento:** la primera apertura del panel carga código. **Necesita tu OK.**
  `react-markdown` sigue haciendo falta en las pantallas de textos legales, que lo importan por su cuenta.

### 5. Enums de Prisma en el cliente — ~24 KB, 35 rutas

- **Fuente:** 27 archivos del cliente importan *valores* de enums desde `@prisma/client` (por ejemplo
  `productFields.ts`: `AttributeType, ProductStatus`; `cash-movement.schema.ts`: `CashMovementCategory,
  CashMovementType`). Eso trae `@prisma/client/index-browser` + `@prisma/client-runtime-utils` (con Decimal.js).
- **Bytes atribuidos:** 13,9 + 9,0 ≈ 23 KB.
- **No es una filtración:** `index-browser` es la versión de Prisma pensada para el navegador.
- **Arreglo posible:** constantes propias del cliente, o el generador `prisma-client` de Prisma 7 con
  export de enums aparte. Toca muchos archivos y hay riesgo de que las constantes se desincronicen del
  schema. **Prioridad media; conviene decidirlo aparte.**

### Informativos (no propongo cambio ahora)

- **framer-motion + motion-dom ≈ 75 KB en todas las rutas.** Se podría reducir con `LazyMotion` + `m`,
  pero es un refactor amplio de animaciones.
- **recharts ≈ 88 KB, solo en 2 rutas** (`analytics` y detalle de producto). El gráfico se ve al cargar;
  diferirlo solo tiene sentido si está debajo del pliegue.
- **Cliente de Supabase en el navegador ≈ 40 KB** (auth-js, realtime, storage). Hace falta para la sesión
  y las notificaciones en tiempo real.
- **xlsx** ya se carga en forma diferida (`analytics-csv-export.tsx`, import async).
- **`app/not-found.tsx` con `PrivateShell`:** infla el techo de todas las rutas públicas. Solo afecta a
  quien ve un 404, así que no es prioritario.

## Resultados del modo arreglo (candidatos 1 y 2)

Para cada fix se comparó un snapshot "después" contra el anterior, con el mismo alcance (todas las rutas)
y la misma métrica.

| Fix | Snapshot | Rutas que bajan | Por ruta | Rutas que empeoran | Patrón aún en el cliente |
|---|---|---|---|---|---|
| 1 · `sha256` fuera del barrel de utils | `audit-after-fix1-2026-11-17` | 35 | −127 a −134 KB | 0 | `crypto-browserify`/`stream-browserify`/`util`: 0 KB |
| 2 · import directo de `simpleVariantSchema` | `audit-after-fix2-2026-11-17` | 33 | −28,2 KB | 0 | `zod`: 0 KB |

La ruta pública `/[locale]/s/[subdomain]/products/[slug]` también bajó 134 KB con el fix 1, por
`product-reviews.tsx`.

**Verificación:**
- **Build y tests:** `tsc --noEmit` sin errores y `get_compilation_issues` vacío. 65 de 68 archivos de
  tests relacionados pasan; los 3 de media que fallan también fallan sin estos cambios.
- **Navegador** (next-dev-loop: `agent-browser` + `/_next/mcp`):
  - `/es/dashboard` y `/es/stores/<tienda>/products` cargan sin errores del servidor ni de la consola.
  - En el formulario de crear producto, el slug se genera desde el nombre (`slugify`).
  - El paso de opciones, que usa `simpleVariantSchema`, valida y guarda un producto simple físico de
    principio a fin.
  - El caso de precio inválido no quedó probado en el navegador: con `fill ""` no se disparó el cambio en
    el formulario. El cambio es solo de ruta de import (es el mismo objeto), así que no debería cambiar el
    comportamiento.

## Resultados del modo arreglo (candidatos 3 y 4, con precarga)

**Qué se hizo:**
- **Fix 3:**
  - Las fases del diálogo de crear producto (método, formulario, escaneo, IA, importación y los diálogos
    de código de barras) y el contenido del diálogo de editar producto se cargan con `next/dynamic`, solo
    después de abrir el diálogo por primera vez.
  - Los loaders están en `features/products/utils/preload-product-forms.ts`. El botón que abre el diálogo
    precarga el código con `pointerenter`, `focus` o `touchstart`. Al abrir editar, la descarga arranca en
    paralelo con el pedido del producto.
  - `store-header-toolbar` y `product-list-container` dejan de importar por el barrel `create-form`, que
    reexportaba los pasos.
- **Fix 4:**
  - Las vistas del panel de Navi (chat con Markdown, historial, conversación, cupo y conversación llena)
    se cargan con `next/dynamic`.
  - Los loaders están en `features/ai-assistant/utils/preload-navi-panel.utils.ts`. El disparador flotante
    y el botón de la barra inferior precargan el chat.
- **Problema descubierto en el camino:** un Server Component que importa un barrel convierte **cada
  export `'use client'` del barrel** en referencia de cliente del layout. Pasaba en dos lugares, y se
  cambiaron por imports directos:
  - `private-shell.tsx` importaba el panel desde el barrel `ai-assistant-panel`, que trae todas las vistas.
  - `stores/[subdomain]/layout.tsx` importaba `StoreHeaderSkeleton` desde el barrel
    `@/features/stores/components`, que trae `stores-grid` con la tarjeta de Navi y su Markdown, el
    formulario de crear tienda, la lista de tiendas, etc.

**Medición** (snapshots `audit-after-fix3-…` y `audit-after-fix4c-…`, misma métrica que antes):

| Cambio | Rutas | Por ruta |
|---|---|---|
| Fix 3 | 30 rutas de `/stores/[subdomain]` + `/dashboard` | −85 a −88 KB |
| Fix 3 | lista de productos / promociones | −67 / −71 KB |
| Fix 3 | detalle de producto y de variante (usan partes del formulario) | −33 KB |
| Fix 4 + barrels | rutas de `/stores/[subdomain]` | −76 a −113 KB (sin Markdown) |
| Fix 4 + barrels | login, signup, reset, `/[locale]`, `/u/[username]` | −85 KB (casi todo era el techo del 404) |
| Fix 4 + barrels | `/dashboard` · `/stores` | **+7,7 · +11,3 KB** |
| Fix 4 + barrels | tienda pública `/s/[subdomain]/*` (8) · `/legal` | **+5,5 · +5,7 KB** |

Los aumentos son código duplicado al partir los chunks:
- En `/dashboard` y `/stores`, `use-navi-chat`, el diálogo y el avatar quedan tanto en el chunk diferido
  como en la tarjeta de Navi de la página, que se sigue cargando de forma sincrónica porque es visible.
- En la tienda pública, el `select` de Radix pasa a otro chunk.

No se tocó código de la tienda pública. El balance sigue siendo muy favorable, pero los aumentos quedan
pendientes de revisar (por ejemplo, diferir también la tarjeta de Navi del dashboard por debajo del
pliegue).

**Verificación en el navegador** (next-dev-loop, tienda de prueba):
- **Precarga:** sin interacción no se pide ningún chunk del diálogo. Al pasar el puntero por "Crear
  producto" se descargan los del formulario, y al pasarlo por Navi los del chat (incluido `micromark`).
- **Crear producto:** abre en la selección de método, "Continuar" lleva al formulario y "Cancelar" lo
  cierra.
- **Editar producto:** abre con los datos cargados.
- **Navi:** abre el chat ("Escribí tu consulta…").
- **`/dashboard`:** muestra la tarjeta de Navi en la página.
- **Errores:** con la consola limpia no hubo errores, y `get_errors` y `get_compilation_issues` vinieron
  vacíos.
- **Sin verificar:** el drawer de Navi en el celular.

## Barrels importados desde Server Components (barrido completo)

Un script recorrió `app/`, `features/` y `lib/` buscando archivos sin `'use client'` que importan un
`index.ts` que reexporta componentes `'use client'`. Encontró 71 imports en 60 archivos. Se descartaron:
- los barrels que exportan un solo componente cliente (es el que se usa);
- los barrels que se importan entre sí;
- la tienda pública (`app/[locale]/s/`), que `AGENTS.md` pide no tocar.

Quedaron 21 imports en 18 archivos.

**Aplicados** (15 archivos, snapshot `audit-barrels-nolayout-2026-11-17`): páginas de auth (`login`,
`signup`, `reset-password`, `reset-password/update`, `account-removed`, `auth/email-confirmed`), perfil
(`profile`, `account`, `email`, `password`, `billing`, layout de perfil), `analytics`, `history` y
`product-details-card`. Ninguna ruta empeoró, y en total bajan unos 1.300 KB:

| Rutas | Por ruta |
|---|---|
| `auth/email-confirmed` · `profile/account` · `account-removed` | −160 · −152 · −104 KB |
| `login` · `signup` · `reset-password` · `profile/password` · `profile/email` | −72 a −77 KB |
| detalle de producto · `profile` | −47 · −26 KB |
| tienda pública (8 rutas, sin tocar su código) | −19 KB |
| `reset-password/update` · `profile/billing` · `/dashboard` | −13,5 · −7,5 · −5,7 KB |

**Probados y descartados:** los imports por barrel de `private-shell.tsx` (`layout/components`,
`keyboard-shortcuts`, `bottom-nav`), de `private-header-nav.tsx` y de `StoreHeaderWrapper` en el layout de
tienda. Con ellos, 47 rutas privadas subían ~11 KB porque `next/image` y el popover de Radix quedaban
duplicados en dos chunks, mientras que sin ellos ninguna empeora. Esos componentes del layout se usan casi
todos en todas las páginas, así que el barrel no traía casi nada de más.

**Verificación:** `tsc` sin errores.
- Con sesión: `/profile`, `account`, `email`, `password`, `billing`, `analytics`, `history` y `products`
  de la tienda de prueba cargan sin errores de consola.
- Sin sesión: `login` (muestra sus campos y los botones de Google y Facebook), `signup`,
  `reset-password`, `reset-password/update`, `auth/email-confirmed` y `account-removed` cargan sin
  errores. `account-removed` redirige al login con un mensaje.
- Tests: 62 de 65 archivos relacionados pasan. Los 3 que fallan (`analytics-top-products`,
  `login-form.integration`, `signup-form.integration`) también fallan sin estos cambios.

## Medición real: build de producción de `dev` vs. esta rama

Hasta acá todos los números eran bytes atribuidos en el build. Para cerrar la etapa se midieron cargas
reales.

**Builds:**
- **base:** `dev` @ `4f073a0cb`, con Next 16.3.5 y sin ningún cambio.
- **rama:** `feature/next-optimizations` @ `ee82e5110`.

Cada uno se compiló con `next build` en su propio `git worktree` y se sirvió con `next start` (puertos
3101 y 3102), contra la misma base de datos.

**Condiciones:**
- Chromium headless de Playwright con la sesión de la tienda de prueba; `/login` sin sesión.
- Throttling de celular estilo Lighthouse: 150 ms de RTT, 1,6 Mbps de bajada, 750 Kbps de subida y CPU
  4× más lenta.
- Caché del navegador desactivada en cada carga, y una pasada de calentamiento del servidor antes de
  medir.
- Mediana de 3 cargas por ruta y build (7 en `/login` y `/profile/account`).

**Métricas:**
- **JS:** bytes transferidos de scripts (resource timing).
- **TBT:** suma de lo que pasa de 50 ms en cada tarea larga desde el FCP hasta 4 s después de `load`.
- **load:** `loadEventEnd`.

| Ruta | JS base → rama | FCP | LCP | TBT | load |
|---|---|---|---|---|---|
| `/login` | 445 → **370 KB** (−17 %) | 1792 → 1768 ms | 5412 → 5164 ms | 707 → 700 ms | 3679 → **3331 ms** (−9 %) |
| `/dashboard` | 959 → **706 KB** (−26 %) | 2180 → 2244 ms | 8328 → **6256 ms** (−25 %) | 1852 → **1201 ms** (−35 %) | 6395 → **5035 ms** (−21 %) |
| `/stores/<tienda>/orders` | 918 → **588 KB** (−36 %) | 2564 → 2368 ms | 3132 → 2848 ms | 2024 → **1361 ms** (−33 %) | 6848 → **4996 ms** (−27 %) |
| `/stores/<tienda>/products` | 908 → **561 KB** (−38 %) | 2564 → 2420 ms | 2968 → 2968 ms | 2328 → **1842 ms** (−21 %) | 6805 → **5057 ms** (−26 %) |
| `/profile/account` | 582 → **409 KB** (−30 %) | 2300 → 2280 ms | 2300 → 2400 ms | 831 → 773 ms | 4812 → **3878 ms** (−19 %) |

**Lectura:**
- **JS y carga completa:** el JS bajó entre 17 % y 38 %, y la página termina de cargar entre 0,35 y
  1,9 s antes en un celular simulado.
- **Interactividad:** en el panel (dashboard y tienda), el tiempo que el hilo principal pasa bloqueado
  baja entre 21 % y 35 %, porque hay menos JS para parsear y ejecutar. Esa es la ganancia que más se
  siente al usar la app.
- **Lo que no se mueve:** FCP casi no cambia, y LCP solo mejora en el dashboard. Esas métricas dependen
  sobre todo del HTML y de los datos del servidor, que es lo que ataca la etapa 2 (Cache Components),
  no el tamaño del JS.
- **Ruido:** el TBT varía bastante entre corridas. En `/profile/account`, con 3 corridas salía
  354 → 757 ms; con 7 quedó 831 → 773 ms.

## Pasada de comunidades → min-cut

Hice el análisis con razonamiento directo sobre importadores, sin correr un algoritmo de comunidades. Los
cuatro objetivos (polyfills de crypto, zod, formulario de producto, vistas del asistente IA) son regiones
con nombre claro, y sus caminos desde las raíces se explican con 1 a 3 aristas de importación, listadas
arriba. Un clustering completo no agregaba objetivos nuevos al nivel de este reporte. Si después se busca
exprimir más, queda pendiente correrlo sobre el grafo de `/stores/[subdomain]`.

## Escaneo de dependencias del cliente

| Fuente + importador cliente | Identidad emitida | Rutas | KB comp. | Disposición + evidencia |
|---|---|---|---|---|
| `features/global/utils/hash.ts` (`node:crypto`) ← barrel `features/global/utils` | `hash.ts [app-client]` + `crypto-browserify` | 35 | ~123 | **suprimido (tamaño, no filtración)**: función pura sin secretos; se ataca en el candidato 1 |
| `features/sales/data/pending-orders-queue.data.ts` | `[app-client]`, no emitido como miembro | 0 | 0,5 | **suprimido**: tiene `'use client'`, es la cola offline en IndexedDB del POS |
| `features/sales/data/pending-cash-shift-operations.data.ts` | `[app-client]`, no emitido | 0 | 0,4 | **suprimido**: misma cola offline (etapa 19) |
| `features/global/utils/action-wrapper.ts` (importa `@prisma/client`) | `[app-client]`, no emitido | 0 | 0 | **suprimido**: el tree-shaking lo elimina; no hay contenido en el output |
| `fire-log.ts` → `insert-activity-log.data.ts` → prisma | ausente del output cliente | 0 | 0 | **suprimido**: no aparece entre los módulos del cliente |
| `@prisma/client/index-browser` ← 27 archivos (enums) | `.prisma/client/index-browser.js` | 35 | 23 | **suprimido**: build de navegador intencional (solo enums); se ataca por tamaño en el candidato 5 |
| 212 referencias de Server Actions (`features/*/actions/data:<hash>`) | stubs `data:` generados | hasta 82 | 0 | **suprimido**: stubs de solo referencia, con 0 bytes atribuidos y sin contenido de implementación |
| `next/dist/server/request-meta.js [client]` | no emitido | 0 | 0 | **suprimido**: interno del framework |

## Posibles filtraciones de código solo-servidor

No se encontraron. Ningún módulo de `data/`, `services/`, `lib/prisma`, drivers (`pg`), SDKs de servidor
(`mercadopago`, `resend`, `svix`, IA) ni secretos aparece con contenido en un output del cliente.

## Brechas de evidencia y cobertura

- **Cobertura de outputs:** 195 `exact`, 33 `not_a_chunk`, 1 `unsupported`. Rutas: `entries` y `groups`
  `exact` en las 107.
- **Server Actions:** no mapeé uno por uno cada id `data:<hash>` a su acción fuente. Como todos tienen 0
  bytes atribuidos, no puede haber contenido de implementación en el cliente. Queda abierto solo el mapeo
  nominal.
- **Tiempos de carga y transferencia real:** no medidos. Los ahorros son bytes atribuidos en el build.
