# Activar vencimientos con stock existente, cargando los lotes iniciales: etapas

**Plan aprobado: 2026-11-30** (Horacio). Decisiones del punto de control:
- Rama: los commits van en la rama del checkout, `refactor/some-fixes`, con la lista de archivos exacta de cada commit. Esa rama tiene trabajo sin commitear de otra sesión (refactor de `batch-table`, `batch-card`, `constants/index.ts`, `product-admin-detail-tabs.tsx`, etc.): el coordinador **no** usa `git add` sobre archivos con cambios ajenos; en los archivos compartidos arma el commit con solo los hunks de este trabajo (ver «Commits» del skill).
- `dbtest`: se escriben y **no se corren** (se confirmó en el punto de control).
- Las etapas no arrancan solas: cada una espera el «sí» de Horacio.

Diseño: `spec.md`. Requisitos: `planning/requirements.md`. Reglas de los agentes: `agent-os/standards/feature-pipeline.md`. Revisión del plan: `reviews/plan-review-1.md` (resuelta en la vuelta 2; ver «Cambios por revisión 1» al final de `spec.md`).

**Para el agente de tests (todas las etapas):** los `*.dbtest.ts` se **escriben pero no se corren** (decisión de Horacio: la base de pruebas local no está confirmada; hay una contradicción entre el estándar y `agent-os/test-database.md`). Solo se corren los tests de unidad con `bun run test <filtro>`. Antes de usar un filtro, listar los archivos que agarra (sección 4 del estándar) y no correr nunca un `*.integration.test.ts`. En el informe del tester, anotar «dbtest escrito, no corrido» por cada archivo.

**Para el implementador (todas las etapas):** sin migraciones ni cambios en `prisma/schema.prisma`; no tocar versiones de Prisma. Prisma solo en `*.data.ts`. Textos en `messages/es.json` y `messages/en.json` junto a la clave hermana. Interfaz solo con los globales del `refactor-log.md` y casi sin `className`. Verificar con `bunx tsc --noEmit` y `bunx eslint <archivos>`. Sin commits. No tocar `features/sales`.

**Etapas que se pueden mergear por separado:** 0, 1, 2a, 2b, 3, 4, 5a, 5b, 6. Cada una deja la app funcionando (las etapas 1 a 4 no cambian lo que ve el usuario; la 5a es la primera que se nota).

**Condición de publicación (Horacio, 2026-11-30): NO mergear a `dev` ni a `main` antes de la etapa 5a.** Desde la etapa 1, `productHasUntrackedStock` dice «Activá el control desde el detalle del producto: ahí se cargan los lotes con sus fechas», y eso solo es cierto cuando existe el asistente (etapas 4 y 5a). Las commits van en `refactor/some-fixes`, que comparte otra sesión: antes de mergear esa rama, revisar que este trabajo esté completo hasta la 5a, o sacarlo de la rama.

**Mínimo para la beta:** etapas 0, 1, 2a, 2b, 3, 4 y 5a. **Para el lanzamiento público:** 5b y 6.

## Etapa 0: avisos, verificaciones y cierre del arreglo de mensajes

Estado: hecha (2026-11-30, cb30d680c)
Depende de: nada
Objetivo: avisar a Arturo, confirmar los datos que el plan supone y dejar el arreglo del mensaje de error del toggle probado y listo para commitear.

Tareas:
- [x] **Coordinador: avisar a Arturo ANTES de la etapa 1** (avisado por Horacio el 2026-11-30) (la etapa 1 ya edita `messages/es.json`, `messages/en.json`, `update-full-product.data.ts` y `enable-expiry-tracking.service.ts`; la 2a crea archivos en `features/product-expiry/`). Lista de archivos en la sección 11 del spec. Antes de la 5b se repite solo el recordatorio por `options-variants-step.tsx`.
- [x] Confirmar con Horacio la rama de trabajo (hoy `refactor/some-fixes`).
- [x] Revisar el cambio sin commitear de `features/products/components/admin-detail/product-expiry-toggle.tsx` y `product-admin-detail-tabs.tsx` (usa `translateMessageKey` con `result.messageValues`): queda como parte de esta etapa.
- [x] Verificación de código ya hecha por el planificador, confirmar: el formulario de edición no envía `tracksExpiry` ni `initialBatch` (`features/products/utils/map-form-state-to-update-input.ts:96-132`); `ProductBatch.batchCode` sin unicidad (`prisma/schema.prisma:1966-2007`); las fechas pasadas hoy se permiten (`product-expiry.schema.ts:14,42`).
- [x] **Consultas de solo lectura** (la base de desarrollo es la de producción: **solo `SELECT`**). Se corren **con la herramienta SQL de solo lectura del coordinador (Supabase) o se las pide el implementador al coordinador; nunca con un script `bun run <archivo>.ts`** (estándar, sección 4). Anotar los resultados en este archivo («Lo que cambió al implementar»):
  1. Variantes con «stock ilimitado» y filas de `variant_inventory` con cantidad ≠ 0: `SELECT COUNT(*) FROM product_variants v JOIN variant_inventory i ON i.variant_id = v.id WHERE v.track_inventory = false AND i.quantity <> 0;`
  2. Combinaciones con lotes > stock o stock negativo en productos con `tracks_expiry = false`: stock por (variante, sucursal) contra la suma de `product_batches.quantity > 0` de la misma combinación, solo productos con `tracks_expiry = false`; y `SELECT COUNT(*) FROM variant_inventory WHERE quantity < 0;`
  3. Lotes con `quantity > 0` en productos con `tracks_expiry = false`: `SELECT COUNT(*) FROM product_batches b JOIN products p ON p.id = b.product_id WHERE p.tracks_expiry = false AND b.quantity > 0;` (confirma que `stock − lotes` casi nunca difiere del stock).
  4. Productos con más de 200 variantes con stock (para los topes): `SELECT product_id, COUNT(*) FROM variant_inventory GROUP BY 1 ORDER BY 2 DESC LIMIT 5;`
  (Los nombres de columnas exactos se verifican contra `prisma/schema.prisma` antes de pedir la consulta.)
- [x] Preguntas P1 a P4 y D-2: respondidas por Horacio el 2026-11-30 (todas con la opción recomendada); ya están como ✅ en el spec. No queda nada para el punto de control.

Criterio de terminado: el arreglo del mensaje tiene su test; el resultado de las consultas está anotado en este archivo (sección «Lo que cambió al implementar»); Arturo avisado; `bunx tsc --noEmit` sin errores nuevos.

Tests de la etapa:
- `__tests__/features/products/product-expiry-toggle.test.tsx` (con `render-with-intl`): al fallar `updateProductAction` con `errors.productExpiry.productHasUntrackedStock` el toast muestra el texto traducido y el switch vuelve a apagado; con un mensaje vacío cae en `loadError`.
- Mismo archivo o uno al lado para `BatchTabEnableState` (muestra el mensaje real).

Prueba manual:
1. Abrir el detalle de la «Remera» (`lo-de-mauri`), pestaña o toggle de vencimientos, y activar.
2. Ver que el aviso dice por qué se rechaza (stock sin lotes) y no «No se pudieron cargar los lotes».

Estimación: 0,25 días.

### Lo que cambió al implementar (etapa 0)

- Rama de trabajo: `refactor/some-fixes` (decidida por Horacio).
- Arreglo del mensaje (sin commitear, revisado): `product-expiry-toggle.tsx:39-40` y `product-admin-detail-tabs.tsx:31` usan `translateMessageKey(result.message, tGlobal, t('loadError'), result.messageValues)`. El switch vuelve a apagado (`setTracksExpiry(!checked)`, línea 38) antes del toast; con `message` vacío `translateMessageKey` devuelve `loadError`. En `features/products` no queda otro lugar que active vencimientos y muestre siempre `loadError` (la fila de Vencimientos, `expiry-untracked-row.tsx`, está en `features/product-expiry` y es de la etapa 5b). Falta el test de la etapa (lo escribe el tester).
- Verificaciones de código: (a) `map-form-state-to-update-input.ts:96-132` no envía `tracksExpiry` ni `initialBatch` (solo lee `configurations.tracksExpiry` en la línea 115 para decidir `initialStockBranchId`); (b) `prisma/schema.prisma:1974` `batchCode String?` sin `@unique` ni `@@unique` (índices en 2001-2005); (c) `product-expiry.schema.ts:29-32` (`createBatchSchema.expiryDate`) y `:50-53` (`declareUntrackedStockSchema.expiryDate`) son `yup.date()` sin `min`: las fechas pasadas se permiten.
- Consultas de solo lectura (las corrió el coordinador): variantes con stock ilimitado y filas de `variant_inventory` con cantidad ≠ 0: 0; filas con cantidad negativa: 0; combinaciones (variante, sucursal) con lotes > stock en productos con `tracks_expiry = false`: 0; lotes con `quantity > 0` en productos con `tracks_expiry = false`: 0; máximo de filas de `variant_inventory` por producto: 4 (los cinco mayores tienen 4, 3, 3, 3 y 3), así que el tope de 1000 desfases queda muy holgado.
- Pendiente del coordinador: avisar a Arturo (casilla sin marcar).

## Etapa 1: regla pura, esquemas y mensajes de error

Estado: hecha (2026-11-30, 6192c4d76) — QA manual: «b» (remera) aprobada por Horacio con el texto exacto del aviso; «a» no se puede probar a mano (no hay en producción un producto con vencimientos y desfase), queda cubierta por los tests de unidad
Depende de: etapa 0
Objetivo: la validación de lotes iniciales, los esquemas y los mensajes existen y están probados, sin tocar la base ni la interfaz.

Tareas:
- [x] `features/product-expiry/utils/validate-initial-lots.ts` (nuevo) y su export en `utils/index.ts`: `validateInitialLots`, `computeDeclarableAmount`, `computeBlockingCause` (spec 4.0).
- [x] `features/product-expiry/constants/expiry-activation.constants.ts` (nuevo): `EXPIRY_ACTIVATION_MAX_GAPS = 1000` (los desfases son variante × sucursal: 250 variantes × 4 sucursales), `EXPIRY_ACTIVATION_MAX_LOTS = 1000`, 50 lotes por combinación, con comentario que lo dice y cita `IMPORT_MAX_VARIANTS_PER_PRODUCT` (`features/product-import/constants/product-import.constants.ts:30`).
- [x] `features/product-expiry/schemas/product-expiry.schema.ts` y `schemas/index.ts`: `activateExpiryWithLotsSchema`, `getExpiryActivationPreviewSchema`, tipos inferidos (spec 4.1, 4.2). La fecha es un texto con `matches(/^\d{4}-\d{2}-\d{2}$/)`; el día de calendario válido y el «no anterior a hoy» los verifica la función pura con `formatDateInTimeZone` (`features/global/utils/time-zone.ts`). Topes desde las constantes.
- [x] `features/product-expiry/types/product-expiry.types.ts` y `types/index.ts`: `InitialLotInput`, `ExpectedGap`, `BlockingGapCause`, `ExpiryActivationPreview` (con `gaps`, `blockingGaps`, `tooManyGaps`, `canActivateDirect`, `canDeclareLots`), `OpenOrdersSummary`, `ActivateExpiryWithLotsServiceInput`.
- [x] `features/product-expiry/constants/messages.ts`: claves nuevas de error y de éxito (spec 4.2.3) y un mapa `INITIAL_LOT_ERROR_CODE_TO_MESSAGE`.
- [x] `features/product-expiry/utils/build-stock-lot-gap-rows.ts` (nuevo): se extrae de `data/get-products-with-expiry-tracking.data.ts:117-134`, y esa función lo llama (sin cambio de comportamiento).
- [x] `messages/es.json` y `messages/en.json`: `errors.productExpiry.*` nuevas junto a `stockLotGapChanged` (incluida `initialLotsGapNotDeclarable`, que manda a «Ajustar stock»); `success.productExpiry.expiryActivatedWithLots`; **reescribir** `productHasUntrackedStock` (spec 6.4).
- [x] Corregir los comentarios viejos: `features/product-expiry/services/enable-expiry-tracking.service.ts:1-18` y `features/products/data/update-full-product.data.ts:87-91` (sin cambio de lógica).

Criterio de terminado: la función pura y los esquemas pasan sus tests; `get-products-with-expiry-tracking` devuelve lo mismo que antes; los tests existentes `__tests__/features/products/update-full-product-lock-order.test.ts` y `edit-product-form-controlled.test.tsx` siguen pasando; el test nuevo de `enableExpiryTrackingService` pasa.

Tests de la etapa:
- `__tests__/features/product-expiry/utils/validate-initial-lots.test.ts`: suma exacta (ok); suma menor y mayor; un desfase sin lotes; lote en combinación sin desfase; división en varios lotes; hoy mismo vale, ayer no; fecha inválida (`2026-02-30`); cantidad 0 y decimal; combinación con lotes existentes (pide la diferencia); `lots > stock` y stock negativo (`GAP_NOT_DECLARABLE`); sin desfases; `computeBlockingCause` con las cinco causas (stock ≤ 0, lotes > stock, sucursal cerrada, variante archivada, variante con `trackInventory = false`).
- `__tests__/features/product-expiry/schemas/activate-expiry-with-lots.schema.test.ts`: límites, campos obligatorios, fecha con formato inválido rechazada por el esquema, y `EXPIRY_ACTIVATION_MAX_GAPS >= IMPORT_MAX_VARIANTS_PER_PRODUCT * 4`.
- Test del util `build-stock-lot-gap-rows` (producto con una variante: etiqueta nula; con varias: etiqueta por atributos).
- **Nuevo (ojo: ese nombre ya lo usa un test contra la base real en `features/product-expiry/__tests__/`; el de unidad va con otro nombre, p. ej. `enable-expiry-tracking.guard.test.ts`, o se renombra el viejo a `.dbtest.ts`):** `__tests__/features/product-expiry/enable-expiry-tracking.service.test.ts` (unidad, `hasUndeclaredStockData` mockeado con `mockBarrelExports`): rechaza con desfase (`PRODUCT_HAS_UNTRACKED_STOCK`), activa sin desfase, rechaza producto de otra tienda. Es la red del guard que el plan promete mantener.

Prueba manual: ninguna (sin interfaz). Se mira que el mensaje nuevo de `productHasUntrackedStock` aparece en el toast de la etapa 0.

Estimación: 0,6 días.

## Etapa 2a: activación atómica (data y servicio)

Estado: hecha (2026-11-30, e61bca558) — sin interfaz: no hay QA manual
Depende de: etapa 1
Objetivo: el servicio de activación atómica funciona con el orden de locks del proyecto, sin acciones, vista previa ni interfaz todavía.

Tareas:
- [x] `features/product-expiry/data/run-expiry-activation-transaction.data.ts` (nuevo; modelo `features/employees/data/run-employee-lifecycle-transaction.data.ts`): `prisma.$transaction`, `SET LOCAL lock_timeout = '10s'`, `STOCK_TRANSACTION_OPTIONS`, entrega `PrismaTransactionClient`.
- [x] `data/lock-product-for-expiry-activation.data.ts`: `SELECT deleted_at, tracks_expiry FROM products WHERE id AND store_id FOR NO KEY UPDATE`.
- [x] `data/lock-product-variants.data.ts`: variantes del producto `ORDER BY id FOR KEY SHARE`, devuelve `id`, `deleted_at` y `track_inventory`.
- [x] `data/list-product-stock-pairs.data.ts`: pares (variante, sucursal) de `variant_inventory` del producto.
- [x] `data/create-batches.data.ts`: `productBatch.createMany` (sin `variantInventory` ni movimientos), al lado de `create-batch.data.ts`.
- [x] `data/set-product-tracks-expiry.data.ts`: `product.update({ where: { id, storeId }, data: { tracksExpiry: true } })` con `tx`.
- [x] `data/index.ts`: exports.
- [x] `services/activate-expiry-with-lots.service.ts` (nuevo): los diez pasos del spec 4.2, sin importar `prisma`; usa `computeBlockingCause` en el paso 7. Reusa `lockOpenStoreBranchesForStockData`, `lockVariantInventoriesData`, `getStockLotGapsData`, `validateInitialLots`, `BatchStockError`. Va en `services/index.ts`.

Criterio de terminado: con una tx falsa, el servicio toma los locks en el orden del spec y nunca escribe stock; `bunx tsc --noEmit` y eslint limpios; ningún archivo fuera de `*.data.ts` importa `prisma` ni usa `$queryRaw`.

Tests de la etapa:
- `__tests__/features/product-expiry/activate-expiry-with-lots-lock-order.test.ts` (sin base; mismo molde que `stock-lock-order.test.ts` y `create-batch-locks.test.ts`: `mockBarrelExports` de `@/features/core` y tx que registra las llamadas): orden sucursales → producto → variantes → filas de stock → lotes; no hay `variantInventory.update` ni `inventoryMovement.create`; rechazos: producto ya controla, borrado, de otra tienda, sucursal cerrada, variante archivada, variante sin control de stock con fila sobrante, `STOCK_LOT_GAP_CHANGED` por diferencia con `expectedGaps`, autoverificación que falla revierte.
- **Escribir sin correr:** `__tests__/features/product-expiry/expiry-activation.dbtest.ts` (éxito: lotes creados, stock idéntico, cero movimientos, `tracksExpiry = true`, sin desfases; rollback total si un lote falla; venta concurrente que cambia el stock → `STOCK_LOT_GAP_CHANGED`, con un comentario que deja escrito que **no** prueba la venta que ya leyó `tracksExpiry = false` (limitación conocida, spec 4.2); doble envío simultáneo → uno gana y el otro `PRODUCT_ALREADY_TRACKING_EXPIRY` sin duplicar; sucursal cerrada; variante archivada; producto borrado; tienda ajena; división en varios lotes). Molde: `batch-approval-sale-locks.dbtest.ts`.

Prueba manual: ninguna (sin interfaz). Horacio puede pedir correr los `dbtest` más adelante.

Estimación: 0,75 días.

## Etapa 2b: vista previa y resumen de pedidos

Estado: hecha (2026-12-01, b2585dddf) — sin interfaz: no hay QA manual; 33 tests de unidad pasan; dbtest escrito, no ejecutado (la base de desarrollo es la de producción)
Depende de: etapa 2a
Objetivo: la vista previa de solo lectura devuelve desfases declarables, desfases bloqueantes, resumen de pedidos y permisos de uso.

Tareas:
- [x] `features/product-expiry/data/get-open-orders-summary.data.ts` (`getOpenOrdersSummaryData`; **este nombre en todo el plan**): **dos consultas** (pedidos y reservas), sin `tx`. Pedidos `OPEN` con ítems de las variantes del producto: `COUNT(DISTINCT)` y hasta 5 con `sale_number` y `payment_status`, sin datos de cliente ni importes. Reservas: `SUM(quantity)` con `LIVE_RESERVATION_SQL`. **`COUNT`/`SUM` pasados por `Number()`** (`bigint`). Sin índice nuevo (spec 4.1). Export en `data/index.ts`.
- [x] `services/get-expiry-activation-preview.service.ts` (nuevo): producto de la tienda, no borrado, `alreadyTracking`; desfases con etiqueta (`buildStockLotGapRows`) separados en `gaps` y `blockingGaps` con su causa (`computeBlockingCause`; lee `deleted_at`/`track_inventory` de variantes y estado de sucursales); `tooManyGaps` si se pasa de `EXPIRY_ACTIVATION_MAX_GAPS`; resumen de pedidos solo si `includeOrders` (= `canDeclareLots`) y hay `gaps`; `today`. Va en `services/index.ts`.

Criterio de terminado: la vista previa separa `gaps` de `blockingGaps` con sus causas; el resumen no trae datos de cliente ni `bigint`; tipos y eslint limpios; ningún archivo fuera de `*.data.ts` importa `prisma` ni usa `$queryRaw`.

Tests de la etapa:
- `__tests__/features/product-expiry/get-expiry-activation-preview.service.test.ts`: sin permiso de stock no hay resumen; sin desfases; ya controla; `gaps` y `blockingGaps` separados con su causa (stock ≤ 0, lotes > stock, sucursal cerrada, variante archivada, **variante con `trackInventory = false` y fila de stock sobrante**); `tooManyGaps`; el resumen devuelve números (no `bigint`).
- **Escribir sin correr:** `__tests__/features/product-expiry/expiry-activation-open-orders.dbtest.ts` (cuenta `OPEN` y no `QUOTE`, cualquier estado de pago, pedido con dos ítems cuenta una vez, máximo 5, reserva viva vs vencida, el resultado no trae datos de cliente).

Prueba manual: ninguna (sin interfaz).

Estimación: 0,6 días.

## Etapa 3: acciones de servidor

Estado: hecha (2026-12-01, 3238d3dd3) — sin interfaz: no hay QA manual; 24 tests de unidad pasan
Depende de: etapa 2b
Objetivo: las dos acciones están publicadas con permisos, efectos y mensajes, listas para que la interfaz las llame.

Tareas:
- [x] `features/product-expiry/actions/get-expiry-activation-preview.action.ts`: `actionWrapper`, `requireAuth`; **una** llamada a `requireStoreAccessForActionBySubdomain(subdomain, userId)` sin permiso, que devuelve `isOwner` y `permissions`; calcula `canActivateDirect = isOwner || permissions.can_update_products` y `canDeclareLots = isOwner || permissions.can_manage_stock`; si ninguna, lanza `STORE_ERROR_MESSAGES.NO_PERMISSION` (sin `try/catch`); llama al servicio (spec 4.1).
- [x] `features/product-expiry/actions/activate-expiry-with-lots.action.ts`: `actionWrapper`, dos llamadas de permiso (`can_update_products` **y** `can_manage_stock`), `isStoreOwnerPendingDeletionData`, validación Yup con `stripUnknown`, servicio, `fireLog` (`PRODUCT_UPDATED`, `toFieldsChangedDetail(['tracksExpiry'])`), `revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout')`, `revalidateStorefront({ storeId })`, `formatSuccess` (spec 4.2.2). Molde: `declare-untracked-stock.action.ts` y `update-product.action.ts`.
- [x] `actions/index.ts`: exports.

Criterio de terminado: la activación rechaza cuando falta cualquiera de los dos permisos; la vista previa responde con uno solo; un `BatchStockError` llega con `messageValues`; tipos y eslint limpios.

Tests de la etapa:
- `__tests__/features/product-expiry/activate-expiry-with-lots.action.test.ts` (servicios mockeados con `mockBarrelExports`): solo `can_update_products` → `NO_PERMISSION`; solo `can_manage_stock` → `NO_PERMISSION`; dueño con eliminación pendiente; entrada inválida (fecha pasada, formato de fecha); se llama a `revalidatePath`, `revalidateStorefront` y `fireLog` solo en éxito.
- `__tests__/features/product-expiry/get-expiry-activation-preview.action.test.ts`: **solo `can_update_products`** → ok, `canActivateDirect` verdadero y `canDeclareLots` falso, sin resumen; **solo `can_manage_stock`** → ok, `canDeclareLots` verdadero y `canActivateDirect` falso; ninguno → `NO_PERMISSION`; un error que no es de permiso (tienda inexistente) se relanza tal cual.

Prueba manual: ninguna (sin interfaz).

Estimación: 0,5 días.

## Etapa 4: asistente de lotes iniciales

Estado: hecha (2026-12-01, aaab412aa) — sin entrada en ninguna pantalla: la prueba manual llega con la 5a; 203 tests de unidad pasan
Depende de: etapa 3
Objetivo: el asistente se puede abrir con una vista previa y confirmar la activación, probado como componente (todavía sin enchufar a las pantallas).

Tareas:
- [x] `features/product-expiry/components/expiry-activation-wizard.tsx` (nuevo): `Dialog responsive="drawer-mobile"`, dos pasos, `DialogBody`, pie con `ActionButton`/`StepNavigation`, `ConfirmDialog` para descartar con datos (spec 6.1). **Modo aviso:** si hay `blockingGaps` o `tooManyGaps`, no abre ni el paso de pedidos ni las tarjetas; solo el aviso y «Cerrar».
- [x] `features/product-expiry/components/expiry-activation-blocked-step.tsx` (nuevo): un `BaseSurface variant="warning"` por cada `blockingGap` (variante, sucursal, causa) con el mensaje de «Ajustar stock» (nunca «Igualar a los lotes»); aviso de `tooManyGaps`.
- [x] `features/product-expiry/components/expiry-activation-orders-step.tsx` (nuevo): `BaseSurface variant="warning"`, `Text`, filas con `StatusBadge` + `ORDER_PAYMENT_STATUS_TONE` (importado de `features/sales/constants/order-status-tone.constants.ts`, sin modificarlo), **los cinco puntos** (el quinto sobre pedidos ya cobrados), botones «Cancelar» / «Entendido, continuar».
- [x] `features/product-expiry/components/expiry-activation-gap-card.tsx` (nuevo): `BaseCard`, contador «asignadas X de Y», filas de lote con `NumberField showStepper`, `InputField type="date"` con `min={today}` y código automático, «Dividir» y «Quitar».
- [x] `features/product-expiry/hooks/use-expiry-activation-form.ts` (nuevo): estado de las tarjetas (estado controlado, **sin `useForm`**: ver spec «Lo que cambió al implementar», etapa 4), «misma fecha para todas», recarga conservando fechas ante `STOCK_LOT_GAP_CHANGED`, validación con `validateInitialLots` (la misma que el servidor).
- [x] `features/product-expiry/utils/auto-batch-code.ts` (nuevo): `LOT-AAAA-MM-DD`, extraído de `declare-untracked-stock-dialog.tsx:32-65` y usado también por ese diálogo (sin cambio de comportamiento).
- [x] `components/index.ts`, `hooks/index.ts`.
- [x] `messages/es.json` y `messages/en.json`: `store.productExpiry.activation.*` **todas menos `noPermission`** (esa se crea solo en la etapa 5a; no crearla acá) (spec 6.4, incluidos `ordersPoint5`, `blockedTitle`, `blockedCause.*`, `tooManyGaps`, `close`). Reusar las claves existentes de estado de pago de `sales` si las hay; si no, agregar las del aviso.

Criterio de terminado: el asistente confirma solo con todas las tarjetas sumando exacto y fechas ≥ hoy; el paso de aviso aparece solo con pedidos abiertos; con desfases bloqueantes solo muestra los avisos; cerrar con datos pide confirmación; los errores muestran el mensaje real; no hay `<button>`, `<input>` ni `<p>` nativos ni colores a mano.

Tests de la etapa:
- `__tests__/features/product-expiry/expiry-activation-wizard.test.tsx` (`render-with-intl`, acciones mockeadas): con pedidos → paso de aviso primero y «Entendido, continuar» muestra las tarjetas; sin pedidos → directo a las tarjetas; número y estado de los pedidos, sin nombres ni importes; quinto punto del aviso; contador; dividir y quitar; confirmar deshabilitado hasta que todo sume; fecha pasada deshabilitada; «misma fecha para todas»; descartar con y sin datos; `STOCK_LOT_GAP_CHANGED` recarga, conserva fechas y muestra el aviso; toast con el mensaje real.
- En el mismo archivo, **desfases bloqueantes**: un aviso por cada `blockingGap` con su causa, sin tarjetas ni paso de pedidos, el mensaje dice «ajustar el stock» y **no** dice «igualar a los lotes»; caso variante con `trackInventory = false` y fila de stock sobrante; caso `tooManyGaps`.
- Test del util `auto-batch-code`.
- El test existente del diálogo «Cargar como lote» sigue pasando.

Prueba manual: queda para la etapa 5a (el asistente se enchufa ahí).

Estimación: 1,6 días.

## Etapa 5a: hook común y toggle del detalle

Estado: hecha (2026-12-01, b4df69def) — prueba manual en localhost OK. Antes: lista para QA manual (tests vuelta 2: 4 casos nuevos de los catch al apagar y al guardar días de alerta, 39 en el archivo del toggle, tsc y eslint limpios, sin dbtests; ver reviews/stage-5a-tests-2.md). Antes: lista para QA manual (revisión de código 2: listo; tests vuelta 1: 145 tests de unidad pasan, tsc y eslint limpios, sin dbtests; ver reviews/stage-5a-tests-1.md). Cuidado: la prueba manual activa vencimientos DE VERDAD en la base de desarrollo, que es la de producción
Depende de: etapa 4
Objetivo: desde el toggle del detalle del producto se puede activar un producto con stock cargando sus lotes (primer punto de entrada, parte del mínimo para la beta).

Tareas:
- [x] `features/product-expiry/hooks/use-expiry-activation.ts` (nuevo, spec 6.2; recibe `directPermission`) y `hooks/index.ts`. **Mirar `tooManyGaps` ANTES del caso «sin `gaps` ni `blockingGaps` → activar directo»** (con `tooManyGaps` ambas listas vienen vacías; si no, se activaría directo y fallaría). Test: `tooManyGaps` → modo aviso, nunca activación directa.
- [x] **El éxito de la activación con lotes lo hace el asistente** (toast, cerrar, `router.refresh()`, luego `onActivated?.()`): el hook **no** repite toast ni refresh en ese camino; su `onActivated` solo enciende el switch. Pide una vista previa nueva en cada `start()` y monta el asistente con un `key` que cambia en cada apertura (el asistente guarda el estado de la vez anterior hasta que se abre de nuevo). Si el asistente cierra sin `onActivated` (cancelar, descartar, el stock cambió y ya no hay desfases), el switch vuelve a apagado. Spec 6.2.
- [x] `features/products/components/admin-detail/product-expiry-toggle.tsx`: usa el hook con `directPermission = 'can_update_products'`; recibe `subdomain`; el switch se queda apagado hasta que se confirma.
- [x] (`product-admin-detail-content.tsx` no hizo falta: ya pasaba `subdomain` a la tarjeta) `features/products/components/admin-detail/product-admin-detail-content.tsx:86`, `product-details-card.tsx:208` y `features/products/types/components.ts:291,298,618`: pasan `subdomain`.
- [x] `messages/es.json` y `messages/en.json`: `store.productExpiry.activation.noPermission` (**la única clave** de «falta permiso de stock»).

Criterio de terminado: el toggle usa el hook; activar un producto sin desfase funciona como hoy; con desfase abre el asistente; con `blockingGaps` abre el modo aviso; sin los dos permisos, mensaje de permiso; sin errores nuevos de `bunx tsc --noEmit`.

Tests de la etapa:
- `__tests__/features/product-expiry/use-expiry-activation.test.tsx`: sin desfase → activación directa; con desfase → abre el asistente; `blockingGaps` → asistente en modo aviso; `alreadyTracking` → refresca; sin permiso de stock → mensaje; la activación directa que falla con `PRODUCT_HAS_UNTRACKED_STOCK` vuelve a pedir la vista previa; **solo `can_update_products` en el toggle, sin desfase: activa**; **solo `can_manage_stock` con `directPermission = 'can_manage_stock'` (fila), sin desfase: activa**.
- Toggle del detalle (con y sin desfase; el switch vuelve a apagado si se cancela).

Prueba manual (Horacio), con la «Remera» de `lo-de-mauri` (2 variantes, stock 5 y 10 en Sucursal Principal):
1. En el detalle del producto, encender «Controlar vencimiento». Debe abrirse el asistente con dos tarjetas (5 y 10).
2. Probar «Confirmar» con lotes incompletos: debe estar deshabilitado. Probar una fecha de ayer: no se acepta.
3. En una tarjeta, dividir el stock en dos lotes con fechas distintas; completar todo y confirmar.
4. Ver que el producto quedó controlando vencimientos, los lotes aparecen en la pestaña «Lotes y Vencimientos», y el stock total sigue en 5 y 10.
5. Con un pedido abierto del producto (crear uno desde el POS), abrir el asistente: aparece primero el aviso con el número y el estado del pedido, sin datos del cliente, con los cinco puntos. «Cancelar» no cambia nada.
6. Con dos pestañas abiertas: confirmar en una y en la otra repetir; la segunda muestra que ya controla.
7. Con un empleado que tenga solo uno de los dos permisos y un producto con stock: el asistente no se abre y se explica el permiso.

Estimación: 0,6 días.

## Etapa 5b: pestaña Lotes, fila de Vencimientos y aviso del formulario

Estado: hecha (2026-12-01, 70d2d774c) — prueba manual OK. Antes: lista para QA manual (revisión de código 1: listo; tests vuelta 1: 55 tests de las 4 suites pasan, tsc limpio, sin dbtests; ver reviews/stage-5b-code-review-1.md y stage-5b-tests-1.md)
Depende de: etapa 5a
Objetivo: los otros dos puntos de entrada usan el hook y el formulario de edición avisa que el switch no activa nada.

Antes de empezar: recordar a Arturo (toca `options-variants-step.tsx`, ver sección 11 del spec).

Tareas:
- [x] `features/products/components/admin-detail/product-admin-detail-tabs.tsx` (`BatchTabEnableState`): usa el hook con `directPermission = 'can_update_products'`; `ProductAdminDetailTabs` recibe y pasa `subdomain`.
- [x] `features/product-expiry/components/expiry-untracked-row.tsx`: usa el hook con `directPermission = 'can_manage_stock'` (**la fila no pierde el acceso de quien solo tiene `can_manage_stock`**); el error con `translateMessageKey` y `messageValues`.
- [x] `features/products/components/create-form/steps/options-variants-step.tsx` (cerca de `:2179-2204`): **decidido por Horacio, 2026-11-30 (D1 opción b, P3)**: aviso con enlace al detalle (spec 6.3) cuando `isEditing`, el producto no controla hoy y el switch está encendido; ocultar «Lote inicial» y, si hace falta, «Agregar lote» (`features/products/components/edit-form/edit-product-form-content.tsx:107`) en modo edición mientras el producto no controla. `basicInfo` se lee con el mismo `useFormContext` que el paso ya usa para `configurations`: **sin prop nueva, sin `hasStockWithoutLots` ni cableado.**
- [x] `messages/es.json` y `messages/en.json`: `products.create.steps.optionsVariants.expiryActivateFromDetail` (más `expiryActivateFromDetailLink` para el texto del enlace).
- [ ] (lo hace el tester; el implementador no escribe tests) Actualizar `__tests__/features/product-expiry/expiry-list.test.tsx:432-470` para el nuevo flujo de la fila.

*Variante A pura de D1: descartada por Horacio el 2026-11-30 (habría sumado `hasStockWithoutLots` y cableado por unos 7 archivos).*

Criterio de terminado: la pestaña y la fila usan el hook; activar sin desfase funciona como hoy (también en la fila con solo `can_manage_stock`); con desfase abren el asistente; el formulario de edición muestra el aviso y no guarda `tracksExpiry`; sin errores nuevos de `bunx tsc --noEmit`.

Tests de la etapa:
- `BatchTabEnableState` y `ExpiryUntrackedRow` (con y sin desfase; la fila con `directPermission = 'can_manage_stock'`).
- Aviso del formulario de edición: se ve con `isEditing` + no controla hoy + switch encendido; no se ve si ya controla ni al crear; «Lote inicial» oculto en edición mientras no controla.
- Siguen pasando: `expiry-list.test.tsx`, `__tests__/features/products/edit-product-form-controlled.test.tsx` y `update-full-product-lock-order.test.ts`.

Prueba manual (Horacio):
1. Con otro producto con stock, activar desde el botón «Habilitar seguimiento» de la pestaña y desde la fila «Activar» de Vencimientos (ambos con desfase: abre el asistente; sin desfase: activa directo).
2. Con un empleado que tenga **solo** `can_manage_stock`, en la fila «Activar» de un producto sin stock sin lote: activa como hoy.
3. En «Editar producto» de un producto sin control: encender el switch; aparece el aviso con enlace al detalle, «Lote inicial» no se ve; guardar no activa nada.
4. Un producto con una variante de «stock ilimitado» que tenga unidades registradas (si existe): el asistente muestra el aviso de ajustar stock, sin tarjetas.

Estimación: 0,7 días.

## Etapa 6: documentación y cierre

Estado: hecha (2026-12-01, commit docs de la etapa 6) (solo documentación; sin cambios de lógica ni tests corridos). Hecho: notas en A10 y M9, `docs/inventory-batches-expiry.md`, `docs/product-edit-variants.md`, `navi-guide.md:137`. Sin fila en `refactor-log.md`: el asistente se arma con globales existentes, no agrega pieza reusable. Comentarios de código: los de `enable-expiry-tracking.service.ts`, `has-undeclared-stock.data.ts` y `update-full-product.data.ts` ya estaban al día; el `Grep` por `absolute`/`resync`/`zerear` solo encuentra dos comentarios de tests viejos de `features/product-expiry/__tests__/` que cuentan su propia historia
Depende de: etapa 5b
Objetivo: la documentación dice lo que hace el código y la suite completa pasa.

Tareas:
- [ ] `agent-os/audits/sales-full-audit-2026-10-28.md`: notas en A10 y M9 (el bloqueo ya no es el único camino: se puede activar cargando lotes iniciales). Anotar ahí la limitación de `tracksExpiry` (spec 4.2) y el reembolso de pedidos ya cobrados como ítems aparte.
- [ ] `agent-os/refactor-log.md`: una fila en el historial (sección 3) y, si se agregó una pieza de UI reusable, en la sección 2.
- [ ] `docs/inventory-batches-expiry.md` (hallazgo 6) y `docs/product-edit-variants.md`: nota al lado del guard. `agent-os/audits/navi-guide.md:137`: el mensaje ya no pide «zerear».
- [ ] Revisar que no quedan comentarios que digan «reescritura absoluta del stock» (`Grep` por `absolute`, `resync`, `zero it out` en `features/product-expiry` y `features/products`).
- [ ] Registrar en este archivo «Lo que cambió al implementar».

Criterio de terminado: `bun run test` (con los filtros auditados) y `bunx tsc --noEmit`, `bun lint` sin errores nuevos; la documentación referenciada existe.

Tests de la etapa: corrida completa de unitarios de `product-expiry` y `products` (por archivo, sin integration). Los `*.dbtest.ts` quedan escritos y sin correr.

Prueba manual: ninguna adicional.

Estimación: 0,25 días.

## Estimación total

| Etapa | Días |
|---|---|
| 0 Avisos, verificaciones y arreglo de mensajes | 0,25 |
| 1 Regla pura, esquemas y mensajes | 0,6 |
| 2a Activación atómica (data y servicio) | 0,75 |
| 2b Vista previa y resumen de pedidos | 0,6 |
| 3 Acciones | 0,5 |
| 4 Asistente | 1,6 |
| 5a Hook y toggle del detalle | 0,6 |
| 5b Pestaña, fila de Vencimientos y aviso del formulario | 0,7 |
| 6 Documentación y cierre | 0,25 |
| **Total** | **5,85** |

Supuestos: unos 4 días productivos por semana (como la hoja de ruta); un día incluye implementación, revisión de código y tests de la etapa; los `dbtest` solo se escriben; no hay sorpresas con el orden de locks ni con `options-variants-step.tsx`; Arturo responde rápido por los archivos de su zona; las decisiones P1 a P4 y D-2 ya están tomadas por Horacio (2026-11-30, todas con la opción recomendada). Mínimo para la beta: etapas 0, 1, 2a, 2b, 3, 4 y 5a (≈ 4,9 días); el resto (5b y 6) puede ir después, antes del lanzamiento público.
