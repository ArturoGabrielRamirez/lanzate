# Spec: Offline y PWA (primera fase)

Fecha del plan: 2026-12-05. Requisitos: `planning/requirements.md` (cerrados). Entrevista: `planning/interview.md`. Punto de partida del lado del aparato: `agent-os/audits/pos-point-8-offline-sales.md`.

Todas las rutas son desde la raíz del repo. Las referencias `archivo:línea` son del código de hoy (commit `111f9bbd5`).

---

## 1. Resumen

- **Se construye:** una PWA instalable (manifest, íconos, botón de instalar, instrucciones para iPhone), un **service worker propio** que guarda la cáscara de la app y las páginas de inicio para abrirlas sin red, una pantalla "sin conexión", un **almacenamiento en el aparato** (IndexedDB) con la precarga tras iniciar sesión (tiendas, sucursales, ajustes, medios de pago, top productos y **catálogo buscable**), el **POS abierto en frío** sobre esa base y la cola que ya existe, los dos inicios (`/dashboard` y `operations`) en solo lectura con "actualizado hace X", el cierre de sesión con aviso de pendientes, la revalidación de permisos al volver la red y un **indicador global** de estado (pendiente / sincronizado / rechazado).
- **No se construye:** `experimental.useOffline` (decisión ✅ 10.1), notificaciones push, sincronización en segundo plano con la app cerrada, aviso de "hay una versión nueva", lectura u escritura sin conexión del resto de la administración, ningún cambio en la tienda pública, ningún cambio de esquema de base de datos.
- **Cómo se abre una página sin red:** el service worker guarda el HTML ya armado por el servidor de las páginas permitidas (network-first) y todos los archivos estáticos de la compilación (precarga desde una lista generada en el build). No hay "cáscara" aparte: se sirve el mismo HTML que la persona vio la última vez, y el POS se vuelve a hidratar con los datos guardados en IndexedDB.
- **Lo que no pide el pedido pero hace falta:** el POS sin red hoy no puede **buscar productos** (la búsqueda es una acción del servidor), así que sin un catálogo guardado en el aparato el POS en frío abre pero no puede vender. El catálogo local es la parte más grande de este trabajo.
- **Tamaño:** 9 etapas (1, 2a, 2b y 3 a 8), unas 18 jornadas de mejor caso y unas 23,7 con un buffer del 30 % (sección 11). Decisión del usuario (D2, 10.11): **se hacen las 9 etapas y se mueve el lanzamiento público o la beta** hasta terminarlas; no hay corte para el 14-18/12. Las etapas siguen mergeándose una por una; las 2a y 2b se mergean y despliegan juntas (4.3, 11.3). D1 y D3 también están decididas (10.10 y 10.12).

---

## 2. Estado del código de partida

| Qué | Dónde | Estado y qué cambia |
|---|---|---|
| Viewport | `app/layout.tsx:14-18` | Solo `width`, `initialScale`, `interactiveWidget`. Sin `themeColor`. El layout raíz lo comparten el admin **y la tienda pública**: no se le agrega nada de PWA (ver 3.3) |
| Manifest, service worker, íconos 192/512 | — | No existen. Hay `app/icon.png` (256), `app/apple-icon.png` (180) y `public/brand/logo.png` (512, RGBA) |
| `next.config.ts` | `next.config.ts:1-80` | Sin opciones de offline. Desde la 2a solo suma `headers()` para `/sw.js` (corrección de la revisión de contraste) |
| Proxy | `proxy.ts:160-165` | El `matcher` ya excluye `api`, `_next/static`, `_next/image`, `favicon.ico`, `auth/*`, `sw\.js`, `manifest\.webmanifest` y extensiones `svg|png|jpg|jpeg|gif|webp` (la etapa 1 agregó las exclusiones de `sw.js` y `manifest.webmanifest`; sin ellas next-intl redirigiría `/sw.js` a `/es/sw.js`) |
| Layout privado | `app/[locale]/(private)/layout.tsx:1-30`, `features/layout/components/private-shell.tsx:49,148` | Todo se arma en el servidor. `PrivateShell` pide sesión, términos, suscripción y primera tienda (`:67-120`). Cambia: monta los proveedores y el arranque offline |
| Encabezado privado | `features/layout/components/private-header-nav.tsx:45-60` | Grupo derecho: atajos, idioma, tema, campanita, avatar. Cambia: suma el indicador global |
| Menú de usuario | `features/layout/components/user-avatar-menu.tsx:66-71` | `handleLogout` llama `handleLogoutAction` y navega. Cambia: pasa por el cierre con aviso |
| Otros cierres de sesión | `features/dashboard/components/logout-button.tsx:27-40` (exportado, **sin usar**), `features/auth/components/store-continue-actions.tsx:28-37` ("usar otra cuenta"), `features/profile/components/danger-zone-container.tsx:63-70` y `features/auth/components/AccountRemovedHandler.tsx:35-41` (cuenta eliminada; ya hacen `localStorage.clear()`) | Cuatro caminos más que terminan una sesión. Todos tienen que limpiar lo guardado |
| Acción de cierre | `features/auth/actions/handle-logout.action.ts:44-56` | Servidor: `signOut()` y log. Sin cambios |
| POS | `app/[locale]/(private)/new-sale/page.tsx:15-17`, `features/sales/components/pos-page.tsx` | `PosPage` es 100 % cliente; el servidor solo arma `PrivateShell`. **Todos los datos del POS llegan por acciones del servidor al montarse** |
| Arranque del POS | `features/sales/context/pos-startup-context.tsx:89-134` | `getPosStartupAction` dentro de `try/catch` (`:101-105`); si no responde: `startup = 'error'`, sin tienda, "Crear tienda". Cambia: cae al guardado (4.6) |
| Datos del cobro | `pos-startup-context.tsx:238-263`, `features/sales/context/pos-payment-methods-context.tsx`, `features/sales/utils/resolve-pos-methods-load.ts:11-20` | Sin red: estado `offline` y el diálogo ofrece "los seis" medios. Cambia: usa la lista guardada de la sucursal |
| Búsqueda del POS | `features/sales/hooks/use-pos-product-search.ts:33-46` | Sin red: lista vacía. Cambia: busca en el catálogo guardado |
| Código de barras | `features/sales/hooks/use-pos-barcode-handler.ts:76` | `getVariantByBarcodeAction` sin respaldo local. Cambia: busca por código en el catálogo guardado |
| Top productos | `features/sales/hooks/use-pos-top-products.ts:27-42` | Sin red conserva lo que ya mostraba. Cambia: si no mostraba nada, usa lo guardado |
| Totales del carrito | `features/sales/hooks/use-pos-cart-pricing.ts:60-130` | Sin red usa `estimatePosCartTotals` (`isEstimated`). **Sin cambios** |
| Cola de ventas | `features/sales/data/pending-orders-queue.data.ts`, `features/sales/types/offline-queue.types.ts:81-107` | Base `lanzate_pos`, tienda `pending_orders`. **La cola ya guarda `userId` y `storeId`** (`:104,107`; las operaciones de turno, `:256-262`) y `selectSyncCandidates` filtra por ambos (`features/sales/utils/select-sync-candidates.ts:19-50`). Ver hallazgo F1 |
| Sincronización | `features/sales/hooks/use-offline-order-sync.ts:93-342` | **Solo corre con el POS montado** (`pos-page-content.tsx:136`) y solo sube lo de la tienda elegida en el POS. Cambia: sube a un proveedor global (7.x) |
| Dueño de la cola | `features/sales/utils/get-queue-owner-id.ts:12-19` | `supabase.auth.getSession()`. Con el token vencido y sin red devuelve `null` (probable, a verificar en la etapa 3): la venta se guarda con `userId: 'unknown'` (`pos-checkout-form-content.tsx:292`). Cambia: respaldo con la sesión guardada |
| Error de sesión al subir | `features/sales/utils/classify-sync-error.ts:23` | `NOT_AUTHENTICATED` → `retry`. Correcto; falta avisarlo. Cambia: el estado de la cola lo expone (`needsLogin`) |
| Alta de ventas en frío | `pos-checkout-form-content.tsx:320` | `!navigator.onLine` o turno solo local → cola. **Sin cambios** |
| Barra y panel de la cola | `features/sales/components/pos-offline-queue-banner.tsx`, `pos-offline-queue-drawer.tsx:42`, montados en `pos-page-content.tsx:446,652` | Solo dentro del POS. Cambia: pasan a leer un contexto global |
| Indicador de red del POS | `features/sales/components/pos-header-indicators.tsx:53-61` | Solo `navigator.onLine`. Cambia: usa el hook de conectividad compartido |
| Servidor, conflictos | `features/sales/services/create-order-transaction.service.ts:278-640,734` | Una venta de la cola se **acepta** y los problemas quedan en `metadata.offline.warnings` (precio, pago corto, stock `STOCK_SHORT`, caja, etc.); avisa a la tienda (`:131`). Requisito 5 ya está cubierto. **Sin cambios** (10.7) |
| Turno de caja en el aparato | `features/cash-registers/utils/pos-cash-shift-device-storage.ts:20-21`, `use-my-cash-shift.ts` | `localStorage` por usuario y tienda (`pos:cashShift:`, `pos:openableRegisters:`). **Sin cambios**; entra en la lista de limpieza |
| Inicio del dueño | `app/[locale]/(private)/dashboard/page.tsx:46` y `.../stores/[subdomain]/operations/(home)/page.tsx:35-43` | Server Components. Casi sin escrituras: tarjetas y enlaces (`StoreStatsContainer`, `AdminPanelSection`, `BranchSetupChecklist`, `StaleShiftsHomeCard`). Cambia: se guardan por el service worker |
| Fechas "hace X" | `features/global/utils/date-formatting.ts` (`formatTimeAgo`) | Se reutiliza |
| Servicios para la precarga | `features/stores/services/get-user-pos-stores.service.ts`, `features/sales/services/get-pos-store-data.service.ts` (`resolvePosStoreAccess`, `loadPosStoreSections`), `features/sales/actions/get-pos-store-data.action.ts`, `get-top-products.action.ts` | Existen y se reutilizan tal cual |
| Búsqueda del servidor | `features/sales/data/search-pos-products.data.ts`, `features/products/utils/build-product-where.ts:44-51` | Contiene nombre, descripción, slug, SKU y código de barras; 20 resultados, `createdAt desc`. Se imita en local (sin descripción ni slug) |
| Conectividad | `grep navigator.onLine` | Solo 4 lugares sueltos. No hay hook compartido. Cambia: se crea |
| `/api/health` | `app/api/` | No existe. Se crea |
| Dependencias | `package.json` | Sin Workbox, Serwist ni `idb`. **No se suma ninguna dependencia** (10.2) |

---

## 3. Modelo de datos

### 3.1 Base de datos del servidor

**Sin cambios.** No hay modelos, enums ni campos nuevos en `prisma/schema.prisma`, ni migración, ni `onDelete` que revisar. Eso deja el trabajo fuera de la regla "migraciones" de la hoja de ruta (sección 3, punto 1) y de la zona de Arturo en ese punto.

### 3.2 Almacenamiento en el aparato (IndexedDB nueva, `lanzate_offline`)

Se crea una base **separada** de la cola (`lanzate_pos`), a propósito: el cierre de sesión borra una y conserva la otra ("conservar solo la cola"), y subir la versión de la cola obligaría a migrarla con ventas dentro. Formato: objetos tal cual (clonado estructurado de IndexedDB: conserva `Date`, sin JSON), un registro por clave. Es el mismo criterio de "por usuario y tienda" que ya usan las claves de `localStorage` del POS.

```ts
// features/offline/types/offline-storage.types.ts

/** Version of the shape of `value`. A record with another number is ignored (and replaced on the next preload). */
export const OFFLINE_SNAPSHOT_SCHEMA = 1

/** Object store `meta` (keyPath 'key'): one record, key 'session'. */
export interface OfflineSessionRecord {
  key: 'session'
  /** Supabase auth user id (the same id the queue uses as `userId`). */
  ownerId: string
  email: string
  locale: 'es' | 'en'
  /** What the person could do the last time the server answered. Offline, this is who they are. */
  stores: OfflineStoreAccess[]
  /** Moment of the last answer of `getOfflineSessionAction`. */
  validatedAt: string
}

export interface OfflineStoreAccess {
  id: string
  subdomain: string
  name: string
  /** Owner of the store, or an employee. */
  role: 'OWNER' | 'EMPLOYEE'
  /** Passed `resolvePosStoreAccess` (can_create_orders, enabled, not closed): the POS can be opened for it. */
  canSell: boolean
}

/** Object store `kv` (keyPath 'key'): small payloads. */
export interface OfflineSnapshotRecord<T> {
  /** See OFFLINE_KEYS below. */
  key: string
  ownerId: string
  schema: number
  savedAt: string // ISO, shown as "actualizado hace X"
  value: T
}

export const OFFLINE_KEYS = {
  posStores: 'pos:stores',                                   // PosStore[]
  posStoreData: (storeId: string) => `pos:storeData:${storeId}`,       // { branches, checkoutSettings, nextSaleNumber }
  posMethods: (storeId: string, branchId: string) => `pos:methods:${storeId}:${branchId}`, // BranchPaymentMethodRow[]
  posTop: (storeId: string) => `pos:top:${storeId}`,         // PosTopProduct[]
  catalogMeta: (storeId: string) => `catalog:meta:${storeId}`, // { productCount, complete }
  preloadStatus: 'preload:status',                           // last preload result per store
  recentSynced: 'queue:recentSynced',                        // last uploaded items, see 7.3
} as const

/** Object store `catalog` (keyPath ['storeId','productId'], index 'byStore' on storeId). One record per product. */
export interface OfflineCatalogProduct {
  storeId: string
  productId: string
  ownerId: string
  savedAt: string
  name: string
  imageUrl: string | null
  isDigital: boolean
  /** Product-level "track inventory" flag (the client combines it with the variant's through isStockTracked). */
  trackInventory: boolean
  createdAt: string // the server orders `createdAt desc`
  /** Lowercase, no diacritics: name + sku + barcode of every variant. The only field the search reads. */
  searchText: string
  variants: Array<{
    id: string
    sku: string
    barcode: string | null
    /** List price. Campaign prices are not saved: the server evaluates them when the sale is uploaded (point 4). */
    price: number
    trackInventory: boolean
    label: string | null
    /** Sum of the quantity per active branch, at `savedAt`. Display only, never blocks a sale. */
    stockByBranch: Record<string, number>
  }>
}
```

Qué **no** se guarda en el aparato: costo de las variantes (`cost`; el carrito offline usa 0 y el servidor calcula), descripciones, datos de clientes, órdenes, pagos ni nada de Mercado Pago (tokens, claves). El turno de caja sigue en `localStorage` como hoy.

Tamaño estimado: 5.000 productos con 2 variantes ≈ 3 a 5 MB en IndexedDB (nombre, SKU, código, stock por sucursal). Muy por debajo de los límites (ver 10.5, Safari).

Versionado: `OFFLINE_DB_VERSION = 1`; el cambio de forma se maneja con `schema` en el registro (un registro con otro `schema` se descarta, se vuelve a pedir en la precarga). No hay migración de datos: todo se puede volver a bajar.

### 3.3 Cachés del service worker (Cache Storage)

| Caché | Qué guarda | Estrategia | Límite |
|---|---|---|---|
| `lanzate-static-<BUILD_ID>` | Todo `/_next/static/**` de la compilación (`.js`, `.css`, fuentes, íconos) salvo mapas y archivos de más de 1,5 MB | Se llena al instalar (precarga) y se sirve **cache-first, ignorando `?dpl=` y otros parámetros** | Se conservan la compilación actual y la anterior |
| `lanzate-docs-v1` | HTML de las páginas permitidas (tabla de 4.3); la pantalla `/es/offline` y `/en/offline` NO vive acá, sino en `lanzate-offline-<BUILD_ID>` (se guarda en `install`, `CLEAR_DOCS` y el cambio de dueño no la tocan, `activate` borra las de otros builds) | **network-first** con tiempo de espera de 6 s, cae al guardado. Se guarda con `cache.put` y se lee con `match(..., { ignoreVary: true })` (Next responde con `Vary: RSC, Next-Router-State-Tree, ...`) | 1 entrada por ruta; se vacía al cambiar de usuario o cerrar sesión |
| `lanzate-images-v1` | `/_next/image*`, `/brand/*`, `/pwa/*` | stale-while-revalidate | 150 entradas (se borra la más vieja) |
| `lanzate-meta-v1` | Una entrada `meta/owner` `{ ownerId, locale }` del usuario dueño de `docs`, y **una entrada por cliente** `meta/serve/<clientId>` `{ savedAt }` para `GET_SERVE_INFO` (4.3). Nunca un mapa que se lea, modifique y reescriba: con navegaciones concurrentes perdería actualizaciones | `meta/owner` + hasta 10 entradas `meta/serve/*` (al pasar de 10 se borran las más viejas) |

Qué **no** se guarda nunca: respuestas de acciones del servidor (`POST`), pedidos RSC (`RSC: 1`, `?_rsc=`), `/api/*`, `/auth/*`, cualquier página fuera de la lista, respuestas con redirección (`response.redirected`, tipo `opaqueredirect` o estado 0) o con estado distinto de 200 (así nunca se guarda la pantalla de login bajo la ruta de una página privada).

### 3.4 Archivos nuevos que no son código

| Archivo | Para qué |
|---|---|
| `public/pwa/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Íconos del manifest. Se generan con `scripts/generate-pwa-icons.ts` a partir de `public/brand/lanzate-icon-*.svg` con `@resvg/resvg-js` (ya instalado), y **se commitean** |
| `public/sw.js` | Generado en cada build por `scripts/build-service-worker.ts`. **En `.gitignore`**. No existe en desarrollo (el registro solo corre en producción) |

---

## 4. Reglas del servidor y del cliente

Solo hay **dos acciones de servidor nuevas** (4.1 y 4.2, ambas de lectura, sin transacción ni bloqueos). El resto de las "reglas" vive en el aparato: se describen con el mismo formato (entrada, permisos, validaciones, bloqueos, efectos, errores) porque son las que evitan la carrera y la fuga de datos entre usuarios.

### 4.1 `getOfflineSessionAction` (servidor)

Quién soy y a qué tiendas puedo entrar, para guardarlo y para revalidar al volver la red.

- **Entrada:** ninguna (sin esquema Yup; la acción no recibe nada que validar).
- **Archivos:** `features/offline/actions/get-offline-session.action.ts`, `features/offline/services/get-offline-session.service.ts`.
- **Permisos:** solo sesión (`requireAuth(AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED)`). El acceso a cada tienda lo decide el servicio; nunca se devuelve una tienda sin acceso.
- **Servicio:**
  1. `getUserPosStoresService(userId)` (`features/stores/services/get-user-pos-stores.service.ts`): las tiendas donde es dueño o empleado.
  2. Por cada una (tope `OFFLINE_MAX_PRELOAD_STORES = 5`; el resto sigue en la lista con `canSell` calculado igual pero sin precarga), `resolvePosStoreAccess(store.id, userId)` (`features/sales/services/get-pos-store-data.service.ts`): `null` = `canSell: false`. Mismo patrón que `getPosStartupService`.
  3. `role`: `OWNER` si la tienda está en las del dueño (se comprueba con el dato que ya devuelve `findUserPosStoresData`; si no distingue dueño de empleado, se agrega un campo al `select` de ese data, sin cambiar a los demás llamadores: verificar al implementar).
- **Transacción y bloqueos:** ninguno (lectura).
- **Efectos:** ninguno (no escribe, no avisa, no registra actividad).
- **Salida:** `{ ownerId: authUser.id, email, stores: OfflineStoreAccess[], generatedAt }`.
- **Errores:** `AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED`; cualquier otro lo envuelve `actionWrapper`. Sin red, la acción rechaza y el cliente conserva lo último guardado (4.7).

### 4.2 `getPosOfflineCatalogAction` (servidor)

Una página del catálogo vendible de una tienda, para guardarlo en el aparato.

- **Archivos:** `features/sales/actions/get-pos-offline-catalog.action.ts`, `features/sales/schemas/pos-offline-catalog.schema.ts`, `features/sales/services/get-pos-offline-catalog.service.ts`, `features/sales/data/get-pos-offline-catalog.data.ts`, tipos en `features/sales/types/pos-offline-catalog.types.ts`.
- **Entrada (Yup):**
  ```ts
  export const posOfflineCatalogSchema = yup.object({
    storeId: yup.string().required(),
    /** id of the last product of the previous page; null for the first page. */
    cursor: yup.string().nullable().default(null),
    limit: yup.number().integer().min(50).max(500).default(300),
  })
  ```
  `validate(input, { abortEarly: false, stripUnknown: true })`, como `searchPosProductsAction`.
- **Permisos:** `requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)` + `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')`: **el mismo permiso y el mismo orden que `searchPosProductsAction`** (`features/sales/actions/search-pos-products.action.ts:24-32`). Quien no puede buscar en el POS no baja el catálogo.
- **Validaciones:** el límite está acotado; la tienda tiene que existir (la valida `requireStoreAccessForAction`).
- **Datos:** `getPosOfflineCatalogData({ storeId, cursor, limit })`: `prisma.product.findMany` con `where: buildBaseProductWhere({ storeId, status: POS_SEARCH_STATUS })` (el mismo `where` que la búsqueda, para que "vendible" nunca difiera), `orderBy: { id: 'asc' }`, `id: { gt: cursor }` dentro del `where` si hay cursor (sin `cursor`/`skip`: sigue bien si el producto del cursor se borra o archiva entre páginas), `take: limit + 1` (el sobrante dice si hay otra página). `select` mínimo: `id`, `name`, `createdAt`, `isDigital`, `trackInventory`, primera imagen, y por variante no borrada `id`, `sku`, `barcode`, `price`, `trackInventory`, valores de atributos e `inventory` (`where: { branch: { deletedAt: null } }`, solo `branchId` y `quantity`). **No se selecciona `cost`.**
- **Servicio:** convierte `Decimal` a número, arma `label` (valores unidos con " / ", igual que `searchPosProductsService`), y agrupa el stock por sucursal. Devuelve `{ products, nextCursor, generatedAt }`.
- **Transacción y bloqueos:** ninguno. Es lectura sin consistencia entre páginas: un producto creado mientras se pagina puede faltar hasta la próxima precarga. Aceptado (el servidor re-chequea todo al vender).
- **Efectos:** ninguno.
- **Errores:** claves existentes (`ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED`, `STORE_ERROR_MESSAGES.*` de `requireStoreAccessForAction`). Un error de acceso hace que la precarga **salte esa tienda y borre su catálogo guardado** (el acceso se perdió).

### 4.3 Service worker (en el aparato)

Código en `features/offline/sw/service-worker.ts`; las decisiones puras (qué ruta es de qué tipo, qué clave de caché usa, si una respuesta se puede guardar) viven en `features/offline/utils/sw-routing.ts` para poder probarlas con `bun run test`. Se compila con `scripts/build-service-worker.ts` (4.4).

**Qué intercepta** (`classifyRequest`):

| Pedido | Tratamiento |
|---|---|
| `navigate` a una ruta de la lista permitida (`/dashboard`, `/stores/<sub>/operations`, y desde la etapa 4 `/new-sale`, con o sin prefijo de idioma) | network-first con 6 s **usando `fetch(event.request)`**: las navegaciones llevan `redirect: 'manual'` y pasarle a `respondWith` una `Response` con `redirected === true` (por ejemplo la de `fetch(url)`) falla. Una `opaqueredirect` (sesión vencida, el proxy manda a login; o `/dashboard` sin idioma) se devuelve tal cual y **no** se guarda. Si responde bien y se puede guardar, se guarda **solo si la generación de `docs` no cambió desde que empezó la navegación** (ver "Generación de `docs`" abajo); si falla o vence, se sirve el guardado y se anota que esa navegación salió de la copia (`GET_SERVE_INFO`); si no hay, la pantalla `/<idioma>/offline` (en la etapa 2a, antes de que exista, se devuelve `Response.error()`, igual que hoy sin service worker) |
| `navigate` a otra ruta privada (`/stores/**`, `/profile/**`, `/notifications`, `/reply`, `/legal/**`) | solo red; si falla, `/<idioma>/offline` |
| `GET /_next/static/**` | cache-first sobre `lanzate-static-*` ignorando la query (Vercel agrega `?dpl=<id>`) |
| `GET /_next/image*`, `/brand/*`, `/pwa/*` | stale-while-revalidate, 150 entradas |
| Todo lo demás (POST de acciones, RSC, `/api/*`, `/auth/*`, login, tienda pública, `/sw.js`) | **no se intercepta** (el service worker ni llama a `respondWith`) |

Que la tienda pública no se vea afectada se cumple por construcción: no tiene ruta en la lista, y el service worker solo se registra desde el layout privado.

**Excepción documentada al requisito 14:** el service worker tiene alcance `/`, así que también atiende `/_next/static/**` y las imágenes (`/_next/image*`, `/brand/*`) de una página de tienda pública servida en el **mismo origen** que el admin (desarrollo, `localhost` o el dominio base). Es inocuo (los mismos archivos, desde caché, sin cambiar lo que se ve) y no toca el HTML ni las acciones de la tienda. Con subdominios propios de cada tienda no aplica: el service worker de un origen no atiende a otro.

**Elección del documento sin red** (`pickCachedDocument`): 1) la misma ruta con el idioma pedido; 2) sin prefijo de idioma (`/dashboard`, que es la `start_url`): el idioma guardado del usuario dueño; 3) la misma ruta en el otro idioma; 4) `/<idioma>/offline`.

**Mensajes cliente → service worker** (tipos en `features/offline/types/service-worker.types.ts`, canal `MessageChannel` para la respuesta):

| Mensaje | Qué hace |
|---|---|
| `SET_OWNER { ownerId, locale }` | Si `ownerId` es distinto del guardado en `lanzate-meta-v1`: **borra `lanzate-docs-v1`** y guarda el nuevo dueño. Responde `{ changed }` |
| `PRECACHE_DOCS { urls }` | Captura la generación de `docs` al empezar. Para cada URL (siempre la URL final **con idioma**, nunca `/dashboard` pelado): `fetch(url, { redirect: 'manual' })` con las cookies de la sesión, y **antes de cada `cache.put`** compara la generación; si cambió (hubo `CLEAR_DOCS` o `SET_OWNER` con otro dueño) descarta la respuesta y corta el resto. La guarda si `isCacheableDocumentResponse` (descarta `opaqueredirect` y estado 0). Responde `{ saved: string[], skipped: { url, reason }[] }` (con `reason: 'cleared'` para lo descartado) |
| `CLEAR_DOCS` | **Sube la generación de `docs`**, borra `docs` y `meta` (`meta/owner` y todas las `meta/serve/*`). Es incondicional e idempotente (el cliente no puede saber si hay un dueño guardado: `GET_STATUS` no lo devuelve), y es lo que corre al cerrar sesión |
| `GET_STATUS` | Responde `{ buildId, staticCached, staticTotal, docs: Array<{ url, savedAt }> }` para el estado "listo para trabajar sin conexión" |
| `GET_SERVE_INFO` | Responde `{ fromCache: boolean, savedAt: string \| null }` al cliente que pregunta (usa `event.source.id`). Al servir una navegación desde la copia guardada, el service worker escribe **una entrada propia por cliente** en `lanzate-meta-v1`, `meta/serve/<resultingClientId>` con `{ savedAt }` (no un mapa: sin lectura-modificación-escritura; al pasar de 10 entradas poda las más viejas, porque el worker puede apagarse). **La escritura se pasa a `event.waitUntil` y se completa antes de entregar la respuesta de la navegación**, para que el cliente nunca pregunte antes de que la anotación exista (si no existe, responde `fromCache: false`). `savedAt` es la hora del aparato que se escribe como cabecera `x-lanzate-saved-at` al reconstruir la `Response` en `cache.put`. El cliente pregunta una vez al hidratar. Reemplaza la comparación de relojes (6.2). **A verificar en la etapa 8:** `resultingClientId` no está verificado en Safari (10.5); si falta, el cliente cae a "no es copia" (sin franja) |

**Ciclo de vida:** `install` precarga el listado de `lanzate-static-<BUILD_ID>` (de a 6 en paralelo; lo que ya está en la caché de la compilación anterior se copia sin pedirlo; un archivo que falla se anota y no cancela la instalación, el estado lo muestra) y llama a `skipWaiting()`; `activate` borra las cachés `lanzate-static-*` que no sean la actual ni la anterior y llama a `clients.claim()`. Activar enseguida es seguro porque el service worker solo agrega caché; y se conservan los archivos de la compilación anterior para que un HTML guardado antes del despliegue siga hidratando. El aviso de "hay una versión nueva" queda para la fase 2 (el `BUILD_ID` ya viaja en `GET_STATUS`).

**Generación de `docs` (cancelar escrituras en vuelo):** el service worker tiene un contador `docsGeneration` en memoria. `CLEAR_DOCS` y `SET_OWNER` con otro dueño lo incrementan. Cada `PRECACHE_DOCS` y cada navegación network-first lo captura al empezar y lo compara **después de cada `await` y antes de cada `cache.put`** (`isGenerationCurrent`, función pura en `sw-handlers.ts`); si cambió, la respuesta se entrega o se descarta pero **no se guarda**. Así una precarga o una navegación en vuelo, que vuelve después de `CLEAR_DOCS`, no recrea `lanzate-docs-v1` con HTML del usuario que salió. Si el worker se apaga, también mueren las operaciones en vuelo, y al arrancar de nuevo el contador empieza limpio: no hay escrituras viejas que descartar. Tests en `sw-handlers.test.ts` (etapa 2a).

**Datos privados en reposo:** `docs` contiene HTML con nombre, email, tiendas y números del usuario. Se mitiga con (a) `SET_OWNER` (un solo dueño a la vez, se vacía al cambiar), (b) `CLEAR_DOCS` al cerrar sesión (4.8; desde la etapa 2b, que se despliega junto con la 2a), (c) el HTML solo se sirve a una persona que abre el navegador de ese aparato (mismo modelo de riesgo que las cookies de sesión). Limitación documentada: si alguien borra las cookies sin cerrar sesión, queda el HTML guardado hasta el próximo inicio de sesión en ese aparato.

### 4.4 Generación de `public/sw.js` (build)

- **Archivo:** `scripts/build-service-worker.ts` (se corre con `bun`), y `package.json`: `"build": "next build && bun scripts/build-service-worker.ts"`; también `"build:sw"` para correrlo suelto contra una compilación ya hecha.
- **Qué hace:** lee `.next/BUILD_ID` y recorre `.next/static`; arma la lista con `buildPrecacheManifest(files)` (pura, con tests): solo `.js`, `.css`, `.woff2`, `.png`, `.svg`; sin `.map`; sin archivos de más de `PRECACHE_MAX_FILE_BYTES = 1_500_000`; cada segmento de la ruta codificado (`encodeURIComponent`), con prefijo `/_next/static/`. Después compila `features/offline/sw/service-worker.ts` con `Bun.build` (`target: 'browser'`, un solo archivo, minificado) inyectando `__BUILD_ID__` y `__PRECACHE_MANIFEST__` con `define`, y lo escribe en `public/sw.js`.
- **Medido en el build de hoy (`.next/static`):** 262 archivos `.js` (8,6 MB sin comprimir, ~2,5 MB por la red con gzip) y 284 KB de CSS. Entra completo; se descartan los de más de 1,5 MB (los pesados de recorte/fondo de imágenes se piden a demanda).
- **Vercel:** se escribe en `public/` durante el build, igual que hace `next-pwa`; el constructor de Vercel junta `public/` después del build. **Se verifica en la primera vista previa** (`/sw.js` responde 200 con el `BUILD_ID` de ese despliegue). Plan B si no lo sirve: `buildCommand` explícito en `vercel.json` (zona de Arturo).
- **Costo por despliegue:** cada despliegue nuevo hace que cada aparato activo baje unos 2,5 MB (gzip) al instalar el service worker nuevo (lo que no cambió de nombre se copia de la caché anterior, así que en la práctica es menos). Aceptado.
- **Cabeceras:** `next.config.ts` declara `headers()` para `/sw.js` (`Cache-Control: no-cache`, `Content-Type: application/javascript; charset=utf-8`, `X-Content-Type-Options: nosniff`), además de `register(..., { updateViaCache: 'none' })`. El script de build falla si no queda `public/sw.js` con el `BUILD_ID`. **Paso manual del usuario:** revisar en Vercel, Project Settings > Build Command, que esté vacío o sea `bun run build`.

### 4.5 Arranque offline en el cliente (`OfflineBootstrap`)

Componente cliente, montado una vez dentro de `PrivateShell`. Entrada: ninguna prop (lee idioma de `useLocale`). Orden de trabajo:

1. **Desarrollo:** si `NODE_ENV !== 'production'`, desregistra cualquier service worker del origen y borra las cachés `lanzate-*` (así un `bun start` anterior no deja a `bun dev` con una caché vieja en `localhost:3000`) y termina.
2. **Producción:** `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` si está soportado; si no (Safari privado, navegadores viejos), el resto sigue sin caché de páginas y se anota en el estado. **Búsqueda de versión nueva del service worker** (sugerido por la skill `pwa-expert`, `references/update-flow.md`): un POS abierto todo el día casi no hace navegaciones y el navegador solo busca un `sw.js` nuevo al navegar, así que el registro llama `registration.update()` cada `SW_UPDATE_CHECK_INTERVAL_MS` (1 h) y al volver el foco si pasó más de ese intervalo desde la última búsqueda, solo con conexión; los errores se ignoran. Como el service worker activa con `skipWaiting`, la versión nueva toma el control sola; el aviso "hay una versión nueva" sigue en la fase 2.
3. `ownerId = await resolveLocalOwnerId()` (4.7). Con `ownerId` y el service worker activo: `SET_OWNER`; y `clearOfflineSnapshotsIfOtherOwner(ownerId)` en IndexedDB (mismo criterio: lo de otro usuario se borra, la cola no).
4. **Con conexión** (en la etapa 3, evento `online` y `navigator.onLine`; desde la etapa 7, `useConnectivity` de 4.10): `runOfflinePreload({ reason })` si pasó más de `PRELOAD_MIN_INTERVAL_MS = 6 h` desde la última, o cambió el usuario, la lista de tiendas o el idioma, o la persona toca "Actualizar datos guardados".
5. Al pasar de sin conexión a con conexión (o al volver el foco con más de 5 min desde la última revalidación): `revalidateOfflineAccess()` (4.7). **Opcional (fase 2 si el tiempo aprieta):** al volver el foco **con conexión** y más de 30 min desde que se guardó cada página (`GET_STATUS`): `PRECACHE_DOCS` otra vez, para que quien usa la app todo el día sin recargar no vea en frío un HTML de ayer. Se puede dejar para la fase 2 sin romper ningún requisito: los datos viejos siguen rotulados con "actualizado hace X" (6.2). Suma un test y una consulta a `GET_STATUS` por cada foco; si el tiempo aprieta, se saca de la etapa 6.
6. Una vez, tras la primera precarga buena: `navigator.storage.persist?.()` (pide que el navegador no borre lo guardado; se ignora si no está).

**Bloqueos:** la precarga corre dentro de `navigator.locks.request('lanzate-offline-preload', { ifAvailable: true }, …)`: dos pestañas no la hacen a la vez (si el navegador no tiene Web Locks, se sigue; es idempotente). Las escrituras a IndexedDB son una transacción por registro (o por lote de 300 productos).

**Cierre ordenado (época, no bandera):** la cancelación no depende de una bandera transitoria sino de una **época** (contador entero en `features/offline/utils/offline-lifecycle.ts`). `markOfflineClosing()` la incrementa (y avisa a las otras pestañas por `BroadcastChannel`); `clearOfflineData` la incrementa **otra vez al terminar** el borrado y manda `closing-done`. Cada ejecución de `runOfflinePreload` captura la época al empezar (`captureOfflineEpoch()`) y la compara con `isEpochCurrent(e)` **después de cada `await` (cada Server Action que vuelve) y antes de cada escritura** a IndexedDB; si cambió, corta sin escribir. Lo mismo hacen las escrituras "al pasar" del POS (4.6): capturan la época antes de llamar a la acción y la comparan antes de guardar. Como las acciones de red pueden volver mucho después de que el cierre terminó, la comprobación se hace contra la época y no contra "estoy cerrando ahora": una acción que vuelve 1 s después del cierre ve una época distinta y no escribe. El segundo incremento al final cubre también a una precarga que empezó **durante** el borrado. Además `isOfflineClosing()` (verdadero entre el primer incremento y el segundo, con vencimiento de `OFFLINE_CLOSING_TIMEOUT_MS` (10 000 ms, constante nombrada en `offline.constants.ts`) por si la pestaña que cierra muere) solo impide **arrancar** una precarga nueva mientras dura el borrado; no se usa para cancelar las que están en vuelo.

**Otras pestañas:** reciben `closing` (suben su época y cargan `isOfflineClosing()`) y `closing-done` (suben la época otra vez y lo limpian). Si la persona vuelve a entrar sin recargar esa pestaña, su precarga y sus escrituras "al pasar" funcionan con la época nueva; `OfflineBootstrap` puede además limpiar `isOfflineClosing()` al arrancar con un dueño nuevo, pero esa limpieza es **opcional y redundante**: ya la cubren `closing-done` y el vencimiento (`OFFLINE_CLOSING_TIMEOUT_MS`), así que se implementa solo si no suma complejidad. Ninguna pestaña queda con la escritura apagada en silencio.

**Hidratación del HTML guardado sin red** (auditoría de la etapa 2b): sin `useOffline`, las Server Actions que corren al montar el shell (campanita, asistente de IA, onboarding, etc.) y los dos inicios rechazan sin red. Cada una tiene que capturar el rechazo y fallar en silencio; ninguna se espera en render para decidir qué mostrar. Si no, `error.tsx` reemplazaría la pantalla guardada. Criterio: la pantalla guardada sigue hidratada y sin error durante 30 s sin red.

### 4.6 Precarga y respaldo del POS

**Precarga** (`features/offline/services/run-offline-preload.ts`, función del cliente que llama a las acciones; una a la vez, porque Next despacha las acciones de a una por cliente):

1. `getOfflineSessionAction` → guarda `session`.
2. Documentos: `PRECACHE_DOCS` con `/<idioma>/offline`, `/<idioma>/dashboard`, `/<idioma>/new-sale` (desde la etapa 4) y `/<idioma>/stores/<sub>/operations` de cada tienda donde es **dueño**, hasta 5 tiendas (el mismo tope que el resto de la precarga; para el empleado esa ruta redirige y no se guarda).
3. Por cada tienda con `canSell` (hasta 5, la recordada primero): `getPosStoreDataAction({ storeId, sections: ['branches', 'checkoutSettings', 'nextSaleNumber'] })` → `pos:storeData:<id>`; por cada sucursal activa (hasta 10) `getPosStoreDataAction({ storeId, sections: ['paymentMethods'], branchId })` → `pos:methods:<id>:<branch>`; `getTopProductsAction` → `pos:top:<id>`; y el catálogo paginado con `getPosOfflineCatalogAction` (300 por página) → `catalog` y `catalog:meta:<id>` (`complete` solo al terminar). Si el navegador avisa `saveData` o conexión `2g`, el catálogo se salta y se reintenta en la próxima.
4. Escribe `preload:status` (por tienda: ok, cuántos productos, motivo si se saltó).

Además, **escritura "al pasar"**: cada vez que el POS recibe bien `getPosStartupAction` o `getPosStoreDataAction`, guarda ese resultado (`void`, sin esperar), así el POS se mantiene fresco aunque nadie corra la precarga.

**Aislamiento entre usuarios (reglas puras, con tests):** `isSnapshotUsable(record, ownerId, schema)` (ignora un registro de otro dueño o de otro `schema`) y `selectSnapshotsToDelete(records, ownerId)` (qué borrar cuando entra otra cuenta) viven en `features/offline/utils/` y las usan `readSnapshot` y `clearSnapshotsIfOtherOwner`. La capa de IndexedDB se accede por una interfaz `OfflineStorage`; `catalog-memory` y `run-offline-preload` la reciben (y las acciones) inyectadas, y los tests usan una implementación en memoria (`createMemoryOfflineStorage`, en `__tests__/helpers/`). No se suma `fake-indexeddb`.

**Respaldo en el POS** (`features/offline/utils/decide-pos-data-source.ts`, pura):

```ts
export type PosDataSource = 'server' | 'snapshot' | 'empty'
/**
 * `answer`: 'ok' the server answered, 'refused' it answered with a business error (no access,
 * store closed...), 'no-response' the request threw. A refusal never falls back to the snapshot:
 * the server just said the person may not see it.
 */
export function decidePosDataSource(input: {
  answer: 'ok' | 'refused' | 'no-response'
  snapshot: { ownerId: string; savedAt: string } | null
  currentOwnerId: string | null
}): PosDataSource
```

- `server`: lo normal, sin cambios.
- `snapshot`: solo si `answer === 'no-response'`, hay guardado y `snapshot.ownerId === currentOwnerId`.
- `empty`: sin respuesta y sin guardado: el POS muestra `EmptyState` "Todavía no hay datos guardados. Conectate una vez" (nuevo estado `startup = 'empty'`, texto en `offline.pos.noDataTitle` y `noDataDescription`). El caso `refused` sigue siendo el error de hoy.

Se aplica en: arranque (`pos-startup-context.tsx:89-134`), cambio de tienda (`:138-162`), `refreshCheckoutData` (`:238-263`: si la acción rechaza, devuelve la lista de medios guardada de la sucursal como resultado "listo" y marca `fromSnapshot`), top productos (`use-pos-top-products.ts`), búsqueda y código de barras (`use-pos-product-search.ts`, `use-pos-barcode-handler.ts`) con `searchOfflineCatalog` y `findOfflineVariantByBarcode`. Mientras el POS usa lo guardado se muestra una franja `ListBanner variant="warning"` "Datos guardados · actualizado hace X" (el `savedAt` más viejo de lo que se está usando); al volver la red se vuelve a pedir todo y la franja desaparece sin recargar.

**Búsqueda local** (`features/offline/utils/search-offline-catalog.ts`, pura): normaliza el texto (minúsculas, sin tildes, espacios colapsados); coincide si el texto está contenido en `searchText`; una consulta que coincide exacto con un código de barras o SKU va primera; orden `createdAt desc`; tope `POS_SEARCH_PAGE_SIZE` (20). Devuelve la misma forma `PosSearchProduct` (`campaign: null`, `stock: null`, `rawBranchStock` = stock de la sucursal elegida, o la suma sin sucursal) para pasar por `mapPosSearchResults` sin tocarlo. **Sin stock guardado o en 0 no se bloquea** la venta sin conexión: el servidor acepta y avisa (`STOCK_SHORT`, M6); se verifica en la etapa 4 que ningún chequeo local de stock bloquee al fallar.

### 4.7 Sesión, permisos y revalidación

**Quién es el usuario sin red** (`resolveLocalOwnerId`, reemplaza el cuerpo de `getQueueOwnerId`, mismo nombre y firma; sus 7 archivos llamadores no cambian):
1. `supabase.auth.getSession()` con **tope de 3 s** (`OWNER_SESSION_TIMEOUT_MS`). Con el token vencido y sin salida el refresco puede tardar mucho, y `getQueueOwnerId` es el primer `await` del arranque del POS (`pos-startup-context.tsx:93`). Si el tope vence se sigue al paso 3 (el refresco queda corriendo y su resultado se ignora).
2. Si hay sesión: su `user.id`.
3. Si no hay sesión y **no hay conexión** y existe la cookie de sesión de Supabase (`sb-*-auth-token*`, incluidos los fragmentos `.0`, `.1`; no es httpOnly, se lee sin validar) y hay `OfflineSessionRecord`: se decodifica el `user.id` de la cookie y se devuelve `record.ownerId` **solo si coincide** con él (si no, el registro quedó de otra cuenta y no se hereda). "No hay conexión" es `navigator.onLine === false`, **o** el tope del paso 1 venció, **o** `getSession` devolvió un error de red reintentable (`AuthRetryableFetchError`): eso cubre "hay wifi y no hay salida", el caso real de "internet mentiroso". Se detecta con estas tres señales locales, **no** con `useConnectivity` (que llega en la etapa 7).
4. Si no: `null` (quien cerró sesión no hereda la identidad guardada).

`decideLocalOwnerId({ sessionUserId, timedOut, networkError, onLine, cookieUserId, recordOwnerId })` es la parte pura y tiene la matriz de tests.

Esto arregla un problema que ya existe: con el token vencido (1 h) y sin red, `getSession()` no refresca y la venta se encola como `'unknown'` (`pos-checkout-form-content.tsx:292`). Se arregla y se verifica a mano en la etapa 3 (el POS en frío de la etapa 4 lo necesita: con `ownerId = null` el guardado no se usaría).

**Qué ve un empleado sin red:** lo que su cuenta tenía la última vez que el servidor respondió. El HTML guardado se armó con ese acceso y `OfflineSessionRecord.stores[].canSell` define qué tiendas ofrece el POS. Nada de esto otorga permisos: **el servidor revalida todo al subir** (`requireStoreAccessForAction(..., 'can_create_orders')` en `createPosOrderAction`).

**Revalidación al volver la red** (`revalidateOfflineAccess`, pura la comparación): llama `getOfflineSessionAction`, compara con el registro guardado y:
- tienda que desapareció o pasó a `canSell: false` → borra sus claves (`pos:storeData`, `pos:methods`, `pos:top`, catálogo y `catalog:meta`) y su URL en `docs` (`CLEAR_DOCS` si cambió el dueño; si no, se vuelve a precargar sin ella) y avisa con un toast "Perdiste acceso a «X» en este dispositivo";
- tienda nueva o con cambios → dispara la precarga;
- la acción responde `NOT_AUTHENTICATED` → la sesión venció del todo: **la etapa 5 solo muestra el aviso (toast `offline.session.expired`)** y no borra nada (la cola se conserva). El estado `needsLogin` vive en `OfflineQueueProvider` (4.9), que se crea en la etapa 7: recién ahí `revalidateOfflineAccess` lo marca (7.2).
Las ventas ya encoladas de una tienda sin acceso quedan `requires_review` por la regla existente (`classify-sync-error.ts:25-26`, `errors.store.*`).

### 4.8 Cierre de sesión (`useOfflineSafeLogout`)

- **Archivos:** `features/offline/hooks/use-offline-safe-logout.ts`, `features/offline/components/offline-logout-dialog.tsx`, `features/offline/services/clear-offline-data.ts`, `features/offline/utils/plan-offline-logout.ts` (pura).
- **Entrada:** nada; lee la cola (`listPendingOrders` + `listPendingCashShiftOperations`).
- **Decisión** (`planOfflineLogout({ pendingCount, online })`; `online` es **solo `navigator.onLine`**: en la etapa 5 no existe `useConnectivity` ni `unreachable`, el hook de conectividad llega en la etapa 7):
  - `pendingCount > 0` → diálogo `ConfirmDialog` ("Tenés N ventas u operaciones de caja sin subir… se guardan en este dispositivo y se suben cuando vuelvas a entrar con esta cuenta") con "Cerrar sesión igual" / "Cancelar"; al confirmar: cierra sesión y `clearOfflineData({ keepQueue: true })`.
  - `pendingCount === 0` → cierra sin diálogo y `clearOfflineData({ keepQueue: false })` (que no tiene nada que conservar).
  - `online === false` → **cierre local manual** directo (`localSignOut`, ✅ 10.4), sin llamar a la acción.
  - `online === true`: se llama `handleLogoutAction` con **tope de tiempo de 5 s** (`LOGOUT_REQUEST_TIMEOUT_MS`, `Promise.race` con un temporizador). Hoy esa Server Action no tiene tiempo de espera (`user-avatar-menu.tsx:67-72` la espera sin más): con wifi sin salida no rechaza ni responde, el botón quedaría girando para siempre (y el `signOut` del servidor corre dentro del candado de GoTrue, así que un cierre colgado también retrasaría los `getSession` posteriores; `resolveLocalOwnerId` ya espera 3 s y sigue). Si el temporizador gana, o la acción **rechaza**, se hace el cierre local manual.
  - **Cómo se distingue "error de red" de "error del servidor":** igual que la cola (`use-offline-order-sync.ts:119-130`, `classify-sync-error.ts`, caso `no-response`): la acción **rechaza (lanza)** o vence el tope = `no-response` = error de red → cierre local. La acción **devuelve** `{ hasError: true, message }` = el servidor respondió con un error → no se borra nada y se muestra el toast de hoy. Si el hook también llama a `supabase.auth.signOut()` en el cliente, un `AuthRetryableFetchError` (nombre del error o `status === 0`) cuenta como error de red; cualquier otro error de auth, como error del servidor.
  - `signOut({ scope: 'local' })` **no sirve sin red**: `GoTrueClient._signOut` de `@supabase/auth-js` 2.89 (`:2145-2175`) llama primero a `admin.signOut` por red y, ante un error que no sea 401, 403 o 404, devuelve el error **antes** de `_removeSession()`; la sesión quedaría en el aparato. El cierre local manual (`localSignOut`): (1) `supabase.auth.stopAutoRefresh()` **antes de borrar nada**, para que un refresco de token ya en vuelo no reescriba la sesión al volver la red; (2) borra las cookies `sb-*-auth-token*` (con los fragmentos `.0`, `.1` y `-code-verifier`) con **`path=/`** (el `path` por defecto de `@supabase/ssr`; verificado en `lib/supabase/proxy.ts:44-48` y `lib/supabase/client.ts`: no hay `domain` propio, así que borrar sin `domain` alcanza; si algún día se agrega, `localSignOut` tiene que usar el mismo) y las claves de auth de `localStorage`; (3) `clearOfflineData`; (4) **recarga completa** con `window.location.assign(LAYOUT_HOME_ROUTE)` en lugar de `router.push`, para tirar el estado en memoria del cliente de Supabase. Qué borrar sale de `listSupabaseAuthStorageKeys` (pura, con test).
- **`clearOfflineData({ keepQueue = true })`** (sin parámetros conserva la cola, que es el valor seguro; solo una cuenta eliminada pasa `keepQueue: false`) borra, en este orden: **(0)** `markOfflineClosing()` (sube la época y avisa a las otras pestañas; ver "Cierre ordenado" en 4.5), que hace que `runOfflinePreload` y las escrituras "al pasar" en vuelo se descarten cuando vuelvan; `CLEAR_DOCS` al service worker (incondicional; sube su generación, 4.3); la base `lanzate_offline` entera (`indexedDB.deleteDatabase`, que queda `blocked` mientras haya conexiones abiertas: `offline-storage.data.ts` cierra la suya en `onversionchange` y el borrado es una sola solicitud que espera hasta 5 s si queda `blocked`; si vence, lo reintenta el `OfflineSessionWatcher` en la próxima visita pública, ver "Lo que cambió al implementar"); al terminar, **segundo incremento de la época** y mensaje `closing-done` a las otras pestañas; en `localStorage` las claves con prefijo `pos:` (`pos:lastStore:`, `pos:lastBranch:`, `pos:cashShift:`, `pos:openableRegisters:`, `pos:cashMode:`; confirmar los prefijos al implementar) y las de la sesión guardada. **Nunca toca `lanzate_pos`** (la cola) con `keepQueue`. Con `keepQueue: false` y cuenta eliminada (`danger-zone-container`, `AccountRemovedHandler`) borra también la cola, porque esas ventas ya no se pueden subir. Los pasos son independientes (uno que falla no frena el resto) y el resultado se registra con `console.warn`.
- **Aislamiento de la cola entre usuarios** (la cola **ya** guarda `userId` y `storeId`): lo que queda de A espera cuando entra B ("N ventas de otro usuario esperando", ya existe, `selectSyncCandidates`); B nunca ve el detalle de las de A (solo el número). Vuelve a subir cuando A entra de nuevo. Lo que se agrega: el indicador global explica ese número (7.2).
- **Los cuatro caminos** (`user-avatar-menu.tsx`, `logout-button.tsx`, `store-continue-actions.tsx`, `danger-zone-container.tsx` + `AccountRemovedHandler.tsx`) usan el mismo hook. Sesión que vence o se cierra desde otro aparato: **no** es un cierre voluntario, no se borra nada.
- **Errores:** si `handleLogoutAction` devuelve un error del servidor (no de red), no se borra nada y se muestra el toast de hoy. Un error de red o el vencimiento de los 5 s cae al cierre local.
- **Orden probado:** tests de "precarga en curso y después cierre de sesión" en dos órdenes: (a) la acción falsa vuelve **antes** de terminar el cierre y (b) vuelve **después** de terminado el cierre ("la acción vuelve después de terminado el cierre"): en los dos, `lanzate_offline` no existe y la precarga no la volvió a crear. En el service worker, "precarga en vuelo y `CLEAR_DOCS`" y "navegación en vuelo y `CLEAR_DOCS`".
- **En las etapas 2a y 2b (que se mergean y despliegan juntas)** la limpieza depende del `OfflineSessionWatcher` (no de los caminos de cierre, que se cablean en la etapa 5): funciona porque el cierre navega a una pantalla de `public-shell`, donde corre el watcher, que manda `CLEAR_DOCS` sin condición. `AccountRemovedHandler` y otros navegan con retraso; hasta la etapa 5 esos caminos solo cuentan con el watcher. **La 2a no se despliega sola:** guarda HTML privado en `lanzate-docs-v1` y la limpieza vive en la 2b; solo `SET_OWNER` cubre el cambio de usuario.

### 4.9 Cola de subida global (`OfflineQueueProvider`)

Se mueve `useOfflineOrderSync` (`features/sales/hooks/use-offline-order-sync.ts:93`) a un proveedor montado en `PrivateShell`, para que las ventas y operaciones de caja suban **desde cualquier pantalla** y el indicador las vea. El POS pasa a leer el mismo estado por contexto (`usePosOfflineQueue()`), así que hay **una sola** instancia de sincronización (el candado entre pestañas, `OFFLINE_SYNC_LOCK_NAME`, sigue igual).

- **Alcance de tienda (✅ D1) y cómo se pasa la tienda elegida:** hoy el hook recibe la tienda elegida en el POS y solo sube lo de esa tienda; con `storeId = null`, `selectSyncCandidates` (`select-sync-candidates.ts:27`) no considera "mía" ninguna venta con `storeId`. Mover el hook a `PrivateShell` sin más no subiría nada fuera del POS. El proveedor sabe qué tienda hay elegida porque **el POS se la dice**: `OfflineQueueProvider` expone `setActiveStoreId(storeId | null)` en su contexto; `pos-page-content.tsx` lo llama en un efecto con la tienda elegida y lo limpia (`null`) al desmontarse. `selectSyncCandidates` e `isMyOperation` reciben `storeScope: 'selected' | 'any'`. El proveedor llama al hook con `'selected'` y esa tienda cuando hay una; cuando no hay (la persona está fuera del POS) usa la constante `OUTSIDE_POS_STORE_SCOPE` de `offline.constants.ts`, que vale **`'any'`** por decisión del usuario (D1, 10.10, tomada el 2026-12-05): fuera del POS se sube todo lo del usuario logueado, de cualquier tienda a la que siga teniendo acceso (el servidor lo valida). La opción `'selected'` sin tienda (no subir nada fuera del POS, con el texto "Abrí el POS de esa tienda para subir") quedó **descartada**: no se agrega `offline.status.openPosToSync`. Se mantiene la constante (y el parámetro `storeScope`) para poder probar las dos ramas del selector, no como opción de producto.
- **Cambios de contrato:** el estado suma `needsLogin: boolean` (el último intento respondió `NOT_AUTHENTICATED`; se limpia al primer éxito), `lastSyncedAt: string | null` y `recentSynced` (7.3). No cambian las reglas de reintento, `classifySyncError`, ni el orden de `planOfflineSync`.
- **Efectos:** mantiene `POS_SALE_COMPLETED_EVENT` y `POS_CASH_SHIFT_OPERATION_SYNCED_EVENT` exactamente como hoy (R-11: las listas de últimas ventas se recargan tras subir).
- **Descartar una venta en revisión** (`discardOfflineSaleAction`, permiso `can_update_orders`) usa el `storeId` de la propia venta y no el del POS. Una venta heredada sin `storeId` (`storeId?` en `offline-queue.types.ts:107`) no se puede descartar desde el panel global (se descarta desde el POS como hoy).

### 4.10 Conectividad (`ConnectivityProvider`, `useConnectivity`)

- **Estados:** `online`, `offline` (`navigator.onLine === false`), `unreachable` (el navegador dice que hay red pero no llegamos al servidor).
- **Comprobación:** `HEAD /api/health` (ruta nueva, sin base de datos, `Cache-Control: no-store`, 204) con tiempo de espera de 8 s (`HEALTH_CHECK_TIMEOUT_MS`; subido de 4 s por la revisión 1 de la etapa 7: `unreachable` deshabilita los botones de solo lectura, así que una red lenta no debe parecer "sin conexión". *Aclaración tras la prueba manual del 2026-12-11: `unreachable` no desvía el cobro a la cola ni frena la subida de lo pendiente; el cobro siempre prueba primero el servidor y solo se encola si ese pedido falla, y la cola solo mira `navigator.onLine` antes de intentar subir*; se vuelve a mirar en la prueba en aparatos de la etapa 8). Corre: al montar, en `online`/`offline`, al volver el foco, y cada 20 s mientras el estado no sea `online` o haya algo en la cola. El service worker no intercepta `/api/*`.
- **Por qué no `experimental.useOffline`:** ver 10.1.
- **Quién la usa:** el indicador global, `OfflineBootstrap` (para disparar la precarga y la revalidación), `pos-header-indicators.tsx` y los botones de las pantallas de solo lectura.

### 4.11 Instalación (`useInstallPrompt`)

- **Chromium (Chrome, Edge, Opera; Android y escritorio):** se escucha `beforeinstallprompt`, se guarda el evento y `InstallAppButton` llama `prompt()`; se limpia en `appinstalled`.
- **Safari (iPhone, iPad y escritorio) y Chrome/Edge en iOS:** no existe `beforeinstallprompt`. Se detecta iOS (`/iPad|iPhone|iPod/` o `MacIntel` con `maxTouchPoints > 1`) y se abre `IosInstallInstructionsDialog` con los pasos (Compartir → "Agregar a inicio" → Agregar) y la advertencia de que **la app instalada empieza sin sesión** (en iPhone guarda sus datos aparte del navegador).
- **Firefox escritorio:** no soporta instalar apps; el botón no se muestra. Sí se beneficia del service worker (se documenta en 10.5).
- **Ya instalada:** `matchMedia('(display-mode: standalone)')` o `navigator.standalone`: no se muestra el botón.
- Va en el menú de usuario (`DropDrawerItem`) y en el panel del indicador global. Nada en la tienda pública.

---

## 5. Cambios en código existente

Orden: primero lo que escribe pagos, reembolsos y órdenes (la sección que evita romper cosas), después el resto.

### 5.1 Caminos que escriben órdenes, pagos y reembolsos

| Camino | ¿Cambia? | Detalle |
|---|---|---|
| `createPosOrderAction` (`features/sales/actions/create-pos-order.action.ts`), `createOrderTransaction`, `createPosOrderService` | **No** | Ni el esquema, ni el resultado (`PosOrderResult`, `order-creation.types.ts:252`). No se agrega el conteo de avisos al resultado (10.7) |
| Llamadores de `createPosOrderAction` | Uno cambia de lugar | `use-offline-order-sync.ts:121` (el hook pasa a un proveedor global, la llamada es la misma) y `pos-checkout-form-content.tsx:332` (sin cambios) |
| Alta en la cola (`enqueuePendingOrder`, `pos-checkout-form-content.tsx:288-330`) | Solo el dueño | `getQueueOwnerId` gana el respaldo de 4.7 (`userId` real en vez de `'unknown'`) |
| `addOrderPayment`, `voidOrderPayment`, `changeOrderPaymentMethod`, reembolsos (`createOrderRefund`), cancelar y reabrir órdenes, reservas | **No** | No se tocan. Son acciones de administración que no se hacen sin conexión en esta fase |
| `discardOfflineSaleAction` | **No** | Se llama con el `storeId` de la venta (4.9); misma acción, mismo permiso |
| `syncOfflineCashShiftOperationAction` y la cola de turnos | **No** | Solo cambia dónde corre el hook que las llama |
| Tienda pública y checkout de la tienda | **No** | Ni layout, ni acciones, ni mensajes |

### 5.2 Archivos que se modifican

| Archivo | Qué cambia | Por qué |
|---|---|---|
| `proxy.ts:160-165` | `matcher`: se agregan `sw\\.js` y `manifest\\.webmanifest` a la exclusión | Sin esto, next-intl redirige `/sw.js` a `/es/sw.js` (404) y el service worker no se registra |
| `package.json` | Script `build` = `next build && bun scripts/build-service-worker.ts`; scripts `build:sw` y `icons:pwa` | Genera `public/sw.js` con la lista de archivos de la compilación |
| `.gitignore` | `/public/sw.js` | Es un artefacto del build |
| `features/layout/components/public-shell.tsx` | Monta `OfflineSessionWatcher` (login y landing; **no** la tienda pública) | Red de seguridad de la limpieza al cerrar sesión (etapa 2b) |
| `app/[locale]/(private)/layout.tsx:1-30` | `metadata.manifest = '/manifest.webmanifest'`, `metadata.appleWebApp`, y `export const viewport` con `themeColor` | La PWA solo se anuncia desde el área privada (10.3) |
| `features/layout/components/private-shell.tsx:148-190` | Monta `ConnectivityProvider`, `OfflineQueueProvider`, `OfflineBootstrap` y `OfflineFreshnessStamp` dentro del árbol actual; no cambia ningún gate ni su orden | Es el único lugar común a todas las páginas privadas (y al 404 privado) |
| `features/layout/components/private-header-nav.tsx:45-60` | Suma `<OfflineStatusIndicator />` antes de la campanita | Indicador global (requisito 12) |
| `features/layout/components/user-avatar-menu.tsx:66-71` | `handleLogout` pasa por `useOfflineSafeLogout`; suma el ítem "Instalar la app" | Requisitos 2 y 10 |
| `features/dashboard/components/logout-button.tsx:27-40`, `features/auth/components/store-continue-actions.tsx:28-37`, `features/profile/components/danger-zone-container.tsx:63-70`, `features/auth/components/AccountRemovedHandler.tsx:35-41` | Mismo hook / `clearOfflineData` | Todos los caminos que terminan una sesión |
| `features/sales/utils/get-queue-owner-id.ts:12-19` | Respaldo con la sesión guardada (4.7) | `userId` real sin red |
| `features/sales/hooks/use-offline-order-sync.ts` | Sin cambios de reglas; se agrega `storeScope`, `needsLogin`, `lastSyncedAt`, `recentSynced`; se usa desde el proveedor | 4.9 |
| `features/sales/utils/select-sync-candidates.ts:19-50` | Parámetro `storeScope` | 4.9 |
| `features/sales/components/pos-page-content.tsx:136,446,652` | Lee la cola del contexto en lugar de llamar al hook; muestra la franja de "datos guardados" | Una sola sincronización |
| `features/sales/context/pos-startup-context.tsx:89-162,238-263` | Respaldo en arranque, cambio de tienda y medios (4.6); estado `empty`; escritura "al pasar" | POS en frío |
| `features/sales/hooks/use-pos-product-search.ts:33-46`, `use-pos-barcode-handler.ts:76`, `use-pos-top-products.ts:27-42` | Respaldo local | POS en frío |
| `features/sales/components/pos-header-indicators.tsx:53-61` | Usa `useConnectivity` | Un solo origen del estado de red |
| `features/sales/components/pos-offline-queue-drawer.tsx:42` y `pos-offline-queue-banner.tsx` | Reciben la cola por contexto; el panel gana secciones (7.2) | Panel global |
| `features/stores/components/new-store-card.tsx` (y cualquier botón de escritura de los dos inicios que aparezca en la auditoría de la etapa 6) | Deshabilitado sin conexión con tooltip | Requisito 6 |
| `messages/es.json`, `messages/en.json` | Espacio de nombres nuevo `offline` (sección 6.4) | Textos |

### 5.3 Archivos nuevos

`app/manifest.webmanifest/route.ts`, `app/api/health/route.ts`, `app/[locale]/(offline)/offline/page.tsx`, `scripts/build-service-worker.ts`, `scripts/generate-pwa-icons.ts`, y la carpeta `features/offline/` (`actions/`, `services/`, `data/offline-storage.data.ts` y `offline-snapshots.data.ts` —las funciones de IndexedDB, con el sufijo `.data.ts` como `pending-orders-queue.data.ts`—, `hooks/`, `providers/`, `components/`, `utils/`, `constants/`, `types/`, `sw/`). Más los archivos de catálogo en `features/sales/` (4.2).

---

## 6. Interfaz

Antes de escribir interfaz se lee `agent-os/refactor-log.md` (sección 2, catálogo). No se hace a mano ningún botón, aviso ni badge.

### 6.1 Pantallas y componentes

| Pieza | Dónde | Componentes globales |
|---|---|---|
| **Pantalla "sin conexión"** `/[locale]/offline` | `app/[locale]/(offline)/offline/page.tsx` + `features/offline/components/offline-page-content.tsx` | `EmptyState` (ícono de nube tachada, título, descripción), `Button` "Reintentar" (`window.location.reload`) y "Ir a vender" / "Ir al inicio" como `Button` con `Link` que solo aparecen si ese documento está guardado (los `docs` del service worker) |
| **Botón y menú de instalar** | `features/offline/components/install-app-button.tsx` | `DropDrawerItem` en el menú de usuario; `Button` en el panel |
| **Instrucciones iPhone** | `features/offline/components/ios-install-instructions-dialog.tsx` | `Dialog responsive="drawer-mobile"` + `DialogBody` + `Item` por paso (1, 2, 3) + `ActionButton action="close"` |
| **Indicador global** | `features/offline/components/offline-status-indicator.tsx` en el encabezado | `Button size="icon-sm" variant="ghost"` con `badge` (contador) y `tooltip`; ícono `lucide-react` (`CloudOff`, `CloudUpload`, `CircleCheck`, `TriangleAlert`) |
| **Panel global** | `features/offline/components/offline-status-panel.tsx` | `SheetDrawer` (como el panel actual de la cola), `StatusBadge` para el estado de cada fila, `ListBanner` para los avisos, `Spinner` al sincronizar |
| **Franja "datos guardados"** | `features/offline/components/saved-data-banner.tsx` | `ListBanner variant="warning"` con `title` y `message` "Actualizado hace X"; `action` "Actualizar" cuando hay red |
| **Estado vacío del POS en frío** | `features/offline/components/pos-no-saved-data-state.tsx` | `EmptyState` + `Button` "Reintentar" |
| **Cierre de sesión con pendientes** | `features/offline/components/offline-logout-dialog.tsx` | `ConfirmDialog` global |
| **Inicios en solo lectura** | `OfflineFreshnessStamp` en `PrivateShell` (sin props: pregunta al service worker con `GET_SERVE_INFO`) + `saved-data-banner.tsx` | `ListBanner` |

**Estados por pieza:**

| Pieza | Vacío | Cargando | Error |
|---|---|---|---|
| Panel global | "No hay nada pendiente en este dispositivo" (`EmptyState size="compact"`) | `Spinner` mientras `syncing` | Filas "Rechazada" con el motivo en lenguaje claro (`syncErrorMessageKey`, ya existe) y "Reintentar ahora" |
| Pantalla "sin conexión" | — | — | Es el error: título, causa y salida |
| POS en frío | `pos-no-saved-data-state` | Skeleton de `loading.tsx` de hoy | Si el guardado existe pero otro `schema`, se trata como vacío |
| Instrucciones iPhone | — | — | — |

**Estados del indicador** (de menor a mayor prioridad; gana el mayor): `idle` (en línea, nada pendiente: ícono apagado, sin contador), `offline` (sin conexión, gris, "Sin conexión · lo que hagas se guarda y se sube solo"), `syncing`/`pending` (ámbar, contador de pendientes), `synced` (verde 6 s después de subir algo: "Se subieron N"), `rejected` (rojo, contador de `requires_review`), `needsLogin` (rojo, "Tu sesión venció: entrá de nuevo para subir N ventas", enlace al login).

**Atajos de teclado:** esta área no tiene atajos propios; el indicador no suma ninguno (el encabezado usa `WithShortcut` para idioma y tema, y no se agrega otro para no pisar el sistema de atajos en revisión, R-32). Todos los controles son enfocables y operables con teclado.

### 6.2 Dónde se ve cada cosa

- Pantalla "sin conexión": el service worker la sirve cuando una ruta privada no está guardada y no hay red.
- "Todavía no hay datos guardados, conectate una vez": en esa pantalla cuando falta el documento pedido (requisito 9) y en el POS en frío cuando falta el arranque guardado (4.6).
- "Actualizado hace X" (requisito 7): franja de los inicios, franja del POS y fila "Datos guardados" del panel. Siempre con `formatTimeAgo(savedAt, locale)`. Para los inicios **no se comparan relojes**: si el aparato tuviera el reloj adelantado más de 60 s, mostraría "copia guardada · solo lectura" **con conexión**, y eso viola el requisito 14 (el servidor ya reconoce el problema con `OFFLINE_CLOCK_TOLERANCE_MS`, `resolve-offline-moment.ts`). `OfflineFreshnessStamp` pregunta una vez al hidratar al service worker (`GET_SERVE_INFO`, 4.3) si esa navegación salió de la copia guardada y cuándo se guardó (`savedAt`, hora del aparato al guardar: "hace X" usa un solo reloj). Sin service worker o sin respuesta: no es copia y no hay franja. La franja ofrece "Actualizar" cuando hay conexión. La franja de los inicios es un `Item` (`variant="warning"`, `role="status"`, industrial: `rounded="none"` e `iconRounded="none"`, esquinas rectas, sin CSS propio; el botón "Actualizar" no lleva `noTooltip` porque no tiene tooltip; ajuste pedido en la prueba manual); la del POS sigue siendo `ListBanner`. **Al volver la red la franja no desaparece sola**, porque la pantalla sigue siendo la copia vieja: pasa de "· Solo lectura" a "· Ya hay conexión: actualizá para ver lo último" y el botón "Actualizar" recarga la página; recién ahí, servida por el servidor, la franja deja de existir. (Prueba manual de la etapa 6, vuelta 1.)

### 6.3 Textos nuevos

Espacio de nombres `offline` en `messages/es.json` y `messages/en.json`, al lado de la clave hermana más cercana (`layout`). Claves (el implementador completa los dos idiomas):

| Grupo | Claves |
|---|---|
| `offline.page` | `title`, `description`, `retry`, `goSell`, `goHome`, `notSaved` ("Esta pantalla todavía no está guardada en este dispositivo"), `noDataYet` ("Todavía no hay datos guardados. Conectate una vez para poder usar esto sin conexión.") |
| `offline.install` | `menuItem`, `button`, `installed`, `iosTitle`, `iosIntro`, `iosStep1` ("Tocá Compartir"), `iosStep2` ("Elegí «Agregar a inicio»"), `iosStep3` ("Tocá Agregar"), `iosLoginNote` ("La app instalada empieza sin sesión: tenés que entrar de nuevo"), `iosOtherBrowser` |
| `offline.status` | `idle`, `offline`, `pending` (plural `count`), `synced` (plural), `rejected` (plural), `needsLogin`, `otherOwner`, `lastSync`, `ready` ("Listo para trabajar sin conexión"), `preparing`, `notReady`, `refresh`, `refreshing`, `emptyQueue` |
| `offline.saved` | `title` ("Datos guardados"), `updatedAgo` ("Actualizado {ago}"), `refresh`, `readOnly` ("Solo lectura: necesita conexión para guardar cambios"), `needsConnection` (tooltip de botones) |
| `offline.pos` | `noDataTitle`, `noDataDescription`, `usingSaved` |
| `offline.logout` | `title`, `description` (plural `count`), `confirm`, `cancel`, `offlineLogout` |
| `offline.session` | `accessLost` ("Perdiste acceso a «{store}» en este dispositivo"), `revalidated` |

---

## 7. Indicador global y estados (detalle)

### 7.1 Proveedores

`ConnectivityProvider` (4.10) y `OfflineQueueProvider` (4.9) envuelven a `OfflineStatusIndicator`, al panel y al POS. `OfflineStatusIndicator` combina: conectividad, cola (pendientes, reintentando, `requires_review`, de otro usuario), `needsLogin`, `recentSynced` y la preparación (`GET_STATUS` + `preload:status`).

### 7.2 Panel

Secciones, de arriba abajo: (1) conexión y "Listo para trabajar sin conexión" con qué falta (por ejemplo "Falta el catálogo de «Lo de Mauri»"); (2) **Pendientes** (reutiliza la lista actual de ventas y operaciones de caja: `PosOfflineQueueDrawer` y `PosOfflineCashShiftOperations`, con "Reintentar ahora" y "Descartar" como hoy); (3) **Rechazadas** (las `requires_review`, con motivo); (4) **Sincronizadas** (de `recentSynced`); (5) "Datos guardados: actualizado hace X" + "Actualizar" + "Instalar la app". La línea "N de otro usuario esperando" explica que hay pendientes de otra cuenta y que se suben cuando esa cuenta entre.

### 7.3 "Sincronizado" y "conflicto marcado para revisión"

- Cada vez que el proveedor sube con éxito una venta o una operación de caja, agrega a `queue:recentSynced` (clave del `kv`, tope 20, solo últimas 24 h) `{ id, kind, storeId, total, saleNumber, orderId, syncedAt }` con lo que ya devuelve la acción (`PosOrderResult`: `orderId`, `saleNumber`, `total`). La fila de una venta enlaza al detalle de la orden (`/stores/<subdomain>/orders/<orderId>`, con el `subdomain` de `OfflineSessionRecord.stores`).
- **Conflicto:** el servidor ya **acepta** la venta y marca el problema (`metadata.offline.warnings`, tarjeta de avisos en el detalle de la orden, ícono en la lista de órdenes, aviso a la tienda: `pos-point-8-offline-sales.md`, punto E y `create-order-transaction.service.ts:131`). Esta fase no cambia eso: la fila "Sincronizada" lleva el texto "Revisá la orden por si tiene avisos" y el enlace. Lo que **no** se acepta (producto o variante borrados, sin acceso a la tienda, datos inválidos: `classifySyncError`, `classify-sync-error.ts:25-29`) queda en el aparato como "Rechazada" y se ve en toda la app, no solo en el POS; no se pierde. **Excepción al requisito 5** ("se acepta y se marca, nunca se pierde"): esos tres casos no se aceptan en el servidor, quedan marcados en el aparato; ver ✅ D3 (10.12).
- **Sin cambios en `createPosOrderAction`:** contar los avisos en la respuesta obligaría a tocar el camino que escribe órdenes (10.7).

---

## 8. Permisos

| Acción o pantalla | Permiso |
|---|---|
| `getOfflineSessionAction` | Sesión iniciada. Devuelve solo tiendas con acceso |
| `getPosOfflineCatalogAction` | `can_create_orders` en la tienda (`requireStoreAccessForAction`), igual que `searchPosProductsAction` |
| Precarga de arranque, medios, top productos | Los de las acciones que ya se usan (`getPosStoreDataAction`, `getTopProductsAction`) |
| `/new-sale` sin conexión | Lo que la sesión guardada dice (`canSell`); el servidor re-valida cada venta al subir (`can_create_orders`) |
| Descartar una venta rechazada (panel global) | `can_update_orders`, como hoy (`discardOfflineSaleAction`) |
| `/dashboard`, `operations` sin conexión | Nada nuevo: son copias del HTML que el servidor ya armó para esa persona. Un empleado no guarda `operations` (redirige) |
| Instalar la app, ver el indicador y el panel | Cualquier persona con sesión en el área privada |
| `/[locale]/offline`, `/api/health`, `/manifest.webmanifest`, `/sw.js` | Públicos; no devuelven datos de nadie |

No se agrega ningún permiso de empleado nuevo ni se toca `ROLE_PERMISSION_MAP`.

---

## 9. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Primer uso del aparato, nunca hubo conexión con esta cuenta | `/new-sale` y los inicios no están guardados: pantalla "sin conexión" con "conectate una vez" | `sw-routing.ts` (`pickCachedDocument`), `offline-page-content.tsx` |
| Se abre el POS en frío y el HTML está pero falta el arranque (precarga incompleta) | `EmptyState` "todavía no hay datos guardados" | `decidePosDataSource` → `empty` |
| Recargar `/new-sale` sin red con datos guardados | El service worker sirve el HTML guardado, los archivos salen de `lanzate-static-*`, el POS usa el arranque, medios y catálogo guardados; ventas a la cola | 4.3, 4.6 |
| "Internet mentiroso" (hay wifi, no hay salida) al abrir una página | Tras 6 s se sirve el guardado y la petición de red sigue para refrescarlo | 4.3 (network-first con tiempo de espera) |
| Dos pestañas precargando a la vez | Una sola precarga (Web Lock); la otra sigue | 4.5 |
| Dos pestañas sincronizando la cola | Igual que hoy: un solo candado, y el servidor evita duplicados por `clientReferenceId` | `OFFLINE_SYNC_LOCK_NAME` (sin cambios) |
| Inicia sesión otro usuario en el mismo aparato | `SET_OWNER` borra `docs`; se borra el IndexedDB de `lanzate_offline` del dueño anterior; la cola queda y espera | 4.3, 4.5, 4.8 |
| Cierra sesión con ventas pendientes | Diálogo; se conserva solo `lanzate_pos`; se borra el resto | 4.8 |
| Token vencido y sin red, se vende | `getQueueOwnerId` usa la sesión guardada; la venta queda con el `userId` real | 4.7 |
| Vuelve la red con la sesión vencida del todo | La cola responde `NOT_AUTHENTICATED`: `needsLogin` y aviso global; no se pierde nada; al volver a entrar con la misma cuenta sube sola | 4.9, `classify-sync-error.ts:23` |
| Se le quitó un permiso al empleado mientras estaba sin red | Al volver la red se revalida y se borran los datos de esa tienda; sus ventas encoladas van a "Rechazada" por `errors.store.*` | 4.7 |
| Un empleado abre `operations` (redirige) | `response.redirected`: no se guarda; cae a la pantalla "sin conexión" | `isCacheableDocumentResponse` |
| Despliegue nuevo mientras hay HTML guardado | El HTML viejo sigue hidratando con los archivos de la compilación anterior (se conservan dos). Las acciones del servidor de una compilación vieja pueden fallar (desajuste de versión) hasta recargar con red; el aviso de versión nueva queda para la fase 2 | 4.3 (activación), fuera de alcance |
| Archivo estático que falló en la instalación | Se anota; `GET_STATUS` muestra "falta algo" y se reintenta en la próxima instalación | 4.3 |
| Almacenamiento lleno o bloqueado (modo privado) | Cada escritura a IndexedDB está en `try/catch`: el POS sigue con lo que tiene y el estado dice "no se pudo guardar" (como ya hace la cola). El service worker sin soporte: no hay caché de páginas | `offline-storage.data.ts` |
| Safari/iPhone, sin instalar, 7 días sin abrir | Safari puede borrar lo guardado (límite de 7 días del navegador para datos de sitios); instalada en la pantalla de inicio no aplica. Se avisa en las instrucciones y se pide `storage.persist()` | 10.5 |
| Catálogo de 5.000 productos | ~17 páginas de 300, una acción a la vez, solo si pasaron 6 h; no se hace con `saveData` ni 2g | 4.6 |
| Producto borrado o archivado después de guardar el catálogo | Se puede vender offline; al subir queda `PRODUCT_UNAVAILABLE` como aviso (ya existe) o "Rechazada" si ya no existe | servidor, sin cambios |
| `bun dev` en el mismo `localhost:3000` donde se probó `bun start` | `OfflineBootstrap` desregistra el service worker y borra las cachés `lanzate-*` | 4.5, paso 1 |
| La sesión venció (el proxy redirige a login) o se abre `/dashboard` sin idioma | `fetch(event.request)` devuelve la `opaqueredirect` tal cual; no se guarda y no rompe `respondWith` | 4.3 (`sw-handlers.test.ts`) |
| El reloj del aparato está adelantado | No cambia nada: "copia guardada" lo dice el service worker, no una diferencia de relojes | 4.3 (`GET_SERVE_INFO`), 6.2 |
| Cierra sesión mientras corre la precarga, o la acción vuelve después de terminado el cierre | La época cambió: la precarga y las escrituras "al pasar" en vuelo se descartan al volver; `lanzate_offline` no vuelve a crearse. En el service worker, lo hace la generación de `docs` | 4.5, 4.3, 4.8 |
| Otra pestaña sigue abierta cuando se cierra sesión y la persona vuelve a entrar sin recargar | `closing-done` sube su época; su precarga y escrituras siguen funcionando | 4.5 |
| Cierra sesión con otra pestaña con IndexedDB abierta | La otra pestaña cierra su conexión en `onversionchange`; el borrado es una sola solicitud que espera hasta 5 s si queda `blocked`; si vence, lo reintenta `OfflineSessionWatcher` | 4.8 |
| Cierra sesión sin red, o con wifi sin salida (la acción no responde) | `navigator.onLine` falso: cierre local manual directo. Con wifi sin salida: tope de 5 s y cierre local manual; `stopAutoRefresh()`, cookies con `path=/`, recarga completa | 4.8, 10.4 |
| Se hidrata la pantalla guardada sin red (campanita, asistente de IA, onboarding) | Las acciones del shell fallan en silencio; no aparece `error.tsx` | 4.5, etapa 2b (auditoría) |
| Imágenes del catálogo sin red | Solo se ven las que ya se vieron (`/_next/image` es stale-while-revalidate) | 3.3; limitación escrita en la etapa 8 |
| Un `*.integration.test.ts` o la suite entera | Nunca se corren (regla del pipeline) | — |

---

## 10. Decisiones técnicas

### 10.1 ✅ No se usa `experimental.useOffline`

Razones, leídas en `node_modules/next/dist/docs/01-app/02-guides/offline-support.md` y `03-api-reference/05-config/01-next-config-js/useOffline.md`:
1. Es **experimental** (la guía lo marca `version: experimental`).
2. Con la opción prendida, una Server Action sin red **no rechaza: queda pendiente y se reintenta sola** al volver la conexión. Todo el diseño de la cola de ventas depende de que rechace: `pos-checkout-form-content.tsx` decide encolar cuando la acción tira un error (`decideCheckoutFailure`), el arranque del POS y las búsquedas capturan el rechazo (`pos-startup-context.tsx:101-105`, `use-pos-product-search.ts:39-43`), y el hook de sincronización lo toma como `no-response` (`use-offline-order-sync.ts:127-130`). Con la opción, cobrar con "internet mentiroso" dejaría el botón colgado en vez de guardar la venta: rompe el punto 8 del POS.
3. No cubre lo que se pidió: la propia guía dice que **recargar la página sin red sigue fallando** y que eso requiere un service worker.
4. Su indicador de conectividad (`useOffline`) se reemplaza con `useConnectivity` (4.10), que funciona sin la opción y cubre también "hay red pero no hay servidor".

### 10.2 ✅ Service worker escrito a mano, sin Workbox ni Serwist

Razones: (a) cuántas reglas hay (siete tipos de pedido) cabe en un archivo que se entiende y se prueba; (b) esta versión de Next compila con Turbopack, y los plugins de PWA se apoyan en webpack para listar los archivos (no lo verifiqué en esta versión; es un riesgo, no un hecho); (c) no se suma una dependencia a un proyecto con Prisma congelado y con reglas de dependencias estrictas; (d) la lista de archivos sale de leer `.next/static` después de `next build`, que no depende del empaquetador. Costo: mantener `scripts/build-service-worker.ts` (unas 80 líneas) y el cuidado de probar con `bun run build && bun start`.

### 10.3 ✅ El manifest sale de una ruta (`app/manifest.webmanifest/route.ts`) enlazada solo desde el área privada

`app/manifest.ts` es la forma oficial, pero la guía la ubica en la raíz de `app`, que Next enlaza en **todas** las páginas, incluida la tienda pública (que comparte layout raíz y vive en subdominios). Eso la haría "instalable" como Lanzate y rompería el requisito 14. Con una ruta y `metadata.manifest` en `(private)/layout.tsx`, solo el área privada lo anuncia. `start_url: "/dashboard"`, `scope: "/"`, `display: "standalone"`, `id: "/"`, íconos 192/512 `any` y 512 `maskable`; `theme_color` y `background_color` con el hex equivalente de `--brand` y `--background` (`app/globals.css:91,95`; convertir con una herramienta y anotar el hex en el código).

Riesgo: `app/manifest.webmanifest/route.ts` puede chocar por nombre con la convención de metadata de Next. Se verifica en el primer `bun run build` (etapa 1); si molesta, se usa `app/pwa/manifest/route.ts` con `metadata.manifest = '/pwa/manifest'` (y `proxy.ts` excluye esa ruta en lugar de `manifest\\.webmanifest`).

### 10.4 ✅ Cierre de sesión sin red = cierre local manual

Sin red `handleLogoutAction` no se puede llamar, y `signOut({ scope: 'local' })` tampoco alcanza: en `@supabase/auth-js` 2.89, `GoTrueClient._signOut` (`:2145-2175`, leído en `node_modules`) llama primero a `admin.signOut` por red y, ante un error que no sea 401, 403 o 404 (un `AuthRetryableFetchError` sin red), devuelve el error **antes** de `_removeSession()`. Por eso, si `navigator.onLine` es falso, o la acción de cierre rechaza o no responde en 5 s (con wifi sin salida), se llama `stopAutoRefresh()` y se borran a mano las cookies `sb-*-auth-token*` (con sus fragmentos) y las claves de auth de `localStorage`, y después la limpieza. El token queda vigente en el servidor hasta que venza, pero ya no está en este aparato, que es lo que importa en un aparato compartido. Las cookies se borran con `path=/`, y el camino termina con recarga completa (4.8). Se prueba con los tests de `listSupabaseAuthStorageKeys`, `localSignOut` y `useOfflineSafeLogout` (incluye "la acción no responde") y a mano (etapa 5, pruebas 4 y 7).

### 10.5 ✅ Safari/iPhone y navegadores: qué se promete y qué se documenta

Lo siguiente es conocimiento general de las plataformas; la etapa 8 lo prueba en aparatos reales y corrige este texto (la matriz para completar está en `agent-os/audits/offline-pwa.md`, sección 5). **Estado de la verificación al 2026-12-11:** solo se probó **Chrome 159 en Windows**, contra `localhost`, y ahí se confirmó que funcionan el service worker, Cache Storage, IndexedDB, Web Locks (`navigator.locks`), `navigator.storage.persist` y `GET_SERVE_INFO` (la franja "Estás viendo una copia guardada" aparece en el inicio del empleado sin red). **Todo lo demás de esta lista (Safari, iPhone, Firefox, Edge, Android) sigue sin verificar** y se prueba cuando la app esté en un servidor; el modo avión real tampoco fue concluyente en `localhost` (el servidor está en la misma computadora):
- **Safari iOS y escritorio:** sin `beforeinstallprompt` (4.11). Instalar desde Compartir → "Agregar a inicio". Soporta service worker, Cache Storage, IndexedDB y Web Locks en versiones recientes (el POS ya usa Web Locks con respaldo).
- **Datos del navegador en Safari:** el límite de 7 días sin uso borra datos de sitios (incluido IndexedDB y caché del service worker); **una app agregada a la pantalla de inicio no tiene ese límite**. Se pide `navigator.storage.persist()` y se informa en las instrucciones.
- **iPhone, app instalada:** guarda sus datos y cookies **aparte** de Safari: pide iniciar sesión de nuevo y precarga otra vez (se avisa en las instrucciones).
- **Chrome y Edge (Android y escritorio):** instalación con botón nativo; service worker completo. *Verificado en Chrome 159 de Windows (2026-12-11); Edge y Android sin probar.*
- **Firefox:** service worker y caché sí; **instalar la app no existe en escritorio**. Se documenta la limitación (no se muestra el botón).
- Chrome moderno no exige service worker para ofrecer instalar; si el botón no aparece en la etapa 1, la etapa 2a lo resuelve (se verifica a mano).

### 10.6 ✅ Sin cambios en `next.config.ts`, `vercel.json` ni variables de entorno

Solo hace falta `headers()` para `/sw.js` (4.4), ninguna variable de entorno nueva y ninguna opción experimental. La única pieza de configuración compartida que cambia es el `matcher` de `proxy.ts` y el script `build` de `package.json` (sección 11.2).

### 10.7 ✅ Conflictos de ventas: no se toca el servidor

Requisito 5 ya se cumple en el servidor (stock, precio, pago corto, caja, método: se acepta con aviso y se notifica a la tienda; lo que no se puede aceptar queda "Rechazada" en el aparato, sin perderse). Esta fase lo hace **visible en toda la app** (7.3) y agrega pruebas, pero no cambia `createPosOrderAction`, `createOrderTransaction` ni el resultado. Contar avisos en la respuesta se descartó para no tocar el camino que escribe órdenes por una etiqueta.

### 10.8 ✅ Catálogo local completo, con corte de 6 h y sin costo

La búsqueda sin red necesita el catálogo. Se baja entero (hasta 5 tiendas) por páginas de 300, con corte de 6 h entre bajadas y sin guardar el costo de las variantes. Alternativa descartada: precargar solo "Top productos": no alcanza para vender. Mejora posterior (fuera de alcance): bajar solo los cambios desde la última vez.

### 10.9 ✅ Documentos guardados: HTML del servidor, no datos JSON

Para los dos inicios y el POS se guarda el HTML que armó el servidor. Alternativa descartada: guardar los datos en IndexedDB y renderizar en el cliente. Obligaría a reescribir ambos inicios como pantallas de cliente y a duplicar `PrivateShell`; con el HTML, la pantalla guardada es idéntica a la que la persona vio. Lo pagamos con que el HTML trae datos privados en reposo (4.3, mitigado) y con que "actualizado hace X" sale de la hora en que el service worker guardó la página (`GET_SERVE_INFO`, 4.3).

### 10.10 ✅ D1. Alcance de tienda de la sincronización fuera del POS

- **Contexto:** la decisión del 2026-10-26 (`pos-point-8-offline-sales.md`, decisión 1) decía que la cola solo sube lo de la tienda elegida en el POS. Con el indicador global la cola puede subir desde cualquier pantalla y ahí no hay tienda elegida.
- **Decisión (usuario, 2026-12-05): (a)** fuera del POS se sube todo lo del usuario logueado, de cualquier tienda (el servidor valida el acceso de cada una); dentro del POS sigue igual. **Revoca por decisión explícita del usuario** la decisión del 2026-10-26. La opción (b) (subir solo con el POS abierto en esa tienda, con el texto "abrí el POS para subir") queda descartada.
- **Razón:** el indicador promete "se sube solo"; con (b) una venta podía quedar días sin subir. El riesgo es bajo: cada venta lleva su `userId` y `storeId`, y el servidor re-valida el permiso.
- **Cómo queda:** `OUTSIDE_POS_STORE_SCOPE = 'any'` (4.9, etapa 7). No hay texto `offline.status.openPosToSync`.

### 10.11 ✅ D2. Hacer las 9 etapas y mover el lanzamiento público o la beta

- **Contexto:** estimación de mejor caso: 18 jornadas; con buffer del 30 %, 23,7 (11.3). Desde el lunes 7/12 con 4 jornadas por semana hay unas 8 jornadas hasta el 18/12: ni las etapas 1 a 3 entran con margen.
- **Decisión (usuario, 2026-12-05): (c)** hacer todo y **mover el lanzamiento público o la beta** hasta terminar las 9 etapas. No hay corte para el 14-18/12 (se descartan (a) 1 a 5 como objetivo y (b) lanzar con 1, 2a y 2b). Mover el lanzamiento es decisión del usuario; este plan no lo mueve por su cuenta.
- **Consecuencias:** ya no hay etapas "mínimas para el hito" (11.3). Las etapas siguen mergeándose una por una en el orden de siempre y la 2a y la 2b se despliegan juntas, así que ninguna versión desplegada guarda HTML sin poder borrarlo.

### 10.12 ✅ D3. Excepción al requisito 5: lo que el servidor no acepta queda "Rechazada" en el aparato

- **Contexto:** el requisito 5 dice "se acepta y se marca, nunca se pierde". El servidor acepta casi todo con avisos, pero producto o variante borrados, sin acceso a la tienda y datos inválidos (`classify-sync-error.ts:25-29`) quedan "Rechazada" en el aparato: no se pierden (se ven en el indicador y se pueden reintentar o descartar), pero no se aceptan.
- **Decisión (usuario, 2026-12-05): (a)** dejarlo como **excepción documentada** (lo que hace el código hoy): producto o variante borrados, sin acceso a la tienda y datos inválidos quedan "Rechazada" en el aparato (no se pierden: se ven en el indicador y se pueden reintentar o descartar). **No se toca `createOrderTransaction`** (la opción (b) queda descartada, 10.7).
- **Razón:** no hay forma de crear una orden de un producto que no existe.

---

## 11. Coordinación con la hoja de ruta

Fuente: `agent-os/audits/launch-roadmap-2026-11.md` (escrita el 2026-11-08; este plan es del 2026-12-05, con hitos de beta ya pasados).

### 11.1 Ítems que este trabajo resuelve, toca o choca

| Ítem | Relación |
|---|---|
| (promesa de `agent-os/product/mission.md:59,78` y `roadmap.md:21`: "Offline-Capable POS") | **Lo cumple.** Hay que actualizar esas líneas al cerrar (etapa 8) |
| R-11 (últimas ventas del POS) | **Toca.** Al mover la sincronización a un proveedor global hay que seguir disparando `POS_SALE_COMPLETED_EVENT` tras subir (4.9); hay un test que lo cubre |
| R-12 (sucursal del POS) | **Toca.** `pos:lastBranch:*` entra en la limpieza al cerrar sesión (4.8) y la lista de sucursales del arranque guardado alimenta `pickPosBranch` sin red |
| R-15 (Link de pago de MP) | **Roza.** Sin red no hay QR ni link de pago: el cobro offline solo vale para medios manuales. Si R-15 cambia los medios del cobro, `pos:methods:*` guarda lo que devuelva `getPosStoreDataAction`; conviene avisar a quien tome R-15 |
| R-16 (cajas) | **Toca sin cambiar.** Los turnos sin conexión (`pos-cash-shift-device-storage.ts`) siguen igual; solo se limpian al cerrar sesión. La etapa 4 incluye la prueba de abrir y cerrar turno sin red con la app en frío |
| R-18 (catálogo grande, ~5.000 productos) | **Sirve de prueba** del catálogo local (necesita R-02, base de pruebas) |
| R-02 (base de pruebas separada) | Los `*.dbtest.ts` del catálogo corren con `test:db` contra la base local del pipeline; no dependen de R-02 |
| R-04 (CI) | El script `build` cambia: la CI futura tiene que correr `bun run build` (no `next build` suelto) o `public/sw.js` no se genera |
| R-01 (variables de entorno) | **No toca:** no se agrega ninguna variable |
| R-32 (atajos) | **Evita chocar:** no se agrega ningún atajo |
| Refactor de UI (`agent-os/refactor-log.md`) | Los componentes nuevos usan los globales de 6.1; ningún `<button>` ni badge a mano |

### 11.2 Archivos de zonas ajenas (avisar a Arturo antes)

Zona de Arturo = todo lo que no es POS ni tienda pública; "compartido" = migraciones, permisos de empleados, `isStockTracked`, variables de entorno.

| Archivo | Zona | Qué se toca |
|---|---|---|
| `proxy.ts` | Arturo (auth/proxy) | Solo el `matcher` (dos exclusiones) |
| `package.json`, `.gitignore` | Compartido (configuración) | Script `build`, scripts nuevos, una línea de `.gitignore` |
| `features/layout/components/private-shell.tsx` | Arturo (afecta a todas las pantallas privadas; ya lo tocó la etapa 4 de `2026-12-01-pos-new-sale-fast-load`) | Monta proveedores; sin tocar los gates |
| `features/layout/components/public-shell.tsx` | Arturo (login y landing) | Monta `OfflineSessionWatcher` (etapa 2b); no toca la tienda pública |
| `features/layout/components/private-header-nav.tsx`, `user-avatar-menu.tsx` | Arturo | Indicador, cierre de sesión, instalar |
| `app/[locale]/(private)/layout.tsx` | Arturo | `metadata.manifest`, `appleWebApp`, `viewport` |
| `features/dashboard/components/logout-button.tsx`, `features/auth/components/store-continue-actions.tsx`, `features/auth/components/AccountRemovedHandler.tsx`, `features/profile/components/danger-zone-container.tsx` | Arturo (auth y perfil) | Llamar a la limpieza al terminar la sesión |
| `features/stores/components/new-store-card.tsx` y botones de escritura de los inicios que salgan de la auditoría | Arturo | Deshabilitar sin conexión |
| `messages/es.json`, `messages/en.json` | Compartido | Espacio de nombres `offline` completo |
| `features/stores/services/get-user-pos-stores.service.ts`, `features/stores/data/find-user-pos-stores.data.ts` | Arturo (tiendas) | **Solo lectura** salvo que `findUserPosStoresData` no distinga dueño de empleado: entonces se agrega un campo al `select` (4.1) |
| `features/products/utils/is-stock-tracked.ts`, `features/products/utils/build-product-where.ts` | Compartido (regla de stock) | **Se usan sin editar** (el catálogo guarda los dos indicadores y combina con `isStockTracked` en el cliente; el `where` es el de la búsqueda) |
| Permisos de empleados (`requireStoreAccessForAction`, `ROLE_PERMISSION_MAP`) | Compartido | **Se usan sin editar** |
| Migraciones, `prisma/schema.prisma`, variables de entorno, `next.config.ts`, `vercel.json` | Compartido | **No se tocan** |
| `app/api/health/route.ts`, `app/manifest.webmanifest/route.ts`, `app/[locale]/(offline)/offline/page.tsx`, `public/pwa/*`, `scripts/*` | Nuevos | Rutas y archivos propios |

Los archivos de POS y cajas (`features/sales/**`, `features/cash-registers/**`) son de Horacio; el aviso a Arturo es por la tabla de arriba.

### 11.3 Estimación frente a las fechas

Hitos de la hoja de ruta: beta ~30/11 (ya pasada) y **lanzamiento público ~14 al 18/12**. Supuesto de la hoja de ruta: unos 4 días productivos por semana. Una jornada = una sesión con implementación, revisión de código, tests y prueba manual.

| Etapa | Mejor caso | Con buffer 30 % |
|---|---|---|
| 1. Manifest e instalación | 1 | 1,3 |
| 2a. Service worker, build y registro | 1,5 | 2 |
| 2b. Pantalla "sin conexión", watcher y limpieza | 1,5 | 2 |
| 3. Almacenamiento y precarga (3a servidor 1 + 3b aparato 3) | 4 | 5,2 |
| 4. POS en frío | 3 | 3,9 |
| 5. Sesión y cierre de sesión | 2,5 | 3,3 |
| 6. Inicios en solo lectura | 1,5 | 2 |
| 7. Indicador global y estados | 2,5 | 3,3 |
| 8. Dispositivos y documentación | 0,5 | 0,7 |
| **Total** | **18** | **23,7** |

**Supuesto declarado: buffer del 30 %** sobre el mejor caso (Vercel con `public/sw.js`, hidratación sin red y Safari son los riesgos). Cada fila con buffer se redondea hacia arriba a 0,1 y **el total y los acumulados son la suma de las filas redondeadas** (sin redondear daría 23,4). Con buffer: etapas 1 a 2b = 5,3; 1 a 3 = 10,5; 1 a 4 = 14,4; 1 a 5 = 17,7; total = 23,7. Mejor caso acumulado: 1 a 2b = 4; 1 a 3 = 8; 1 a 4 = 11; 1 a 5 = 13,5; total = 18.

**Decisión del usuario (D2, 10.11): se hacen las 9 etapas y se mueve el lanzamiento público o la beta.** Ya no hay etapas "mínimas por hito": el trabajo termina cuando termina la etapa 8. Mover el lanzamiento es decisión del usuario.

**Fechas estimadas** (desde el lunes 7/12, 4 jornadas productivas por semana, lunes a jueves, sin contar el 25/12 ni el 1/1 porque caen en viernes):
- Mejor caso, 18 jornadas: termina hacia el **martes 5/1/2027**.
- Con buffer del 30 %, 23,7 jornadas (~24): termina hacia el **jueves 14/1/2027**.
- Referencias intermedias de mejor caso: etapas 1 a 2b hacia el jueves 10/12 (4 jornadas); 1 a 3, hacia el jueves 17/12 (8); 1 a 5, hacia el martes 29/12 (13,5, redondeado a 14); la 6, 7 y 8 siguen hasta el 5/1.

**Orden de merge (sin cambios):** 1, 2a, 2b, 3, 4, 5, 6, 7, 8, una etapa por vez; la 1 conviene mergearla junto con la 2a, y **la 2a y la 2b van en el mismo merge o el mismo día antes de desplegar** (la 2a guarda HTML privado y su limpieza está en la 2b).

**Pendientes del coordinador (no los hace este plan):** (1) avisarle a Arturo del corrimiento del lanzamiento o de la beta; (2) actualizar `agent-os/audits/launch-roadmap-2026-11.md` con las fechas nuevas **solo si el usuario lo pide**. Este trabajo no edita la hoja de ruta.

---

## 12. Fuera de alcance

Pendiente anotado por el usuario (fases siguientes): 2) aviso de "hay una versión nueva"; 3) lectura sin conexión del resto de la administración (pedidos, productos, clientes, stock); 4) escrituras sin conexión del resto de las acciones; 5) tienda pública y empleados con permisos.

Además, en esta fase **no** se hace: notificaciones push, sincronización en segundo plano con la app cerrada (Background Sync), bajar solo los cambios del catálogo, precios por campaña guardados en el aparato, guardar el costo de las variantes, guardar clientes u órdenes, cambiar `createPosOrderAction` o el servidor de conflictos, activar `experimental.useOffline`, tocar la tienda pública, ni agregar dependencias.

---

## Cambios por revisión 1

Informe: `reviews/plan-review-1.md` (BLOQUEADO, 14 hallazgos).

1. **Cierre local sin red (bloqueante):** corregido. Verificado en `node_modules/@supabase/auth-js/src/GoTrueClient.ts:2145-2175`: `_signOut` devuelve el error de red antes de `_removeSession()`. 4.8 y 10.4 ahora hacen cierre manual (cookies `sb-*-auth-token*` con fragmentos y `localStorage`) con `listSupabaseAuthStorageKeys` y un test; etapa 5 actualizada.
2. **Redirecciones del service worker:** corregido en 3.3 y 4.3 (`fetch(event.request)`, `opaqueredirect` y estado 0 no se guardan, `PRECACHE_DOCS` con URL final con idioma, `ignoreVary: true`); caso en `sw-handlers.test.ts` (etapa 2a).
3. **Cierre ordenado de precarga e IndexedDB:** corregido en 4.5 y 4.8 (bandera "cerrando" con `BroadcastChannel`, `onversionchange`, borrado de una sola solicitud con tope de 5 s; sin reintentos 3x300 ms) y en la etapa 3 y la 5, con test de "precarga en curso y luego cierre".
4. **Reloj del aparato vs. servidor:** corregido en 4.3 (`GET_SERVE_INFO`, `x-lanzate-saved-at`) y 6.2: ya no se comparan relojes ni hace falta `renderedAt`; renovación de las páginas al volver el foco en 4.5 (etapa 6).
5. **Reparto de tienda de la cola global:** el mecanismo (`setActiveStoreId` en el contexto y `OUTSIDE_POS_STORE_SCOPE`) queda descrito en 4.9 y en la etapa 7. D1 (10.10) está decidida (`'any'`, 2026-12-05).
6. **Respaldo de dueño:** corregido en 4.7 (tope de 3 s, `unreachable` incluido, coincidencia del `user.id` de la cookie con `record.ownerId`) y etapa 3.
7. **Aislamiento entre usuarios sin tests:** corregido en 4.6 (reglas puras `isSnapshotUsable` y `selectSnapshotsToDelete`, interfaz `OfflineStorage` con implementación en memoria, sin `fake-indexeddb`) y tests en la etapa 3.
8. **Hidratación sin red:** tarea de auditoría y criterio de 30 s en 4.5 y en la etapa 2b.
9. **Etapa 2 demasiado grande:** partida en 2a (service worker, build y registro) y 2b (pantalla offline, watcher y limpieza); estimación nueva de 17 jornadas con buffer del 30 % (22) en 11.3.
10. **Limpieza dependiente del watcher:** dejado escrito así en 4.8 y en la etapa 2b; `clearOfflineData()` sin parámetros es `keepQueue: true`.
11. **Requisito 5 vs. `classify-sync-error`:** escrito como excepción en 7.3; D3 (10.12) decidida: excepción documentada.
12. **Alcance del service worker en el mismo origen:** anotado como excepción documentada en 4.3.
13. **Cantidades y detalles:** 7 archivos llamadores de `getQueueOwnerId` (etapa 3); tope de 5 tiendas en `PRECACHE_DOCS` (4.6); cifra de 2,5 MB por despliegue (4.4); limitación de imágenes en la sección 9 y en la etapa 8.
14. **Manifest sin service worker:** el criterio de la etapa 1 dice que no promete uso sin conexión y se recomienda mergearla con la 2a (11.3); también se anota el riesgo del nombre de la ruta del manifest en 10.3.

---

## Cambios por revisión 2

Informe: `reviews/plan-review-2.md` (BLOQUEADO, 4 importantes y 8 menores).

1. **Bandera "cerrando" se limpia antes de que vuelvan las acciones (importante):** reemplazada por una época (4.5, "Cierre ordenado") que cada precarga y cada escritura "al pasar" capturan y comparan tras cada `await`; `clearOfflineData` la sube al empezar y al terminar (4.8). En el service worker, contador de generación de `docs` que suben `CLEAR_DOCS` y `SET_OWNER` y que comparan `PRECACHE_DOCS` y las navegaciones en vuelo antes de cada `cache.put` (4.3). Tests nuevos: "la acción vuelve después de terminado el cierre" (etapas 3 y 5) y "precarga/navegación en vuelo y `CLEAR_DOCS`" (etapa 2a).
2. **La bandera de otras pestañas nunca se limpia:** mensaje `closing-done` por `BroadcastChannel`, `isOfflineClosing()` con vencimiento de 10 s y limpieza en `OfflineBootstrap` con dueño nuevo (4.5, "Otras pestañas").
3. **Cierre sin red y cierre colgado (importante):** tope de 5 s (`LOGOUT_REQUEST_TIMEOUT_MS`) a `handleLogoutAction` y cierre local si vence; `planOfflineLogout` usa solo `navigator.onLine` (sin `unreachable` ni `useConnectivity` en la etapa 5); el error de red se distingue como la cola: la acción rechaza o vence = red, devuelve `hasError` = servidor (4.8, 4.7). Test "la acción no responde → cierre local" en `use-offline-safe-logout.test.tsx` (etapa 5).
4. **2a guarda HTML sin limpieza (importante):** la 2a y la 2b se mergean y despliegan juntas; corregidas la frase de 11.3 ("la 2a no se despliega sola"), 10.11 (piso del lanzamiento: 1, 2a y 2b) y el orden de merge (11.3, 4.8, `tasks.md` regla 1 y criterio de la 2a).
5. **Detalles del cierre local manual:** `path=/` sin `domain` (verificado), `stopAutoRefresh()` antes de borrar, recarga completa con `window.location.assign` en este camino; test de `localSignOut` con ese caso (4.8, 10.4, etapa 5).
6. **Etapa 5 depende de la 7 por `needsLogin`:** la 5 solo muestra el toast `offline.session.expired`; `needsLogin` lo marca `revalidateOfflineAccess` desde la etapa 7 (4.7; tarea nueva en la etapa 7).
7. **`GET_SERVE_INFO`:** una entrada por cliente `meta/serve/<clientId>` en `lanzate-meta-v1` y poda al pasar de 10 (tabla 3.3 corregida y 4.3); escritura con `event.waitUntil` antes de entregar la navegación, con casos de test; `resultingClientId` en Safari anotado como "a verificar" en 4.3 y en la matriz de la etapa 8.
8. **El watcher no sabe si hay dueño guardado:** `CLEAR_DOCS` sin condición, idempotente (4.3, 4.8, etapa 2b).
9. **Redondeos y tamaño de la etapa 3:** etapa 3 reestimada en 4 jornadas (3a 1 + 3b 3); total 18 de mejor caso y 23,7 con buffer, filas redondeadas hacia arriba y total igual a la suma de las filas; acumulados y 11.3 actualizados (Resumen, tabla de `tasks.md`). D2 dice que "1 a 3" ya no entra con margen en el mejor caso del 18/12 (10.11).
10. **Tests faltantes:** `read-supabase-auth-cookie.test.ts` (fragmentos `.0`, `.1` y prefijo `base64-`) y `offline-lifecycle.test.ts` (época, `BroadcastChannel`, `closing-done`, vencimiento) agregados a la etapa 3.
11. **"En paralelo" de la etapa 7:** corregido en `tasks.md` ("orden libre, nunca simultáneo").
12. **Renovar páginas al volver el foco:** queda como opcional / fase 2 si el tiempo aprieta (4.5 paso 5; tarea y test marcados opcionales en la etapa 6).


---

## Cambios por revisión 3

1. **D1 (10.10) pasa a ✅ (a):** `OUTSIDE_POS_STORE_SCOPE = 'any'`; revoca la decisión del 2026-10-26 por decisión explícita del usuario. Ajustados el Resumen, 4.9, la tabla de textos (sin `offline.status.openPosToSync`), 10.10 y la etapa 7 (la rama (b) queda descartada).
2. **D2 (10.11) pasa a ✅ (c):** se hacen las 9 etapas y se mueve el lanzamiento o la beta; 11.3 reescrita sin etapas mínimas por hito, con fechas estimadas (mejor caso 5/1/2027, con buffer ~14/1/2027) y los pendientes del coordinador (avisar a Arturo; hoja de ruta solo si el usuario lo pide).
3. **D3 (10.12) pasa a ✅ (a):** excepción documentada; no se toca `createOrderTransaction`.
4. **Observación 2:** el vencimiento de 10 s de `isOfflineClosing()` es la constante nombrada `OFFLINE_CLOSING_TIMEOUT_MS` en `offline.constants.ts` (4.5).
5. **Observación 3:** la limpieza de `isOfflineClosing()` en `OfflineBootstrap` queda anotada como opcional y redundante (4.5, "Otras pestañas").
6. **Observación 1** (cabecera de `tasks.md`): ya estaba corregida, sin cambios.
7. **Contraste con la skill `pwa-expert` (2026-12-05, a pedido del usuario):** se agrega la búsqueda periódica de un `sw.js` nuevo (`registration.update()` cada hora y al volver el foco) en 4.5 y en la etapa 2a, con constante `SW_UPDATE_CHECK_INTERVAL_MS` y una función pura con test. El resto del plan coincide con la skill; las diferencias (network-first en vez de stale-while-revalidate para páginas, sin Background Sync, aviso de versión en la fase 2) son decisiones ya tomadas. El `shortcut` "Nueva venta" del manifest se dejó afuera.

## Lo que cambió al implementar

- **Etapa 7, `revalidate-offline-access.ts` no cambió (revisado 2026-12-08):** el plan decía que el servicio marcara `needsLogin`; quedó cableado en `offline-bootstrap.tsx`, cuyo `onExpired` (que el servicio ya llamaba con `NOT_AUTHENTICATED`) llama a `markNeedsLogin`. Es equivalente y no toca el servicio de la etapa 5. Se limpia (`clearNeedsLogin` en el contexto) cuando una revalidación posterior responde bien, y `queue.needsLogin` se limpia en `refreshState` cuando no queda nada propio en la cola (por ejemplo, tras "Descartar"). Corrección de la revisión 1 (2026-12-08): `checkNow` vuelve a leer `navigator.onLine` después del ping (un `offline` durante el ping gana), y `pushRecentSynced` recibe `isCurrent` (época) y no escribe ni actualiza el estado si el cierre de sesión pasó en el medio.
- **Etapa 7, `needsLogin` también sale de la subida (2026-12-08):** `useOfflineOrderSync` lo marca cuando una venta o una operación de caja vuelve con alguno de los tres mensajes de no autenticado (`ORDER_ERROR_MESSAGES`, `CASH_REGISTERS_ERROR_MESSAGES`, `AUTH_ERROR_MESSAGES`, en `is-not-authenticated-message.ts`); se limpia con la próxima subida buena.
- **Etapa 7, piezas fuera del plan (2026-12-08):** `pos-offline-queue-list.tsx` (lista compartida entre el cajón del POS y el panel), `derive-offline-readiness.ts` + `use-offline-readiness.ts` ("Listo para trabajar sin conexión"), `use-offline-status.ts` y los eventos `OFFLINE_REFRESH_REQUEST/DONE_EVENT` para el botón "Actualizar" del panel (fuerza la precarga). `useIsOnline` delega en `useConnectivity`: con `unreachable` también da `false` (los botones de solo lectura y el cobro del POS tratan "hay red pero no llegamos al servidor" como sin conexión; ver pregunta 1 de la revisión 1).
- **Etapa 4, aviso de Mercado Pago y razón del botón:** el ítem Pago azul y el aviso del QR se muestran con `usingSavedData && !isOnline` (hook `features/offline/hooks/use-is-online.ts`, `useSyncExternalStore`, servidor `true`); con conexión vuelve el rojo "No se pudo generar el QR". El tooltip del botón de confirmar suma la razón `deposit` (antes de `payment`) cuando falta la seña. La etapa 7 debe unificar `useIsOnline` con `useConnectivity` (anotado en sus tareas).

- **Etapa 1, `theme_color`:** se usa `#F96C4A` (el coral del logo, mismo color del fondo de los íconos) en lugar del hex convertido de `--brand` (`oklch(0.68 0.18 35)`), para que la barra del navegador coincida con el ícono. Está escrito en `app/manifest.webmanifest/route.ts` (constante) y en `viewport.themeColor` de `app/[locale]/(private)/layout.tsx`; `background_color` es `#F7EEDD` (conversión de `--background`). Revisado el 2026-12-05.
- **Etapa 1, captura temprana de `beforeinstallprompt` (prueba manual vuelta 1, 2026-12-05):** el hook registraba el listener al evaluarse su módulo, es decir al hidratar el menú de usuario, y Chrome dispara el evento apenas carga la página (sobre todo tras una instalación previa): el evento se perdía y el botón no aparecía. Ahora `features/offline/components/install-prompt-capture.tsx` inserta en el `<head>` un script inline mínimo (`INSTALL_PROMPT_CAPTURE_SCRIPT`, en `features/offline/constants/install-prompt-capture.constants.ts`) que guarda el evento en `window.__lanzateInstallPrompt`, marca `window.__lanzateAppInstalled` y avisa con los eventos de `document` `lanzate:install-prompt` y `lanzate:app-installed`. Se inserta con `useServerInsertedHTML` (solo en el HTML inicial, sin la advertencia de React por `<script>`) desde `app/[locale]/(private)/layout.tsx`: `beforeInteractive` de `next/script` solo vale en un layout raíz y `app/[locale]/layout.tsx` es compartido con la tienda pública. `use-install-prompt.ts` toma el evento guardado al cargar, escucha los avisos y mantiene los listeners directos de `window` como respaldo (tests y páginas sin el script). Limitación: si la persona entra por una página pública y navega del lado del cliente al área privada, el script no corre (el evento ya pasó en esa carga).
- **Etapa 2a, archivo extra:** `features/offline/utils/send-service-worker-message.ts` (envía un mensaje al worker activo por `MessageChannel`, con tope de 15 s, y devuelve `null` si no hay worker, no responde o falla). No estaba en el plan: lo usan `OfflineBootstrap` ahora y la 2b, la 3 y la 6 después. Revisado el 2026-12-05.
- **Etapa 2a, `SET_OWNER` sin dueño previo:** como `null` es distinto del dueño nuevo, la primera vez (o después de `CLEAR_DOCS`, que borra `meta/owner`) vacía `docs` y sube la generación; la precarga que sigue lo vuelve a llenar. Es la lectura literal de 4.3 ("distinto del guardado") y garantiza que el HTML guardado antes de conocer al dueño nunca se herede. Revisado el 2026-12-05.
- **Etapa 2a, `cache.put` de páginas:** al reconstruir la `Response` se quitan `content-encoding` y `content-length` (el cuerpo ya viene decodificado de `arrayBuffer()`), además de agregar `x-lanzate-saved-at`. Detalle no escrito en 4.3. Revisado el 2026-12-05.
- **Etapa 2a, sin `/offline` y sin `/new-sale`:** tal como estaba planeado, la ruta `/offline` no existe todavía (lo guardado que falta devuelve `Response.error()`, igual que sin service worker) y `ALLOWED_DOCUMENT_PATTERNS` solo tiene `/dashboard` y `operations` (la 4 suma `/new-sale`). Revisado el 2026-12-05.
- **Etapa 2a, correcciones de la revisión de contraste:** los guardados (`cache.put` de páginas tras la red, estáticos e imágenes) van con `event.waitUntil` y un fallo se anota con `warn` sin romper la respuesta; si gana el temporizador de 6 s y no hay copia, se devuelve la promesa de red original en vez de `Response.error()`; `findStaticMatch` usa `ignoreVary`; el script de build falla si `public/sw.js` no queda con el `BUILD_ID`. Revisado el 2026-12-05.

- **Etapa 2b, precarga del inicio del empleado:** pasa a la etapa 3 (necesita la lista de tiendas de `getOfflineSessionAction`). Sigue en la 2b el fallback del worker para la raíz de una tienda (`/stores/<sub>`): sin red devuelve la copia de `operations` de esa tienda si hay dueño guardado (`storeHomeToOperationsPath` en `sw-routing.ts`, usado en `handlePrivateDocument`).
- **Etapa 2b, `/offline` cableado en los dos manejadores:** `handleAllowedDocument` y `handlePrivateDocument` caen a la pantalla guardada (el plan decía que ya lo hacían y no era así). Con tiempo vencido y sin copia, el worker espera a la red lenta y solo si falla sirve la pantalla (`serveSavedDocument` recibe `offlineScreen`).
- **Etapa 2b, `send-service-worker-message.ts`:** devuelve `null` si no hay registro (`getRegistration()`), para que un `CLEAR_DOCS` pedido desde el login no quede esperando `ready` y se mande tarde, ya en la sesión siguiente.
- **Etapa 2b, auditoría de hidratación:** se corrigieron tres archivos de `ai-assistant` (`use-navi-chat.ts` `fetchQuota`, `use-navi-stores.ts`, `navi-chat-card.tsx`) que rechazaban sin red al montar el shell. Campanita, menú de usuario y onboarding no llaman acciones al montar; los componentes de los inicios que usan acciones al renderizar son de servidor.

- **Etapa 3a, `getOfflineSessionService` llama a `findUserPosStoresData` y no a `getUserPosStoresService`:** el servicio de tiendas devuelve `PosStore[]`, que no trae `ownerId`, y hace falta para `role`. `findUserPosStoresData` suma `ownerId: true` al `select` (los demás llamadores no lo leen). `role` = `store.ownerId === dbUser.id`. Revisado el 2026-12-05.
- **Etapa 3a, tope de 5 tiendas:** no se aplica en el servicio; el servicio devuelve todas con `canSell` calculado y el tope (`OFFLINE_MAX_PRELOAD_STORES`) lo aplica la precarga (3b). Resultado equivalente a 4.1. Revisado el 2026-12-05.
- **Etapa 3a, tipo extra `OfflineSessionData`:** es la respuesta de la acción (`ownerId` de Supabase, `email`, `stores`, `generatedAt`); el cliente le suma `locale` y `validatedAt` para armar `OfflineSessionRecord`. Revisado el 2026-12-05.
- **Etapa 3a, acción del catálogo fuera de `features/sales/actions/index.ts`:** igual que `searchPosProductsAction`, que tampoco se exporta ahí (lo pedía la tarea solo si el resto se exportaba). Revisado el 2026-12-05.

- **Etapa 3b, `getPosStartupAction` en la precarga:** se llama una vez para escribir `pos:stores` y se reutiliza su `data` como `pos:storeData` de la primera tienda (no estaba en 4.6; `pos:stores` no tenía otra fuente). Solo se guardan `branches`, `checkoutSettings` y `nextSaleNumber` (no el turno de caja). Aceptado. Revisado el 2026-12-05.
- **Etapa 3b, la precarga decide con `shouldRunPreload` después de `getOfflineSessionAction`:** hace falta la lista de tiendas para saber si cambió, así que cada montaje del shell privado cuesta una llamada a la sesión. Además `PRECACHE_DOCS` de las páginas queda sujeto a las 6 h (en la 2a corría en cada montaje; las navegaciones con red siguen refrescando la copia). Aceptado. Revisado el 2026-12-05.
- **Etapa 3b, el bootstrap ya no corta sin service worker:** la precarga de IndexedDB corre igual. Aceptado (4.5 punto 2 lo pedía). Revisado el 2026-12-05.
- **Etapa 3b, la precarga borra los datos de tiendas con `canSell: false` o que salieron de la lista:** coincide con 4.7 (se adelanta a la revalidación de la etapa 5). Aceptado. Revisado el 2026-12-05.
- **Etapa 3b, no se limpia `isOfflineClosing()` al arrancar:** 4.5 lo marca opcional y redundante. Aceptado. Revisado el 2026-12-05.
- **Etapa 3b, inicio del empleado (`/stores/<sub>`):** la precarga lo pide pero el worker no lo guarda ni lo sirve (sigue `document-private`, y `PRECACHE_DOCS` solo admite rutas permitidas). El arreglo del worker pasa a la etapa 4; hasta entonces es una tarea abierta en `tasks.md`. Revisado el 2026-12-05.

- **Etapa 3b, correcciones de la vuelta 1 (revisión de código + contraste con `pwa-expert`/MDN, 2026-12-05):**
  - *Escrituras que fallan (B1):* `write` de la precarga lanza `StorageWriteError` si el almacenamiento devuelve `false`; la corrida termina `failed: 'storage'` sin escribir `catalog:meta` ni `preload:status`. Distinguir `QuotaExceededError` para mostrar un aviso queda para la etapa de UI (hoy solo queda en el `warn`).
  - *Borrar solo ante rechazo explícito (B2 / revisión #1):* `isAccessRefusal` (`utils/is-access-refusal.ts`) acepta únicamente los 4 mensajes de `requireStoreAccessForAction` y los 3 `NOT_AUTHENTICATED` (auth, order, sale). Cualquier otro `hasError` o respuesta sin payload (también `getPosStartup`, métodos de pago y más vendidos) lanza `ServerError` y la corrida termina `failed: 'server'` sin tocar lo guardado y sin `preload:status`, así que se reintenta en el próximo montaje o evento `online`. Una página fallida del catálogo ya no deja `complete: true`.
  - *Sin `BroadcastChannel` (I1):* `runOfflinePreload` recibe `hasSession` (el bootstrap pasa la comprobación de la cookie de sesión) y la mira antes y después de cada llamada y escritura junto con la época: sin cookie, la corrida se corta como `aborted`.
  - *Cierre y borrado de la base (I2):* `deleteIndexedDatabase` hace **una** solicitud y espera su `success` hasta `DELETE_DATABASE_TIMEOUT_MS` (5 s) aunque haya `blocked`; ya no apila solicitudes. Si vence devuelve `false`. El reintento lo hace `OfflineSessionWatcher`, que vuelve a correr `clearOfflineData` en cada visita a una pantalla pública sin cookie (no se agregó una marca de pendiente en `localStorage`: el watcher ya cubre ese caso). Se quitaron `DELETE_DATABASE_MAX_RETRIES` y `DELETE_DATABASE_RETRY_DELAY_MS`.
  - *Borrados en una transacción (I3 / revisión #4):* el puerto suma `deleteRecords`, `deleteWhere` (cursor, una transacción) y `getCatalogKeysByStore` (`index.getAllKeys`). `clearStoreSnapshots` borra `kv` (una transacción) y el catálogo (otra) y recibe `assertCurrent`, que se llama antes de cada paso; `clearSnapshotsIfOtherOwner` hace un `deleteWhere` por almacén; el barrido de sobrantes trae solo claves y borra en lote.
  - *`persist()` (I4):* `ensurePersistentStorage` lo pide una sola vez por persona, antes de la primera precarga, y guarda el resultado en `kv` `storage:persist` (`persisted`, `askedAt`).
  - *`indexedDB.open` colgado (I5):* tope `OFFLINE_OPEN_TIMEOUT_MS` (8 s); si responde tarde, se cierra esa conexión. Así no queda tomado el Web Lock ni `preloading`.
  - *`getSession` y el lock de Supabase (I6, verificado en `@supabase/auth-js` 2.89.0):* **es real.** `getSession` toma `_acquireLock(-1, …)` y `__loadSession` renueva el token vencido con `_refreshAccessToken`, cuyos reintentos con espera se cortan a los 30 s (`AUTO_REFRESH_TICK_DURATION_MS`) pero cuyo `fetch` no tiene tope propio; el tope de 3 s de `resolveLocalOwnerId` suelta la espera, no la llamada. Mitigación: sin conexión (`navigator.onLine` falso) y con la cookie de la misma cuenta que `meta/session`, se devuelve el dueño guardado sin llamar a `getSession`. Con wifi sin salida (`onLine` verdadero) el costo se acepta: las demás llamadas de auth de esa pestaña esperan hasta ~30 s, igual que sin esta etapa.
  - *Bootstrap (revisión #2, #6):* el listener `online` se registra antes de resolver el dueño; `preload()` lo resuelve de nuevo si faltaba (`setupOwner`, una vez por dueño); tras `skipped: 'closing'` o `aborted` reintenta a los `PRELOAD_RETRY_DELAY_MS` (15 s), hasta `PRELOAD_MAX_RETRIES` (3). La pantalla sin conexión se pide con `offlineLocale`.
  - *Tope de las acciones (revisión #3):* `PRELOAD_ACTION_TIMEOUT_MS` (30 s) con `Promise.race`; vencer cuenta como `NoResponseError`.
  - *`pos:stores` (revisión #5):* sin tiendas vendibles se borra. No se saca la tienda perdida de la lista al limpiarla a mitad de corrida (se corrige solo en la siguiente, que reescribe `pos:stores`).
  - *Inicio del empleado (revisión #6):* `listPreloadDocuments` ya no pide `/<idioma>/stores/<sub>` para quien no es dueño; vuelve con la etapa 4.
  - *Correcciones de la vuelta 2 (menores 1 a 3):* (1) `is-access-refusal.ts` exporta `isStoreAccessRefusal` (los 4 mensajes de `requireStoreAccessForAction`: limpian esa tienda y la corrida sigue) e `isNotAuthenticated` (los 3 `NOT_AUTHENTICATED`: auth, order, sale). Un `NOT_AUTHENTICATED` a mitad de corrida lanza `NotAuthenticatedError`: la corrida termina `failed: 'not-authenticated'` sin limpiar tiendas ni escribir `preload:status`, así que se reintenta tras el próximo login (el cierre real lo limpia el watcher). (2) Aceptado sin cambio: `ensurePersistentStorage` escribe fuera de la época y, si un cierre termina justo antes, puede recrear `lanzate_offline` con un registro sin datos del negocio (`ownerId`, un booleano y una fecha); y como el registro vive en la base que se borra al cerrar sesión, se vuelve a pedir `persist()` en cada login. No se movió a `localStorage` porque no es trivial: obliga a decidir qué hace `clearOfflineData` con una clave fuera de `pos:` (dejarla deja el id del dueño en el aparato tras cerrar sesión; borrarla anula el beneficio) y a cambiar el puerto y sus tests. Se revisa con la UI de la etapa 4. (3) 4.8 y la fila de riesgos quedaron coherentes con el borrado de una sola solicitud con tope de 5 s.
  - *Otros menores del contraste (anotados, sin cambio):* M1 (ITP de Safari de 7 días: el almacenamiento de la web en el navegador, no instalada, se borra tras 7 días sin uso y la cookie escrita por JS también vence; `resolveLocalOwnerId` devuelve `null` de forma segura; distinguir "nunca guardado" de "borrado por el navegador" va a la UI de la etapa 4 usando `storage:persist`). M2 y M3 sí se aplicaron (solo `complete`/`abort` en las transacciones; un reintento si `transaction()` da `InvalidStateError`). M4 (`onblocked` de `open` cuando se suba `OFFLINE_DB_VERSION`: tratarlo al agregar la migración). M5 (cambio de idioma en plena precarga: la corrida en vuelo termina con el idioma viejo y la siguiente la corrige `shouldRunPreload`; mejor esfuerzo). M6 (la pestaña que quedó `locked` no reintenta hasta otro `online` o recarga; mejor esfuerzo). M7 (una pestaña abierta durante un cierre no oye el `closing`; sin cookie el primer action responde `NOT_AUTHENTICATED`; lo cubre un test). M8 (no se mira `navigator.storage.estimate()` antes del catálogo: con B1 la falta de cuota ya termina `failed: 'storage'`; para el POS de la etapa 4, paginar con cursor o buscar por `normalize-search-text` en vez de `getCatalogByStore`). M9 (`lanzate_pos` sin `onversionchange`: tarea de la etapa 5 con `keepQueue: false`).

- **Etapa 4, `/stores/<sub>` en las rutas permitidas (2026-12-06):** `ALLOWED_DOCUMENT_PATTERNS` suma `/^\/stores\/[^/]+$/` y `/^\/new-sale$/`. El dueño sigue cayendo en `operations` (la raíz le devuelve una `opaqueredirect`, que no se guarda) y sin red `serveSavedCopy` (nuevo, en `sw-handlers.ts`) sirve la copia propia (empleado) o, si no hay y hay dueño guardado, la de `operations`. La rama de `storeHomeToOperationsPath` dentro de `privateFallback` quedó sin uso (la raíz de tienda ya no es `document-private`); se borra en la vuelta 2.
- **Etapa 4, `PosStartupStatus` `'empty'` y datos "al pasar":** `loadStartup` (arranque y reconexión) reemplaza al efecto de arranque; el evento `online` lo vuelve a pedir (`'reconnect'`) mientras la pantalla muestra lo guardado y `PosPageContent` llama `refreshCashShift` cuando la franja desaparece. Las escrituras salen de `services/write-pos-snapshots.ts` (con época capturada antes de llamar a la acción) y las lecturas de `services/read-pos-snapshots.ts`.
- **Etapa 4, `isStockFromSaved` y `availableStock` sin tope:** el stock del catálogo guardado se muestra pero no bloquea (`utils/is-pos-variant-out-of-stock.ts`, usado por el carrito, la grilla y el código de barras) y el ítem queda con `availableStock` indefinido hasta que `getPosStockAvailabilityAction` responda (el `.catch` nuevo evita el rechazo sin manejar). El código de barras sin red devuelve `cost: 0` (igual que la búsqueda del servidor; el costo solo se usa para mostrar el margen, y el servidor lo toma de la base al subir).
- **Etapa 4, aviso `offline.pos.mpNeedsConnection` (no estaba en el plan como texto nuevo):** la tarea pedía explicar que Mercado Pago no se confirma con la lista guardada y `offline.pos.usingSaved` como respaldo; se agregó un texto propio en `checkout-single-step.tsx` (solo informa, no bloquea la venta encolada). `usingSaved`, `readOnly` y `needsConnection` quedan sin usar hasta las etapas 6 y 7. Aceptado en la revisión de código.
- **Etapa 4, `CATALOG_MEMORY_TTL_MS` (10 min) y `catalog-change-notifier.ts`:** el catálogo en memoria se invalida al guardar o limpiar (avisando por un registro mínimo, sin ciclo de imports) y, por si otra pestaña lo guardó, a los 10 minutos.

- **Etapa 5, el conteo de la cola tiene tres respuestas (revisión 2, 2026-12-08):** `countPendingOfflineLogoutItems` devuelve un número, `0` (nada espera, o no hay IndexedDB) o `null` (hay IndexedDB pero no se pudo leer o no respondió en `QUEUE_COUNT_TIMEOUT_MS`, 3 s). `planOfflineLogout` recibe `pendingCount: number | null` y solo un `0` conocido da `keepQueue: false`; `null` se trata como "puede haber pendientes" (diálogo con `offline.logout.unknownTitle` y `unknownDescription`, textos no previstos en 6.3). Detalle de la vuelta 2: sin red el plan es `local` aunque haya pendientes, **sin diálogo** (4.8 pone el cierre local primero); se conserva la cola, pero no se avisa la cantidad.
- **Etapa 5, cierre local que falla:** si `localSignOut` lanza, el hook avisa (`onError`, `offline.logout.error`), cierra el diálogo y **no toca nada más** (ni `clearOfflineData` ni navegación): borrar lo guardado con la sesión todavía en el aparato dejaría una sesión sin datos. No estaba en 4.8.
- **Etapa 5, `clearDeviceAfterAccountDeletion` (archivo nuevo, `features/offline/services/`):** `clearOfflineData({ keepQueue: false })` y después `localStorage.clear()` y `sessionStorage.clear()` (el comportamiento que ya tenían `danger-zone-container` y `AccountRemovedHandler`, que la tarea de 4.8 reemplazaba por completo). Se agregó para no perder esa limpieza total.
- **Etapa 5, `revalidateOfflineAccess` y la época:** captura la época (`captureOfflineEpoch`) y la comprueba después de cada `await`; si un cierre empezó o terminó en el medio, descarta lo que vuelve. Sin guarda propia contra un cambio de cuenta: usa solo el registro guardado si coincide el `ownerId`. El bootstrap llama siempre a `preload()` después de revalidar (antes la precarga corría en `online`), y la ruta con tope de 5 min (`lastRevalidation`) solo precarga.
- **Etapa 5, lo que no cumple 4.7 todavía:** (a) RESUELTO en la etapa 8: `DELETE_DOCS` borra las páginas de una tienda perdida (ver `reviews/stage-8-code-review-2.md`); (b) el tope de 5 min también frena el evento `online` y se consume aunque la revalidación falle. Ver `reviews/stage-5-code-review-2.md`.
- **`DELETE_DOCS` (etapa 8, parcial), límites conocidos:** (1) borra las páginas de las tiendas que salieron de la lista; una tienda que solo perdió `canSell` conserva sus páginas (la persona sigue con acceso). (2) Si hay worker y el borrado falla, no se guarda el registro de sesión nuevo (la próxima corrida lo reintenta); sin worker registrado no hay nada que borrar. (3) Las notas "copia servida" de las copias borradas se identifican por `savedAt` (milisegundos, no único): otra página guardada en el mismo milisegundo pierde su nota; solo oculta el aviso de esa pestaña, no datos.
- **Etapa 5, `LogoutButton` sin uso:** el componente (`features/dashboard/components/logout-button.tsx`) se cableó al hook pero ningún archivo lo importa (solo el barrel). El camino queda cubierto por si se reutiliza.
- **Etapa 5, cierre de la tarea M9 de la 3b:** `pending-orders-queue.data.ts` y `pending-cash-shift-operations.data.ts` cierran su conexión en `onversionchange`.
- **Etapa 6, `OfflineFreshnessStamp` sin contexto de React:** no tiene props ni hijos, así que publica la respuesta de `GET_SERVE_INFO` en un almacén externo (`utils/offline-freshness-store.ts`, leído con `useOfflineFreshness`). Guarda también la ruta del primer documento: `SavedCopyBanner` (nuevo, lo montan los dos inicios) solo muestra la franja en esa ruta y borra la respuesta al desmontarse (navegación del lado del cliente), porque solo el primer documento de la pestaña puede ser una copia. No lee el router: el test de `PrivateShell` mockea `next/navigation`. `SavedDataBanner` suma `variant="copy"` y `readOnly`; clave nueva `offline.saved.copyTitle`. Sin guardado de fecha (`savedAt` nulo) no hay franja.
- **Etapa 6, protección de escrituras:** hook `useOfflineWriteGuard` (usa `useIsOnline`); "Crear tienda", "Editar sucursal", subir logo/portada y "Cerrar turno" se deshabilitan sin conexión con `offline.saved.needsConnection`. La renovación opcional de páginas al volver el foco (4.5, paso 5) queda para la fase 2.

## Nota de la prueba manual de la 2a

La tarjeta de tienda del dashboard enlaza a `/stores/<sub>/operations` para dueños (la raíz hace `redirect()` y el worker no guarda redirecciones). Quedan como ítems de la 2b/3: precarga de la página de inicio del empleado y fallback del worker para redirecciones sueltas (devolver la copia de `operations` si el dueño guardado coincide). Ver `reviews/stage-2a-manual-1.md`.

Actualización (vuelta 3, 2026-12-05): el atajo de teclado 1 a 5 de `features/stores/components/stores-grid.tsx` también va a `/operations` para dueños (`role !== 'EMPLOYEE'`), igual que la tarjeta; ya no queda ese pendiente.
- **Etapa 2b, corrección 1 (2026-12-05):** la pantalla "sin conexión" se guarda en `lanzate-offline-<BUILD_ID>` (precache en `install`; `PRECACHE_DOCS` con `/<locale>/offline` la guarda ahí y no repite el pedido si ya está). `OfflineBootstrap` la pide antes de depender de `ownerId`, red o tiendas. Las navegaciones privadas tienen tope de espera de 10 s (`PRIVATE_NETWORK_TIMEOUT_MS`): vencido, sirven la copia de `operations` (raíz de tienda) o la pantalla; sin nada guardado siguen esperando la red. `clearOfflineData` cuenta `null` como paso fallido (incluye "sin worker", inofensivo). M5: `sendServiceWorkerMessage` acepta `shouldSend`, y el watcher vuelve a mirar la cookie justo antes de mandar `CLEAR_DOCS`, así un inicio de sesión rápido no pierde lo recién guardado. Siguen anotados sin tocar: M2 (`/new-sale` sin pantalla hasta la etapa 4), M3 (cookie vencida no limpia), M4 (sin reintento al volver la red).
- **Etapa 2b, prueba manual vuelta 1 (2026-12-05):** "Ir al inicio" de la pantalla `/offline` se muestra siempre (ya no depende de `GET_STATUS`; si el dashboard no está guardado el worker vuelve a servir la pantalla), y `EmptyState` global pasa a `rounded="control"` (4px) por defecto en el marco y el ícono, lo que afecta a todos sus usos.
- **Etapa 4, vuelta de corrección 1 (2026-12-06):** (1) `methodsSaved` ya no lo marca `refreshCheckoutData` sino el proveedor de medios cuando **publica** la lista guardada (`setMethodsSavedAt`); un refresco silencioso que se descarta no enciende la franja, y al publicarse la lista del servidor se apaga. (2) En `reconnect`, una respuesta con `dataError` o sin `data` no toca nada. (3) `reconnect` no sube `requestRef` hasta tener una respuesta aplicable. (4) Se borró la rama muerta de `privateFallback`. (5) Al guardar `operations` o la home de una tienda, `storeDocument` borra la clave hermana (en los dos idiomas). (6) El lector de código de barras usa `isPosVariantOutOfStock`. (7) Los más vendidos leen `ownerId` del contexto de arranque (si no hay contexto, no leen ni escriben lo guardado). (8) El reintento de `PosNoSavedDataState` llama `reloadStartup` (sin recargar la página).
- **Etapa 4, decisiones anotadas sin cambio:** la franja "Datos guardados" cubre **solo el arranque** (tiendas, datos de tienda y medios); la búsqueda, el código de barras y los más vendidos que caen al catálogo guardado a mitad de sesión no la encienden (code-review #2). No hay "Actualizar" manual en la franja del POS: depende del evento `online` y del reintento del estado vacío (contraste B3). El "hace X" no se refresca solo y no cambia de tono con copias viejas (B4). No hay indicador global de "sin conexión" con datos del servidor: lo cubre la barra de la cola (B6; el indicador global es de la etapa 7). Las claves `offline.pos.usingSaved`, `offline.saved.readOnly` y `offline.saved.needsConnection` quedan sin uso a propósito para las etapas 6 y 7 (code-review #6).
- **Etapa 4, vuelta de corrección 2 (2026-12-06):** `requestRef` sólo sube en la reconexión cuando hay algo que aplicar (no si el servidor salteó la tienda actual). El reintento del estado `empty` aplica la respuesta aunque no traiga `data` (un usuario sin tiendas vuelve a ver "Crear tienda") y, si el servidor no responde, el botón muestra un toast (`offline.pos.retryFailed`) y un estado de carga. Anotado sin cambio: la franja puede verse un instante al volver a una tienda cuyos medios estaban guardados, hasta que termina el pedido (code-review 2, A); dos guardados simultáneos de `operations` y de la home de la misma tienda (sólo en pleno cambio de rol) podrían borrarse entre sí y perder la copia hasta la próxima visita con red, nunca servir la equivocada (D).

- **Etapa 4, corrección de UI (reviews/stage-4-manual-1.md), limitación conocida:** el tooltip del botón "Confirmar venta" deshabilitado no abre con toque en pantallas táctiles (Radix solo lo abre con el puntero o el foco). En táctil la razón no se ve; el aviso del ítem Cliente en rojo sí. Se deja así por ahora.
