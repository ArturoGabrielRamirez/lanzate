# POS /new-sale: carga inicial rápida y búsqueda unificada: diseño técnico

Plan escrito el 2026-12-01 contra el código de `perf/pos-new-sale-fast-load` (v0.113.0). Requisitos en `planning/requirements.md`; etapas en `tasks.md`. Las referencias son `archivo:línea` de hoy (revisión 6, 2026-12-04: las de `pos-checkout-form-content.tsx`, `checkout-single-step.tsx` y `pos-page-content.tsx` se actualizaron tras el commit `2374d48fc`; las de `pos-page-content.tsx` posteriores a `:290` pueden estar 8 líneas más abajo, confirmar con `Grep`). Todo lo que dice "sin medir" se midió leyendo código, no corriendo la app: la primera tarea de la etapa 1 es medir el "antes".

## 1. Resumen

- **Se construye:** una acción de arranque del POS (`getPosStartupAction`) que devuelve en un solo pedido las tiendas del usuario y, de la tienda elegida, las sucursales, el turno de caja, los ajustes de checkout y el número de venta, con las consultas en paralelo. Un proveedor de contexto la reparte a todo el POS. Una segunda acción (`getPosStoreDataAction`) cubre el cambio de tienda, el reintento de sucursales y el refresco del número tras una venta.
- **Se construye también:** "Top productos" y "Últimas órdenes" diferidos; `loading.tsx` con skeleton del POS; `PrivateShell` con lo independiente en paralelo; diálogos y cajones cargados a demanda; y una sola acción de búsqueda (`searchPosProductsAction`) que devuelve productos con precio de campaña y stock vendible.
- **Se construye por decisión Q4:** que los empleados con `can_create_orders` reciban los ajustes de checkout (monto mínimo, fiado, pagos múltiples) en el POS y en el diálogo de cobro, con una lectura sin escritura y una acción propia (etapa 8, 4.5).
- **Se construye por decisión Q10:** que esos mismos empleados reciban los **medios de pago habilitados de la sucursal** (o de la principal, según el ajuste) en el diálogo de cobro y vean solo esos, con una acción propia en `features/sales/` (`getPosPaymentMethodsAction`) que decide en el servidor igual que el cobro, y un estado de falla definido en el diálogo (etapa 8b, 4.6 y 6.5).
- **Se construye por Q12 y Q13 (revisión 7, etapa 9):** que el diálogo de cobro abra **sin pedir nada**. Un proveedor nuevo (`PosPaymentMethodsProvider`) pide los medios de pago de la sucursal una vez en inactividad y los reusa; los ajustes de checkout y el número de venta se leen del arranque (etapa 2). Los medios se refrescan solos en segundo plano si tienen más de 10 minutos (4.7).
- **No se construye:** réplica local del catálogo (IndexedDB, MiniSearch), cambios de reglas de precio, stock o lotes, cambios en lo que se cobra, ni pantallas nuevas. No hay cambios de esquema salvo un índice aditivo si la medición de la etapa 7 lo justifica.
- **Qué mejora:** de 9 pedidos en cola (hasta unos 12 en móvil, por lectura de código) a 1 pedido de arranque más 2 de widgets diferidos; de 3 pedidos por búsqueda a 1; el shell del layout ahorra entre 1 y 2 idas a la base (decenas a pocos cientos de ms según la latencia; no hay meta numérica, el criterio es "no empeora").
- **Qué no puede empeorar:** el POS sin conexión (cola de ventas, turno guardado en el dispositivo) y las puertas del shell (autenticación, cuenta anonimizada, borrado pendiente, términos).

## 2. Estado del código de partida

Todo verificado leyendo el archivo y siguiendo a sus llamadores (`Grep` por nombre).

| Qué | Dónde | Hoy | Qué cambia |
|---|---|---|---|
| Página | `app/[locale]/(private)/new-sale/page.tsx:15` | Server Component sin datos: devuelve `<PosPage />`. Solo `generateMetadata` | Sin cambios de datos (ver decisión D1). Se suma `loading.tsx` al lado |
| `PosPage` | `features/sales/components/pos-page.tsx:8` | `'use client'`. Anida `SelectedStoreProvider > SelectedBranchProvider > PosCheckoutProvider > PosPageContentBody` | Se agrega `PosStartupProvider` entre `SelectedBranchProvider` y `PosCheckoutProvider` |
| Tienda elegida | `features/sales/context/selected-store-context.tsx:9`, `selected-branch-context.tsx:13` | Estado local `selectedStore`/`selectedBranch`; `isLoadingStore`/`isLoadingBranch` empiezan en `true` y **nadie los lee** (solo se escriben; `Grep` de ambos nombres) | Sin cambios de forma. Los sigue escribiendo el proveedor nuevo |
| 1. Tiendas | `pos-store-selector.tsx:50-69` → `getPosStoresAction` (`actions/get-pos-stores.action.ts:19`) | Pide al montar, junto con `getQueueOwnerId()`. Elige con `pickPosStore` (`utils/pos-store-memory.ts:49`: actual, recordada, primera). Usa `getAuthUser` + `getUserBySupabaseId` (no `requireAuth`) y `getUserPosStoresService` | El selector deja de pedir. La acción queda (sin llamadores tras la etapa 2; se borra o queda, ver Fuera de alcance) |
| 2. Sucursales (selector) | `pos-branch-selector.tsx:68-103` → `getStoreBranchesAction` (`stores/actions/get-store-branches.action.ts:16`) | Pide en cada montaje y cada vez que cambia `storeId`. Elige con `pickPosBranch` (`utils/pos-branch-memory.ts:42`) | El selector deja de pedir y de elegir; la elección pasa a `usePosSelectionSync` |
| 3. Número de venta (header) | `pos-sale-number.tsx:30-42` → `getLastSaleNumberAction` (`actions/get-last-sale-number.action.ts:16`) | Pide en cada montaje. **No se refresca tras una venta** | Lee el número del contexto (y por eso ahora sí se refresca tras la venta) |
| 4. Número de venta (tarjeta) | `hooks/use-pos-sale-number.ts:7`, usado en `pos-page-content.tsx:127` | Duplicado del 3; su `refresh` se llama en `onSuccess` (`pos-page-content.tsx:593`) | Lee del contexto; `refresh` pide la sección `nextSaleNumber` |
| 5. Ajustes de checkout | `pos-page-content.tsx:154-159` → `getStoreCheckoutSettingsAction` (`stores/actions/get-store-checkout-settings.action.ts:14`) | Pide al cambiar `storeId`. **Solo el dueño**: usa `getOwnedStoreByIdData` (`:17-19`), así que un empleado recibe error y `checkoutSettings` queda en `null`: sin monto mínimo, y (en el checkout, ver fila siguiente) sin fiado, sin pagos múltiples y con `perBranchPaymentMethods` ignorado. Además `getCheckoutSettingsData` hace un `upsert` (escribe al leer) | **Q4 ✅: también los reciben los empleados con `can_create_orders`.** Lectura sin escritura propia del POS (ver 4.5). Se lee del contexto |
| 5b. Ajustes de checkout (diálogo de cobro) | `checkout-form/pos-checkout-form-content.tsx:156-163` → `getStoreCheckoutSettingsAction(storeId)` | **Misma restricción de dueño**: para un empleado `checkoutSettings` es `null` y `payLaterEnabled`/`reservationsEnabled` caen a `true` (`:230-231`), `multiplePaymentsEnabled` a `false` y `fiadoEnabled` a `undefined` (`checkout-single-step.tsx:76-79, 307-308`), y `perBranchPaymentMethods` no se mira (`:167`). El servidor sí usa los ajustes reales al crear la orden (`get-pos-order-context.data.ts:23`, `getCheckoutSettingsData`), así que el empleado ve un cobro que el servidor puede rechazar (monto mínimo) o no puede ofrecer medios habilitados | **Se corrige junto (Q4 ✅)**: pasa a la acción nueva de 4.5 (etapa 8) |
| 5c. Medios de pago de la sucursal (diálogo de cobro) | `checkout-form/pos-checkout-form-content.tsx:157` → `getBranchPaymentMethodsAction(branchId, storeId)` (`stores/actions/get-branch-payment-methods.action.ts:16`) y, si `perBranchPaymentMethods` está apagado, `:168` → `getMainBranchPaymentMethodsAction(storeId)` (`get-main-branch-payment-methods.action.ts:14`). Las dos exigen **`can_manage_branches`** (`:23` y `:18`) y las usan también `order-detail-payments-fetcher.tsx:32-33` y las pantallas de sucursales | Para un empleado sin ese permiso el pedido falla y `branchPaymentMethods` queda en `null` para siempre. Efectos reales (leídos): `resolvePaymentMethods(null)` devuelve los seis medios (`resolve-payment-methods.ts:22-23`) y los usan el modo de varios pagos y las filas; **el menú de un solo medio queda en «Cargando…»** porque `isLoadingMethods = branchPaymentMethods === null` (`checkout-single-step.tsx:396`, `payment-item.tsx:113`); no hay recargos de medios (`buildSurchargeConfigs([])`); y el servidor rechaza al cobrar un medio apagado (`check-payment-methods-allowed.ts`, con `getPosOrderContextData`, `get-pos-order-context.data.ts:26-28`). **Se corrige (Q10 ✅)** con una acción propia (4.6, etapa 8b). Las dos acciones de `stores` no se tocan |
| 6. Turno de caja | `cash-registers/hooks/use-my-cash-shift.ts:100` → `getMyCashShiftAction` (`cash-registers/actions/get-my-cash-shift.action.ts:34`), montado en `PosCashShiftProvider` (`context/pos-cash-shift-context.tsx:31`) | Pide al cambiar `storeId` (la bandera `CASH_REGISTERS_RELEASED` está en `true`, `cash-registers-release.constants.ts:17`: todas las tiendas). Fusiona con la copia del dispositivo (`mergeWithDevice`, `:35`) | Se alimenta de la respuesta del arranque (semilla). Los `refresh` posteriores siguen pidiendo `getMyCashShiftAction` |
| Puerta de venta | `features/cash-registers/utils/is-cash-shift-sale-gate-pending.ts` y `pos-page-content.tsx:455` (`isSaleGatePending` se lee en `:82`) | `status === 'loading' && rememberedMode === 'REQUIRED'` oculta la grilla (`PosCashShiftGatePending`) | La regla no cambia. Lo que cambia es cuánto dura `loading` (ver 8) |
| 7. Top productos | `hooks/use-pos-top-products.ts:12` → `getTopProductsAction` (`actions/get-top-products.action.ts:8`) | Sin `requireAuth` ni control de acceso. `groupBy` sobre `orderItem` de toda la tienda (`data/get-top-products-by-store.data.ts:4`). **Solo recarga al cambiar de tienda, no tras una venta** (contradice el requisito 4; ver Q3) | Pedido diferido; control de acceso (Q2 ✅, 4.4). Recarga tras una venta con un mínimo de 5 minutos entre recargas (Q3 ✅ (iii)) |
| 8. Últimas órdenes | `hooks/use-pos-last-orders.ts:14` → `getLastOrdersAction` (`actions/get-last-orders.action.ts:14`) | Pide al montar; recarga con `POS_SALE_COMPLETED_EVENT` y con `cashShiftId` | Pedido diferido; mismos disparadores de recarga |
| 9. Sucursales (estado) | `hooks/use-pos-branches.ts:23` → `getStoreBranchesAction`, usado en `pos-page-content.tsx:101-105` (con la bandera) y en el checkout (`checkout-form/pos-checkout-form-content.tsx:133`, vía `usePosBranches`) | Duplicado del 2 | Lee del contexto; mantiene la forma `{ branches, status, reload }` |
| Montaje doble | `pos-page-content.tsx:418-426` y `pos-header.tsx:21-24` | La barra de escritorio y `PosHeader` montan los mismos cuatro componentes. `showBlueprintBar = !isFullscreen && !isMobile`. `pos-page-content.tsx` usa `useIsMobile` de `features/shadcn/hooks/use-mobile` (768 px, `:66`) y los selectores el de `features/global/hooks/use-mobile` (1024 px). Los dos arrancan con `useState(undefined)` y corrigen en un `useEffect`: **en un teléfono el primer render monta la barra y después `PosHeader`**, con lo que los selectores pedían dos veces | Con el contexto, remontar no pide nada |
| Shell | `features/layout/components/private-shell.tsx:50-102` | En serie: `requireAuth` → `headers()` → `getLegalContentService('TERMS')` → `getUserSubscriptionData` → `getFirstStoreIdData`, más `getTranslations('onboarding')` (`:113`) | En paralelo (etapa 4), mismas puertas y mismo orden de decisión |
| Búsqueda | `hooks/use-pos-product-search.ts:21` | 300 ms de espera; `getProductsAction` y, después, `getPosVariantPricesAction` y `getPosStockAvailabilityAction` en paralelo entre sí. Sin guarda contra respuestas viejas; un rechazo (sin red) cae dentro de `startTransition` | Una acción. Con guarda de respuesta vieja y captura de errores |
| Consulta de búsqueda | `products/data/get-products.data.ts:30` con `buildBaseProductWhere` (`products/utils/build-product-where.ts:26`) | Por búsqueda corre 4 consultas: `count`, `count` de todo, `findMany` con `include` de imágenes, inventario por sucursal, valores de atributos y conteos de campañas, y un `count` de campañas de toda la tienda. Busca `ILIKE '%x%'` en nombre, descripción, slug, SKU y código de barras | Consulta propia y liviana del POS (sin los dos `count` ni el conteo de campañas) con **el mismo `where`** |
| Diálogos | `pos-page-content.tsx:9-16, 30` | Importados de forma estática: checkout, abrir caja, cerrar caja, movimiento, pago a proveedor, cajones de órdenes y de cola, panel de turno | `next/dynamic` con carga a demanda (etapa 5) |

**Estado de partida de la etapa 9 (revisión 7, 2026-12-04; leído con el código de las etapas 2, 5, 8 y 8b ya implementado en la rama):**

| Qué | Dónde | Hoy | Qué cambia |
|---|---|---|---|
| Montaje del diálogo | `checkout-form/pos-checkout-form-dialog.tsx:47` (`{isOpen && <PosCheckoutFormContent/>}`); lo monta `pos-page-content.tsx:584-603` tras `useHasOpened` (`:140`) | El contenido se monta y desmonta en **cada** apertura; su estado local se pierde al cerrar | Sin cambios de montaje. El estado de los medios pasa a un proveedor que **no** se desmonta con el diálogo |
| Número de venta del diálogo | `pos-checkout-form-content.tsx:86, 145-152` → `getLastSaleNumberAction(storeId)` | Un pedido por apertura. Es el mismo dato (`getLastSaleNumberData`) que la parte `nextSaleNumber` del arranque | Se lee de `usePosStartup().storeData.nextSaleNumber` (la misma fuente del header, `pos-sale-number.tsx` y `use-pos-sale-number.ts:11-16`) |
| Ajustes del diálogo | `:89, 154-173` → `getPosCheckoutSettingsAction(storeId)` (etapa 8) | Un pedido por apertura | Se leen de `storeData.checkoutSettings` (la misma fuente de `pos-page-content.tsx:122`) |
| Medios del diálogo | `:88, 91-95, 158-200` → `getPosPaymentMethodsAction({ storeId, branchId })` (etapa 8b), con `methodsRequestRef`, `methodsReloadKey`, `resolvePosMethodsLoad` y la reconciliación de filas sobre `paymentsRef` (`:110-114, 179-195`) | Un pedido por apertura; «Reintentar» (`:576`) y el rechazo de un medio (`:439`) suben `methodsReloadKey` y re-corren el efecto (ajustes y medios juntos) | El efecto desaparece del diálogo. El pedido lo hace el proveedor; la reconciliación pasa a una función pura y a un efecto propio que corre **también al montar con datos ya cargados** |
| Arranque | `context/pos-startup-context.tsx:171-215` (`reloadSections`, `reloadBranches`, `refreshSaleNumber`), tipo en `types/pos-startup.types.ts:53-64` | `refreshSaleNumber` se llama desde `onSuccess` (`pos-page-content.tsx:592`) y por eso el número **sube tras cada cobro** (header y diálogo comparten la fuente) | Se suma `refreshCheckoutData` (ajustes y número en un solo pedido, para el respaldo, el refresco y el rechazo) |
| Inactividad | `hooks/use-deferred-ready.ts:17` (candado: queda `true`), usado en `pos-page-content.tsx:90` y `preloadPosLazyDialogs` en `pos-lazy-dialogs.tsx:54` | Precarga de los chunks de diálogos en inactividad (etapa 5) | Una segunda instancia del hook (`useDeferredReady(!!storeId && !!branchId)`) dentro del proveedor nuevo. No se toca el hook |
| Árbol de proveedores | `pos-page.tsx:11-19` | `SelectedStore > SelectedBranch > PosStartup > PosCheckout > PosPageContentBody` | El proveedor nuevo entra entre `PosStartupProvider` y `PosCheckoutProvider` |
| Seña por defecto | `steps/checkout-single-step.tsx:107` (`useDepositPrefill`), `hooks/use-deposit-prefill.ts:43-63`, `utils/calculate-deposit-prefill.ts:47-114` | En la primera corrida tras montar **nunca escribe** (solo adopta una fila ya en la seña, `:67-73`); después solo actúa ante cambio de modo, de total o `pendingEntry` | Sin cambios. La reconciliación solo cambia el **medio** de una fila existente (nunca agrega ni quita filas, no toca el monto): no puede disparar `pendingEntry` ni un cambio de modo o de total |

**Contradicciones con los requisitos (resueltas por el usuario en el punto de control):**
1. Requisito 4 dice que "Top productos" "sigue recargándose tras cada venta". Hoy no lo hace: `usePosTopProducts` solo depende de `storeId` (`use-pos-top-products.ts:23`). Resuelto: Q3 ✅ (iii), recarga tras la venta con mínimo de 5 minutos.
2. El requisito 1 pide para las acciones de arranque "las mismas reglas que las actuales", pero las actuales no son iguales entre sí: ajustes de checkout es solo dueño, el turno de caja es "cualquier acceso a la tienda", las tiendas piden `can_create_orders` a los empleados (`stores/data/find-user-pos-stores.data.ts:21-26`). Resuelto: Q4 ✅, los ajustes pasan a `can_create_orders` (requisito 12, 4.5).
3. `getStoreBranchesAction` no es solo del POS: la usan la tienda pública (`storefront/components/sections/hero-section.tsx:37`, `storefront-footer.tsx:33`) y dos pantallas de administración (`products/hooks/use-inventory-transfer-form.ts:64`, `stores/components/delete-branch-dialog.tsx:98`). Agregarle `requireAuth` rompería la tienda pública. Resuelto: Q2 ✅ (i), no se toca.

## 3. Modelo de datos

**No hay cambios de esquema en las etapas 1 a 6.** Tablas, enums y `onDelete` quedan como están.

### 3.1 Tipos nuevos (contrato entre servidor y cliente)

En `features/sales/types/pos-startup.types.ts`:

```ts
/** Una parte de la respuesta: una falla de una parte no tira abajo a las otras. */
export type PosSection<T> = { ok: true; value: T } | { ok: false }

export type PosStoreSectionKey = 'branches' | 'cashShift' | 'checkoutSettings' | 'nextSaleNumber'

/** Lo que depende de la tienda. Solo vienen las partes pedidas. */
export interface PosStoreData {
  storeId: string
  branches?: PosSection<PosBranch[]>
  /** Ausente si la tienda no tiene cajas disponibles (`isCashRegistersAvailable`): el cliente queda en `unavailable`. */
  cashShift?: PosSection<GetMyCashShiftResult> & { askedReference: string | null }
  /** Siempre una fila para quien llegó hasta acá (dueño o empleado con `can_create_orders`, Q4); si la tienda nunca guardó ajustes, los valores por defecto de la columna (4.5). */
  checkoutSettings?: PosSection<CheckoutSettingsRow>
  nextSaleNumber?: PosSection<number>
}

export interface PosStartup {
  stores: PosStore[]
  /** La tienda con la que se armó `data`; null si el usuario no tiene tiendas. */
  storeId: string | null
  data: PosStoreData | null
  /** true si hay tiendas pero ninguna dio acceso (empleado con todas las tiendas deshabilitadas). */
  dataError?: boolean
}
```

`askedReference` repite el `clientReferenceId` del turno local que mandó el cliente. `mergeWithDevice` lo compara (`use-my-cash-shift.ts:44`, llamado en `:133`) con el del dispositivo y hoy lo toma de la misma lectura que manda al servidor.

En la etapa 6, `features/sales/types/pos-search.types.ts`:

```ts
export interface PosSearchVariant {
  id: string
  sku: string
  price: number                  // precio de lista
  trackInventory: boolean        // variante
  label: string | null           // valores de atributo unidos con " / "
  rawBranchStock: number         // respaldo si falla la parte de stock (hoy: variant.totalStock)
  /** Campaña: null si no hay (hoy `PosVariantPrice` con `eventName` null). */
  campaign: { effectivePrice: number; eventName: string } | null
  /** Null si la parte de stock falló o no hay sucursal: el cliente usa `rawBranchStock`. */
  stock: { tracked: boolean; available: number; expired: number } | null
}

export interface PosSearchProduct {
  id: string
  name: string
  imageUrl: string | null
  isDigital: boolean
  trackInventory: boolean        // producto
  variants: PosSearchVariant[]
}
```

### 3.2 Índices (etapa 7, condicional; sin SQL candidato)

Revisión 1 (hallazgo 4): el borrador de índices del plan anterior se **quitó**. El `where` de búsqueda (`build-product-where.ts:44-52`) es un `OR` de cinco condiciones: `name`, `description`, `slug` (columnas del producto) y dos `EXISTS` sobre variantes (`sku`, `barcode`). Postgres solo usa un `BitmapOr` si **todas** las ramas son indexables; un índice trigram solo sobre `name`, `sku` y `barcode` dejaría el recorrido secuencial de la tienda igual. Por eso la etapa 7 **mide primero** y, si hace falta un índice, lo diseña sobre la consulta real (todas las ramas, incluidas `description` y `slug`). Si la solución exige cambiar qué campos busca el POS, es un cambio de regla y va a pregunta al usuario. Además, en Supabase la extensión suele estar en el esquema `extensions` (el operador queda como `extensions.gin_trgm_ops`) y `CREATE EXTENSION` sobre la base compartida con producción necesita permisos y aviso: se resuelve con el SQL final en la pregunta, no antes.

El umbral **no está fijado** (Q7 ✅): se decide con los números de la etapa 7, presentados junto al SQL final. Los 50 ms con 5.000 productos son solo una referencia para leer los números.

Estado de partida (verificado): hoy no hay ningún índice que sirva a un `ILIKE '%texto%'` (no existe `pg_trgm` en `prisma/migrations`, `Grep` de `pg_trgm`/`gin_trgm`/`USING gin` sin resultados). Lo que sí hay: `Product @@index([storeId])`, `@@index([storeId, deletedAt])` (`schema.prisma:863-866`), `ProductVariant @@unique([storeId, sku])`, `@@index([productId, deletedAt])` (`:1001-1002`). Con eso, Postgres filtra por tienda con índice y evalúa el `ILIKE` fila por fila de esa tienda. Con 5.000 productos (R-18) eso probablemente cuesta decenas de milisegundos, no segundos: **no se propone índice sin medir**. La etapa 7 corre `EXPLAIN (ANALYZE, BUFFERS)` de la consulta nueva contra la base de pruebas con 5.000 y 20.000 productos.

Notas para si hiciera falta: Prisma 7.2 no declara índices GIN con operadores trigram sin la vista previa `postgresqlExtensions`, que **no se activa** (cambia el cliente y Prisma está congelado): el SQL iría a mano en el archivo de migración y `migrate deploy` lo aplica igual (nunca `migrate dev`). Una migración de Prisma corre en transacción, así que no puede ser `CREATE INDEX CONCURRENTLY`: el `CREATE INDEX` bloquea las escrituras de esa tabla mientras se construye. Los nombres de tabla y columna se verifican contra los `@@map`/`@map` reales. Un índice sobre `description` es costoso de mantener (texto largo): se evalúa con números, no se descarta de antemano. Va a pregunta al usuario con el SQL final (Q7).

### 3.3 `onDelete`

Sin cambios.

### 3.4 Migración

Ninguna, salvo un índice que la etapa 7 decida con números (3.2). La etapa 9 (precarga del cobro) **no toca el esquema**: solo estado de cliente y una sección más del contexto de arranque. Si se hace el índice: `prisma migrate status` antes, `--create-only`, revisar el SQL, `migrate deploy`, `prisma generate`, commit del archivo el mismo día, y aplicar también a la base de pruebas con la dirección `127.0.0.1:54322` (estándar §4).

## 4. Reglas del servidor

Todas son **lecturas puras**: sin transacción, sin bloqueos de fila, sin eventos, sin notificaciones ni registro de actividad. Revisión por Q4: el camino del POS **ya no usa `getCheckoutSettingsData`** (que hace un `upsert` al leer, `stores/data/get-checkout-settings.data.ts:38`) sino una lectura sin escritura (4.5). Así un empleado nunca dispara una escritura al abrir el POS y desaparece el choque de `P2002` entre arranques simultáneos. `getCheckoutSettingsData` sigue existiendo para los demás llamadores (pantallas de ajustes, crear la orden, extender reservas), sin cambios.

Conexiones: `lib/prisma.ts` usa un `Pool` de `pg` con 10 conexiones por defecto. Una acción de arranque lanza como máximo 4 consultas en paralelo (después de la de acceso). Es aceptable; si la medición muestra espera por conexiones, se serializan de a dos.

### 4.1 `getPosStartupAction` (etapa 1)

Archivo: `features/sales/actions/get-pos-startup.action.ts`. Servicio: `features/sales/services/get-pos-startup.service.ts`.

- **Entrada (Yup, `features/sales/schemas/pos-startup.schema.ts`):**
  ```ts
  yup.object({
    rememberedStoreId: yup.string().nullable().default(null),
    // turno local del dispositivo de la tienda recordada (etapa 19 de cajas)
    localShiftReference: localCashShiftReferenceSchema.nullable().default(null),
  })
  ```
  `localCashShiftReferenceSchema` ya existe (`cash-registers/schemas/offline-cash-shift-operation.schema.ts:55`) y es `yup.string().uuid(...).required(...)`: encadenar `.nullable().default(null)` después de `.required()` tiene que dejar pasar `null`, y el implementador lo **confirma con un test de entrada nula** en `get-pos-startup.action.test.ts` y `get-pos-store-data.action.test.ts` (revisión 2, F). Si no pasa `null`, se declara el campo como `yup.string().uuid(...).nullable().default(null)` en el esquema nuevo, sin tocar el existente. Con `abortEarly: false, stripUnknown: true`, como `get-pos-variant-prices.action.ts`.
- **Permisos:** sesión (`requireAuth`, que hace `getSession` + `getUser` + usuario de base, `auth/utils/require-auth.ts`). La lista de tiendas sale de `getUserPosStoresService(dbUser.id)`: dueño o empleado activo con `can_create_orders`, sin tiendas cerradas. **Esa lista es el control de acceso del POS**: una tienda que no está en ella nunca se elige.
- **Validaciones:** si `stores` está vacía → `{ stores: [], storeId: null, data: null }` (éxito: es el caso "crear tienda"). La primera candidata es `pickPosStore({ stores, currentStoreId: null, rememberedStoreId })` (la misma función pura de hoy, importada del servidor). `localShiftReference` se usa **solo si la tienda finalmente usada es la recordada**; si el servidor tuvo que usar otra, se manda `null` (el turno local es de otra tienda).
- **Un fallo de acceso de la candidata no tira el arranque (revisión 1, hallazgo 1).** `findUserPosStoresData` no filtra `isEnabled` (`features/stores/data/find-user-pos-stores.data.ts:13-28`), así que un empleado ve en su lista una tienda deshabilitada que `requireStoreAccessForAction` rechaza (`require-store-access.service.ts:121`). Por eso el servicio prueba el acceso de las tiendas en orden: primero la candidata de `pickPosStore`, después el resto de la lista (orden por nombre, el de `getUserPosStoresService`), con `resolvePosStoreAccess(storeId, userId)` (envuelve `requireStoreAccessForAction` en `try/catch` y devuelve el contexto o `null`; el contexto se cachea por pedido con `React.cache`, así que el segundo uso no repite la consulta). **El `catch` filtra** (revisión 2, A): `requireStoreAccessForAction` lanza `Error` con `STORE_ERROR_MESSAGES.NOT_FOUND`, `DISABLED`, `NO_PERMISSION` o `CLOSED` (`stores/constants/messages.ts:47-51`; se lanzan en `require-store-access.service.ts:118/122/129/140`), pero también propaga cualquier excepción de la consulta de acceso (`prisma.store.findFirst` en `get-store-access-context.data.ts`). `resolvePosStoreAccess` devuelve `null` **solo** si `error.message` es uno de esos cuatro valores; cualquier otro error se **relanza**. Así una caída de la base no se disfraza de "ninguna tienda dio acceso". La primera tienda que pasa es la del arranque. Si **ninguna** pasa: `{ stores, storeId: <la candidata>, data: null }` con `dataError: true`; el cliente deja la tienda elegida con estado `error`, el turno recibe `result: null` y el usuario puede cambiar de tienda desde el selector (hoy puede). Un error que no es de acceso (falla de Prisma) hace fallar la acción entera (`actionWrapper`), y el cliente lo trata como arranque fallido (`startup = 'error'`, 8).
- **Flujo:** `requireAuth` → tiendas → acceso en orden (arriba) → `loadPosStoreSections(accessContext, 'todas', localShiftReference)` (4.2).
- **Bloqueos / transacción:** ninguna.
- **Efectos:** ninguno.
- **Errores:** `SALE_ERROR_MESSAGES.NOT_AUTHENTICATED` si no hay sesión (mismo texto que hoy en `get-pos-stores.action.ts:23`). Un fallo de Prisma lo traduce `actionWrapper`. Claves nuevas: ninguna.
- **Análogo más cercano:** `get-pos-stores.action.ts` (qué tiendas) y `get-my-cash-shift.action.ts` (cómo se arma el turno).

### 4.2 `getPosStoreDataAction` (etapa 1)

Archivo: `features/sales/actions/get-pos-store-data.action.ts`. Servicio: `features/sales/services/get-pos-store-data.service.ts`, que exporta `resolvePosStoreAccess` y `loadPosStoreSections` (los comparte el arranque, 4.1).

- **Entrada (Yup):**
  ```ts
  yup.object({
    storeId: yup.string().required(),
    sections: yup.array().of(yup.string().oneOf(['branches','cashShift','checkoutSettings','nextSaleNumber']).required()).min(1).default([...todas]),
    localShiftReference: localCashShiftReferenceSchema.nullable().default(null),
  })
  ```
- **Permisos:** `requireAuth` y después `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')` (`stores/services/require-store-access.service.ts`; devuelve el contexto de acceso, con `React.cache` por pedido, `get-store-access-context.data.ts`). Es la regla de las acciones de precio y stock del POS (`get-pos-variant-prices.action.ts:28`) y la de la lista de tiendas. Rechaza tienda cerrada para todos y deshabilitada para quien no es dueño (`assertActionAccess`/`assertNotClosed`). Sin acceso → **esta acción** (la de cambio de tienda) falla con `errors.store.notFound` / `noPermission` / `disabled` / `closed`: no se devuelven partes, y el proveedor lo muestra como `status: 'error'` de esa tienda sin tocar la lista de tiendas (6.1). El arranque no se comporta así: salta a la próxima tienda con acceso (4.1).
- **Partes** (se piden en paralelo con `Promise.allSettled`; cada una es `{ok:true,value}` o `{ok:false}` y el motivo se registra en el log del servidor, no se manda al cliente):
  - `branches`: consulta nueva `features/sales/data/get-pos-store-branches.data.ts` con `where: { storeId, deletedAt: null }`, `orderBy: { createdAt: 'asc' }` (el mismo criterio de `getStoreBranchesData`, `stores/data/get-store-branches.data.ts:19`) y un `select` de cinco campos (`id, name, isMain, supportsDelivery, supportsPickup`) que ya es un `PosBranch`. No pasa por `getStoreBranchesData` ni por `mapBranchToPosBranch` (revisión 1, hallazgo 9): esa función espera `SerializedBranch`, y la fila de `Branch` trae `Decimal` (`deliveryFlatRate`, `deliveryFreeAbove`) que `getStoreBranchesAction` convierte a número antes de mapear (`get-store-branches.action.ts:19-22`); con el `select` no hace falta, y se leen menos columnas. Tampoco se serializa la fila entera al cliente (teléfono, mail, dirección y tarifas).
  - `cashShift`: solo si `isCashRegistersAvailable(storeId)`. Usa el nuevo `getMyCashShiftService` (ver 5), extraído sin cambios de `getMyCashShiftAction`, con el `accessContext` que ya se tiene (no repite la consulta de acceso).
  - `checkoutSettings` (Q4 ✅): `findPosCheckoutSettingsData(storeId)` (4.5) para **cualquiera que haya pasado el acceso** (dueño, o empleado con `can_create_orders`; el `accessContext` ya lo garantiza, no hay una segunda consulta de acceso). Sin `upsert`. Ya no hay rama `isOwner`.
  - `nextSaleNumber`: `getLastSaleNumberData(storeId)` (`sales/data/get-last-sale-number.data.ts:19`). Es solo para mostrar: la venta toma su número real dentro de su transacción (comentario de ese archivo), y eso no cambia.
- **Bloqueos / transacción:** ninguna. Las cuatro partes solo leen.
- **Efectos / errores:** ninguno / los de arriba. Claves nuevas: ninguna.
- **Análogo:** `getMyCashShiftAction` para el acceso; `getPosStockAvailabilityAction` para el patrón "acceso con `can_create_orders` y después datos".

### 4.3 `searchPosProductsAction` (etapa 6)

Archivo: `features/sales/actions/search-pos-products.action.ts`. Servicio: `features/sales/services/search-pos-products.service.ts`. Datos: `features/sales/data/search-pos-products.data.ts`.

- **Entrada (Yup, `features/sales/schemas/pos-search.schema.ts`):** `{ storeId: required, branchId: string nullable, query: string().trim().min(1).required() }` **sin máximo**: hoy la búsqueda no tiene límite y un texto pegado o un código largo devuelve resultados. El servicio trunca el texto a 100 caracteres (`POS_SEARCH_MAX_QUERY_LENGTH`, `constants/pos.ts`) en vez de rechazarlo. **Orden y corte (revisión 2, C):** `trim()` de Yup → `query.slice(0, POS_SEARCH_MAX_QUERY_LENGTH).trimEnd()`, para que un corte que deje un espacio al final no cambie el `ILIKE`. `slice` corta por unidades UTF-16 y puede partir un par sustituto (un emoji en el límite); se acepta, porque el texto solo se usa como patrón de búsqueda y no se muestra ni se guarda, así que nunca queda una lista vacía por validación (revisión 1, hallazgo 5b). La página es siempre 1 y el tamaño 20 (constantes `POS_SEARCH_PAGE_SIZE`, `features/sales/constants/pos.ts`); el estado es siempre `ACTIVE`: el cliente no los manda.
- **Permisos:** `requireAuth` + `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')`. **Es más estricto que hoy en dos bordes** (revisión 1, hallazgo 5a): `getProductsAction` con `ACTIVE` no pide sesión (`get-products.action.ts:50`), y hoy, si falla el acceso a la tienda (empleado de una tienda deshabilitada, tienda cerrada), la búsqueda igual devuelve productos y solo degradan el precio y el stock (`use-pos-product-search.ts:52-54` captura cada parte). La acción nueva falla toda la búsqueda ante un fallo de acceso: el cliente muestra **lista vacía** (Q6 ✅ (i)): el empleado sin acceso no debería estar vendiendo, y la venta se rechaza igual en el servidor.
- **Flujo:**
  1. `search-pos-products.data.ts` (nuevo, en ventas) hace **un** `prisma.product.findMany` con `where: buildBaseProductWhere({ storeId, status: 'ACTIVE', search })` (importado de productos, sin modificarlo: así la búsqueda y la lista de productos nunca difieren en qué es "coincidir"), `orderBy: { createdAt: 'desc' }`, `take: 20`, y un `select` mínimo: `id, name, isDigital, trackInventory`, primera imagen (`images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } }`), variantes con `deletedAt: null` (`id, sku, price, trackInventory`, valores de atributo, y la suma de inventario para `rawBranchStock`, con el mismo filtro que el `inventory` de `get-products.data.ts:92-95`: `branch: { deletedAt: null }` más `...(branchId ? { branchId } : {})`, es decir, con sucursal elegida la de esa sucursal y sin sucursal todas las no borradas; un test por caso). Sin `count`, sin `totalAll`, sin conteos de campañas.
  2. En paralelo (`Promise.allSettled`), con los servicios que ya usa el POS hoy y **sin cambiarlos**:
     - precios: `resolveEffectivePricesBatch(items, storeId)` (`sale-events/services/resolve-effective-prices-batch.service.ts:30`), la regla única de precio;
     - stock: si hay `branchId`, `findActiveStoreBranchData(prisma, branchId, storeId)` y `getStockAvailabilityBatchData(variantIds, branchId)` (`sales/data/get-stock-availability-batch.data.ts:17`), misma regla de `computeSellableStock`, reservas y lotes retenidos o vencidos. Si la sucursal no está activa, la parte de stock falla como hoy (`NOT_FOUND`) y el cliente usa `rawBranchStock`.
  3. Se arma `PosSearchProduct[]` en un servicio puro y testeable. Si falla la parte de precios, `campaign: null` (precios de lista, como hoy); si falla la de stock, `stock: null`.
- **Bloqueos / transacción:** ninguna. Es lectura; la venta revalida todo (`previewPosCartAction`, `createPosOrderAction`) y no se toca.
- **Efectos:** ninguno. **Errores:** `ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED` (mismo que `get-pos-variant-prices.action.ts:24`) y las claves de acceso de la tienda. Sin claves nuevas.
- **Qué se conserva:** los 300 ms (cliente), `status: 'ACTIVE'`, página de 20, orden por fecha de alta descendente, los cinco campos de búsqueda.
- **Qué cambia a propósito (revisión 2, C):** un texto de más de 100 caracteres hoy se busca entero (`use-pos-product-search.ts:39`, sin límite en `getProductsAction`) y casi seguro no da resultados; ahora se busca el prefijo de 100 y puede devolver productos. Es lo que se quiere (nunca una lista vacía por validación), pero es un cambio de resultado, por eso se anota acá.
- **Qué cambia a propósito:** se mandan 5 campos por producto en vez del `Product` completo con imágenes, inventario por sucursal y atributos completos. El cliente solo leía lo que está en `PosSearchProduct` (`pos-page-content.tsx:216-245`).

### 4.4 `getTopProductsAction` y `getLastSaleNumberAction` (etapa 1; Q2 ✅ (i))

- `getTopProductsAction` (`actions/get-top-products.action.ts:8`): agregar `requireAuth()` y `requireStoreAccessForAction(storeId, dbUser.id)` (cualquier acceso, igual que `getLastOrdersAction`, `get-last-orders.action.ts:16`). Su único llamador es el POS (`use-pos-top-products.ts:20`).
- `getLastSaleNumberAction` (`:16`): hoy valida sesión pero no acceso a la tienda. Agregar `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')`. Llamadores: el checkout (`checkout-form/pos-checkout-form-content.tsx:143`) y, hasta la etapa 2, los hooks viejos. Quienes llegan al checkout ya son los que pasan ese control.
- `getStoreBranchesAction`: **no se toca** (la usa la tienda pública). Q2 ✅.

### 4.5 Ajustes de checkout para empleados (etapa 8; Q4 ✅)

Requisito 12. Hoy `getStoreCheckoutSettingsAction` (`stores/actions/get-store-checkout-settings.action.ts:14-27`) hace `requireAuth` → `getOwnedStoreByIdData(storeId, dbUser.id)` (solo dueño, `:17-19`) → `getCheckoutSettingsData` (con `upsert`). Lo llaman cinco pantallas de ajustes de la tienda (`payments-*-section.tsx`, solo dueño o equivalente), el detalle de orden (`order-detail-payments-fetcher.tsx:16`), el POS (`pos-page-content.tsx:156`) y el diálogo de cobro (`pos-checkout-form-content.tsx:151`). **Esa acción no se modifica**: ensancharla le daría a cualquier empleado con `can_create_orders` el acceso a las pantallas de ajustes por la puerta de atrás y cambiaría lo que ven los demás llamadores. Se agrega un camino propio del POS.

**Datos: `features/sales/data/find-pos-checkout-settings.data.ts` (nuevo, en ventas, no en `stores`).**
- `findPosCheckoutSettingsData(storeId): Promise<CheckoutSettingsRow>`: `prisma.storeCheckoutSettings.findUnique({ where: { storeId }, select: CHECKOUT_SETTINGS_SELECT })` y `formatCheckoutSettingsRow` (los dos se **importan** de `stores/data/get-checkout-settings.data.ts:6, 26`, ya exportados; no se editan). Si no hay fila, devuelve la fila por defecto armada con los mismos valores que el `create` del `upsert` y los `@default` de `StoreCheckoutSettings` (`schema.prisma:672-691`): `multiplePaymentsEnabled false`, `perBranchPaymentMethods true`, `payLaterEnabled true`, `reservationsEnabled true`, `fiadoEnabled false`, `allowGuestCheckout true`, límites y envío `null`, `reservationMinutesMercadoPago 30`, `reservationHoursOther 48`, `id: ''`. Mismo criterio que `isGuestCheckoutAllowedData` (`stores/data/is-guest-checkout-allowed.data.ts:11-17`: "lee sin crear la fila").
- **Por qué sin escritura (la pregunta del pedido):** `getCheckoutSettingsData` escribe al leer (`upsert`, con `catch` de `P2002`). Para el dueño es un efecto lateral que ya existe; para un empleado sería una escritura en `store_checkout_settings` disparada por abrir una pantalla de solo lectura, con un rol que no tiene permiso de editar ajustes. La lectura sin escritura es equivalente en lo que se ve (los valores por defecto son los mismos que crearía el `upsert`), es más liviana y evita el choque de `P2002`. Nada depende de que el POS cree la fila: crearla le toca a las pantallas de ajustes (`getStoreCheckoutSettingsAction`), a las acciones de guardado (`getCheckoutSettingsData`) y a crear la orden (`get-pos-order-context.data.ts:23`, que sigue con `upsert` fuera de la transacción de venta).
- **Riesgo de deriva:** los valores por defecto están duplicados entre el `upsert` y esta función. Un `*.dbtest.ts` compara `findPosCheckoutSettingsData` (sin fila) con lo que devuelve `getCheckoutSettingsData` (que la crea) sobre una tienda nueva; si alguien cambia un `@default`, falla. El implementador verifica con `Grep` que ningún consumidor del POS lee `checkoutSettings.id` (la fila por defecto lo trae vacío).

**Acción: `features/sales/actions/get-pos-checkout-settings.action.ts` (nueva).**
- `getPosCheckoutSettingsAction(storeId: string)`, con `actionWrapper<CheckoutSettingsRow>`, mismo molde que `getStoreCheckoutSettingsAction`.
- **Permisos:** `requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED)` y `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')` (`stores/services/require-store-access.service.ts:87`). Dueño: pasa. Empleado activo con `can_create_orders`: pasa. Empleado sin ese permiso: `errors.store.noPermission` (`:128-130`). Persona ajena a la tienda o tienda inexistente: `errors.store.notFound` (`:118`). Tienda deshabilitada para un empleado: `disabled` (`:121`). Tienda cerrada para todos: `closed` (`:140`). **Es el mismo control** que la lista de tiendas del POS y que `getPosStoreDataAction`, así que quien ve una tienda en el POS puede leer sus ajustes y nadie más.
- **Entrada:** `storeId` como texto, igual que la acción de hoy (la acción de arranque ya valida con Yup su propia entrada).
- **Transacción y bloqueos:** ninguno (lectura). **Efectos:** ninguno. **Errores:** claves existentes de `STORE_ERROR_MESSAGES`; sin claves nuevas.
- **Análogos:** `getStoreCheckoutSettingsAction` (molde y forma de respuesta) y `getPosStockAvailabilityAction` (acceso con `can_create_orders` y después datos).

**Cómo entra al arranque.** `loadPosStoreSections` (4.2) llama directamente a `findPosCheckoutSettingsData(storeId)` con el `accessContext` que ya tiene: **no pasa por `getPosCheckoutSettingsAction`** (sería una segunda consulta de acceso). La acción nueva existe para el cambio de lugar de los dos llamadores del cliente que no pasan por el arranque.

**Los dos llamadores del cliente que se corrigen (etapa 8):**
1. `features/sales/components/checkout-form/pos-checkout-form-content.tsx:55, 158` (el `import` y la llamada): `getStoreCheckoutSettingsAction(storeId)` → `getPosCheckoutSettingsAction(storeId)`. Es el que decide fiado, pagos múltiples, `payLater`, reservas y `perBranchPaymentMethods`. Se corrige **junto**: sin esto el empleado seguiría sin ver fiado ni pagos múltiples, y la parte del arranque (que solo alimenta el monto mínimo en `pos-page-content.tsx:144, 562`) no alcanzaría para cumplir el requisito 12.
2. `features/sales/components/pos-page-content.tsx:154-159`: mismo cambio de función. La etapa 2 después **borra** este efecto y lee del contexto, que ya trae la parte nueva.
- **Anotado, no corregido (Q9 ✅, opción i):** `order-detail-payments-fetcher.tsx:16` tiene la misma restricción (un empleado con permiso de órdenes pero sin ser dueño recibe `settings = null` en el detalle de orden). No es del POS ni de la carga: se anota.
- **Sin conexión:** el diálogo ya tolera que el pedido falle (`settings = null`, `:153-155`); no cambia. El servidor sigue siendo la autoridad al cobrar (monto mínimo, medios): esto corrige lo que **ve** el empleado.

### 4.6 Medios de pago de la sucursal para empleados (etapa 8b; Q10 ✅)

Requisito 13. **`getBranchPaymentMethodsAction` y `getMainBranchPaymentMethodsAction` no se modifican** (las usan las pantallas de sucursales, `order-detail-payments-fetcher.tsx:32-33` y este diálogo; ensancharlas daría alias, CBU, CUIT y datos de cobro a cualquier empleado con permiso de órdenes en esas pantallas). Se agrega un camino propio del POS, con el mismo molde que 4.5.

**Cómo decide el servidor al cobrar (lo que hay que reproducir).** `getPosOrderContextData(storeId, branchId)` (`get-pos-order-context.data.ts:20-28`) lee los ajustes y toma `perBranchPaymentMethods ? getBranchPaymentMethodsData(branchId) : getMainBranchPaymentMethodsData(storeId)`. El `branchId` es **la sucursal de la caja** (la que el diálogo recibe por prop, `pos-checkout-form-dialog.tsx:51`), **no** la sucursal de retiro (`pickupBranchId` solo se usa para el stock, `pos-checkout-form-content.tsx:134-135`). Hoy es el **cliente** el que decide entre una acción y la otra mirando `settings.perBranchPaymentMethods`; si los ajustes fallan (`settings = null`) elige la sucursal aunque el servidor vaya a usar la principal. Con la acción nueva decide el **servidor**, con el mismo criterio que el cobro: una sola fuente.

**Datos: `features/sales/data/find-pos-payment-methods.data.ts` (nuevo).**
- `findPosPaymentMethodsData(storeId, branchId): Promise<BranchPaymentMethodRow[]>`:
  1. `const settings = await findPosCheckoutSettingsData(storeId)` (etapa 8, sin escritura; tienda sin fila = `perBranchPaymentMethods: true`, igual que el `@default` y que `resolve-storefront-payment-branch.data.ts:41`).
  2. `settings.perBranchPaymentMethods ? getBranchPaymentMethodsData(branchId) : getMainBranchPaymentMethodsData(storeId)`: **se importan** de `features/stores/data/get-branch-payment-methods.data.ts` y `get-main-branch-payment-methods.data.ts`, sin editarlos. Los dos solo hacen `findMany`/`findFirst` con `isEnabled: true` (leídos): **no escriben**.
  3. Quita `internalNote` en el servidor: `rows.map((row) => ({ ...row, internalNote: null }))`. La nota interna es de uso del dueño; el diálogo ya la descarta antes de mostrarla (`checkout-single-step.tsx:311-314`, `toPosPaymentMethods`), pero hoy **viaja** al navegador del cajero. Se deja la clave con `null` y no se la omite para no cambiar el tipo `BranchPaymentMethodRow` que usan `useSurchargedPaymentRows`, `resolvePaymentMethods` y compañía (sin cascada de tipos).
- **Derivación duplicada:** la regla "branch o principal" está en `getPosOrderContextData` y se repite acá (tres líneas). No se edita `getPosOrderContextData` (camino que escribe órdenes). Un test compara las dos con los mismos datos (ver 9).

**Acción: `features/sales/actions/get-pos-payment-methods.action.ts` (nueva).**
- `getPosPaymentMethodsAction(input: { storeId: string; branchId: string })`, con `actionWrapper<BranchPaymentMethodRow[]>`, mismo molde que `getPosStockAvailabilityAction` (`get-pos-stock-availability.action.ts:24-40`).
- **Entrada (Yup):** `getPosPaymentMethodsSchema = yup.object({ storeId: yup.string().required(), branchId: yup.string().required() })` en `features/sales/schemas/pos-payment-methods.schema.ts` (nuevo), con `validate(input, { abortEarly: false, stripUnknown: true })`.
- **Permisos y validaciones, en este orden:** (1) `requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED)`; (2) validar la entrada; (3) `requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')` (`require-store-access.service.ts:87`): dueño y empleado activo con permiso pasan; sin permiso, `errors.store.noPermission`; ajeno o inexistente, `errors.store.notFound`; tienda deshabilitada (empleado), `disabled`; tienda cerrada (todos), `closed`; (4) `findActiveStoreBranchData(prisma, branchId, storeId)` (`sales/data/find-active-store-branch.data.ts:9`): la sucursal tiene que ser de **esa** tienda y no estar archivada, si no `BRANCH_ERROR_MESSAGES.NOT_FOUND` (`errors.branch.notFound`) **sin leer nada**; (5) la lectura. Sin el paso 4 un empleado de la tienda A con una `branchId` de la tienda B recibiría los datos de cobro de B (es lo que cierra `isStoreBranchData` en la acción de `stores`, auditoría M32). Se usa el dato de ventas (ya usado por la acción de stock) y **no** `isStoreBranchData` de `stores`, porque este además descarta sucursales archivadas, igual que el resto del POS.
- **Transacción y bloqueos:** ninguno (solo lecturas, sin escritura; tampoco `upsert` como `getCheckoutSettingsData`). **Efectos:** ninguno (sin eventos, notificaciones ni registro de actividad). **Errores:** claves existentes (`STORE_ERROR_MESSAGES.*`, `BRANCH_ERROR_MESSAGES.NOT_FOUND`); éxito `BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED`. Sin claves nuevas en la acción.
- **No filtra datos de otras tiendas:** la sucursal se verifica contra `storeId` antes de leer; el camino "principal" busca por `storeId` (`getMainBranchPaymentMethodsData`, `where: { storeId, isMain: true, deletedAt: null }`); el acceso se verifica contra el `storeId` del pedido, el mismo que se usa en los dos caminos.
- **Qué recibe el empleado que antes no:** alias, CBU, banco, titular, CUIT, alias de Mercado Pago, link de pago, QR y recargos de los medios **habilitados**. Es lo que el cajero muestra al cliente en la tarjeta de cobro del POS (el dueño ya lo recibía); la nota interna **no** viaja.

**Archivos de `features/stores/` que se importan sin editar (los cuatro de 4.5, más estos):** `stores/data/get-branch-payment-methods.data.ts` (`getBranchPaymentMethodsData`), `stores/data/get-main-branch-payment-methods.data.ts` (`getMainBranchPaymentMethodsData`), `stores/types/branch-payment-methods.types.ts` (`BranchPaymentMethodRow`), `stores/constants/messages.ts` (`BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES`, `BRANCH_ERROR_MESSAGES`, `STORE_ERROR_MESSAGES`), `stores/services/require-store-access.service.ts`.

**Qué pasa si falla (comportamiento definido; Q11 ✅ opción (i), Arturo, 2026-12-01).** Hoy cualquier falla deja `branchPaymentMethods = null` y el diálogo ofrece los seis medios (modo de varios pagos y filas) o queda en «Cargando…» (menú de un solo medio): ambos son incorrectos. Se distinguen dos fallas, que ya se distinguen en el código porque una acción que **devuelve** `hasError` no es una que **rechaza**:
1. **El servidor respondió con error** (`hasError`: sin permiso, tienda cerrada o deshabilitada, sucursal archivada, error de base): estado `error`. **No se ofrecen medios** (ni los seis; `branchPaymentMethods` pasa a `null` y `activeMethods` queda vacío, así los recargos y los datos de cobro no salen de una lista vieja). El aviso con «Reintentar» (sube `methodsReloadKey`, que ya existe, `pos-checkout-form-content.tsx:91, 196, 432`) **no vive en el menú**: con `activeMethods` vacío `payment-item.tsx` no renderiza el botón de edición ni el `DropDrawer` (`:94-99`, solo con `activeMethods.length > 0`), así que un aviso dentro del menú nunca se vería. Se renderiza **fuera del `suffix`**, como un `Item` con `role="alert"` debajo de `PaymentItem` en `checkout-single-step.tsx` (después de `:396`), visible sin abrir nada. Además `suffixLabel` de `PaymentItem` (`:71-74`) usa el texto de `checkout.methodsError` en `error` en vez de `noPaymentMethodsConfigured`, que sería falso para un error de carga. **No se puede confirmar un cobro que pide medio de pago** (`canSubmit` suma `methodsStatus !== 'error'` cuando `modeRequiresPayment`; los modos sin pago, como «Pagar después», no se bloquean). El servidor igual rechazaría o validaría al cobrar: esto evita ofrecer un medio que el servidor va a rechazar.
2. **El pedido no llegó** (la promesa rechaza: sin conexión): estado `offline`. Se conserva lo de hoy para no empeorar el POS sin red: se ofrecen los seis medios, se puede cobrar (la venta entra en la cola) y el servidor valida al sincronizar (`resolve-pos-order-error.ts`, que ya recarga los medios con `reloadPaymentMethods`). Se agrega el mismo `Item` de aviso (informativo, con «Reintentar»), también fuera del menú y visible sin abrirlo. El rechazo **no siempre es falta de red** (también puede ser un 5xx fuera de `actionWrapper` o una página vieja abierta tras un despliegue), por eso el texto no afirma que no haya conexión. Si la red vuelve y el reintento sale bien, las filas con un medio que no está ofrecido pasan al primero que sí (`:179-190`, sin cambios).

**`loading` NO bloquea el confirmar (a propósito).** Hoy, con `branchPaymentMethods = null` no se bloquea, y se mantiene: el servidor valida el medio al cobrar. Bloquear en `loading` trabaría las ventas a la cola cuando la red es lenta. `canSubmit` solo suma el bloqueo del estado `error`. Un test lo fija (9).

La decisión entre los estados es una función pura nueva: `features/sales/utils/resolve-pos-methods-load.ts` (`resolvePosMethodsLoad(outcome)` → `{ status, methods }`), probada sin montar el diálogo. Devuelve `methods: null` en `error` **y** en `offline` (en `offline`, `resolvePaymentMethods` convierte `null` en los seis; en `error` el diálogo no ofrece medios por el `status`, no por la lista). **Guarda de respuesta vieja:** el efecto de `pos-checkout-form-content.tsx` (`:153-196`) no tiene hoy bandera de cancelación; «Reintentar» y `reloadPaymentMethods` (`:432`) lo re-corren, y dos reintentos seguidos podrían resolverse en desorden. El efecto aplica el resultado solo si es el del último pedido (contador en un `useRef` o bandera `cancelled` en la limpieza del efecto); los resultados de pedidos anteriores se descartan. **Reconciliación de filas y seña por defecto (revisión 6):** la reconciliación de filas del efecto (`:176-191`) lee `paymentsRef.current` (agregado por el commit `2374d48fc`) y no `values.payments` capturado: `useDepositPrefill` puede re-proponer la seña mientras llega la respuesta, y con las filas capturadas se pisaría. Además el empleado ahora recibe recargos, así que `singlePaymentRow` (dependencia de `useDepositPrefill`) cambia al cargar los medios; el hook solo actúa ante cambios de modo, total o `pendingEntry`, y se verifica con una prueba manual.

### 4.7 Precarga de los datos del cobro (etapa 9; requisito 14, Q12 y Q13 ✅)

**Servidor:** sin acciones nuevas. Se reusan `getPosPaymentMethodsAction` (4.6) y `getPosStoreDataAction` (4.2, con `sections: ['checkoutSettings', 'nextSaleNumber']`). Mismos permisos (`can_create_orders`), misma entrada y mismos errores; lecturas puras, sin transacción, sin bloqueos, sin efectos. La única novedad de servidor es que ahora se llaman **fuera del diálogo** y, en el refresco, una vez cada 10 minutos de uso del cobro. Sigue valiendo que el servidor es la autoridad al cobrar (`getPosOrderContextData`, `check-payment-methods-allowed.ts`): una lista vieja solo puede hacer que el cajero vea un medio que el servidor rechaza (y entonces se recarga, igual que hoy).

**Cliente. Piezas nuevas** (todas en `features/sales/`):

| Pieza | Qué es |
|---|---|
| `types/pos-payment-methods.types.ts` | `PosPaymentMethodsState`, `PosPaymentMethodsContextValue` |
| `context/pos-payment-methods-context.tsx` | `PosPaymentMethodsProvider` y `PosPaymentMethodsContext` (la máquina de estados de los medios) |
| `hooks/use-pos-payment-methods.ts` | Lee el contexto (lanza si no hay proveedor, como `usePosStartup`) |
| `hooks/use-pos-checkout-data.ts` | Lo único que lee el diálogo: medios + ajustes + número de venta, el arranque del diálogo (refresco, respaldo) y `reloadMethods` |
| `utils/reconcile-payment-rows.ts` | Función pura: filas con un medio que ya no se ofrece → primer medio ofrecido |
| `utils/is-pos-checkout-data-stale.ts` | Función pura: `(loadedAt, now) → boolean` con el umbral |
| `constants/pos.ts` | `POS_CHECKOUT_DATA_MAX_AGE_MS = 10 * 60 * 1000` |

```ts
// features/sales/types/pos-payment-methods.types.ts
import type { PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

export interface PosPaymentMethodsState {
  /** `${storeId}:${branchId}` the answer is for; null before the first request. */
  key: string | null
  /** 'loading' | 'ready' | 'error' | 'offline' (the 8b states, same meaning). */
  status: PosMethodsStatus
  /** Null in error / offline / while there is no answer for this key. */
  methods: BranchPaymentMethodRow[] | null
  /** Date.now() of the last answer with status 'ready' (the age of the data); null otherwise. */
  loadedAt: number | null
}

/** What the context exposes: `status` / `methods` / `loadedAt` are ALWAYS those of the current key
 *  (another key's data is never read: it comes back as `loading`). */
export interface PosPaymentMethodsContextValue extends PosPaymentMethodsState {
  /** The checkout opened: ask now if nothing is on its way (retry if not 'ready', quiet refresh if stale). */
  ensureFresh: () => void
  /** Ask again showing `loading` (keeps the previous list meanwhile): «Reintentar» and a rejected method. */
  reload: () => void
}
```

**Proveedor (`PosPaymentMethodsProvider`).** Vive en `pos-page.tsx` entre `PosStartupProvider` y `PosCheckoutProvider` (`:13-14`), así que no se desmonta al cerrar el cobro ni al cambiar de barra a `PosHeader`. Lee `selectedStore?.id` y `selectedBranch?.id` de los contextos que ya están arriba (`useSelectedStore`, `useSelectedBranch`); `branchId` es **la sucursal de la caja**, la misma que recibe el diálogo (4.6; no la de retiro).

- **Clave:** `key = storeId && branchId ? `${storeId}:${branchId}` : null`.
- **Estado y refs** (patrón de `pos-startup-context.tsx:63-84`): `state`, `stateRef` (lo que leen los callbacks tras un `await`), `requestRef` (contador), `inFlightRef` (`{ key, requestId } | null`).
- **`load(mode)`**, único camino que pide (`'blocking'` o `'quiet'`):
  1. `requestId = ++requestRef.current`; `inFlightRef = { key, requestId }`.
  2. `blocking`: publica `{ key, status: 'loading', methods: <los de esa clave si había, si no null>, loadedAt: <ídem> }`. Conserva la lista previa mientras carga (lo que hoy pasa en «Reintentar»: `methodsStatus` pasa a `loading` pero `branchPaymentMethods` sigue). `quiet`: **no publica nada** hasta la respuesta.
  3. `try { outcome = { status: 'fulfilled', value: await getPosPaymentMethodsAction({ storeId, branchId }) } } catch (reason) { outcome = { status: 'rejected', reason } }` y `resolvePosMethodsLoad(outcome)` (8b, sin cambios) → `{ status, methods }`.
  4. Si `requestId !== requestRef.current` se **descarta** (otra clave, otro pedido más nuevo, desmontaje). Una respuesta de A que llega después de pasar a B nunca se publica.
  5. **Una actualización silenciosa que falla no degrada una lista `ready`:** si `mode === 'quiet'`, la respuesta no es `ready` y el estado actual es `ready` para esa clave, no se publica nada (se conserva la última lista buena y su `loadedAt`; el próximo refresco lo reintenta). En cualquier otro caso se publica `{ key, status, methods, loadedAt: status === 'ready' ? Date.now() : null }`.
- **Precarga en inactividad:** `const ready = useDeferredReady(!!storeId && !!branchId)` (una segunda instancia del hook de la etapa 3; el mismo criterio que `preloadPosLazyDialogs`, `pos-page-content.tsx:90-96`, pero con la sucursal, porque sin ella no hay pedido) y un efecto `[ready, key]`: si `!ready || !key` no hace nada; si ya hay estado para esa clave (`stateRef.current.key === key`) o un pedido en vuelo para ella, tampoco; si no, `load('blocking')`. Como el candado de `useDeferredReady` queda en `true`, **un cambio de tienda o de sucursal después de la primera vez pide de inmediato** (no espera otra inactividad).
- **`ensureFresh()`** (lo llama el diálogo al abrirse):
  - sin clave → nada;
  - pedido en vuelo para la clave → nada (el diálogo espera en `loading` el **mismo** pedido: no se duplica);
  - sin estado para la clave (la precarga todavía no empezó: se abrió el cobro antes de la inactividad) → `load('blocking')`; el efecto de precarga, cuando llegue su turno, ve el estado y no repite;
  - `ready` y `isPosCheckoutDataStale(loadedAt, Date.now())` → `load('quiet')` (**refresco en segundo plano: el estado sigue `ready`, el cobro abre al instante con lo que hay**);
  - `ready` y fresco → nada (cero pedidos);
  - `error` u `offline` → `load('quiet')` (reintento solo, para recuperarse cuando vuelva la red; el aviso de 8b sigue visible hasta que llegue una respuesta buena y no parpadea a `loading`).
- **`reload()`**: sin clave → nada; si no, `load('blocking')`.
- **Limpieza:** un efecto `[key]` que, si `key` pasa a `null`, hace `requestRef.current++` e `inFlightRef = null`; y al desmontar, `requestRef.current++` (nada se publica en un proveedor desmontado).
- **Lectura:** el valor del contexto es `state` si `state.key === key`, y `{ key, status: 'loading', methods: null, loadedAt: null }` si no. Con `key === null` (sin sucursal) queda en `loading`, igual que hoy (el efecto de `:159` salía sin tocar `methodsStatus`, que arrancaba en `loading`).
- **`isPosCheckoutDataStale(loadedAt, now)`**: `loadedAt === null` → `false` (no hay edad que medir; los estados sin `ready` los cubre el reintento); si no, `now - loadedAt > POS_CHECKOUT_DATA_MAX_AGE_MS` (estricto: a los 10 minutos justos todavía es fresco).

**Arranque (`PosStartupProvider`): una sección más.** `refreshCheckoutData: () => Promise<void>` en `PosStartupContextValue` (`types/pos-startup.types.ts:53-64`), implementado con el `reloadSections` que ya existe (`pos-startup-context.tsx:171-193`):

```ts
const refreshCheckoutData = useCallback(
  () =>
    reloadSections(['checkoutSettings', 'nextSaleNumber'], (prev, data) => ({
      ...prev,
      // A part that fails keeps what it had (no downgrade to null)
      checkoutSettings: data?.checkoutSettings?.ok ? data.checkoutSettings.value : prev.checkoutSettings,
      nextSaleNumber: data?.nextSaleNumber?.ok ? data.nextSaleNumber.value : prev.nextSaleNumber,
    })),
  [reloadSections],
)
```
Es **un** pedido para las dos partes. Hereda las guardas de `reloadSections`: se descarta si cambió la tienda, el contador de pedidos o la marca de esas partes (`:187-189`), y no vuelve a poner el turno en `pending` (no toca `shiftSeed`). `refreshSaleNumber` queda como está (lo usa `onSuccess`, `pos-page-content.tsx:592`).

**`usePosCheckoutData({ storeId, branchId })`** (lo único que lee `PosCheckoutFormContent`):

```ts
const methods = usePosPaymentMethods()
const { storeData, refreshCheckoutData } = usePosStartup()
const startupData = storeData && storeData.storeId === storeId ? storeData : null   // never another store's
const checkoutSettings = startupData?.checkoutSettings ?? null
const orderNumber = startupData?.nextSaleNumber ?? null

// Frozen at open: was the list older than the limit when the checkout opened?
const staleAtOpenRef = useRef(isPosCheckoutDataStale(methods.loadedAt, Date.now()))
const askedStartupRef = useRef(false)

useEffect(() => { methods.ensureFresh() }, [])                       // once per open (StrictMode: ensureFresh dedupes)

useEffect(() => {
  if (askedStartupRef.current) return
  // The store's data is still on its way: it brings both parts, wait
  if (!startupData || startupData.status === 'loading') return
  const missing = startupData.checkoutSettings === null || startupData.nextSaleNumber === null
  if (missing || staleAtOpenRef.current) {
    askedStartupRef.current = true
    void refreshCheckoutData()                                       // backup (part failed) or quiet refresh (stale)
  }
}, [startupData, refreshCheckoutData])

const reloadMethods = useCallback(() => { methods.reload(); void refreshCheckoutData() }, [methods.reload, refreshCheckoutData])
return { checkoutSettings, orderNumber, branchPaymentMethods: methods.methods, methodsStatus: methods.status, reloadMethods }
```
- **Respaldo (Q13):** la parte `checkoutSettings` o `nextSaleNumber` del arranque en `null` con la tienda ya respondida (falló la parte, o `status: 'error'`) → **un** `refreshCheckoutData()` por apertura. Desviación respecto del diseño esperado: el respaldo **no** llama a `getPosCheckoutSettingsAction` ni a `getLastSaleNumberAction`; pide las dos partes con `getPosStoreDataAction` por el estado del arranque, así lo que se cargue lo ven también la página (monto mínimo, `pos-page-content.tsx:122`) y el header, y es un pedido en vez de dos. Mismo control de acceso (`can_create_orders`). Esas dos acciones se quedan sin llamadores de cliente y no se borran (fuera de alcance).
- **Refresco por edad (Q12):** `staleAtOpenRef` se calcula una vez al montar; si los medios tienen más de 10 minutos, `ensureFresh()` lanza el refresco silencioso de los medios y este hook pide también ajustes y número (ver Q14). El diálogo no muestra ningún estado de carga por esto.
- **El número que muestra el diálogo mientras está abierto:** sale del estado del arranque, así que cambia solo si llega una respuesta (el respaldo, el refresco o el `refreshSaleNumber` de `onSuccess`). Tras un cobro con resultado, `onSuccess` pide `refreshSaleNumber` (`pos-page-content.tsx:592`, sin cambios): el pedido se hace después de que `createPosOrderAction` volvió, con la orden ya confirmada, así que trae el número siguiente; el diálogo se cierra a la vez (`closeDialog` + `reset`), y la próxima apertura ya lo muestra. Verificado: el header ya funcionaba así desde la etapa 2.

**El diálogo (`pos-checkout-form-content.tsx`)**, lo que cambia:
1. Se borran `orderNumber` (`:86`), `branchPaymentMethods` (`:88`), `checkoutSettings` (`:89`), `methodsReloadKey` (`:91`), `methodsStatus` (`:93`), `methodsRequestRef` (`:95`), el efecto del número (`:145-152`) y el efecto de ajustes y medios (`:154-200`); y los imports `getLastSaleNumberAction`, `getPosCheckoutSettingsAction`, `getPosPaymentMethodsAction`, `resolvePosMethodsLoad` y los dos tipos que dejan de usarse.
2. Entra `const { checkoutSettings, orderNumber, branchPaymentMethods, methodsStatus, reloadMethods } = usePosCheckoutData({ storeId, branchId })`.
3. «Reintentar» (`:576`) y el rechazo de un medio (`:439`) llaman `reloadMethods`.
4. **Reconciliación de filas (revisión 7, la parte delicada).** Un efecto propio, declarado **después** del que mantiene `paymentsRef` (`:112-114`):
   ```ts
   useEffect(() => {
     if (!branchPaymentMethods) return
     const next = reconcilePaymentRows(paymentsRef.current, branchPaymentMethods, checkoutSettings?.fiadoEnabled)
     if (next) setValues({ payments: next })
   }, [branchPaymentMethods, checkoutSettings?.fiadoEnabled, setValues])
   ```
   `reconcilePaymentRows(rows, methods, fiadoEnabled)` es el cuerpo del bloque de `:179-195` sin cambios de regla: `offered = resolvePaymentMethods(methods, fiadoEnabled)`; si `offered.length > 0` y alguna fila no está en `offered` (por `paymentMethodKey`), devuelve las filas con esas movidas a `paymentRowMethod(offered[0], methods)`; si no, `null`. Reglas: no muta, no agrega ni quita filas, no toca montos.
   - **Corre al montar con datos ya cargados** (antes solo corría al llegar la respuesta): con la precarga, `branchPaymentMethods` ya es no nulo en el primer render, y un efecto con esa dependencia corre en el montaje. Si el dueño apagó un medio mientras tanto, una fila que quedó en ese medio (el formulario conserva sus valores al cerrar, `pos-checkout-form-dialog.tsx:29-30`) pasa al primero ofrecido.
   - **Lee `paymentsRef.current`**, no `values.payments` capturado: a esa altura `useDepositPrefill` puede haber re-propuesto la fila (revisión 6).
   - **No pisa la seña por defecto.** Orden de efectos en el montaje: los del hijo (`CheckoutSingleStep`, `useDepositPrefill`) corren antes que los del padre; su primera corrida **nunca escribe** (`calculate-deposit-prefill.ts:67-73`). Después el efecto de reconciliación escribe, como mucho, el **medio** de una fila. Cuando `payments` cambia, `useDepositPrefill` corre de nuevo, pero con el mismo modo y el mismo total y sin `pendingEntry` no hay rama que escriba (`:99-113` devuelve `null`); con `pendingEntry` activo (modo «Reservar» abierto sin filas) no hay filas que reconciliar. El monto de la seña queda como estaba. Prueba manual 8 de la etapa 9 y tests de la función pura.
   - **Corre también** cuando llega una lista nueva (refresco, recarga tras un rechazo) o cambia `fiadoEnabled`, y es idempotente: con las filas ya ofrecidas devuelve `null`. `setValues` tiene que ser estable (se usa así en los demás efectos del archivo, `:240-244`); el implementador lo confirma y, si no lo fuera, lo lee de un ref como `paymentsRef`.
5. `handleComplete` y `surchargeTotal` siguen leyendo `branchPaymentMethods` (ahora del hook); `canSubmit` sigue con `methodsStatus === 'error'` y **`loading` no bloquea** (`:276-288`, sin cambios).

**Estados de 8b y Q11: sin cambios.** `error`, `offline` y `loading` significan lo mismo y se ven igual (`checkout-single-step.tsx:398-412`, `payment-item.tsx`); lo único nuevo es de dónde salen y que un estado `ready` puede venir de una precarga o de un refresco silencioso.

## 5. Cambios en código existente

No se toca ningún camino que escriba órdenes, pagos o reembolsos: `createPosOrderAction`, `previewPosCartAction`, `use-offline-order-sync.ts`, los servicios de ventas y los de caja que escriben **no se modifican** (`Grep` de cada uno confirma que solo `pos-page-content.tsx` y el checkout los llaman, y esos llamados no cambian). Lo único del flujo de cobro que se toca es `onSuccess` del diálogo de checkout, y solo cambia a qué función apunta `fetchNextSaleNumber` (ver abajo): `setCartItems([])`, `router.refresh()` y el evento `POS_SALE_COMPLETED_EVENT` se quedan como están (`pos-page-content.tsx:591-601`).

**Etapa 1 (servidor, no cambia la app visible):**

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/cash-registers/services/get-my-cash-shift.service.ts` (nuevo) | Cuerpo de `getMyCashShiftAction` (`:38-65`, con la envoltura de `actionWrapper`) movido tal cual a `getMyCashShiftService({ dbUser, accessContext, storeId, localClientReferenceId })` | Para que el arranque y la acción usen el mismo código (una sola regla de turno, ceguera del cierre, `localShiftClosed`). Sigue usando `getStoreCashSettingsData(prisma, storeId)` como hoy |
| `features/cash-registers/actions/get-my-cash-shift.action.ts` | Pasa a llamar al servicio; misma firma, mismos errores | `__tests__/features/cash-registers/get-my-cash-shift.action.test.ts` tiene que seguir pasando sin cambios |
| `features/sales/types/pos-startup.types.ts`, `schemas/pos-startup.schema.ts`, `data/get-pos-store-branches.data.ts`, `services/get-pos-store-data.service.ts`, `services/get-pos-startup.service.ts`, `actions/get-pos-store-data.action.ts`, `actions/get-pos-startup.action.ts` (nuevos) | Ver 4.1 y 4.2 | Requisito 1 |
| `features/sales/actions/get-top-products.action.ts`, `get-last-sale-number.action.ts` | Control de acceso (4.4) | Q2 ✅ |

**Etapa 8 (ajustes de checkout para empleados, Q4; independiente, ver `tasks.md`):**

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/sales/data/find-pos-checkout-settings.data.ts` (nuevo) | Lectura sin escritura con la fila por defecto (4.5). Importa `CHECKOUT_SETTINGS_SELECT` y `formatCheckoutSettingsRow` de `stores/data/get-checkout-settings.data.ts` sin editarlo | Requisito 12; evita escribir al leer |
| `features/sales/actions/get-pos-checkout-settings.action.ts` (nuevo) | `requireAuth` + `requireStoreAccessForAction(..., 'can_create_orders')` + la lectura | Requisito 12 |
| `features/sales/components/checkout-form/pos-checkout-form-content.tsx` | `:55` y `:158`: llama a la acción nueva | El checkout tenía la misma restricción; es lo que decide fiado y pagos múltiples |
| `features/sales/components/pos-page-content.tsx` | `:68` y `:156`: llama a la acción nueva (la etapa 2 después borra el efecto) | Que el monto mínimo del empleado se vea ya, sin esperar a la etapa 2 |
| `features/sales/services/get-pos-store-data.service.ts` (etapa 1) | La parte `checkoutSettings` usa `findPosCheckoutSettingsData` para todos | Ver 4.2 |

No se modifica `getStoreCheckoutSettingsAction`, `getCheckoutSettingsData`, ni ningún archivo de `features/stores/` ni de `features/products/`. Los mensajes (`errors.store.*`) ya existen: sin textos nuevos.

**Etapa 8b (medios de pago de la sucursal para empleados, Q10; depende de la 8, ver `tasks.md`):**

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/sales/data/find-pos-payment-methods.data.ts` (nuevo) | Decide sucursal o principal según los ajustes (sin escritura) y quita `internalNote`. Importa los dos datos de lectura de `stores` sin editarlos (4.6) | Requisito 13 |
| `features/sales/schemas/pos-payment-methods.schema.ts` (nuevo) | Entrada `{ storeId, branchId }` | Validación Yup |
| `features/sales/actions/get-pos-payment-methods.action.ts` (nuevo) | `requireAuth` + entrada + `requireStoreAccessForAction(..., 'can_create_orders')` + sucursal de la tienda + la lectura | Requisito 13 |
| `features/sales/utils/resolve-pos-methods-load.ts` (nuevo) | Convierte el resultado del pedido (éxito, error del servidor, rechazo) en `{ status, methods }` | Falla definida, testeable |
| `features/sales/components/checkout-form/pos-checkout-form-content.tsx` | `:53-54` (dos imports) fuera; entra `getPosPaymentMethodsAction`. En el efecto de `:153-196`: una sola llamada para los medios (la segunda, la de la principal en `:168`, desaparece porque decide el servidor) junto a la de ajustes; `catch` del rechazo; estado `methodsStatus`; `canSubmit` (`:272`) suma el bloqueo del estado `error` | Requisito 13 |
| `features/sales/components/checkout-form/steps/checkout-single-step.tsx` (`:306-314`, `:396`) | `activeMethods` vacío en `error`; `isLoadingMethods` por `methodsStatus === 'loading'`; pasa `methodsStatus` a `PaymentItem`; **renderiza debajo de `PaymentItem` el `Item` de aviso (`role="alert"`) con «Reintentar» (`onRetryMethods`) en `error` y en `offline`** | El aviso tiene que verse sin abrir el menú (que con la lista vacía no existe) |
| `features/sales/components/checkout-form/item-suffixes/payment-item.tsx` (`:71-74`, `:113`) | `suffixLabel` usa `checkout.methodsError` en `error` (en vez de `noPaymentMethodsConfigured`); `isLoadingMethods` viene de `methodsStatus`. El aviso **no** va acá | Texto correcto de la fila en falla |
| `features/sales/types/components.ts` (`PaymentItemProps`, `:139-149`) y `types/checkout-form.types.ts` (`CheckoutSingleStepProps`, `:124`) | Sumar `methodsStatus` y `onRetryMethods` | Tipos |
| `messages/es.json`, `messages/en.json` | Textos del aviso (6.5) | Requisito 9 |

No se modifica `getBranchPaymentMethodsAction`, `getMainBranchPaymentMethodsAction`, `getBranchPaymentMethodsData`, `getMainBranchPaymentMethodsData`, `order-detail-payments-fetcher.tsx` (Q9) ni nada que escriba órdenes o pagos; `check-payment-methods-allowed.ts` y `getPosOrderContextData` siguen siendo la autoridad al cobrar.

**Etapa 2 (cliente):**

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/sales/context/pos-startup-context.tsx` (nuevo), `hooks/use-pos-startup.ts` (nuevo) | `PosStartupProvider`: arranque, estado de tiendas y de la tienda elegida, cambio de tienda, `reloadBranches`, `refreshSaleNumber`. Ver 6.1 | Requisito 2 |
| `features/sales/hooks/use-pos-selection-sync.ts` (nuevo) | Efectos de elegir sucursal y fijar la del turno, sacados de `pos-branch-selector.tsx:60-117`; y recordar la tienda (`pos-store-selector.tsx:73-75`). Se monta **una vez** en `PosPageContentInner` | Lo que no puede repetirse al remontar un selector |
| `features/sales/components/pos-page.tsx` | Suma `PosStartupProvider` | |
| `features/sales/components/pos-store-selector.tsx` | Lee `stores` y el estado del contexto; borra el `useEffect` de pedido (`:50-69`), `ownerId` y `getPosStoresAction`. Mantiene el atajo `shortcuts:pos:openStore`, el evento `pos:requestStoreChange` y el `useOptimistic` | |
| `features/sales/components/pos-branch-selector.tsx` | Lee `branches` del contexto; borra el pedido y la elección. Mantiene el bloqueo por turno, el atajo `W` y `rememberPosBranchId` al elegir | |
| `features/sales/components/pos-sale-number.tsx` | Lee `nextSaleNumber` del contexto | |
| `features/sales/hooks/use-pos-branches.ts` | `usePosBranchesState(storeId)` conserva su firma y sus estados (`idle`/`loading`/`ready`/`error`, "nunca muestra la lista de otra tienda", "un reintento fallido conserva la lista") leyendo del contexto; `reload` pide la parte `branches`. `usePosBranches` sigue igual (el checkout se beneficia sin cambios) | |
| `features/sales/hooks/use-pos-sale-number.ts` | Lee del contexto; `refresh` pide la parte `nextSaleNumber` | |
| `features/sales/components/pos-page-content.tsx` | Borra el `useEffect` de ajustes (`:154-159`) y lo lee del contexto; llama a `usePosSelectionSync`; pasa la semilla a `PosCashShiftProvider` (`:684-691`); el flujo de `onSuccess` queda igual | |
| `features/cash-registers/hooks/use-my-cash-shift.ts` | Opción `seed` (ver 6.1; se exporta `readLocalShift`, `:23`). Sin `seed`, **se comporta exactamente como hoy**, así que los tests de `use-my-cash-shift*.test.tsx` no cambian | |
| `features/cash-registers/context/pos-cash-shift-context.tsx` y `types/cash-registers.types.ts` | `PosCashShiftProviderProps` suma `seed?`; se pasa al hook | La semilla entra por prop para que `cash-registers` no importe el contexto de ventas |

**Etapa 3:** `hooks/use-pos-top-products.ts` (parámetro `enabled`, recarga con `POS_SALE_COMPLETED_EVENT` con un mínimo de 5 minutos entre recargas (Q3 ✅ (iii)), y `.catch(() => null)` como el de `use-pos-last-orders.ts:33`, porque hoy un rechazo dentro de `startTransition` llega al límite de error: `use-pos-top-products.ts:20-27`), `hooks/use-pos-last-orders.ts`, `components/pos-top-products.tsx`, `components/pos-last-orders.tsx`, `pos-page-content.tsx`, `features/sales/hooks/use-deferred-ready.ts` (nuevo), `features/sales/components/pos-page-skeleton.tsx` (nuevo), `app/[locale]/(private)/new-sale/loading.tsx` (nuevo). **No depende de la etapa 2**: la bandera de listo es "hay tienda elegida" (`useDeferredReady(!!selectedStore)`), dato que `pos-page-content.tsx` ya tiene hoy (`:78`). No hace falta mirar `isSaleGatePending`: `PosTopProducts` y `PosLastOrders` ya se renderizan solo en la rama donde la puerta no está pendiente (`:455-475`) (revisión 2, G).

**Etapa 4:** `features/layout/components/private-shell.tsx` (ver 6.3). Zona ajena. Es independiente de las demás: se mergea primero.

**Etapa 5:** `pos-page-content.tsx` y un archivo `features/sales/components/pos-lazy-dialogs.tsx` (nuevo) con los `dynamic(...)` y `preloadPosLazyDialogs()`. **Con precarga en inactividad** (decisión del usuario, 2026-12-04, ver «Lo que cambió al implementar»): sin ella, con el chunk sin bajar y sin red, el POS se caía al abrir el checkout o la cola (ver 6.4).

**Etapa 6:** `hooks/use-pos-product-search.ts`, `pos-page-content.tsx` (`variantResults`, `:216-245`), `features/sales/utils/map-pos-search-results.ts` (nuevo), tipos, esquema, datos, servicio y acción (4.3). `getProductsAction`, `getPosVariantPricesAction` y `getPosStockAvailabilityAction` **no se tocan** (el segundo queda sin llamador en la app pero tiene su test en `features/sales/__tests__/pos-pricing-actions-auth.test.ts`; el tercero lo sigue usando el carrito en `pos-page-content.tsx:186` y el stock de retiro en `use-pickup-branch-stock.ts:28`).

**Etapa 7:** solo medición, documentación y, si hace falta, una migración (3.2).

**Etapa 9 (precarga de los datos del cobro, Q12 y Q13; depende de las etapas 8b, 2 y 5, ver `tasks.md`):** no se toca ningún camino que escriba órdenes, pagos o reembolsos (`createPosOrderAction`, `previewPosCartAction`, `use-offline-order-sync.ts`, `handleComplete` y `queueSale` quedan como están; `onSuccess` de `pos-page-content.tsx` no cambia). Lo único del cobro que se modifica es **de dónde lee** el diálogo.

| Archivo | Cambio | Por qué |
|---|---|---|
| `features/sales/types/pos-payment-methods.types.ts` (nuevo) | `PosPaymentMethodsState`, `PosPaymentMethodsContextValue` (4.7) | Contrato del proveedor |
| `features/sales/context/pos-payment-methods-context.tsx` (nuevo) | `PosPaymentMethodsProvider`: clave, `load`, precarga en inactividad, `ensureFresh`, `reload`, descarte de respuestas viejas (4.7) | Requisito 14 |
| `features/sales/hooks/use-pos-payment-methods.ts` (nuevo) | Lee el contexto | |
| `features/sales/hooks/use-pos-checkout-data.ts` (nuevo) | Medios + ajustes + número, refresco por edad, respaldo y `reloadMethods` (4.7) | El diálogo queda sin pedidos propios |
| `features/sales/utils/reconcile-payment-rows.ts`, `utils/is-pos-checkout-data-stale.ts` (nuevos) | Funciones puras (4.7) | Testeables sin montar el diálogo |
| `features/sales/constants/pos.ts` | `POS_CHECKOUT_DATA_MAX_AGE_MS` | Q12 |
| `features/sales/components/pos-page.tsx` (`:13-14`) | Suma `PosPaymentMethodsProvider` entre `PosStartupProvider` y `PosCheckoutProvider` | Que el estado sobreviva al cierre del diálogo |
| `features/sales/context/pos-startup-context.tsx` (`:195-221`) y `types/pos-startup.types.ts` (`:53-64`) | `refreshCheckoutData` (ajustes y número en un pedido) | Respaldo, refresco y recarga tras un rechazo (Q13) |
| `features/sales/components/checkout-form/pos-checkout-form-content.tsx` | Borra los tres pedidos y sus estados (`:86-95, 145-200`); usa `usePosCheckoutData`; `:439` y `:576` llaman `reloadMethods`; efecto de reconciliación nuevo sobre `paymentsRef` (4.7). `canSubmit`, `handleComplete` y la vista de confirmación no cambian | Requisito 14 |
| Cinco fixtures de tests que arman un `PosStartupContext.Provider` (`pos-cash-shift-branch-and-scan.test.tsx:301`, `pos-page-content-lazy-mount.test.tsx:198`, `pos-page-content-sale-event.test.tsx:185`, `pos-page-content-shortcuts.test.tsx:195`, `use-pos-selection-sync.test.tsx:80`) | Suman `refreshCheckoutData: async () => {}` al valor | El tipo del contexto gana un campo; solo tipos, ninguna lógica |

No se modifica: `pos-checkout-form-dialog.tsx` (sigue montando el contenido con `isOpen`), `steps/checkout-single-step.tsx`, `payment-item.tsx`, `use-deposit-prefill.ts`, `calculate-deposit-prefill.ts`, `resolve-pos-methods-load.ts`, `use-deferred-ready.ts`, `pos-lazy-dialogs.tsx`, `pos-page-content.tsx` (el `fetchNextSaleNumber` de `onSuccess` ya hace lo que hace falta), ninguna acción ni dato de servidor, ningún archivo de `features/stores/` ni de `features/cash-registers/`, ni `messages/*.json` (sin textos nuevos). Las acciones `getPosCheckoutSettingsAction` y `getLastSaleNumberAction` quedan sin llamadores de cliente y **no se borran**.

## 6. Interfaz

### 6.1 Proveedor de arranque y datos compartidos

`PosStartupProvider` vive **encima** de todo lo que se remonta. Eso resuelve el pedido de compartir lo cargado entre `PosStoreSelector` y `PosBranchSelector` cuando pasan de la barra de escritorio a `PosHeader`: los selectores son vistas puras del contexto, no tienen estado propio de datos, así que remontarlos no cuesta ni un pedido. Mismo razonamiento que ya tiene `PosCashShiftProvider` (`pos-cash-shift-context.tsx:19-30`).

Orden en `PosPage`: `SelectedStoreProvider > SelectedBranchProvider > PosStartupProvider > PosCheckoutProvider > PosPageContentBody (PosCashShiftProvider seed=…)`.

Estado del proveedor:
- `startup`: `'loading' | 'ready' | 'error'` (tiendas).
- `stores: PosStore[]`.
- `storeData`: `{ storeId, status: 'loading'|'ready'|'error', branches: PosBranch[], branchesStatus, checkoutSettings, nextSaleNumber, shiftSeed }` de la tienda elegida, o `null`.
- `requestRef` (contador): una respuesta que llega después de una pedida más nueva, o de otro cambio de tienda, se descarta (mismo patrón que `requestRef` en `use-my-cash-shift.ts:111` y `use-pos-last-orders.ts:19`).

Secuencia al montar:
1. `ownerId = await getQueueOwnerId()` (lectura de la sesión local; funciona sin conexión).
2. `rememberedStoreId = readRememberedPosStoreId(ownerId)` y, con él, `localShiftReference = readPosCashShiftDeviceRecord(ownerId, rememberedStoreId)?.data.shift?.clientReferenceId` (mismo `readLocalShift` de `use-my-cash-shift.ts:23`, que se exporta).
3. `getPosStartupAction({ rememberedStoreId, localShiftReference })`, dentro de `try/catch` (un rechazo por falta de red es un fallo, nunca una excepción sin capturar; hay un test hoy que lo exige para las sucursales, `pos-cash-shift-branch-and-scan.test.tsx:226`).
4. En un solo lote de estados: `stores`, `storeData` y `setSelectedStore(tienda)`; `setIsLoadingStore(false)`. Si el arranque vino con `dataError: true`, `storeData` queda `status: 'error'` para esa tienda (ver la tabla de la semilla). Que `selectedStore` y la semilla del turno cambien en el mismo render evita que `useMyCashShift` arranque por su cuenta y pida el turno de nuevo.
5. **Recordar solo lo que la persona elige** (revisión 2, B). `rememberPosStoreId(ownerId, tienda.id)` se llama cuando la persona elige tienda (el cambio confirmado desde el selector o desde `pos:requestStoreChange`), **no** cuando el arranque asigna la tienda. Hoy el efecto de `pos-store-selector.tsx:73-75` recuerda cualquier cambio de `selectedStore`, incluida la primera elección automática; con el arranque eso pisaría la tienda recordada si el servidor saltó a otra porque la recordada estaba deshabilitada (se perdería para siempre aunque se rehabilite) y también recordaría la candidata sin acceso en el caso `dataError`. Si no hay nada recordado y el arranque usa la primera, no se guarda nada: `pickPosStore` cae a la primera de nuevo, el mismo resultado. Mecanismo (revisión 3, H): `setSelectedStore` tiene tres llamadores (`pos-store-selector.tsx:63`, `pos-page-content.tsx:167` y `:669`) y un observador de `selectedStore?.id` no distingue quién la asignó. Por eso el proveedor guarda en un ref el id que asignó el arranque, y recuerda la tienda solo cuando `selectedStore.id` es distinto de ese ref (es decir, la persona eligió). `ownerId` llega al proveedor desde el arranque. Test en el contexto: el arranque que salta de tienda no llama a `rememberPosStoreId`; la elección manual sí.

Cambio de tienda: `PosPageContentInner` sigue interceptando `pos:requestStoreChange` y llamando `setSelectedStore` (con el diálogo de carrito, `pos-page-content.tsx:163-174`). El proveedor observa `selectedStore?.id`: si `storeData.storeId` no coincide, pasa a `loading` y llama `getPosStoreDataAction({ storeId, localShiftReference })` (con la referencia local de esa tienda; un `try/catch` y un resultado con error dejan `storeData.status = 'error'`). Una tienda cuyo dato aún no llegó se trata como "cargando" (nunca se muestra el de la anterior). **No se repite la lista de tiendas.**

Semilla del turno. `useMyCashShift(storeId, { onLocalShiftClosed, seed })` donde `seed` es `'pending'` o `{ storeId, result: GetMyCashShiftResult | null, askedReference }`. El proveedor calcula la semilla **siempre** a partir de `storeData` y del `storeId` que le pasa a `PosCashShiftProvider`, según esta tabla (revisión 1, hallazgo 2; un test por fila):

| Situación | `seed` | Qué hace el hook |
|---|---|---|
| Hay `storeId` pero los datos de esa tienda todavía no llegaron (arranque o cambio de tienda en curso, o `storeData.storeId` distinto de `storeId`) | `'pending'` | Estado `loading`, sin pedido propio |
| Llegaron y la parte `cashShift` es `{ok:true}` | `{ storeId, result, askedReference }` | Salta `getMyCashShiftAction` y sigue con `listQueuedCashShiftCloseKeys`, `mergeWithDevice`, `onLocalShiftClosed` y la copia del dispositivo |
| Llegaron y la parte `cashShift` es `{ok:false}` | `{ storeId, result: null, askedReference: null }` | Camino de falla de hoy (copia del dispositivo con `error`, o `unavailable`) |
| El arranque devolvió `data: null` con `dataError: true` (ninguna tienda dio acceso, 4.1) | `{ storeId, result: null, askedReference: null }` | Igual que la fila anterior: la puerta se abre |
| **Cambio de tienda: `getPosStoreDataAction` rechaza o devuelve error** (sin red, sin acceso) | `{ storeId, result: null, askedReference: null }` | `PosStartupProvider` traduce cualquier `storeData.status === 'error'` a `result: null`. Nunca queda `'pending'` para siempre: con modo recordado `REQUIRED`, `isCashShiftSaleGatePending` (`features/cash-registers/utils/is-cash-shift-sale-gate-pending.ts:16`) no deja la grilla oculta (el spinner eterno que no puede empeorar). Hoy `getMyCashShiftAction` se captura y abre la puerta |
| El arranque falló entero (no hay tienda elegida) | sin `storeId` | El hook queda `unavailable` (`!storeId`), sin semilla |
| Sin proveedor de arranque (tests existentes, `refresh`, `setLocalShift`) | sin `seed` | **Comportamiento exacto de hoy** |

Cómo la consume el efecto de `useMyCashShift` (hoy `[available, storeId, load]`, `use-my-cash-shift.ts:155-163`):
- Se agrega un `seedKey` a las dependencias, derivado como `'pending' | seed.storeId | 'none'` (no la identidad del objeto, que cambia en cada render).
- Un `appliedSeedStoreRef` guarda para qué tienda ya se usó la semilla: se usa **una sola vez por tienda** y se reinicia cuando cambia `storeId`.
- `'pending'`: pone `loading` y no pide. Una semilla con `storeId` distinto del actual se descarta y se trata como `'pending'`.
- `refresh` y `setLocalShift` (`:165-168`) **nunca** usan la semilla: siguen llamando a `load` normal.
- Fuera de la bandera (`!isCashRegistersAvailable`) el hook nunca pide (`:101`), igual que antes.

`usePosSelectionSync()` (se monta una vez en `PosPageContentInner`, que ya lee `usePosCashShift()`):
1. Cuando llegan las sucursales de la tienda elegida, elige con `pickPosBranch({ branches, shiftBranchId, currentBranchId, rememberedBranchId })` (la misma función pura) y llama `setSelectedBranch`. Si no hay tienda: `setSelectedBranch(null)`. Mantiene `setIsLoadingBranch`.
2. Cuando llega o cambia el turno, fija la sucursal del turno si está en la lista (el efecto de `pos-branch-selector.tsx:105-110`).
3. Las dos cosas son independientes del orden en que lleguen sucursales y turno, como hoy ("el turno puede llegar antes o después", `pos-branch-selector.tsx:39-43`).

### 6.2 Componentes globales y estados

Se usan los globales de siempre (`agent-os/refactor-log.md`): `Skeleton` (shadcn, para la forma de lo que va a aparecer), `Spinner`, `IndustrialCard`, `BlueprintFrame`, `Container`, `PosSearchResultSkeleton`. No hay componentes nuevos de UI salvo el skeleton de la página. Textos nuevos: **ninguno en las etapas 1 a 7** (no hay estados de error nuevos: se conserva el comportamiento de hoy); **la etapa 8b suma tres** (6.5). Si el implementador necesita otro, va en `es.json` y `en.json` junto a `store.sales.pos`.

- **Cargando:** los selectores muestran su `Skeleton` mientras `startup === 'loading'` o los datos de la tienda no llegaron (igual que hoy con `isPending && stores.length === 0`). La barra del turno ya muestra su skeleton con `status === 'loading'`.
- **Vacío:** sin tiendas, el selector muestra el enlace "Crear tienda" (`pos-store-selector.tsx:97-110`), igual que hoy.
- **Error:** si el arranque falla (sin red o error del servidor), `startup = 'error'` y se ve exactamente lo de hoy cuando fallaba la lista de tiendas: el enlace "Crear tienda" y sin tienda elegida. **Es engañoso** (dice "crear tienda" cuando en realidad no hubo conexión) y queda como hallazgo; se conserva para no cambiar el comportamiento ni sumar textos. Con el arranque en error el turno recibe `result: null`, no queda en `loading`.
- **Atajos de teclado:** no cambian. `Q` y `W` siguen siendo eventos de `document` que escuchan los selectores (se remontan, el listener se reengancha). `useKeyboardShortcuts` se deshabilita con los mismos diálogos abiertos (`pos-page-content.tsx:300-309`); esa lista de banderas viene de contextos, no de los diálogos, así que cargarlos a demanda no la afecta.

### 6.3 `loading.tsx` y el shell

`app/[locale]/(private)/new-sale/loading.tsx` devuelve `PosPageSkeleton` (`features/sales/components/pos-page-skeleton.tsx`): `BlueprintFrame` con `tag` y `rev` en `Skeleton`, `Container`, la grilla del POS en dos columnas (`lg:grid-cols-[minmax(0,1fr)_420px]`), la columna izquierda con un buscador en `Skeleton` y 4 `PosSearchResultSkeleton`, la derecha con una `IndustrialCard` con el carrito vacío en `Skeleton`. El refactor-log pide que un `loading.tsx` se arme con las piezas de la página real, no un esqueleto genérico: por eso se arma con estas. Qué cubre (Next, `loading.md`): envuelve `page.tsx` en un `Suspense` **dentro** del layout, así que se ve al navegar al POS desde otra pantalla privada (el layout ya está montado) y mientras baja el JavaScript del POS. **No cubre** la espera del layout en una carga completa de la página: eso lo arregla la etapa 4.

`PrivateShell` (etapa 4), mismo orden de decisión:
```ts
// 1. Todo lo independiente arranca a la vez (se atrapa el rechazo de las que no se esperan
//    todavía para que una redirección anterior no deje un rechazo sin atender)
const termsPromise = getLegalContentService('TERMS')        // no depende del usuario
const headersPromise = headers()
const onboardingTPromise = getTranslations('onboarding')
// 2. requireAuth (redirige a login si falla), igual que hoy
// 3. Puertas, en memoria y en el mismo orden: anonimizada → borrado pendiente → términos
// 4. Después de las puertas: subscription ‖ getFirstStoreIdData (ambas con dbUser.id)
```
Las dos consultas que dependen del usuario se lanzan **después** de las puertas de memoria (para no leer de más en una cuenta anonimizada o en borrado pendiente). Resultado: de 5 esperas en serie a `max(auth, terms, headers)` + `max(subscription, firstStore)`, un ahorro de 1 a 2 idas a la base (decenas a pocos cientos de ms según la latencia; no se fija una meta para M5, el criterio es que no empeore). Costo conocido (revisión 1, hallazgo 8): `getLegalContentService('TERMS')` y `getTranslations` se lanzan antes de `requireAuth`, así que una petición sin sesión paga una consulta antes de redirigir. Se verificó que `proxy.ts:102` ya redirige a `/login` toda petición sin sesión a una ruta protegida, así que el caso solo ocurre si la sesión vence entre el proxy y el layout: se acepta y queda anotado. El layout y la página ya se renderizan en paralelo por defecto (docs de Next, "Parallel data fetching"), así que no hay que tocar nada más.

### 6.4 Diálogos a demanda (etapa 5)

`features/sales/components/pos-lazy-dialogs.tsx` define con `next/dynamic` (el `import()` va literal dentro de `dynamic()` y a nivel de módulo, como exige la guía de lazy loading) los componentes `PosCheckoutFormDialog`, `OpenCashShiftDialog`, `CloseCashShiftDialog`, `CashMovementDialog`, `PaySupplierPaymentDialog`, `PosLastOrdersDrawer`, `PosOfflineQueueDrawer` y `PosCashShiftPanel`. Reglas:
- Los que hoy se montan condicionalmente (`isOpenCashShiftDialogOpen && …`) siguen así: el chunk baja la primera vez que se abren.
- Los que hoy están siempre montados (checkout, los dos cajones, el panel) se montan recién la **primera vez** que se piden y de ahí en adelante quedan montados (un latch `hasOpened`), porque guardan estado: `PosCheckoutFormDialog` tiene `successData` y su overlay (`pos-checkout-form-dialog.tsx:17`), y desmontarlo tras cobrar cortaría la pantalla de éxito.
- ~~Sin precarga del chunk del checkout~~ (revisión 1, hallazgo 11). **Reemplazado el 2026-12-04:** la revisión de código de la etapa 5 mostró que, sin red y con el chunk sin bajar, el POS se caía al abrir el checkout o la cola sin conexión; el usuario decidió precargar los ocho componentes en inactividad (`preloadPosLazyDialogs()`, después de que la grilla esté lista, en todos los tamaños de pantalla).
- `ssr: false` no se usa: no ayuda y la guía avisa que solo vale en componentes cliente.

### 6.5 Diálogo de cobro: medios de pago de la sucursal (etapa 8b)

- **Componentes:** los que ya usa `payment-item.tsx` (`Item` del refactor-log para el aviso con ícono y descripción, `role="alert"`, y un `Button` global de ícono o de texto para «Reintentar»; nada de `Alert` de shadcn ni `<button>` a mano, ver `agent-os/refactor-log.md`, catálogo de avisos).
- **Cargando** (`methodsStatus = 'loading'`): como hoy, la fila «Cargando…».
- **Listo** (`ready`): solo los medios habilitados de la sucursal (o de la principal); `[]` sigue bloqueando el cobro (`hasNoPaymentMethods`, `:255`).
- **Dónde vive el aviso:** un `Item` con `role="alert"` **fuera del `suffix`**, debajo de `PaymentItem` en `checkout-single-step.tsx`, para `error` y para `offline`. No puede ir en el menú: con `activeMethods` vacío `payment-item.tsx` no renderiza el botón de edición ni el `DropDrawer` (`:94-99`), y la descripción de la fila diría «noPaymentMethodsConfigured» (`:73-74`). El aviso lleva un `Button` global de texto «Reintentar» que llama a `onRetryMethods`.
- **Error** (`error`): no hay menú (sin medios); la fila de pago muestra `checkout.methodsError` como descripción (`suffixLabel`) y debajo está el aviso «No se pudieron cargar los medios de pago de la sucursal» con «Reintentar», visible sin abrir nada. El botón de confirmar queda deshabilitado en los modos que piden pago.
- **Rechazo del pedido** (`offline`): se ofrecen los seis medios como hoy; debajo de la fila, el `Item` informativo «No se pudieron consultar los medios: se muestran todos y se validan al cobrar» y «Reintentar». El texto **no dice «sin conexión»**: un rechazo también puede ser un 5xx fuera de `actionWrapper` o una página vieja tras un despliegue. No es peligroso (el servidor valida al cobrar o al sincronizar, `resolve-pos-order-error.ts`).
- **`loading` no bloquea el confirmar** (4.6): sin cambios respecto de hoy.
- **Atajos de teclado:** sin cambios (el diálogo conserva Enter para confirmar; con `canSubmit` falso no confirma).
- **Textos nuevos** (`messages/es.json` y `en.json`, en el espacio de nombres de pagos del checkout que ya usa `payment-item.tsx` con `tPay`; el implementador confirma la ruta): `checkout.methodsError`, `checkout.methodsOffline`, `checkout.methodsRetry`.

### 6.6 Diálogo de cobro: datos precargados (etapa 9)

- **Sin cambios visibles de diseño.** No hay componentes, pantallas ni textos nuevos (`messages/*.json` no se toca). Los componentes son los de 6.5.
- **Primera apertura con la precarga hecha:** el cobro abre con los medios, los ajustes y el número ya cargados: sin «Cargando…» y sin un solo pedido (Network).
- **Primera apertura con la precarga todavía en curso o sin empezar:** la fila de medios muestra «Cargando…» como hoy en `loading` (menú de un medio) y el número muestra «—» si el arranque aún no lo tiene; **`loading` no bloquea el confirmar** (4.6). Es **el mismo** pedido de la precarga (o el que lanza `ensureFresh` si la inactividad no llegó): nunca dos.
- **Refresco de más de 10 minutos:** invisible. No hay spinner ni parpadeo; si la lista cambió, el menú se actualiza solo y la reconciliación mueve las filas con un medio apagado.
- **`error` y `offline`:** el aviso con «Reintentar» de 6.5, igual que antes, visible sin abrir el menú. Al abrir el cobro se reintenta solo, en silencio: el aviso desaparece cuando llega una respuesta buena y no pasa por `loading` mientras tanto.
- **Atajos de teclado:** sin cambios (Enter, 1, 2, 3 del diálogo; ver 6.5). Los de la pantalla no se tocan.
- **Estados vacío / cargando / error de la pantalla:** los de 6.2 y 6.5.

## 7. Permisos

| Acción / pantalla | Permiso |
|---|---|
| Precarga y refresco de los medios (etapa 9) | `getPosPaymentMethodsAction`, sin cambios (4.6): `can_create_orders` + sucursal de esa tienda. Se pide sin que nadie abra el cobro, pero solo quien ya está en el POS (la lista de tiendas del POS exige el mismo permiso) |
| Ajustes y número del diálogo (etapa 9) | Parte del arranque (`getPosStoreDataAction`, `can_create_orders`), sin cambios |
| `/new-sale` (pantalla) | Sesión (`requireAuth` en `PrivateShell`). Sin cambios |
| `getPosStartupAction` | Sesión; la tienda solo si está en la lista de `getUserPosStoresService` (dueño, o empleado activo con `can_create_orders`) |
| `getPosStoreDataAction` | `requireStoreAccessForAction(storeId, userId, 'can_create_orders')` |
| Parte `cashShift` | Por el camino del arranque y de `getPosStoreDataAction` **exige `can_create_orders`** (la acción ya lo pidió para toda la tienda, y el contexto de acceso se reutiliza); `getMyCashShiftAction` (`refresh`, `setLocalShift`) conserva su regla vieja de cualquier acceso (`get-my-cash-shift.action.ts:41`). En la práctica es lo mismo, porque la lista de tiendas del POS ya exige `can_create_orders` (revisión 2, D). `canOperate`, `canRecordMovements`, `isSupervisor` e `isOwner` los resuelve `getCashActorContext`, sin cambios |
| Parte `checkoutSettings` del arranque | Dueño o empleado con `can_create_orders` (Q4 ✅; el mismo control de la lista de tiendas) |
| `getPosCheckoutSettingsAction` (4.5) | `requireStoreAccessForAction(storeId, userId, 'can_create_orders')`: dueño y empleado con permiso, sí; empleado sin permiso, persona ajena o tienda cerrada, no |
| `getStoreCheckoutSettingsAction` (sin cambios) | Solo dueño, como hoy (pantallas de ajustes y detalle de orden) |
| `getPosPaymentMethodsAction` (4.6) | `requireStoreAccessForAction(storeId, userId, 'can_create_orders')` más sucursal de esa tienda y no archivada: dueño y empleado con permiso, sí; empleado sin permiso, persona ajena, sucursal de otra tienda o tienda cerrada, no |
| `getBranchPaymentMethodsAction`, `getMainBranchPaymentMethodsAction` (sin cambios) | `can_manage_branches`, como hoy (pantallas de sucursales y detalle de orden) |
| `searchPosProductsAction` | `requireStoreAccessForAction(..., 'can_create_orders')` |
| `getTopProductsAction` | Cualquier acceso a la tienda (4.4, Q2 ✅) |
| Empleados y permisos | Sin cambios; no se toca la matriz de permisos (zona compartida) |

## 8. Sin conexión, concurrencia y casos borde

Cuando dice "hoy" es lo que hace el código actual. "Sin conexión" aquí es perder la red con el POS ya cargado, o tener una red que falla a ratos: **no existe un service worker** (`Grep` de `serviceWorker` sin resultados), así que recargar la página del POS sin red no la abre ni hoy ni después. Lo que el POS sí hace sin red es cobrar: cola en IndexedDB (`use-offline-order-sync.ts`) y turno guardado en el dispositivo (`pos-cash-shift-device-storage`). Eso es lo que no puede empeorar.

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| El arranque falla entero (sin red, error 500) | `startup = 'error'`; sin tienda elegida; el selector muestra "Crear tienda" (igual que hoy cuando fallaba `getPosStoresAction`); el turno recibe `result: null`, así que **no se queda en `loading`** y la puerta `isSaleGatePending` no tapa la grilla para siempre | Proveedor (`try/catch`), semilla `result: null` |
| Empleado sin `can_create_orders`, o ajeno a la tienda, pide los ajustes (`getPosCheckoutSettingsAction`) | Error de acceso (`noPermission`/`notFound`); el cliente deja `checkoutSettings = null` como hoy. No recibe nada | 4.5 |
| Empleado sin `can_create_orders`, ajeno, tienda cerrada o sucursal de otra tienda pide los medios (`getPosPaymentMethodsAction`) | Error (`noPermission`, `notFound`, `closed`, `errors.branch.notFound`) **antes de leer**; el diálogo queda en estado `error` (sin medios y sin poder confirmar un cobro con pago), no en los seis medios | 4.6, 6.5 |
| Los medios llegan con error del servidor y la red está bien | Estado `error` con «Reintentar» (sube `methodsReloadKey`); el servidor igual valida al cobrar | `resolvePosMethodsLoad`, 4.6 |
| Sin conexión al abrir el cobro (la promesa rechaza; también un 5xx fuera de `actionWrapper` o una página vieja tras un despliegue) | Estado `offline`: seis medios, se puede cobrar a la cola, aviso (sin afirmar que no hay red) con «Reintentar»; al sincronizar, el servidor rechaza un medio apagado y el diálogo recarga los medios (`reloadPaymentMethods`) como hoy | `resolvePosMethodsLoad`; `resolve-pos-order-error.ts` sin cambios |
| Dos «Reintentar» seguidos, o `reloadPaymentMethods` mientras hay un pedido en curso | Solo cuenta la respuesta del último pedido; las anteriores se descartan | Contador o `cancelled` en el efecto, 4.6 |
| Los medios todavía cargan (`loading`) y el cajero confirma | No se bloquea (como hoy); el servidor valida el medio al cobrar | 4.6 |
| `perBranchPaymentMethods` apagado y los ajustes no llegaron | Hoy el cliente usaba la sucursal por no tener ajustes; ahora decide el servidor (lee los ajustes él mismo), así que nunca difiere del cobro | `findPosPaymentMethodsData`, 4.6 |
| Se apaga un medio de la sucursal con el diálogo abierto | El diálogo sigue con la lista que cargó; si se cobra con ese medio, el servidor lo rechaza y el diálogo recarga la lista (`reloadPaymentMethods`), igual que hoy para el dueño | Sin cambios |
| Un empleado pierde el permiso con el POS abierto | El próximo pedido (cambio de tienda o abrir el checkout) falla por acceso: los ajustes quedan `null` (4.5) y los medios pasan a estado `error`, sin poder confirmar un cobro con pago (4.6); la venta igual la rechaza el servidor si no tiene permiso | 4.5, 4.6 |
| Sucursal sin medios habilitados, o tienda con `perBranchPaymentMethods` apagado y sin sucursal principal | `[]`: `hasNoPaymentMethods` bloquea el cobro, como hoy y como el servidor | Sin cambios |
| Tienda sin fila de ajustes (nunca se guardaron) | Se devuelven los valores por defecto sin crear la fila; el dueño la crea al abrir sus pantallas de ajustes | `findPosCheckoutSettingsData`, 4.5 |
| El arranque devuelve tienda pero falla una parte (por ejemplo ajustes) | Esa parte `{ok:false}`: `checkoutSettings` queda `null` (como hoy), sucursales vacías con `status: 'error'` y `reload`, turno por el camino de falla con la copia del dispositivo | `Promise.allSettled` en el servicio, 4.2 |
| Falla solo la parte `cashShift`, con turno guardado en el dispositivo | `result: null` → `mergeWithDevice` no corre, se usa la copia (`status: 'error'` con datos). El POS cobra en cola con ese turno, como hoy | `use-my-cash-shift.ts:133-153` (`load`, sin cambios) |
| Modo recordado `REQUIRED` y arranque lento | `selectedStore` todavía no existe: nada cambia respecto de hoy (la grilla se ve sin tienda hasta que llega). Cuando llega la tienda, `status` pasa a `loading` y la puerta se activa **solo hasta que se funde la semilla**, que ocurre en el mismo ciclo (lecturas locales de IndexedDB). Antes la puerta esperaba un pedido de red entero | `isCashShiftSaleGatePending` sin cambios; semilla |
| Modo recordado `REQUIRED` y el arranque falla | `status` sale de `loading` (`unavailable`, o `error` con la copia): la puerta se abre, como hoy cuando falla `getMyCashShiftAction` | Camino de falla del hook |
| Turno local abierto sin conexión (etapa 19 de cajas) y el servidor ya lo cerró | El cliente manda `localShiftReference` en el arranque; la parte `cashShift` responde `localShiftClosed`; `mergeWithDevice` lo descarta con `askedReference` = el mandado y llama `onLocalShiftClosed` | `askedReference` en la semilla |
| El turno local cambió entre el pedido y la respuesta (el cajero abrió caja sin conexión en el medio) | `askedReference` ≠ referencia actual → `closedOnServer` es falso → no se descarta nada por error | `mergeWithDevice`, `use-my-cash-shift.ts:44` |
| Cambio de tienda sin conexión | La lista de tiendas ya está en el contexto: el cambio se aplica (con el diálogo del carrito). Las partes de la tienda nueva fallan: sin sucursales, sin sucursal elegida, no se puede vender. Hoy es igual (`getStoreBranchesAction` falla y queda `setBranches([])`). El turno usa la copia del dispositivo | Proveedor |
| Cambio de tienda con carrito | Igual que hoy: diálogo de confirmación; recién al confirmar cambia `selectedStore` y se pide la tienda nueva. Cancelar no pide nada | `pos-page-content.tsx:163-174` (sin cambios) |
| Dos cambios de tienda seguidos / respuesta vieja | Gana el último pedido; la respuesta de la tienda anterior se descarta | `requestRef` del proveedor |
| Remontaje de los selectores (barra ↔ `PosHeader`, teléfono, pantalla completa) | Cero pedidos: no tienen estado de datos | Proveedor por encima, 6.1 |
| `StrictMode` en desarrollo | El efecto de arranque corre dos veces: dos pedidos en `bun dev` y uno en producción. El segundo gana por `requestRef` | Proveedor. **Medir siempre con `bun run build` + `bun start`** |
| La tienda recordada ya no es accesible (se cerró, se le sacó el permiso) | El servidor elige la primera con `pickPosStore`; el cliente **no** pisa la recordada (solo se recuerda lo que la persona elige) | `getPosStartupService`, 6.1 paso 5 |
| Sucursal recordada archivada | `pickPosBranch` cae a la principal | Sin cambios |
| Usuario sin tiendas | `stores: []`, `storeId: null`; "Crear tienda". Sin pedidos extra | Servicio |
| Empleado cuya tienda recordada (o la primera) está deshabilitada | Está en la lista pero `requireStoreAccessForAction` la rechaza (`disabled`). El arranque **salta a la próxima tienda de la lista con acceso**; el empleado ve esa tienda y puede cambiar a otras. Si ninguna da acceso: tiendas en el selector, tienda elegida en `error`, turno `result: null`, sin spinner. No empeora respecto de hoy (hoy ve el selector y puede cambiar) | 4.1 (`resolvePosStoreAccess`), semilla |
| Cambio de tienda a una tienda sin acceso o sin red | `getPosStoreDataAction` falla: `storeData.status = 'error'`, sin sucursales, semilla `result: null`, la puerta se abre; la lista de tiendas se conserva | Proveedor, 6.1 |
| Una parte lenta retrasa a las otras | El arranque responde cuando termina la más lenta. **Con modo `REQUIRED`, un cambio de tienda deja la puerta cerrada hasta la parte más lenta** (sucursales, ajustes con su `upsert`, número de venta y turno), no solo el turno como hoy: la prueba manual de la etapa 2 mide una pasada de cambio de tienda en `REQUIRED` (M3). Si la medición de la etapa 1 muestra una parte dominante, se saca del arranque a su propio pedido | Medición, etapa 1 |
| Búsqueda: respuesta vieja que llega tarde | Se descarta por número de pedido (hoy no hay guarda) | `usePosProductSearch` |
| Búsqueda de un empleado sin acceso a la tienda (deshabilitada, cerrada) | Lista vacía (hoy mostraba productos con precio de lista). Cambio consciente, Q6 | 4.3 |
| Búsqueda con un texto de más de 100 caracteres | Se trunca a 100 en el servicio; no se rechaza | 4.3 |
| Búsqueda sin red | La acción rechaza o devuelve error: lista vacía, sin romper la pantalla (hoy el rechazo cae en `startTransition` y puede llegar al límite de error) | `usePosProductSearch`, `try/catch` |
| Búsqueda sin sucursal elegida | Sin parte de stock: se muestra `rawBranchStock` (suma de todas las sucursales, como hoy sin `branchId`) | 4.3 |
| Venta cobrada: refrescos | `fetchNextSaleNumber` pide la parte `nextSaleNumber`; el header ahora también se actualiza; "Últimas órdenes" recarga con `POS_SALE_COMPLETED_EVENT` (R-11), y el cajón también | Contexto; hooks sin cambios de disparadores |
| Venta en cola (sin conexión) | Sin `result`: no se emite el evento (igual que hoy, `pos-page-content.tsx:600`); lo emite la sincronización al subir | Sin cambios |

### 8.1 Casos de la etapa 9 (precarga de los datos del cobro)

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Abrir el cobro con la precarga hecha (menos de 10 minutos) | Cero pedidos: medios del proveedor, ajustes y número del arranque | `ensureFresh` (no pide), `usePosCheckoutData` |
| Cerrar y reabrir el cobro | Cero pedidos: el estado vive en el proveedor, que no se desmonta con el diálogo | Posición en `pos-page.tsx` |
| Abrir el cobro con la lista de más de 10 minutos | Abre al instante con lo que hay; pide en segundo plano medios (y ajustes y número, Q14) sin pasar por `loading`; al llegar, el menú se actualiza y la reconciliación corre. Si la respuesta falla, la lista buena se conserva | `load('quiet')`, `staleAtOpenRef`, regla 5 de `load` |
| Primera apertura antes de que termine la precarga | La fila de medios en `loading` (no bloquea el confirmar); el pedido en vuelo es el mismo, sin duplicado; al llegar reconcilia | `inFlightRef` en `ensureFresh` |
| Primera apertura antes de la inactividad (no hay pedido aún) | `ensureFresh` lo lanza en ese momento; cuando llega la inactividad, el efecto de precarga ve el estado y no repite | `stateRef.key === key` en el efecto de precarga |
| La precarga falló (sin red, 5xx) | Estado `offline` o `error` como en 8b. Al abrir el cobro se reintenta en silencio; si la red volvió, pasa a `ready` y las filas se reconcilian; si no, queda el aviso | `ensureFresh` con `error`/`offline` |
| Se corta la red con una lista `ready` ya cargada | El cobro abre con la **última lista buena** (antes mostraba los seis medios); el refresco silencioso falla y no la degrada; la venta va a la cola y el servidor valida al sincronizar (si rechaza el medio, `reloadMethods`) | Regla 5 de `load`; `resolve-pos-order-error.ts` sin cambios |
| Cambio de sucursal o de tienda con el cobro cerrado | La clave cambia: pide de nuevo de inmediato (el candado de `useDeferredReady` ya está en `true`); lo de la otra clave nunca se lee (queda `loading`); la respuesta vieja se descarta por `requestRef` | Clave `${storeId}:${branchId}`, lectura derivada |
| Cambio de tienda o sucursal con el cobro abierto (borde: el modal tapa los selectores y los atajos de la pantalla están deshabilitados; solo llega por `pos:requestStoreChange`) | Los medios pasan a `loading` y se piden de nuevo; nunca se ofrecen los de la sucursal anterior; al llegar, la reconciliación corre | Idem |
| Sin sucursal elegida (`branchId` vacío) | Sin clave: no pide, queda `loading` como hoy (`:159`) | `key === null` |
| El servidor rechaza un medio, o `PAY_LATER`, `SURCHARGE_CHANGED` y similares (`resolve-pos-order-error.ts`) | `reloadMethods`: medios con `blocking` (mantiene la lista y muestra `loading`) y `refreshCheckoutData` (ajustes y número). Las filas se corrigen cuando llega la lista | `usePosCheckoutData.reloadMethods` |
| Dos «Reintentar» seguidos, o un rechazo con un pedido en curso | Gana el último; los anteriores se descartan | `requestRef` |
| El arranque no trajo ajustes o número (la parte falló o la tienda quedó en `error`) | Un solo `refreshCheckoutData` por apertura. Si la tienda sigue en `loading` espera (el arranque trae las dos partes). Sin red, las partes quedan en `null` y el diálogo funciona como hoy sin red (ajustes `null`, número «—») | `askedStartupRef` |
| Número de venta tras cobrar | Con resultado: `onSuccess` pide `refreshSaleNumber` y el siguiente cobro muestra el número nuevo (header y diálogo comparten la fuente) | `pos-page-content.tsx:592` (sin cambios) |
| Cobro a la cola (sin red) | Sin `result`: `refreshSaleNumber` falla y el número **no sube**; el próximo cobro muestra el mismo (antes mostraba «—» sin red). Es solo para mostrar: la orden toma su número real al subir (Q15) | `refreshSaleNumber` ya conserva el número previo si falla (`pos-startup-context.tsx:208-215`) |
| Otra terminal u otra venta hacen subir el número | El diálogo muestra uno atrasado hasta el próximo cobro propio o el refresco de 10 minutos. El header ya funcionaba así desde la etapa 2; solo se muestra | Q14 |
| Un empleado pierde el permiso con el POS abierto | El siguiente pedido de medios (reintento al abrir, refresco, cambio de clave) devuelve error: estado `error` de 8b | 4.6 |
| Reloj del dispositivo | La edad usa `Date.now()`; si el reloj se corre hacia atrás no refresca hasta que lo alcance. Aceptado: el servidor valida al cobrar | `isPosCheckoutDataStale` |
| `StrictMode` en desarrollo | Los efectos corren dos veces: `ensureFresh` y el efecto de precarga se protegen con `inFlightRef` y `stateRef`, y `askedStartupRef` evita el segundo `refreshCheckoutData`. Medir con `build` + `start` (D11) | Proveedor y hook |
| Cola de server actions de Next (una por vez por cliente) | La precarga de medios entra a la cola junto con los dos widgets diferidos (misma inactividad). Si el cajero abre el cobro en esa ventana, espera en `loading` lo mismo que esperaba antes (el pedido de apertura hacía la misma cola) | Medir en la prueba manual |

## 9. Tests

Unitarios con `bun run test <filtro>`; antes de usar un filtro, listar qué archivos agarra (estándar §4) y **no correr nunca un `*.integration.test.ts`**. Los de base son `*.dbtest.ts`: se escriben y **no se corren** salvo que Horacio lo pida (requisito 8).

**Etapa 1**
- `__tests__/features/sales/get-pos-startup.action.test.ts`: sin sesión → `NOT_AUTHENTICATED`; sin tiendas → `stores: []`; elige la recordada; si la recordada no está en la lista, elige la primera; `localShiftReference` solo se pasa cuando la tienda elegida es la recordada; una parte que rechaza no tira a las otras; sin bandera de cajas no hay parte `cashShift`; empleado con `can_create_orders` → `checkoutSettings` con valores (Q4); **empleado con la tienda recordada deshabilitada y otra habilitada → el arranque devuelve la habilitada con sus datos** (sin `dataError`); empleado con todas deshabilitadas → `dataError: true` y `data: null`; `localShiftReference` no se usa si la tienda usada no es la recordada; **un error de Prisma en el chequeo de acceso (no uno de los cuatro mensajes de `STORE_ERROR_MESSAGES`) hace fallar la acción entera**, no devuelve `dataError` (revisión 2, A); **entrada con `localShiftReference: null` (y sin el campo) pasa la validación** (revisión 2, F).
- `__tests__/features/sales/get-pos-store-data.action.test.ts`: sin acceso → error y sin partes; `sections` filtra; entrada inválida; `localShiftReference: null` válido (revisión 2, F).
- `__tests__/features/cash-registers/get-my-cash-shift.service.test.ts` (paridad con la acción) y el `get-my-cash-shift.action.test.ts` existente sin cambios.
- Q2 ✅: ampliar `features/sales/__tests__/pos-pricing-actions-auth.test.ts` (o un archivo nuevo al lado) con los dos controles de 4.4.
- En `get-pos-store-data.action.test.ts` y `get-pos-startup.action.test.ts` (Q4): **un empleado con `can_create_orders` recibe `checkoutSettings` con valores** (ya no `value: null`) y la parte no llama a `getCheckoutSettingsData` ni a ningún `upsert`.
- `__tests__/features/sales/pos-startup.dbtest.ts`: dueño, empleado con y sin `can_create_orders`, tienda cerrada, tienda deshabilitada.

**Etapa 8 (Q4)**
- `__tests__/features/sales/get-pos-checkout-settings.action.test.ts` (mockear `requireAuth`, `requireStoreAccessForAction` y el dato): **dueño** → recibe la fila; **empleado con `can_create_orders`** → recibe la fila; **empleado sin `can_create_orders`** → error `noPermission` y no se lee el dato; **persona de otra tienda** (el acceso devuelve `notFound`) → error y no se lee el dato; sin sesión → `NOT_AUTHENTICATED`; tienda cerrada → `closed`. La acción verifica que llama a `requireStoreAccessForAction` con `'can_create_orders'` y con el id del usuario autenticado.
- `__tests__/features/sales/find-pos-checkout-settings.data.test.ts` (Prisma mockeado): con fila → la formatea con `Decimal` a número; sin fila → fila por defecto y **no llama a `upsert`/`create`** (`findUnique` solo).
- `__tests__/features/sales/find-pos-checkout-settings.dbtest.ts` (escrito, no corrido): sin fila devuelve los mismos valores que `getCheckoutSettingsData` crea para una tienda nueva (guarda de deriva) y la lectura no deja una fila creada.
- Test del diálogo de cobro: con una acción que devuelve ajustes con `fiadoEnabled: true` y `multiplePaymentsEnabled: true`, el checkout ofrece fiado y pagos múltiples (hoy, con `null`, no). Si el diálogo no tiene tests montables, se cubre en la prueba manual y se anota.
- Siguen pasando: `pos-page-content-sale-event.test.tsx` y `pos-page-content-shortcuts.test.tsx` (mockean `get-store-checkout-settings.action`: la etapa 8 cambia el módulo que mockean a `get-pos-checkout-settings.action`, un ajuste de una línea en cada uno).

**Etapa 8b (Q10)**
- `__tests__/features/sales/get-pos-payment-methods.action.test.ts` (mockear `requireAuth`, `requireStoreAccessForAction`, `findActiveStoreBranchData` y el dato): **dueño** → recibe los medios; **empleado con `can_create_orders`** → los recibe; **empleado sin `can_create_orders`** → `noPermission`, no se lee el dato ni se busca la sucursal; **persona ajena** → `notFound`, no se lee; **sucursal de otra tienda** (el acceso pasa y `findActiveStoreBranchData` devuelve `null`) → `errors.branch.notFound` y **no se lee ningún medio**; **sin sesión** → `NOT_AUTHENTICATED`; **tienda cerrada** → `closed`; entrada sin `branchId` → error de validación; se verifica que llama a `requireStoreAccessForAction` con el `storeId` del pedido, el id del usuario autenticado y `'can_create_orders'`, y que `findActiveStoreBranchData` recibe el mismo `storeId`.
- `__tests__/features/sales/find-pos-payment-methods.data.test.ts` (los dos datos de `stores` y `findPosCheckoutSettingsData` mockeados): `perBranchPaymentMethods: true` → llama a `getBranchPaymentMethodsData(branchId)` y no al de la principal; `false` → llama al de la principal con `storeId`; tienda sin fila (ajustes por defecto) → por sucursal; **`internalNote` sale siempre `null`** aunque el dato lo traiga con texto; no llama a ningún `create`/`upsert`/`update`.
- `find-pos-payment-methods.dbtest.ts` (escrito, no corrido): con datos reales de dos tiendas, la acción de una tienda no devuelve medios de la otra (aunque se pida con la `branchId` ajena), y apagar un medio en la sucursal lo saca de la respuesta; el resultado coincide con `getPosOrderContextData(storeId, branchId).branchMethods` (guarda de deriva con la regla del cobro) en los dos valores de `perBranchPaymentMethods`.
- `resolve-pos-methods-load.test.ts`: éxito → `ready` con los medios; éxito con `[]` → `ready` con `[]`; `hasError` → `error` con `methods: null`; promesa rechazada → `offline` con `methods: null` (que `resolvePaymentMethods` convierte en los seis). **Guarda de respuesta vieja:** si dos pedidos se resuelven en desorden (el primero llega después del segundo), se aplica solo el del último (se prueba con la función o el helper del contador que extraiga el efecto; si queda dentro del efecto, se cubre en el test del diálogo).
- Diálogo de cobro (montable con las acciones mockeadas si el árbol de contextos lo permite; si no, se cubre con la prueba manual y se anota): la acción devuelve **solo efectivo y transferencia** → el menú ofrece esos dos y no tarjeta ni Mercado Pago (**el diálogo muestra solo los medios de la sucursal**); la acción devuelve error → sin medios, **el aviso y «Reintentar» están visibles sin abrir el menú** (`role="alert"`), la descripción de la fila no dice «noPaymentMethodsConfigured» y el botón de confirmar queda deshabilitado en modo «Pagado» (en «Pagar después» no); la acción rechaza → los seis medios, aviso informativo (sin la palabra «conexión») visible sin abrir el menú y confirmar habilitado; «Reintentar» vuelve a pedir; **dos «Reintentar» seguidos resueltos en desorden: gana el último**; **en `loading` el confirmar NO está bloqueado** (pedido pendiente sin resolver, `canSubmit` verdadero).
- Reconciliación (revisión 6): tras cargar los medios, las filas se corrigen sobre `paymentsRef.current` y no pisan una seña re-propuesta durante el pedido (si el diálogo no se monta en test, prueba manual 8 de la etapa 8b).
- Siguen pasando sin cambios: `__tests__/features/stores/branch-payment-methods*.test.ts` (las acciones de `stores`, incluida la de propiedad de la sucursal), `__tests__/features/sales/branch-payment-methods.pos-integration.test.ts` y `custom-payment-methods.test.ts` (utilidades de medios), y los tests de página de la etapa 8.

**Etapa 2**
- `pos-startup-context.test.tsx`: un solo pedido al montar; remontar los selectores no pide; cambio de tienda pide solo `getPosStoreDataAction`; respuesta vieja descartada; arranque con fallo → `startup: 'error'` y semilla `result: null`; rechazo sin red no deja excepciones sin atender; `storeData.status === 'error'` (cambio de tienda fallido o `dataError`) se traduce a `result: null`; el arranque que salta de tienda (la recordada deshabilitada) y el caso `dataError` **no llaman a `rememberPosStoreId`**, y la elección manual sí (revisión 2, B).
- **Cambio de tienda con carrito (requisito 8, revisión 1 hallazgo 6)**, en los tests de página reescritos (`pos-page-content-sale-event.test.tsx` o un archivo nuevo `pos-page-content-store-change.test.tsx`): con carrito, `pos:requestStoreChange` abre el diálogo de confirmación; al cancelar no se pide nada; al confirmar se pide solo `getPosStoreDataAction` (no `getPosStartupAction`).
- `use-my-cash-shift-seed.test.tsx`: `'pending'` → `loading` sin llamar a la acción; semilla con resultado → fusiona con la copia del dispositivo y no llama a `getMyCashShiftAction`; `result: null` con copia → `error` con datos; `localShiftClosed` con `askedReference`; **un caso por fila de la tabla de la semilla** (6.1), en particular **la puerta**: modo recordado `REQUIRED` + semilla `result: null` → `isSaleGatePending` falso; **cambio de tienda que falla con modo recordado `REQUIRED` → la puerta se abre**; la semilla se usa una sola vez por tienda (un `refresh` posterior llama a `getMyCashShiftAction`); una semilla con otro `storeId` se descarta.
- En el test de `use-my-cash-shift-seed` o del contexto: `reloadBranches` y `refreshSaleNumber` no vuelven a poner la semilla en `'pending'` (solo un cambio de tienda lo hace).
- `use-pos-selection-sync.test.tsx`: las prioridades de `pickPosBranch` (turno, actual, recordada, principal), sucursal recordada archivada → principal, el turno que llega antes o después de las sucursales, `setSelectedBranch(null)` sin tienda.
- **Hay que reescribir** (hoy mockean lo que se reemplaza): `__tests__/features/sales/pos-cash-shift-branch-and-scan.test.tsx` (las partes de `PosBranchSelector` y `usePosBranchesState`; la de `usePosBarcodeHandler` queda), `pos-page-content-sale-event.test.tsx` y `pos-page-content-shortcuts.test.tsx` (mockean `use-pos-branches`, `use-pos-sale-number`, `get-store-checkout-settings.action` y los selectores: pasan a envolverse en un `PosStartupContext` de prueba o a mockear `use-pos-startup`). Siguen valiendo sin cambios: `use-my-cash-shift.test.tsx`, `use-my-cash-shift-device.test.tsx`, `pos-store-memory.test.ts`, `pos-last-orders-hooks.test.tsx`.

**Etapa 3:** `use-deferred-ready.test.ts` (no pide antes de que el POS esté listo; pide una sola vez); tests de hooks: `usePosLastOrders` sigue recargando con `POS_SALE_COMPLETED_EVENT`, con `cashShiftId` y al cambiar de tienda; `usePosTopProducts` recarga con `POS_SALE_COMPLETED_EVENT` pero **no más de una vez cada 5 minutos** (Q3 ✅ (iii); con reloj simulado: una venta a los 2 minutos no recarga, una a los 5 sí; la recarga por cambio de tienda no se limita) y un rechazo no llega al límite de error; un test del skeleton (`pos-page-skeleton.test.tsx`: renderiza sin proveedores). Ajustar `pos-last-orders-hooks.test.tsx` para el parámetro `enabled`.

**Etapa 4:** (más trabajo de lo que parece: mockear ese módulo en bun arrastra muchos barrels de `@/features/...`; usar `__tests__/helpers/mock-barrel-exports.ts`) `__tests__/features/layout/private-shell.test.tsx`: cada puerta redirige igual que antes (sin sesión → login; anonimizada → `/account-removed`; borrado pendiente fuera de las rutas permitidas → `/profile/danger`; términos desactualizados → `/accept-terms?redirect=`), **y en ese orden** (cuando se cumplen dos a la vez gana la misma de hoy); las consultas independientes arrancan antes de esperar a `requireAuth`; con una redirección no queda un rechazo sin atender.

**Etapa 5:** que los diálogos aparezcan al abrirse (en bun, `next/dynamic` se resuelve de forma asíncrona: los tests de página que ya mockean estos módulos con `mock.module` hay que revisarlos con `await findBy…`); el latch de `PosCheckoutFormDialog` no desmonta el overlay de éxito; el atajo de teclado sigue deshabilitado con el diálogo abierto.

**Etapa 6:** `search-pos-products.service.test.ts` (campaña, stock vencido, stock sin control, falla de precios → precio de lista, falla de stock → `rawBranchStock`, sin sucursal, texto de más de 100 caracteres truncado con `slice(0, 100).trimEnd()` (un texto cuyo carácter 100 es un espacio llega sin espacio al final; uno de exactamente 100 queda igual), **`rawBranchStock` con sucursal = solo esa sucursal y sin sucursal = todas las no borradas**), `map-pos-search-results.test.ts` (equivale al `variantResults` de hoy), `use-pos-product-search.test.tsx` (300 ms, respuesta vieja, error sin red), `search-pos-products.action.test.ts` (acceso: sin acceso → error y lista vacía en el cliente) y `search-pos-products.dbtest.ts` (el mismo `where` que la lista de productos, `ACTIVE`, página de 20, producto archivado y variante borrada fuera, tienda ajena fuera).

**Etapa 7:** el `EXPLAIN` no es un test: queda en `planning/measurements.md`. Si hay migración, un `*.dbtest.ts` que compruebe que la búsqueda sigue devolviendo lo mismo.

Siguen valiendo en todas las etapas: los tests de `__tests__/features/sales/` que no se nombran arriba y los de `__tests__/features/cash-registers/`, además de `bunx tsc --noEmit` y `bun lint` sin errores nuevos.

**Etapa 9 (precarga de los datos del cobro).** Sin `*.dbtest.ts` nuevos: no hay servidor nuevo. Todos unitarios.
- `__tests__/features/sales/pos-payment-methods-context.test.tsx` (proveedor real con `SelectedStoreProvider` y `SelectedBranchProvider` reales; se mockea `get-pos-payment-methods.action` y, para controlar la inactividad, `use-deferred-ready`; reloj con `setSystemTime`):
  - no pide antes de `ready` ni sin sucursal; pide **una** vez cuando `ready` y hay clave;
  - `ensureFresh` con un pedido en vuelo **no** lanza otro (se prueba abriendo mientras la promesa está pendiente);
  - `ensureFresh` antes de la inactividad lanza el pedido y la llegada de `ready` después **no** lo repite;
  - `ensureFresh` con datos `ready` de menos de 10 minutos no pide; con más de 10 pide **una** vez en segundo plano y `status` **nunca** pasa por `loading` (se observa cada render); a los 10 minutos justos no pide;
  - refresco silencioso que devuelve error o rechaza **conserva** la lista y el `loadedAt` (no degrada a `error` ni `offline`);
  - `ensureFresh` con `error` y con `offline` reintenta en silencio y, si la respuesta es buena, pasa a `ready` con la lista; si vuelve a fallar queda como estaba;
  - cambio de sucursal y de tienda: pide de nuevo de inmediato, la lectura es `loading` con `methods: null` hasta que llega, y la respuesta de la clave anterior que llega **después** se descarta (en los dos órdenes de llegada);
  - `reload` muestra `loading` conservando la lista previa y aplica solo el último de dos `reload` resueltos en desorden;
  - la clave pasa a `null` con un pedido en vuelo: la respuesta no se publica; desmontar con un pedido en vuelo no publica ni lanza;
  - `outcome` rechazada → `offline`, con `hasError` → `error`, éxito con `[]` → `ready` con `[]` (usa `resolvePosMethodsLoad`, que no cambia).
- `__tests__/features/sales/use-pos-checkout-data.test.tsx` (`PosStartupContext` de prueba y proveedor de medios con la acción mockeada): ajustes y número salen del arranque y **no** hay llamadas a `getPosCheckoutSettingsAction`, `getLastSaleNumberAction` ni a `getPosPaymentMethodsAction` cuando todo está fresco; `storeData` de **otra** tienda no se lee; parte `checkoutSettings` o `nextSaleNumber` en `null` con la tienda `ready` o `error` → **un** `refreshCheckoutData` (no uno por render ni uno por reabrir en el mismo montaje); con `storeData.status === 'loading'` no pide y, al pasar a `ready` con las partes, tampoco; lista de más de 10 minutos al montar → `ensureFresh` y **un** `refreshCheckoutData`; `reloadMethods` llama `reload` y `refreshCheckoutData`.
- `__tests__/features/sales/reconcile-payment-rows.test.ts`: todas las filas ofrecidas → `null`; una fila con un medio que ya no se ofrece → pasa a `offered[0]` conservando el monto y sin tocar las otras; lista con todo apagado (`offered` vacío) → `null`; medio personalizado borrado (`customKey`) → se mueve; `fiadoEnabled` agrega o quita el medio fiado de lo ofrecido; no muta la entrada; el largo del arreglo no cambia (nunca agrega ni quita filas). Es la guarda de «no pisar la seña por defecto»: el monto de la fila no cambia.
- `__tests__/features/sales/is-pos-checkout-data-stale.test.ts`: `null` → `false`; 9 min 59 s → `false`; 10 min justos → `false`; 10 min y 1 ms → `true`.
- Ampliar `__tests__/features/sales/pos-startup-context.test.tsx`: `refreshCheckoutData` pide **un** `getPosStoreDataAction` con `sections: ['checkoutSettings', 'nextSaleNumber']`; mantiene el resto del estado (sucursales, `shiftSeed`); una parte que falla conserva la anterior; se descarta si la tienda cambió en el medio; no pone la semilla del turno en `pending` (misma verificación que la de `refreshSaleNumber`).
- Los cinco tests con fixtures del contexto (lista en la sección 5) siguen pasando con el campo agregado.
- Si el contenido del diálogo se puede montar con el proveedor de medios, el contexto de arranque y las acciones mockeadas: abrir con datos precargados hace **cero** llamadas a las acciones, y con una fila cuyo medio ya no se ofrece corrige la fila **al montar** leyendo `paymentsRef` sin cambiar su monto. Si no se puede montar (el árbol arrastra mucho: `checkout-methods-status.test.tsx` ya tuvo que limitarse a `CheckoutSingleStep`), se cubre con las funciones puras de arriba y la prueba manual 8 y 9, y se anota en el informe.
- **Siguen pasando sin cambios:** `checkout-methods-status.test.tsx` (`CheckoutSingleStep` recibe los mismos props), `resolve-pos-methods-load.test.ts`, `get-pos-payment-methods.action.test.ts`, `get-pos-checkout-settings.action.test.ts`, `use-deferred-ready.test.ts`, `use-my-cash-shift-seed.test.tsx` (usa el proveedor real) y los de página de las etapas 2, 5 y 8.

## 10. Decisiones técnicas

- ✅ **D1 = Q1: los datos de arranque se piden con una acción llamada desde el cliente** (opción (a), decidido por el usuario en el punto de control). Ver Q1 más abajo.

**Estado de las preguntas:** Q1 a Q7, Q10 y Q11 están **contestadas** (punto de control del 2026-12-01). Ya no hay condiciones de entrada pendientes ni valores por defecto: cada etapa arranca con lo decidido. Las preguntas abiertas son Q8 (fecha de las etapas 8 y 8b) y Q9 (detalle de orden). Ninguna frena una etapa salvo la fecha de la 8 y la 8b.

- ✅ **D2: una acción con partes independientes** (`PosSection<T>`), no `Promise.all` que falla entero: una parte lenta o rota no puede dejar al POS sin sucursales o sin turno. Costo: el cliente tiene que mirar `ok` en cada parte.
- ✅ **D3: el control de acceso del arranque es "la tienda está en tu lista de POS" + `requireStoreAccessForAction(..., 'can_create_orders')`**, no `getOwnedStoreByIdData`. Es lo que ya piden las acciones de precio, stock y creación de venta. Las acciones viejas con reglas distintas (ajustes solo dueño, turno cualquier acceso) se unifican en una sola frontera; con Q4 ✅ los ajustes de checkout pasan a esa misma regla y el empleado con `can_create_orders` los recibe.
- ✅ **D4: las sucursales llegan como `PosBranch[]`** (5 campos), no como la fila completa de `Branch`.
- ✅ **D5: cada parte se pide a demanda por `sections`**, así la misma acción cubre el cambio de tienda, el reintento de sucursales y el refresco del número de venta sin repetir lo demás.
- ✅ **D6: la semilla del turno entra por prop** al proveedor de cajas, para que `cash-registers` no dependa del contexto de ventas.
- ✅ **D7: sin caché por tienda en el cliente.** Volver a una tienda ya vista pide de nuevo. El turno y los ajustes pueden haber cambiado y nadie lo pidió.
- ✅ **D8: la búsqueda reutiliza `buildBaseProductWhere`, `resolveEffectivePricesBatch` y `getStockAvailabilityBatchData` sin modificarlos.** Cero archivos de productos editados.
- ✅ **D9: los widgets se piden cuando el POS ya se puede usar y no en pantallas donde no se ven** (`useIsMobile` de 1024 px coincide con el `lg:` que los oculta). Ahorra 2 pedidos en teléfonos.
- ✅ **D10: no se activa ninguna vista previa de Prisma ni se cambia su versión.**
- ✅ **D11: se mide siempre en `build` + `start`**, no en `bun dev` (StrictMode duplica efectos, Turbopack compila a demanda).
- ✅ **Q1 (decidido: (a)): acción llamada desde el cliente, no carga en `page.tsx`.** Comparación que se tuvo en cuenta:

  | | (a) Acción desde el cliente | (b) Carga en `page.tsx` y props (o promesa con `use()`) |
  |---|---|---|
  | Pedidos | 1 pedido después de hidratar | 0 después de hidratar: viaja con la página |
  | Tiempo hasta datos | HTML → JS → hidratar → `getSession` local → pedido → respuesta | HTML+datos en paralelo con el layout; sin el viaje extra posterior a hidratar. Es la ganancia real de (b) |
  | Tienda y sucursal recordadas | El cliente las lee de `localStorage` **antes** de pedir y manda la recordada: el servidor arma la tienda correcta | El servidor no las conoce: arma la primera por nombre. Si la recordada es otra, el cliente tiene que pedir de nuevo (la misma acción de (a), que hace falta igual para cambiar de tienda) y se ve un salto. Arreglarlo exige una cookie nueva espejo de `localStorage` |
  | Turno local del dispositivo (`localShiftReference`) | Se manda en el pedido | No se puede mandar: sin el chequeo `localShiftClosed`, o un pedido extra |
  | `router.refresh()` tras cada venta (`pos-page-content.tsx:595`) | No afecta | Vuelve a correr la carga del servidor en cada venta y entrega props nuevas que el cliente tiene que ignorar: hay que cuidar que no pisen el estado |
  | Sin conexión / fallo | El fallo es un `try/catch` en el cliente, la pantalla ya está montada | Un fallo del servidor tira la página al `error.tsx` salvo que se capture y se pase `null`; entonces hacen falta los dos caminos |
  | Autenticación | La acción hace `requireAuth` | `page.tsx` tiene que hacer su propio `requireAuth` (la página no puede confiar en el layout): un `getUser()` más a Supabase, en paralelo |
  | Tamaño del cambio y riesgo | Chico: sin tocar `page.tsx`; todo detrás del proveedor | Mayor: `page.tsx` async, props por el árbol, hidratación con datos que dependen de `localStorage`, tests de servidor |
  | Reversible | Sí | Sí, pero el cambio es mayor |

  **Razón de (a).** Es lo que menos riesgo mete en la ruta que cobra, preserva el comportamiento sin conexión y de turno, y quita casi toda la cascada (de 9 pedidos a 1). (b) agrega una mejora real pero acotada (el viaje posterior a hidratar) a cambio de cookies o saltos visibles. (b) queda como una posible etapa posterior, que se evalúa con los números del "después" de la etapa 2 y se planifica entonces; no se deja código preparado para ella.- ✅ **Q2 (decidido: (i)): se agrega control de acceso a `getTopProductsAction` y `getLastSaleNumberAction`** (etapa 1, 4.4; solo las usa el POS y el checkout). `getStoreBranchesAction` **no se toca**: la usa la tienda pública (hero y pie), así que con `requireAuth` dejaría de mostrar horarios y entregas. El POS deja de llamarla con la etapa 2. Queda anotado para la zona de Arturo: las pantallas de administración deberían pasar a una acción con control de acceso y la tienda pública a una que devuelva solo campos públicos (hoy manda la fila entera, con `stockMovedToBranchId`, `deletedAt` y demás).
- ✅ **Q3 (decidido: (iii)): "Top productos" se recarga tras una venta, con un mínimo de 5 minutos entre recargas.** Una marca de tiempo de la última recarga en el hook; el cambio de tienda siempre recarga, sin mínimo. Razón: cumple el espíritu del requisito sin cargar el `groupBy` (la consulta más pesada del POS, `get-top-products-by-store.data.ts:4`, sobre todas las líneas de la tienda) en cada venta. "Últimas órdenes" sí recarga siempre (R-11). El mínimo es de **5 minutos**, no menos.
- ✅ **Q4 (decidido: (ii), cambia el comportamiento de hoy): los empleados con `can_create_orders` también reciben los ajustes de checkout de la tienda en el POS**, con el control `requireStoreAccessForAction(..., 'can_create_orders')`. Diseño en 4.5: lectura sin escritura propia del POS (`findPosCheckoutSettingsData`), acción propia (`getPosCheckoutSettingsAction`), el diálogo de cobro se corrige junto, y `getStoreCheckoutSettingsAction` no se toca. Etapa 8.
- ✅ **Q5 (decidido: (i)): las etapas 4 y 3 se mergean antes del 10/12; las 1 y 2 solo si la prueba manual en una tienda con caja "Obligatoria" se hace antes del 8/12**, y si no, después del lanzamiento. Las etapas 5 a 7 van después del lanzamiento en cualquier caso. La fecha de la etapa 8 es la pregunta nueva Q8.
- ✅ **Q6 (decidido: (i)): una búsqueda sin acceso a la tienda devuelve lista vacía.** El empleado sin acceso no debería estar vendiendo; cambio menor consciente (4.3).
- ✅ **Q7 (decidido): el umbral del índice se decide con los números de la etapa 7**, presentados junto al SQL final. Si el índice exige que el POS busque en otros campos, es un cambio de regla y se pregunta aparte.
- ✅ **D12 (Q4): lectura sin escritura para el camino del POS.** `getCheckoutSettingsData` hace `upsert` al leer; para un empleado sería una escritura al abrir una pantalla de solo lectura. Se usa `findPosCheckoutSettingsData` (valores por defecto iguales a los de la creación, test de deriva). El dueño tampoco crea la fila al abrir el POS: nada depende de eso (4.5).
- ✅ **D13 (Q4): acción y dato nuevos en `features/sales/`, sin modificar `features/stores/`.** Ensanchar `getStoreCheckoutSettingsAction` le abriría las pantallas de ajustes y el detalle de orden a quien no corresponde; tocar `stores` sumaría un aviso a Arturo sin necesidad.
- ✅ **Q8 (decidida por Arturo, 2026-12-01: opción i, las etapas 8 y 8b se mergean antes del 10/12 junto con las etapas 4 y 3; si la prueba manual con empleado no se puede hacer antes del 8/12, pasan a ir con las etapas 1 y 2) (nueva, por Q4): ¿cuándo se mergea la etapa 8 (ajustes de checkout para empleados)?** Es chica (0,75 día), independiente de las demás y corrige algo que ve un empleado al cobrar (fiado, pagos múltiples, monto mínimo), pero cambia lo que ven todos los empleados de todas las tiendas en el diálogo de cobro. Opciones: (i) antes del 10/12 junto con las etapas 4 y 3; (ii) después del lanzamiento, junto con las etapas 1 y 2. **Recomendación: (i).** Es un cambio de lectura con un control de acceso ya probado, tiene su propia prueba manual con un empleado y no depende de las etapas de carga; llegar al lanzamiento con el empleado sin fiado ni monto mínimo es un error visible. Si la prueba manual con un empleado no se puede hacer antes del 8/12, (ii). **Alcance ampliado por Q10: la pregunta cubre también la etapa 8b** (medios de pago por sucursal, 1 día, depende de la 8); misma recomendación, y las dos pueden separarse si solo una entra.
- ✅ **Q9 (decidida por Arturo, 2026-12-01: opción i, solo se anota para la zona de ventas) (nueva, por Q4): `order-detail-payments-fetcher.tsx:16` tiene la misma restricción de dueño** (un empleado con permiso de órdenes recibe `settings = null` en el detalle de orden: sin fiado en los medios de un pago nuevo, `perBranchPaymentMethods` ignorado). Opciones: (i) solo anotarlo para la zona de ventas (no es del POS ni de la carga); (ii) corregirlo junto en la etapa 8 con otra acción (el control correcto allí es el permiso de órdenes, no `can_create_orders`: una decisión de permisos propia). **Recomendación: (i).**

- ✅ **Q10 (decidido, Arturo, 2026-12-01): también se corrigen los medios de pago por sucursal para el empleado con `can_create_orders`** en el checkout del POS. Diseño en 4.6: acción propia (`getPosPaymentMethodsAction`) en `features/sales/`, etapa 8b.
- ✅ **D14 (Q10): una acción que decide sucursal o principal en el servidor**, con el mismo criterio que `getPosOrderContextData`, en vez de dos acciones nuevas que el cliente elige según los ajustes. Razón: una sola fuente que no puede diferir del cobro (hoy, si los ajustes fallan, el cliente elige mal), un pedido menos al abrir el cobro y menos superficie para probar.
- ✅ **D15 (Q10): `internalNote` no viaja al navegador del cajero** (`null` desde el servidor). Se conserva la clave para no cambiar `BranchPaymentMethodRow`. El diálogo ya la descartaba para mostrar; esto cierra que viajara.
- ✅ **D16 (Q10): la sucursal se valida con `findActiveStoreBranchData` (ventas), no con `isStoreBranchData` (tiendas).** Las dos cierran el cruce entre tiendas; la de ventas además descarta sucursales archivadas, igual que el resto del POS, y evita otro import de `stores`.
- ✅ **Q11 (decidido, Arturo, 2026-12-01, opción (i)): ¿qué debe hacer el diálogo de cobro cuando los medios de la sucursal no se pueden cargar?** Hoy ofrece los seis (varios pagos) o queda en «Cargando…» (un medio), y el servidor rechaza después los que estén apagados. Opciones: (i) **dos estados**: error del servidor → no ofrecer medios, «Reintentar» y no poder confirmar un cobro con pago; sin conexión → los seis, cobro a la cola y aviso con «Reintentar» (diseño de 4.6 y 6.5); (ii) siempre los seis con aviso (lo de hoy, solo que visible): no bloquea nunca, pero ofrece medios que el servidor puede rechazar; (iii) bloquear siempre, también sin conexión: nunca ofrece un medio apagado, pero un cajero sin red no puede cobrar en la cola. **Elegida: (i).** No empeora el POS sin conexión (lo que más importa) y evita ofrecer medios apagados cuando el servidor sí respondió.

**Decisiones de la etapa 9 (revisión 7):**

- ✅ **D17 (Q12 y Q13): un proveedor propio para los medios, no una sección más del arranque.** Los medios dependen de la sucursal (no solo de la tienda), tienen su propia acción, sus propios estados (`loading`/`ready`/`error`/`offline`) y su regla de edad. El arranque es de una sola vez por tienda y de la acción `getPosStoreDataAction`. Meterlos ahí ensancharía `PosStoreData` y mezclaría dos relojes. Costo: un proveedor más en el árbol.
- ✅ **D18: clave `${storeId}:${branchId}`, con la lectura derivada.** Lo de otra clave se lee como `loading`: nunca se ofrecen los medios de otra sucursal (mismo criterio que `storeData.storeId === storeId` del arranque).
- ✅ **D19: la precarga espera la misma inactividad que los diálogos y los widgets** (`useDeferredReady(!!storeId && !!branchId)`, segunda instancia del hook sin tocarlo). Razón: no compite con el arranque ni con la grilla, y el candado hace que los cambios de clave posteriores pidan de inmediato.
- ✅ **D20: stale-while-revalidate sin degradar.** Una actualización silenciosa que falla conserva la última lista buena. Razón: el cobro es lo que hay que proteger sin red, y mostrar la última lista real es mejor que los seis medios de 8b; el servidor valida al cobrar. Un refresco **bloqueante** (rechazo de un medio, «Reintentar») sí pasa por `loading` y puede terminar en `error` u `offline`.
- ✅ **D21 (Q13): el respaldo de ajustes y número es `refreshCheckoutData` (una sección más del arranque), no `getPosCheckoutSettingsAction` ni `getLastSaleNumberAction`.** Razón: una sola fuente que ven también la página (monto mínimo) y el header, un pedido en vez de dos y el mismo control de acceso. Consecuencia: las dos acciones quedan sin llamadores de cliente y se dejan (no se borran: limpieza aparte).
- ✅ **D22: la reconciliación de filas es una función pura con un efecto propio** que corre al montar y cuando llega una lista o cambia `fiadoEnabled`, leyendo `paymentsRef`. Razón: el requisito 14 pide que corra con datos ya cargados, y así se prueba sin montar el diálogo.
- ✅ **D23: sin cambios de servidor, de esquema ni de textos.** La etapa es solo de cliente más una sección del contexto de arranque.
- ❓ **Q14: ¿el refresco de 10 minutos y la recarga tras un rechazo cubren también los ajustes de checkout y el número de venta, o solo los medios?** Q12 habla de los medios; Q13 sacó los otros dos pedidos del diálogo, que hoy se refrescan en cada apertura. Opciones: (i) los tres se refrescan juntos (medios por su acción; ajustes y número en un solo `getPosStoreDataAction`, así que son 2 pedidos en segundo plano cada 10 minutos de uso del cobro); (ii) solo los medios: los ajustes (monto mínimo, fiado, pagar después) y el número quedan como los dejó el arranque hasta recargar la página o hasta un rechazo del servidor. **Recomendación: (i).** Es lo que hacía el diálogo (los tres en cada apertura), el costo es un pedido más cada 10 minutos, y evita un monto mínimo o un «pagar después» desactualizados todo el turno (el servidor igual los valida).
- ❓ **Q15: el número de venta que muestra el diálogo tras un cobro a la cola (sin red).** El número no sube (la orden toma el suyo al subir), así que dos cobros en cola seguidos muestran el mismo. Hoy sin red el diálogo muestra «—» (el pedido falla). Opciones: (i) mostrar el último conocido (simple, es solo para mostrar, igual que el header); (ii) mostrar «—» mientras haya ventas en cola sin subir (más fiel a hoy: habría que leer el contador de la cola). **Recomendación: (i).**

## 11. Coordinación con la hoja de ruta

Leída `agent-os/audits/launch-roadmap-2026-11.md` (estado del 2026-11-08, con anotaciones posteriores).

**Ítems que este trabajo resuelve, toca o choca**

| Ítem | Cómo |
|---|---|
| R-11 (últimas órdenes) | **Toca.** Se difiere el pedido del widget pero se conservan sus disparadores: tienda, `cashShiftId` y `POS_SALE_COMPLETED_EVENT` (`use-pos-last-orders.ts:36-45`). Un test lo cubre |
| R-12 (sucursal recordada) | **Toca.** Se mueve la elección de sucursal de `PosBranchSelector` a `usePosSelectionSync`, con la misma función `pickPosBranch` y el mismo orden de prioridad. Los tests de R-12 se reescriben, no se pierden |
| R-16 (caja) | **Toca y es el mayor riesgo.** `use-my-cash-shift.ts`, `pos-cash-shift-context.tsx`, `get-my-cash-shift.action.ts` y la puerta `isSaleGatePending`. Los `refresh` y todo el camino sin conexión de la etapa 19 siguen intactos; los tests de `use-my-cash-shift*.test.tsx` no cambian. La bandera está en `true` (v0.108.0): afecta a todas las tiendas. Pide prueba manual con modo "Obligatorio" y con un turno abierto sin conexión |
| R-18 (catálogo de ~5.000 productos, POS) | **Alimenta.** La etapa 6 y 7 dan la consulta liviana y la medición con 5.000 y 20.000 productos que R-18 necesita (depende de R-02, la base de pruebas, que ya existe en local) |
| R-15 (link de pago en POS) | **Puede chocar** en `pos-page-content.tsx` y en el diálogo de checkout (etapa 5 lo envuelve en `dynamic`). Avisar a quien tome R-15 antes de mergear la 5. **La etapa 9 también toca el checkout** (`pos-checkout-form-content.tsx`: borra los pedidos de apertura y suma la reconciliación): avisar antes de mergearla |
| R-03 (renombrar `*.integration.test.ts`) | No toca. No se corre ninguno |
| R-10 (`isStockTracked`) | **No toca**: la búsqueda llama a `getStockAvailabilityBatchData`, que ya usa `isStockTracked`; no se edita |

**Archivos de zonas ajenas que se modifican (avisar antes):**

| Archivo | Etapa | Zona | Aviso |
|---|---|---|---|
| `features/layout/components/private-shell.tsx` | 4 | "todo lo demás" (Arturo): el shell de todas las pantallas privadas | Avisar antes de la etapa 4. Cambia el orden de las esperas, no las puertas |
| `prisma/schema.prisma`, `prisma/migrations/*` | 7, solo si la medición pasa de 50 ms | Compartida (migraciones) | Avisar antes; aditiva; el archivo se commitea el mismo día |
| `messages/es.json`, `messages/en.json` | 8b (tres textos del aviso de medios, 6.5); cualquiera, solo si hace falta otro | Compartida | Avisar con la 8b: tres claves nuevas bajo el espacio de nombres de pagos del checkout |
| `agent-os/audits/launch-roadmap-2026-11.md` | 7 | Hoja de ruta compartida | La etapa 7 escribe notas en R-11, R-12, R-16 y R-18 |
| `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md` | 7 | Cajas (Horacio) | La etapa 7 anota hallazgos abiertos |
| `agent-os/refactor-log.md` | 7 | Compartida | Fila nueva en el historial y, si corresponde, en el catálogo |
| `features/stores/**` (Q4, etapa 8) | 8 | Tiendas (compartida) | **Ningún archivo de `stores` se modifica ni se crea.** El dato y la acción nuevos van en `features/sales/` (D13). Se **importan sin editar**: `stores/data/get-checkout-settings.data.ts` (`CHECKOUT_SETTINGS_SELECT`, `formatCheckoutSettingsRow`), `stores/services/require-store-access.service.ts` (`requireStoreAccessForAction`), `stores/constants/messages.ts` (`STORE_ERROR_MESSAGES`, `CHECKOUT_SETTINGS_SUCCESS_MESSAGES`), `stores/types/checkout-settings.types.ts`. `getStoreCheckoutSettingsAction` y `getCheckoutSettingsData` quedan igual: si Arturo las cambia (por ejemplo cambia un `@default` de `StoreCheckoutSettings`), la guarda de deriva de la etapa 8 lo avisa. Aun así **avisar a Arturo** que el POS ya no usa esa acción y que los valores por defecto están copiados en `find-pos-checkout-settings.data.ts` |
| `features/sales/components/checkout-form/pos-checkout-form-content.tsx` | 8 y 8b | Ventas / POS (mismo trabajo); lo toca también quien tome R-15 (link de pago) | La 8 cambia dos líneas (`import` y llamada); la 8b cambia el efecto de ajustes y medios (`:153-196`), el estado de carga y `canSubmit`. Avisar a quien tome R-15 junto con la etapa 5 |
| `features/sales/components/checkout-form/steps/checkout-single-step.tsx`, `item-suffixes/payment-item.tsx`, `features/sales/types/components.ts`, `types/checkout-form.types.ts` | 8b | Ventas / POS; el link de pago (R-15) vive en el mismo menú | Cambios chicos (props de estado de medios y una rama de aviso); avisar con los anteriores |
| `features/stores/**` (Q10, etapa 8b) | 8b | Tiendas (compartida) | **Ningún archivo de `stores` se modifica ni se crea.** Se **importan sin editar**: `stores/data/get-branch-payment-methods.data.ts`, `stores/data/get-main-branch-payment-methods.data.ts`, `stores/types/branch-payment-methods.types.ts` y, de la 8, `require-store-access.service.ts`, `constants/messages.ts`. `getBranchPaymentMethodsAction` y `getMainBranchPaymentMethodsAction` quedan igual (las pantallas de sucursales y el detalle de orden las siguen usando). **Avisar a Arturo:** si cambia la forma de `BranchPaymentMethodRow` o el `select` de esos dos datos, el POS lo sigue (el test de deriva de la 8b lo avisa); y el POS deja de usar esas dos acciones en el cobro |

| `features/sales/components/checkout-form/pos-checkout-form-content.tsx`, `features/sales/components/pos-page.tsx`, `features/sales/context/pos-startup-context.tsx` | 9 | Ventas / POS (mismo trabajo); lo toca también quien tome R-15 (link de pago) | La 9 saca del diálogo los tres pedidos de apertura y le suma un efecto de reconciliación; cambia el árbol de proveedores y suma `refreshCheckoutData` al arranque. **Avisar a quien tome R-15** (R-15 edita el mismo archivo del cobro) **y a Arturo** (el POS deja de pedir los medios y los ajustes cada vez que se abre el cobro y los refresca cada 10 minutos: si cambia el `select` o la forma de `BranchPaymentMethodRow`, el POS lo sigue por los tipos) |
| `features/stores/**`, `features/cash-registers/**`, `prisma/**`, `messages/*.json` (etapa 9) | 9 | Compartidas | **Ninguno se modifica ni se crea.** Solo se importa el tipo `BranchPaymentMethodRow` y `CheckoutSettingsRow` de `stores/types/`, ya importados por las etapas 8 y 8b. Confirmado leyendo el diseño de 4.7: todo el cambio está en `features/sales/` |
| `agent-os/refactor-log.md` | 9 | Compartida | Una línea en el catálogo («si necesitás los medios, los ajustes o el número de venta del cobro, usá `usePosCheckoutData`»). Si la etapa 7 todavía no la escribió, va en su misma fila |

**Archivos de zonas ajenas que se leen y se reutilizan sin modificar** (si cambian, el POS los sigue):
- Productos: `features/products/utils/build-product-where.ts` (el `where` de la búsqueda), `features/products/types/product.types.ts`. **No se edita ningún archivo de productos**: ni `get-products.action.ts`, ni `get-products.data.ts`. `getProductsAction` sigue siendo de productos y de la tienda pública.
- Tiendas: `stores/data/get-store-branches.data.ts`, `get-branch-payment-methods.data.ts` y `get-main-branch-payment-methods.data.ts` (la etapa 8b los importa), `get-checkout-settings.data.ts` (solo `CHECKOUT_SETTINGS_SELECT` y `formatCheckoutSettingsRow`, que la etapa 8 importa), `get-owned-store-by-id.data.ts` (ya no la usa el POS), `stores/services/get-user-pos-stores.service.ts`, `require-store-access.service.ts`.
- Campañas y vencimientos: `sale-events/services/resolve-effective-prices-batch.service.ts`, `product-expiry/data/get-unsellable-batch-quantities.data.ts` (vía `getStockAvailabilityBatchData`).
- Cajas (zona de Horacio, mismo trabajo): `get-my-cash-shift.action.ts`, `use-my-cash-shift.ts`, `pos-cash-shift-context.tsx` y `cash-registers.types.ts` se **modifican**; no son zona ajena si Horacio los tiene, pero son el área de más riesgo.

**Estimación y fechas.** Hoy es 2026-12-01. La hoja de ruta fija el lanzamiento público para el 14 al 18/12 y pide cuidado con cambios de caminos de todas las tiendas entre el ~10/12 y el ~18/12. Total estimado: unos 11,75 a 12,25 días de trabajo (la etapa 8 de Q4 suma 0,75, la 8b de Q10 suma 1 y la 9 de Q12 y Q13 suma 1,25) con revisión y tests (detalle en `tasks.md`), que a 4 días productivos por semana caen en ~3 semanas. **Orden de merge (revisión 1, hallazgo 7):**
1. Etapa 4 (`PrivateShell`) y etapa 3 (widgets y `loading.tsx`): bajo riesgo e independientes entre sí y de la 2. **La etapa 8 (ajustes de checkout para empleados, Q4) también es independiente**: se mergea junto con estas dos si el usuario lo decide así (Q8; recomendado) o con las 1 y 2. **La etapa 8b (medios de pago por sucursal, Q10) depende de la 8** (usa `findPosCheckoutSettingsData`) y es un PR aparte, justo después de ella: así la 8 puede llegar sola si la 8b se atrasa. Es independiente de las 1 y 2 (el arranque no carga medios).
2. Etapas 1 y 2 **juntas en un PR aparte**, que se mergea con un solo commit (merge o squash) para **revertirlo con un solo `git revert`** (con merge commit: `git revert -m 1 <commit>`). Las tareas de Q2 van en commits propios dentro del PR. La etapa 2 es el mayor riesgo y no tiene otra vía de marcha atrás.
3. Etapas 5, 6 y 7 después del lanzamiento.
4. **Etapa 9 (revisión 7): después de las 8b, 2 y 5**, en su propio PR (depende de las tres: lee el contexto de arranque de la 2, reusa la inactividad y el montaje a demanda de la 5 y cambia el efecto de medios de la 8b). Es solo de cliente y se revierte con un `git revert` simple: el diálogo vuelve a pedir en cada apertura.

**Calendario (revisión 6, 2026-12-04, viernes):** quedan 5 días hábiles hasta el 10/12 (4, 7, 8, 9 y 10). Las etapas 4, 3, 8 y 8b suman 3,25 días y entran, ajustado: el "antes" de M1 a M5 se carga antes de mergear la 4 y la 8 y la 8b necesitan prueba con empleado. Las etapas 1 y 2 suman 4,25 días y su prueba manual "Obligatorio" debía estar hecha antes del 8/12: **no es realista, pasan a después del lanzamiento** (Q5 ya lo prevé), salvo decisión contraria de Arturo y Horacio.

**Mínimo que tiene que llegar a cada hito:**
- **Beta (~30/11, ya pasada):** nada de esto es requisito.
- **Lanzamiento (14 al 18/12):** etapas 4 y 3, la 8 y la 8b si Q8 se resuelve por (i) (la 8b es la que evita que un empleado vea un menú de medios en «Cargando…» o con medios apagados; si no entra, la 8 sola ya es válida), y las etapas 1 y 2 solo si la prueba manual en una tienda "Obligatorio" (con y sin turno, con dos tiendas y sin conexión) se hace antes del 8/12 (Q5; revisión 6: no es realista, ver calendario arriba). Sin la 2, la 1 sola no cambia nada visible.
- **Después:** 5, 6, 7 y 9 (la 9 solo puede ir cuando estén la 2 y la 5, que ya van después del lanzamiento; no es requisito de ningún hito). Si la búsqueda se siente lenta con los clientes de la beta, la 6 sube de prioridad (es independiente de la 2 en código, aunque comparte `pos-page-content.tsx`).

## 12. Fuera de alcance

- Precarga del chunk del checkout en inactividad: ahora está incluida (decisión del usuario, 2026-12-04; ver "Lo que cambió al implementar", etapa 5). M6 mide la carga inicial excluyendo lo que se precarga en inactividad.
- Réplica local del catálogo (IndexedDB, Dexie, MiniSearch): solo si la búsqueda sigue lenta o se pide vender sin conexión con el catálogo completo.
- Un service worker o poder abrir el POS sin red.
- Un estado de error con "Reintentar" en la lista de tiendas (hoy dice "Crear tienda" cuando falló la red): queda como hallazgo.
- Los pedidos del checkout al abrirse (`getLastSaleNumberAction`, `getBranchPaymentMethodsAction`, `pos-checkout-form-content.tsx:143-197`): no son del arranque. Solo `usePosBranches` se beneficia sin cambios. **Revisión 7: reemplazado por la etapa 9** (requisito 14): los pedidos de apertura del diálogo (número, ajustes y medios) salen del diálogo; los medios se precargan y el resto se lee del arranque (4.7). **Excepciones:** por Q4 el pedido de ajustes de checkout de ese diálogo se cambia (a `getPosCheckoutSettingsAction`), y por Q10 el de medios de pago también (a `getPosPaymentMethodsAction`), para corregir la restricción de permisos; ninguno se mueve al arranque.
- Guardar la última lista de medios en el dispositivo para usarla sin conexión (hoy, sin conexión, se ofrecen los seis y el servidor valida; Q11).
- Los medios de pago del detalle de orden (`order-detail-payments-fetcher.tsx:32-33`, restricción `can_manage_branches`): Q9; la acción nueva se podría reutilizar, pero el permiso correcto allí es el de órdenes, otra decisión.
- Cambiar `getCheckoutSettingsData` para que no escriba al leer (los demás llamadores siguen igual; solo el camino del POS usa la lectura sin escritura).
- Los ajustes de checkout del detalle de orden (`order-detail-payments-fetcher.tsx:16`), con la misma restricción de dueño: Q9.
- Corregir `getStoreBranchesAction` para la tienda pública y la administración (Q2).
- Cambiar el cálculo de "Top productos" (cuenta también órdenes canceladas), su caché o su consulta.
- Borrar `getPosStoresAction`, `getPosVariantPricesAction` y las partes viejas de `getProductsAction` que el POS deja de usar. Quedan para una limpieza aparte.
- Unificar los dos `useIsMobile` (768 y 1024 px).
- Reglas de precio, stock, lotes y cobro, y todo lo de `createPosOrderAction` y `previewPosCartAction`.
- Versión de Prisma y vistas previas de Prisma.

## Cambios por revisión 1

1. **Hallazgo 1 (arranque falla con tienda deshabilitada):** 4.1 prueba el acceso de las tiendas en orden (`resolvePosStoreAccess`) y usa la primera con acceso; si ninguna, `dataError: true` y tienda en `error`. Tabla de 8 y tests de la etapa 1 actualizados.
2. **Hallazgo 2 (semilla del turno):** 6.1 tiene la tabla de estados de la semilla, cómo la consume el efecto (`seedKey`, ref por tienda, descarte por `storeId`, sin uso en `refresh`) y la traducción de cualquier `storeData.status === 'error'` a `result: null`. Tests por fila, incluido "cambio de tienda falla con `REQUIRED`: la puerta se abre".
3. **Hallazgo 3 (Q3 y regla "rige la recomendación"):** Q1 a Q4 son condición de entrada de su etapa; Q3 por defecto es el literal del requisito 4 (recargar tras cada venta); Q2 sin respuesta no hace la 4.4. Q3 recomienda (iii).
4. **Hallazgo 4 (índice):** se quitó el SQL candidato; la etapa 7 mide la consulta real y evalúa todas las ramas; extensión, esquema `extensions` y permisos anotados; umbral a Q7.
5. **Hallazgo 5 (búsqueda):** (a) sin acceso, lista vacía por defecto, Q6; (b) sin `max(100)` en el esquema, truncado en el servicio; `rawBranchStock` con el mismo filtro que `get-products.data.ts:92-95` y un test por caso.
6. **Hallazgo 6 (test de cambio de tienda con carrito):** agregado a los tests de la etapa 2.
7. **Hallazgo 7 (estimación y orden):** etapa 2 a 3 días, etapa 4 a 0,75, etapa 1 a 1,25, orden de merge 4, 3, luego 1+2 en un PR revertible, y cómo se revierte. Etapa 3 deja de depender de la 2.
8. **Hallazgo 8 (`PrivateShell`):** verificado que `proxy.ts:102` redirige sin sesión; ahorro estimado de 1 a 2 idas, sin meta en M5; costo de mockear anotado en los tests.
9. **Hallazgo 9 (`Decimal`/`SerializedBranch`):** consulta propia `get-pos-store-branches.data.ts` con `select` de cinco campos, sin `mapBranchToPosBranch`.
10. **Hallazgo 10 (hook de Top productos):** `.catch(() => null)` y `enabled` en la etapa 3; segundo `useIsMobile` con alias (en `tasks.md`).
11. **Hallazgo 11 (cosas no pedidas):** quitadas la precarga del chunk y la frase de `initialStartup`; zonas ajenas con las notas de la etapa 7.
12. **Hallazgo 12 (referencias):** corregidas (`pos-page-content.tsx:455`, `use-my-cash-shift.ts:23/44/112/133-153/155-168`, `features/cash-registers/utils/is-cash-shift-sale-gate-pending.ts`).
13. **Hallazgo 13 (medición):** solo al cerrar las etapas 2, 3, 4, 6 y 7; M1 es la métrica estable (en `tasks.md`).

## Cambios por revisión 2

- **A (importante, `resolvePosStoreAccess`):** 4.1 dice que devuelve `null` solo si el mensaje es uno de `STORE_ERROR_MESSAGES` (`NOT_FOUND`, `DISABLED`, `NO_PERMISSION`, `CLOSED`) y relanza todo lo demás; test nuevo en la etapa 1 (error de Prisma en el chequeo de acceso hace fallar la acción) en 9 y `tasks.md`.
- **B (tienda recordada):** 6.1 paso 5 y tabla de 8: `rememberPosStoreId` solo cuando la persona elige, no cuando el arranque salta de tienda; test en el contexto.
- **C (truncado):** 4.3 anota el cambio en "Qué cambia a propósito" y define `trim()` → `slice(0, 100).trimEnd()`; caso en los tests de la etapa 6 y en la etapa 6 de `tasks.md`.
- **D (permisos):** sección 7 aclara que `cashShift` exige `can_create_orders` por el arranque y que el `refresh` conserva la regla vieja.
- **E (cambio de tienda en `REQUIRED`):** fila de 8 actualizada; pasada de M3 en la prueba manual de la etapa 2 (`tasks.md`).
- **F (referencias y entrada nula):** `localCashShiftReferenceSchema` en `:55`, cuerpo de la acción en `:38-65`, `requestRef` en `:111`; test de entrada nula en las dos acciones de la etapa 1, con salida declarada si no pasa.
- **G (bandera de la etapa 3):** `useDeferredReady(!!selectedStore)`; se quita `!isSaleGatePending` (sección 5 y `tasks.md`).

## Cambios por revisión 3

- **H (mecanismo de recordar tienda):** 6.1 paso 5 define un ref con el id asignado por el arranque; se recuerda solo cuando `selectedStore.id` difiere de ese ref.
- **I (tasks.md etapa 3):** se quitó la frase que reponía la dependencia que G había eliminado.

## Cambios por decisión Q4

Decisiones del punto de control del 2026-12-01: Q1 (a), Q2 (i), Q3 (iii) con mínimo de 5 minutos, Q4 (ii), Q5 (i), Q6 (i), Q7 con los números de la etapa 7. Lo que cambió en este documento:

- **Q1 a Q7 pasan de ❓ a ✅** en la sección 10 con la respuesta del usuario. Se quitaron la "regla de entrada", los "valores por defecto" y las condiciones de entrada de etapa (Q2 en 4.4 y en las tablas de la sección 5 y 7; Q3 en la sección 2, 5 y 9; Q6 en 4.3; Q7 en 3.2).
- **Q3:** "Top productos" recarga tras una venta con un mínimo de 5 minutos entre recargas (marca de tiempo en el hook); el test de la etapa 3 usa reloj simulado.
- **Q4, regla de acceso:** `requireStoreAccessForAction(storeId, userId, 'can_create_orders')`, el mismo control que la lista de tiendas del POS y que `getPosStoreDataAction`. Dueño y empleado con permiso reciben los ajustes; empleado sin permiso, persona ajena, tienda deshabilitada (para el empleado) o cerrada, no. `getStoreCheckoutSettingsAction` **no se modifica** (la usan las pantallas de ajustes y el detalle de orden: ensancharla abriría esas pantallas). Nueva acción `getPosCheckoutSettingsAction` (4.5).
- **Q4, cómo entra al arranque:** `loadPosStoreSections` (4.2) llama directamente a `findPosCheckoutSettingsData` con el `accessContext` que ya tiene; desaparece la rama `isOwner` y `PosStoreData.checkoutSettings` deja de ser `| null` (3.1).
- **Q4, escritura al leer:** `getCheckoutSettingsData` hace `upsert`. Para el camino del POS se agrega `findPosCheckoutSettingsData`, que solo lee y devuelve los valores por defecto si no hay fila; nada depende de que el POS cree la fila. Con eso desaparece el choque de `P2002` entre arranques (sección 4). Guarda de deriva con un `*.dbtest.ts`. Decisión D12.
- **Q4, el checkout del POS tiene la misma restricción** (`pos-checkout-form-content.tsx:158` pide los suyos con la acción de dueño): se corrige **junto**, porque ahí se decide fiado, pagos múltiples y `perBranchPaymentMethods`, y el monto mínimo del arranque solo cubre la mitad. Es la etapa 8 (nueva, independiente y mergeable antes que las 1 y 2: corrige el error aunque la 2 llegue después del lanzamiento). Tabla de la sección 5 y fila 5b de la sección 2.
- **Q4, el mismo problema en el detalle de orden** (`order-detail-payments-fetcher.tsx:16`): no se corrige; pregunta Q9.
- **Zonas ajenas (sección 11):** ningún archivo de `features/stores/` se modifica ni se crea (D13); se importan sin editar `get-checkout-settings.data.ts`, `require-store-access.service.ts`, `messages.ts` y `checkout-settings.types.ts`. Se toca `features/sales/components/checkout-form/pos-checkout-form-content.tsx` (R-15 puede chocar). Sin textos nuevos en `messages/*.json`.
- **Tests (sección 9):** empleado con permiso, sin permiso, de otra tienda y dueño (acción); lectura sin escritura y sin fila (dato); guarda de deriva (`dbtest`); en el arranque, el empleado con permiso recibe valores; el diálogo de cobro ofrece fiado y pagos múltiples; ajuste de una línea en los tests de página que mockean la acción vieja.
- **Estimación:** etapa 8 = 0,75 día; la etapa 1 sigue en 1,25 (sin la rama de dueño, pero con un caso más de test); total 9,5 a 10 días (antes 8,75 a 9,25).
- **Preguntas nuevas:** Q8 (fecha de la etapa 8) y Q9 (detalle de orden).

## Cambios por revisión 4 (acotada a Q4)

- **1 (medios de pago por sucursal):** la etapa 8 corrige fiado, pagos múltiples, pagar después, reservas y monto mínimo; los medios por sucursal los corrige la **etapa 8b** (Q10, 4.6). Reemplaza a la salvedad anterior (ya no aplica: `perBranchPaymentMethods` en el diálogo se resuelve en el servidor con la acción nueva; ver «Cambios por decisión Q10»).
- **2 (fila por defecto):** `findPosCheckoutSettingsData` arma la fila por defecto como `CheckoutSettingsRow` ya formateada (números, no `Decimal`), sin pasar por `formatCheckoutSettingsRow` (no hay fila cruda), con `storeId` igual al recibido. El test del dato comprueba `storeId`.
- **3 (`Grep` de `.id`):** verificado en la revisión 4: ningún consumidor del POS lee `checkoutSettings.id` ni `settings.id`. La tarea queda como confirmación final.


## Cambios por decisión Q10

Decisión del 2026-12-01 (Arturo, requisito 13): los medios de pago por sucursal también se corrigen para el empleado con `can_create_orders`. Lo que cambió en este documento:

- **Etapa 8b nueva** (sección 5, `tasks.md`): depende de la 8, PR aparte justo después. Diseño en **4.6** y **6.5**.
- **Acción propia, sin ensanchar las de `stores`:** `getPosPaymentMethodsAction({ storeId, branchId })` en `features/sales/actions/`, con `requireAuth`, Yup, `requireStoreAccessForAction(..., 'can_create_orders')` y `findActiveStoreBranchData` (la sucursal es de esa tienda y no está archivada) **antes** de leer. `getBranchPaymentMethodsAction` (`:23`) y `getMainBranchPaymentMethodsAction` (`:18`) siguen pidiendo `can_manage_branches` y no se editan.
- **Decide el servidor, igual que el cobro:** `findPosPaymentMethodsData` lee los ajustes sin escritura (etapa 8) y toma la sucursal de la caja o la principal, como `getPosOrderContextData` (`get-pos-order-context.data.ts:26-28`). Desaparece la segunda llamada del cliente (`pos-checkout-form-content.tsx:168`). `pickupBranchId` no interviene (solo es para el stock).
- **Archivos de `features/stores/` que se importan sin editar:** `data/get-branch-payment-methods.data.ts`, `data/get-main-branch-payment-methods.data.ts`, `types/branch-payment-methods.types.ts`, `constants/messages.ts`, `services/require-store-access.service.ts` (y, de la 8, `data/get-checkout-settings.data.ts`). Ninguno se modifica ni se crea uno nuevo.
- **Lecturas sin escritura y sin cruce entre tiendas:** los dos datos solo hacen `findMany`/`findFirst` con `isEnabled: true`; la sucursal se verifica contra `storeId` antes de leer y el camino de la principal busca por `storeId`. La nota interna (`internalNote`) se devuelve `null` (D15).
- **Hallazgo nuevo al leer el código:** para un empleado sin `can_manage_branches` el menú de un solo medio queda en «Cargando…» (`isLoadingMethods = branchPaymentMethods === null`, `checkout-single-step.tsx:396`, `payment-item.tsx:113`); los «seis medios» solo se ven en varios pagos y en las filas. Corregido por la misma etapa.
- **Falla definida (Q11 ✅, opción (i)):** error del servidor → sin medios, aviso con «Reintentar» y no se confirma un cobro con pago; sin conexión → los seis medios, cobro a la cola y aviso (lo de hoy, visible). Antes caía siempre en los seis medios o en «Cargando…».
- **Textos nuevos:** tres claves en `messages/es.json` y `en.json` (6.5); antes la etapa 8 no tenía ninguno.
- **Salvedad de la revisión 4, hallazgo 1:** reemplazada (ya no aplica). También se quitó la nota de `HALLAZGOS.md` y la «nota de prueba manual 3» de la etapa 8 en `tasks.md`.
- **Tests (sección 9, etapa 8b):** empleado con permiso, sin permiso, ajeno, sucursal de otra tienda, sin sesión y tienda cerrada; el dato (sucursal vs principal, `internalNote` nulo, sin escritura); `dbtest` de dos tiendas y de deriva contra `getPosOrderContextData`; `resolvePosMethodsLoad`; el diálogo muestra solo los medios de la sucursal y los estados de falla.
- **Zonas ajenas (sección 11):** `features/stores/**` sin cambios; `messages/*.json` (tres claves); más archivos del checkout del POS (zona de R-15).
- **Estimación:** etapa 8b = 1 día; total 10,5 a 11 días (antes 9,5 a 10).
- **Preguntas nuevas:** Q11 (qué muestra el cobro si fallan los medios), ya decidida (✅ opción (i)). Q8 ahora cubre también la fecha de la 8b (recomendación: junto con la 8, antes del 10/12). Q9 sigue igual y se le suma el detalle de medios del detalle de orden.

## Cambios por revisión 5

Informe: `reviews/plan-review-5.md` (acotada a Q10 y Q11). Verificado contra el código: `payment-item.tsx:73-74` (descripción «noPaymentMethodsConfigured» con `activeMethods` vacío) y `:94-99` (botón de edición y `DropDrawer` solo con `activeMethods.length > 0`); `checkout-single-step.tsx:396` (único lugar donde se renderiza `PaymentItem`).

- **1 (importante, el aviso de error no se podía ver):** el aviso con «Reintentar» pasa a un `Item` con `role="alert"` **fuera del `suffix`**, debajo de `PaymentItem` en `checkout-single-step.tsx`, para `error` y para `offline`. `suffixLabel` de `payment-item.tsx` usa `checkout.methodsError` en `error`. Corregidos 4.6, 6.5, la tabla de la sección 5 (etapa 8b), la sección 9 y las tareas de la etapa 8b. Test nuevo: el aviso y «Reintentar» son visibles sin abrir el menú.
- **2 (menor):** `resolvePosMethodsLoad` devuelve `methods: null` en `error` y en `offline`; el efecto aplica solo la respuesta del último pedido (contador o `cancelled`). Tests: caso en `resolve-pos-methods-load.test.ts` y caso de dos reintentos en desorden. Fila nueva en la sección 8.
- **3 (menor):** `methodsOffline` se redacta sin afirmar que no hay red («No se pudieron consultar los medios: se muestran todos y se validan al cobrar»). El caso (5xx fuera de `actionWrapper`, página vieja tras un despliegue) queda anotado en 4.6, 6.5 y la sección 8. La lógica no cambia.
- **4 (menor):** Q11 pasa a ✅ opción (i) (Arturo, 2026-12-01) en 4.6, «Estado de las preguntas», la lista de decisiones, «Cambios por decisión Q10» y `tasks.md`. Se quitó «si no hay respuesta».
- **5 (menor):** 4.6 dice que `loading` **no** bloquea el confirmar (como hoy; para no trabar ventas a la cola con red lenta). Fila nueva en la sección 8 y test en la sección 9.

## Cambios por revisión 6

Revisión hecha el 2026-12-04 contra el código actual (sin informe aparte). Origen: el commit `2374d48fc` del 3/12 (seña por defecto en el cobro) tocó tres archivos que las etapas 2, 8 y 8b editan.

- **1 (referencias):** actualizadas las líneas de `pos-checkout-form-content.tsx` (efecto de ajustes y medios `:153-196`, ajustes `:158`, medios `:157` y `:168`, imports `:53-55`, `canSubmit` `:272`, `getLastSaleNumberAction` `:143`, recarga de medios `:432`), `checkout-single-step.tsx` (`:306-314`, `:396`) y `pos-page-content.tsx` (`:562`). Nota en el encabezado para las de `pos-page-content.tsx` posteriores a `:290` (+8): confirmar con `Grep`.
- **2 (seña por defecto):** la reconciliación de filas de la 8b usa `paymentsRef.current` (4.6), con prueba manual y caso de test nuevos.
- **3 (inconsistencias):** 6.2 dice que la 8b suma tres textos; las dos filas "un empleado pierde el permiso" de la sección 8 se unieron en una; en `tasks.md` Q8 y Q9 figuran decididas, se quitó la tarea repetida de la etapa 2 y los encabezados de las etapas 8 y 8b ya no están condicionados.
- **4 (calendario):** sección 11 anota que las etapas 1 y 2 pasan a después del lanzamiento por tiempo; 4, 3, 8 y 8b entran ajustadas.

## Cambios por revisión 7 (etapa 9, 2026-12-04)

Pedido de Horacio (requisito 14, Q12 y Q13 ✅). Revisión **acotada a agregar la etapa 9**: las etapas 1 a 8b y su estado no se tocaron. Leído contra el código de la rama (`pos-checkout-form-content.tsx`, `pos-checkout-form-dialog.tsx`, `pos-startup-context.tsx`, `use-deferred-ready.ts`, `pos-lazy-dialogs.tsx`, `resolve-pos-methods-load.ts`, `pos-page.tsx`, `pos-page-content.tsx`, `use-deposit-prefill.ts`, `calculate-deposit-prefill.ts`, `checkout-methods-status.test.tsx`).

- **Agregado:** fila de estado de partida de la etapa 9 (sección 2), 4.7 (diseño), tabla de la etapa 9 (sección 5), 6.6, fila de permisos, 8.1 (casos), tests (sección 9), decisiones D17 a D23 y preguntas Q14 y Q15 (sección 10), coordinación (sección 11) y una nota en «Fuera de alcance» que reemplaza la frase que decía que los pedidos del checkout no se tocaban. También una línea en el resumen y en la sección 3.4.
- **Diseño mejorado respecto del esperado:** (1) el respaldo de ajustes y número es `refreshCheckoutData` (un pedido al estado del arranque), no las dos acciones sueltas (D21); (2) un refresco silencioso que falla **no degrada** una lista `ready` (D20); (3) la reconciliación es una función pura con efecto propio (D22); (4) la precarga y la apertura del cobro comparten un único camino de pedido con deduplicación por pedido en vuelo, así un cobro abierto antes de la inactividad o durante la precarga nunca duplica el pedido.
- **Confirmado leyendo el código:** el contenido del diálogo se monta y desmonta con `isOpen` (`pos-checkout-form-dialog.tsx:47`) y el formulario conserva sus valores al cerrar (`:29-30`), por eso la reconciliación tiene que correr al montar; la primera corrida de `useDepositPrefill` nunca escribe y la reconciliación solo cambia el medio de una fila existente, así que la seña por defecto no se pisa; el número ya sube tras cada cobro porque `onSuccess` llama `refreshSaleNumber` (`pos-page-content.tsx:592`) y el diálogo pasa a leer esa misma fuente; el candado de `useDeferredReady` hace que los cambios de clave pidan de inmediato.
- **Zonas ajenas:** ninguna (`features/stores/`, `features/cash-registers/`, `prisma/` y `messages/` sin cambios). Avisar a quien tome R-15 (el mismo archivo del cobro) y a Arturo.
- **Estimación:** etapa 9 = 1,25 días; total 11,75 a 12,25 (antes 10,5 a 11).

## Lo que cambió al implementar

Etapa 1 (revisión de código 1, 2026-12-04):
- `loadPosStoreSections` recibe también `userId` (`accessContext, userId, sections, localShiftReference`): `getMyCashShiftService` lo necesita y el contexto de acceso no lo trae como dato propio.
- Las dos acciones responden con `SALE_SUCCESS_MESSAGES.STORES_LOADED` (no se agregó clave de éxito nueva).
- `getPosStartupAction` y `getPosStoreDataAction` no se exportan de `actions/index.ts`: el resto de las acciones del POS tampoco se exporta ahí.
- `POS_STORE_SECTION_KEYS` y el tipo `GetPosStartupServiceInput` se agregaron (schema y types) para no repetir la lista de partes.
- Pendiente de decidir (hallazgo 1 de la revisión): un `localShiftReference` que no es uuid hace fallar todo el arranque con `errors.cashRegisters.invalidReference`, mientras que `getMyCashShiftAction` lo ignora. Se propone resolverlo en el esquema (4.1).

Etapa 8b (revisión de código 1, 2026-12-04):
- `PaymentItemProps.isLoadingMethods` (booleano) se reemplazó por `methodsStatus`; `payment-item.tsx` deriva `isLoadingMethods = methodsStatus === 'loading'`. Mismo comportamiento, y `error` puede cambiar la descripción de la fila.
- `PosMethodsStatus` vive en `features/sales/types/checkout-form.types.ts` (lo importan `components.ts` y `resolve-pos-methods-load.ts`).
- En `error` el `SelectField` deshabilitado de `checkout-single-step.tsx` usa `checkout.methodsError` como placeholder (en vez de «Sin medios de pago configurados»), para ser coherente con el aviso.

Etapa 6 (revisión de código 1, 2026-12-04):
- El control de acceso (`requireAuth` + `can_create_orders`) está en la acción y no en el servicio, igual que `getPosVariantPricesAction`; el servicio queda sin acceso y solo lee.
- El `data` tiene un segundo export, `getPosSearchStockData`, que junta `findActiveStoreBranchData` + `getStockAvailabilityBatchData` (lanza `NOT_FOUND` si la sucursal no está activa), para que el servicio no use `prisma`.
- El servicio exporta dos funciones puras para testear: `truncatePosSearchQuery` y `buildPosSearchProducts`.
- El hook ya no usa `useTransition`: maneja `isPending` con estado propio y un número de pedido (`requestRef`) para descartar respuestas viejas.
- Sin variantes en los resultados no se llama a precios ni stock.

Etapa 2 (revisión de código 1, 2026-12-04):
- Recordar la tienda (6.1 paso 5): en vez de comparar con el id que asignó el arranque, el proveedor guarda en `knownStoreIdRef` la última tienda que sabe que tiene la pantalla (la fija el arranque) y recuerda cuando `selectedStore.id` es distinta de ella, actualizándola cada vez. Resultado igual en el arranque que salta de tienda y en la elección manual, y además recuerda el regreso a la tienda del arranque (A, B, A) que con el ref fijo no se guardaría.
- La semilla del turno la calcula `resolvePosCashShiftSeed` (`features/sales/utils/resolve-pos-cash-shift-seed.ts`), una función pura que sigue la tabla de 6.1 fila por fila.
- Con una semilla concreta el hook pasa un instante por `loading` mientras espera `getQueueOwnerId` y `listQueuedCashShiftCloseKeys` (lecturas locales); no hay pedido de red. Es lo que 8 llama "se funde en el mismo ciclo".
- Tras un fallo del arranque o del cambio de tienda `usePosSelectionSync` deja `selectedBranch = null` (antes quedaba la sucursal de la tienda anterior): coincide con 8 ("sin sucursal elegida").
- Pendiente menor: con `storeData.status = 'error'`, `reloadBranches` no lo promueve a `ready` aunque las sucursales lleguen bien (ver informe de la revisión).

Etapa 5 (revisión de código 1, 2026-12-04):
- Se agregó precarga en inactividad (`preloadPosLazyDialogs` en `pos-lazy-dialogs.tsx`, disparada desde `pos-page-content.tsx` con `useDeferredReady` y la misma condición de listo que los widgets, sin filtro de pantalla chica), porque sin ella, con el chunk sin bajar y sin red, el POS se caía al abrir el checkout o la cola. Reusa los mismos `import()` que los `dynamic`, una sola vez por carga de página, y atrapa los rechazos. El montaje sigue a demanda con `useHasOpened`.
