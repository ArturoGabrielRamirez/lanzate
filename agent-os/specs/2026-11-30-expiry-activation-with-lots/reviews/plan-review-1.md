# Revisión del plan, vuelta 1

Carpeta: `agent-os/specs/2026-11-30-expiry-activation-with-lots/`. Revisado: `planning/requirements.md`, `spec.md`, `tasks.md`, contra el código de la rama `refactor/some-fixes`.

## 1. Resultado

**BLOQUEADO** (no hay bloqueantes de requisitos, pero hay 5 hallazgos `importante` sin resolver; ver la regla de la conclusión). El diseño de locks, la capa `data`/servicio y la cobertura de requisitos están bien. Lo que falta es corregir 5 cosas puntuales antes de implementar.

## 2. Cobertura de requisitos

| Requisito (requirements.md) | Spec | Etapa | Estado |
|---|---|---|---|
| ✅ Activación atómica (lotes + `tracksExpiry` en una transacción) | 4.2 pasos 8-9, D-5 | 2 | OK |
| ✅ Obligatorio: suma exacta, stock no cambia | 4.0, 4.2 (`createMany`, sin `variantInventory`) | 1, 2 | OK (ver hallazgo 11 por `stock − lotes existentes`) |
| ✅ Se puede dividir en varios lotes | 4.0 regla 2, 6.1 | 1, 4 | OK |
| ✅ Permisos: `can_update_products` y `can_manage_stock` juntos + dueño con eliminación pendiente | 4.2 (acción), 7 | 3 | OK en la acción de activar. **Rompe un camino existente en la vista previa: hallazgo 1** |
| ✅ Fechas pasadas bloqueadas (día de Argentina, como `isBatchExpired`) | 4.0 regla 5, 4.1 `today`, 6.1 `min` | 1, 4 | OK. Verificado: `isBatchExpired` (`plan-batch-movements.ts:62`) compara texto UTC del `expiryDate` con `formatDateInTimeZone`; el plan guarda `T00:00:00.000Z`, coherente |
| ✅ Aviso de pedidos antes de las tarjetas (solo `OPEN`, no `QUOTE`, cualquier pago) | 4.1, 6.1 paso 1 | 2, 4 | OK. Aviso con número y estado, sin clientes ni importes. Hallazgo 3 sobre pedidos ya pagados |
| ✅ Hasta 5 pedidos, reservas vivas con el mismo criterio de la venta | 4.1 (`LIVE_RESERVATION_SQL`) | 2 | OK |
| ✅ Texto del aviso (4 puntos) | 6.4 `ordersPoint1..4` | 4 | OK, pero el punto «al cobrarse descontarán de los lotes» no vale para pedidos pagados (hallazgo 3) |
| ✅ Botones «Cancelar» / «Entendido, continuar»; aceptación solo de pantalla | 6.1 | 4 | OK |
| ✅ Sin desfase, sin asistente (activación directa, sin aviso) | 6.2 `start()` | 5 | OK |
| ✅ Tres puntos de entrada | 6.2, sección 5 | 5 | OK. **Fila de Vencimientos pierde acceso a quien solo tiene `can_manage_stock` (hallazgo 1)** |
| ✅ Formulario de edición, opción A: aviso con enlace, el switch no se guarda | 6.3 | 5 | OK. Hallazgo 8 (el switch no guarda nada, haya o no stock sin lote) |
| ✅ El guard del servidor se mantiene; solo cambia el texto y los comentarios | sección 5 | 1 | OK. Verificado `update-full-product.data.ts:98-102`, `enable-expiry-tracking.service.ts:38` |
| ✅ `STOCK_LOT_GAP_CHANGED` si el stock cambió; el asistente recarga y conserva fechas | 4.2.1, 6.1 | 2, 4 | OK |
| ✅ Autoverificación en la misma transacción | 4.2 paso 10 | 2 | OK (puede fallar solo con carreras reales, ver sección 4) |
| ✅ Tests (puro, esquema, asistente, dbtests escritos y no corridos) | 9 | 1-5 | OK, con el hallazgo 5 sobre tests que no existen |
| ✅ Pipeline | tasks.md | todas | OK |
| 4.1 función pura | 4.0 | 1 | OK |
| 4.2 vista previa de solo lectura | 4.1 | 2 | OK |
| 4.3 servicio atómico con locks en el orden estándar | 4.2 | 2 | OK |
| 4.4 acción con `actionWrapper`, `revalidatePath`, `revalidateStorefront`, `fireLog` | 4.2.2 | 3 | OK |
| 4.5 asistente con globales | 6.1 | 4 | OK (componentes verificados: `BaseSurface`, `StepNavigation`, `ActionButton`, `ConfirmDialog`, `NumberField`, `StatusBadge`, `BaseCard`, `Dialog responsive="drawer-mobile"`, `DialogBody`) |
| 4.6 hook común | 6.2 | 5 | OK |
| 4.7 aviso del formulario de edición | 6.3 | 5 | OK |
| 4.8 textos es/en | 6.4 | 1, 4, 5 | OK |
| 4.9 sin migraciones ni cambios de Prisma | 3 | todas | OK, el plan no toca el esquema |
| 4.10 documentación | sección 5 | 6 | OK |

No hay requisito sin cubrir. No hay contradicción con una decisión del usuario (la lectura de D-2 es consistente, ver hallazgo 11).

## 3. Verificación del código (grep real)

Existen y con la firma que el plan supone: `lockOpenStoreBranchesForStockData(tx, storeId)` (`lock-branches-for-stock.data.ts:90`, devuelve solo las abiertas bajo `FOR KEY SHARE ... ORDER BY id`), `lockVariantInventoriesData(tx, pairs)` (`lock-variant-inventories.data.ts:23`, `ORDER BY variant_id, branch_id FOR UPDATE`), `getStockLotGapsData(scope, tx)`, `createBatchData`, `lockBatchStockRowData`, `BatchStockError`, `describeGapTarget`, `getVariantDisplayLabel`, `StockLotGapRow`, `toFieldsChangedDetail`, `revalidateStorefront`, `isStoreOwnerPendingDeletionData`, `LIVE_RESERVATION_SQL`, `ORDER_PAYMENT_STATUS_TONE`, `STOCK_TRANSACTION_OPTIONS` (`{ timeout: 20000, maxWait: 5000 }`), `runEmployeeLifecycleTransactionData` (hace `SET LOCAL lock_timeout = '10s'` y usa `STOCK_TRANSACTION_OPTIONS`: el molde es exacto), las claves `STOCK_LOT_GAP_CHANGED`, `BATCH_BRANCH_CLOSED`, `BATCH_TARGET_DELETED`, `OWNER_PENDING_DELETION`. Las líneas citadas de mensajes (`es.json:1114`, `en.json:1092`, `es.json:1126`, `4123`, `4335`) y de código coinciden (con 1-2 líneas de diferencia en `get-products-with-expiry-tracking.data.ts`: el bloque `stockGaps` es 119-134).

Los nombres nuevos (`lockProductVariantsData`, `listProductStockPairsData`, `createBatchesData`, `setProductTracksExpiryData`, `lockProductForExpiryActivationData`, `buildStockLotGapRows`, `validateInitialLots`, etc.) no existen todavía: correcto, no hay colisión.

No existen los tests que el spec dice que «tienen que seguir pasando»: `enable-expiry-tracking.service.test.ts`, `product-expiry-tab.test.ts` (hallazgo 5). Tampoco hay tests hoy del toggle ni de `BatchTabEnableState`.

### Los tres caminos que escriben `tracksExpiry = true`

Grep sobre `features/`: solo `updateFullProductData` (`:139`), `enableExpiryTrackingService` (`:44`), `createFullProductData` (`:83`) y, nuevo, el servicio del plan. `update-product-from-ai.data.ts` solo lo lee. No hay camino sin listar. El plan no escribe pagos, reembolsos ni órdenes.

### Orden de locks (punto 1 del pedido)

Estándar real (comentario de `lock-branches-for-stock.data.ts:8-15`): sucursal `FOR KEY SHARE` → producto → variante(s) → filas de stock `FOR UPDATE` en orden `(variant_id, branch_id)` → lotes.

| Camino | Orden real | Compatible con el plan |
|---|---|---|
| `createBatchService` | sucursal KS → producto **KEY SHARE** (`:91`) → variante KS → stock FU → lote | Sí. El producto en KEY SHARE no choca con nuestro `NO KEY UPDATE`; la serialización real contra una alta de lote ocurre en la fila de stock |
| `declareUntrackedStockService` (`lockBatchStockRowData`) | sucursal KS → variante KS → stock FU | Sí |
| `updateFullProductData` | sucursales KS (solo si hay `variants` o `trackInventory=false`) → producto **NO KEY UPDATE** (`:80`) → variantes → stock | Mismo modo y lugar que el plan |
| Archivar variante | sucursales → variante FU → stock | Sí: nosotros tomamos variante KS antes del stock, sin ciclo |
| Borrar producto (`archive-or-delete-product.data.ts:77-84`) | producto FU → variantes FU → stock | Sí: conflicto con nuestro NKU en el producto, mismo orden |
| Transferencias / cierre de sucursal | sucursal FU → stock | Esperan a nuestro KS y nosotros a ellos, sin ciclo (el KS va primero) |
| `deductOrderStockData` / `restockOrderInventoryData` | sucursales KS → (restock: variantes KS) → stock FU | Sí |
| Venta: FK de `order_items.product_id` | producto KEY SHARE | No choca con NKU (D-4 acertado). No hay `product.update` en `features/sales` |
| FK del insert de lotes (store KS) vs «Cambiar sucursal principal» (store FU → branch NKU) | | Sin ciclo: ese camino no espera a nada que tengamos |

Conclusión: **el orden del plan es el correcto y no hay ciclo**. El runner (`SET LOCAL lock_timeout = '10s'` + `STOCK_TRANSACTION_OPTIONS`, 20 s de transacción) es coherente: el `lock_timeout` corta antes que el `timeout`. Tamaño: máximo 500 lotes × ~9 columnas ≈ 4500 parámetros, lejos del límite de Postgres. Lo que el plan **no cubre** es una carrera distinta, que no es de orden de locks (hallazgo 2).

### Lotes iniciales y consistencia con los desfases (punto 2 del pedido)

- `getStockLotGapsData` filtra stock `quantity <> 0` y lotes `quantity > 0` con `variantId` no nulo. `hasUndeclaredStockData` es `gaps.length > 0` sobre la misma función. El plan usa esa misma función para el recálculo bajo lock, el `expectedGaps` y la autoverificación: **una sola fuente, consistente**.
- Lotes existentes con cantidad 0 no cuentan en la suma: el plan los trata igual (`stock − lotes>0`). Lotes con `holdStatus` y cantidad > 0 sí suman: igual en ambos. Lotes con `variantId` nulo se ignoran en ambos. Un lote `> 0` en una combinación con stock 0 o sin fila genera un desfase con `stock <= 0`: el plan lo marca `GAP_NOT_DECLARABLE` y bloquea toda la activación, igual que el guard de hoy.
- La autoverificación (`getStockLotGapsData(..., tx)` → `[]`) **no puede fallar por casos legítimos**: ve sus propios lotes, y cualquier combinación que el paso 7 deje pasar queda en `stock == lotes`. Solo falla si apareció una fila de stock nueva entre el paso 4 y el 5 (cubierto) o por la carrera del hallazgo 2 (que no la detecta, pasa después del commit).
- Fallo posible que sí queda sin resolver en la interfaz: un desfase en el otro sentido en **otra** variante bloquea todo (hallazgo 4).

### Regla «Prisma solo en `*.data.ts`» (punto 3 del pedido)

Cumple. Servicios y acciones no importan `prisma` ni usan `$queryRaw`; la transacción se abre en `run-expiry-activation-transaction.data.ts` (molde correcto) y el servicio solo recibe `tx` tipado con `PrismaTransactionClient` de `@/features/global/types` (alias de `Parameters<typeof prisma.$transaction>[0]`, equivalente al `Prisma.TransactionClient` del molde). Dos observaciones menores en el hallazgo 9.

## 4. Hallazgos

### 1. `importante`: la vista previa exige `can_update_products` y rompe la fila «Activar» de Vencimientos para quien solo tiene `can_manage_stock`
- `spec.md` 4.1 («Permisos: `can_update_products`») y 7, contra `features/product-expiry/actions/handle-enable-expiry-tracking.action.ts:18` (hoy exige **solo** `can_manage_stock`).
- Hoy un empleado con `can_manage_stock` y sin `can_update_products` activa vencimientos desde la fila de Vencimientos. Con el plan, el hook llama primero a la vista previa y esa falla con `NO_PERMISSION`: ese empleado **pierde la activación directa**, incluso en productos sin desfase. El spec 7 dice «Activar sin desfase: igual que hoy», y no es cierto para este punto de entrada.
- Propone: la vista previa pide *cualquiera* de los dos permisos y devuelve `canActivateDirect` (`can_update_products`) y `canDeclareLots` (`can_manage_stock`). Cada punto de entrada pasa a `useExpiryActivation` el permiso que su activación directa necesita (toggle y pestaña: `can_update_products`; fila: `can_manage_stock`). Sumar este caso a los tests de la etapa 3 y 5 (empleado solo con `can_manage_stock` en la fila, sin desfase: activa).

### 2. `importante`: la venta (y otros escritores de stock) deciden `tracksExpiry` **antes** de tomar los locks, así que la activación no les cierra el paso
- `spec.md` 4.2 «Cómo se evita cada carrera» (primer punto: «Venta, ajuste o transferencia de stock a la vez ... nadie cambia esas filas»), contra:
  - `features/sales/data/deduct-order-stock.data.ts:95-98` (lee `product.tracksExpiry` sin lock) y `:130-131` (recién después toma sucursales y filas de stock);
  - `features/sales/data/restock-order-inventory.data.ts:118-121` y `:180` (idem);
  - `features/products/services/adjust-inventory.service.ts:33`, `transfer-inventory.service.ts:97` y `update-inventory.service.ts:59` (leen `tracksExpiry` antes de abrir su transacción).
- Secuencia: una venta lee `tracksExpiry = false`, queda esperando la fila de stock que tiene la activación, la activación commitea (lotes creados, `tracksExpiry = true`), la venta sigue con su lectura vieja y **descuenta solo stock, no lotes**. Resultado: stock < lotes (el desfase inverso), con lotes que ya no existen físicamente que después se pueden vender. Lo mismo vale para «Ajustar stock» y transferencias. La autoverificación no lo ve porque ocurre después del commit.
- No es un hueco nuevo (el toggle de hoy por `updateFullProductData` tiene la misma ventana), pero el plan afirma que la carrera está cubierta y la activación con lotes la vuelve más visible. La ventana es de milisegundos, solo con una operación de stock en vuelo sobre ese producto.
- Propone (elegir, ver pregunta 1): (a) documentar la ventana como limitación conocida en el spec 8, con su detección (`getStockLotGapsData` la muestra en Vencimientos) y sin tocar ventas; o (b) leer `tracksExpiry` de nuevo **después** de `lockVariantInventoriesData` en `deductOrderStockData` y `restockOrderInventoryData` (cambio chico, pero en `features/sales`, zona de Horacio: habría que sumarlo a la sección 11 y a una etapa). El `dbtest` «venta concurrente» debería probar el caso real (venta que ya leyó el producto) o dejar escrito que no lo prueba.

### 3. `importante`: el aviso y la sección 8 ignoran los pedidos abiertos ya pagados y el reembolso posterior
- `spec.md` 6.4 `ordersPoint3` («al cobrarse descontarán de los lotes nuevos») y sección 8 (falta la fila); código: `features/sales/data/restock-order-inventory.data.ts:186-190`, `features/product-expiry/utils/deduct-batch-inventory-fifo.ts:84-124`.
- El aviso incluye pedidos `OPEN` en cualquier estado de pago, también `PAID` y `PARTIALLY_PAID`. Esos pedidos ya descontaron stock antes de la activación, sin `BatchConsumption`. Si después se cancelan o se reembolsan, `restockBatchInventory` solo repone en lotes consumidos por ese ítem (no hay ninguno) y las unidades vuelven como **stock sin lote** (el comentario del código lo dice: «units with no lot there stay as stock without a lot»). Eso crea un desfase nuevo en un producto que ya controla vencimientos (M9: se vende como unidad buena) y el aviso no se lo advierte al usuario. Tampoco hay fila en la sección 8 para «venta offline que se sincroniza después de activar» (esa sí funciona bien: `deductOrderStockData` con `offlineReplay` descuenta de los lotes nuevos por FIFO, y el caso `tolerateShortStock` sigue igual).
- Propone: agregar a la sección 8 las filas «pedido pagado que se reembolsa o cancela después: el stock vuelve sin lote, se resuelve con «Cargar como lote»» y «venta offline sincronizada después: descuenta de los lotes nuevos». Ajustar el texto del punto 3 del aviso para distinguir pedidos por cobrar de pedidos ya cobrados (ver pregunta 2: es texto decidido por Horacio).

### 4. `importante`: la interfaz del asistente no define qué pasa con desfases que no se pueden cargar acá
- `spec.md` 4.0 (`GAP_NOT_DECLARABLE`), 4.2.1 punto 5, 6.1 (todas las tarjetas asumen que se puede declarar), D2; `features/product-expiry/services/find-expiry-variant-branch.service.ts:21` y `reconcile-stock-to-lots.service.ts`.
- La vista previa devuelve **todos** los desfases (`getStockLotGapsData`), incluidos los de `stock <= 0`, `lotes > stock` y los de sucursal cerrada o variante archivada. El asistente no dice cómo se muestra ese caso: «Confirmar» nunca se podría habilitar y el usuario solo se enteraría con un error del servidor, después de cargar fechas. Es un callejón sin salida que se nota tarde.
- El texto de `initialLotsGapNotDeclarable` manda a «Igualar a los lotes», pero ese camino existe solo con el control ya activo (`findExpiryVariantBranchService:21` rechaza con `PRODUCT_NOT_TRACKING_EXPIRY`), justo el caso que tratamos. La salida real para un producto sin control es «Ajustar stock» (`adjust-inventory.service.ts:33`, que sí permite ajustar mientras `tracksExpiry = false`).
- Propone: (1) la vista previa separa `gaps` (declarables) de `blockingGaps` (no declarables, sucursal cerrada, variante archivada), con la causa; (2) el asistente, si hay `blockingGaps`, muestra un `BaseSurface variant="warning"` por cada uno con la acción correcta («ajustá el stock desde el detalle de la variante») y no abre las tarjetas; (3) el mensaje `initialLotsGapNotDeclarable` dice «ajustar el stock», nunca «igualar a los lotes»; (4) test de componente para ese caso.

### 5. `importante`: los criterios de «hecha» citan tests que no existen y el guard que se conserva no tiene test
- `spec.md` sección 9 (última párrafo) y `tasks.md` etapa 1 (criterio de terminado: «`enable-expiry-tracking.service.test.ts` ... siguen pasando»).
- Verificado con `find` y `grep` sobre `__tests__/`: no existen `enable-expiry-tracking.service.test.ts` ni `product-expiry-tab.test.ts`. `hasUndeclaredStockData` solo se menciona en `batch-stock-delta.integration.test.ts`, que no se puede correr. El criterio no es verificable y el guard (`PRODUCT_HAS_UNTRACKED_STOCK`), que el plan promete mantener, queda sin red.
- Propone: reemplazar esos nombres por los que existen (`update-full-product-lock-order.test.ts`, `stock-lock-order.test.ts`, `create-batch-locks.test.ts`, `expiry-list.test.tsx`, `edit-product-form-controlled.test.tsx`) y sumar a la etapa 1 un test de unidad nuevo de `enableExpiryTrackingService` (con `hasUndeclaredStockData` mockeado: rechaza con desfase, activa sin él, rechaza producto de otra tienda).

### 6. `menor`: el aviso a Arturo llega tarde
- `tasks.md` etapa 0 (avisar «antes de la etapa 5») y `spec.md` 11 (último párrafo), contra la etapa 1, que ya edita `messages/es.json`, `messages/en.json`, `update-full-product.data.ts` y `enable-expiry-tracking.service.ts`, y la etapa 2, que crea 8 archivos en `features/product-expiry/`.
- El estándar pide avisar **antes** de tocar su zona. El propio spec dice «antes de editar `messages/*.json`» y eso es la etapa 1.
- Propone: mover el aviso a la etapa 0 (tarea del coordinador, antes de la etapa 1), y repetir solo el recordatorio de `options-variants-step.tsx` antes de la 5.

### 7. `menor`: las consultas de solo lectura de la etapa 0 no dicen cómo se corren
- `tasks.md` etapa 0, tarea 4 («Consulta de solo lectura a la base ... solo `SELECT`»), contra `agent-os/standards/feature-pipeline.md` sección 4 (prohíbe correr scripts sueltos contra la base; la de desarrollo es la de producción).
- Un implementador podría armar un `bun run script.ts`. 
- Propone: decir «con la herramienta SQL de solo lectura (Supabase) o se las pide al coordinador; nunca con un script `bun run`», y dejar la lista de los `SELECT` en el `tasks.md`.

### 8. `menor`: el switch del formulario de edición no guarda nada con o sin stock; el aviso (y su cableado de 9 archivos) cubre solo la mitad
- `spec.md` 6.3, sección 5 (filas de `get-product-for-edit.data.ts`, `edit-product-form*.tsx`, `product-form-content.tsx`, `types/components.ts`), D1; código: `features/products/utils/map-form-state-to-update-input.ts:96-132` (no envía `tracksExpiry`) y `edit-product-form-content.tsx:107`.
- Verificado: el mapper no manda `tracksExpiry` en ningún caso. O sea que prender el switch en «Editar producto» no activa nada **tampoco cuando no hay stock sin lote**, y ahí el plan no muestra aviso. Para decir «el switch no se guarda» alcanza la condición `isEditing && !trackeaHoy && switchEncendido`, sin `hasStockWithoutLots`.
- Propone: ver pregunta 3. Si se acepta la condición más simple, se elimina el campo `hasStockWithoutLots` y los ~9 archivos de cableado (cambio mucho más chico en una zona de Arturo).

### 9. `menor`: detalles de la capa de datos y límites
- `spec.md` 4.1, 4.2 (esquema), 4.3.
  - `COUNT(DISTINCT ...)` y `SUM(...)` de `$queryRaw` vuelven como `bigint`: hay que pasarlos por `Number(...)` antes de devolverlos al cliente (un `bigint` rompe la serialización de la acción). Mismo patrón que `sum-active-reserved-quantities.data.ts:22`.
  - `get-open-orders-summary.data.ts` hace dos consultas (pedidos y reservas), y el spec 4.3 dice «una consulta cada una». El nombre del `data` es `getOpenOrdersSummaryForProductData` en 4.1 y `get-open-orders-summary.data.ts` en 4.3 / tasks: unificar.
  - Límites: 200 desfases y 500 lotes en el esquema. `IMPORT_MAX_VARIANTS_PER_PRODUCT = 250` (`features/product-import/constants/product-import.constants.ts:30`) permite productos con más de 200 variantes; con stock en todas, el esquema rechazaría la activación con un error de validación sin salida. Propone: derivar los topes de esa constante (o subir `expectedGaps` y `lots` a 1000) y que la vista previa avise si hay más desfases que el máximo.
  - Fecha: el esquema no pide formato; agregar `matches(/^\d{4}-\d{2}-\d{2}$/)` en el esquema, además del chequeo de día de calendario de la función pura.
  - La variante con `trackInventory = false` y fila de stock sobrante cae en un desfase: `declareUntrackedStockService` la rechaza (`find-expiry-variant-branch.service.ts:21`) y el servicio nuevo no. Hoy el guard de activación la cuenta igual, así que no es un callejón nuevo, pero conviene definirlo: o se rechaza como `blockingGaps` (hallazgo 4), o se anota en el spec 8 la decisión.

### 10. `menor`: tamaño de las etapas 2 y 5
- `tasks.md` etapas 2 y 5, estimación y spec 11 (mínimo para la beta).
- La etapa 5 junta: el hook, tres puntos de entrada, el cableado de `hasStockWithoutLots` (9 archivos), `options-variants-step.tsx` (2260 líneas) y la actualización de `expiry-list.test.tsx`; dura 1,25 días y tiene 9 pasos de prueba manual. El mismo spec define un «mínimo para la beta» (hook + toggle) que no coincide con ninguna etapa. La etapa 2 también es grande (8 `data`, 2 servicios, 2 `dbtest`).
- Propone: 5a (hook + toggle del detalle, criterio: producto de prueba activado con lotes) y 5b (pestaña Lotes, fila de Vencimientos, aviso del formulario); y 2a (`data` + servicio de activación) y 2b (vista previa + resumen de pedidos). Cada una con su revisión y su prueba manual.

### 11. `menor`: confirmar con Horacio la lectura «suma = stock − lotes existentes» (D-2)
- `spec.md` 4.0 regla 1, D-2; `requirements.md` §3 («suman exactamente su stock»).
- Literalmente el requisito dice «su stock». Con lotes existentes, solo «stock − lotes» hace que se cumpla también la autoverificación («sin desfases al final»). En el caso real (la remera, sin lotes) es idéntico, y un producto sin control casi no puede tener lotes con cantidad > 0 (desactivar exige 0). No bloquea, pero es una reinterpretación de una decisión del usuario: se deja escrita para que Horacio la confirme en el punto de control.

### 12. `menor`: textos duplicados
- `spec.md` 6.4 lista `store.productExpiry.activation.noPermission` y `errors.productExpiry.activationNeedsStockPermission`; `tasks.md` etapa 5 agrega solo la primera.
- Propone: dejar una sola clave (la del hook con `toast.error`) y sacar la otra.

### 13. `menor`: la vista previa con muchos pedidos y el índice
- `spec.md` 4.1.
- La consulta filtra `orders(store_id, lifecycle_status)` (índice `@@index([storeId, lifecycleStatus])`) y `order_items(variant_id)` (índice existente): bien. No hace falta índice nuevo. Solo anotarlo para que el implementador no lo agregue.

## 5. Casos borde (punto 5 del pedido)

| Caso | Resultado de la revisión |
|---|---|
| Doble clic / dos pestañas | Cubierto: NKU del producto serializa y el segundo ve `tracksExpiry = true` |
| Venta concurrente (esperando la fila) | Cubierto por `STOCK_LOT_GAP_CHANGED`. **No cubierto** si la venta ya leyó `tracksExpiry = false` (hallazgo 2) |
| Sucursal cerrada con stock | Cubierto en el servidor (`BATCH_BRANCH_CLOSED`); falta mostrarlo antes (hallazgo 4) |
| Variante archivada / producto borrado | Cubierto (pasos 2-3). Archivar deja el stock en 0, sin desfase |
| Tienda ajena (IDOR) | Cubierto: `store_id` en el lock del producto y `storeId` del acceso por subdominio; los lotes de afuera no coinciden con los desfases releídos (`UNEXPECTED_LOT`) |
| Variante con `trackInventory = false` | Definir (hallazgo 9) |
| Muchas variantes × sucursales | Tamaño y timeout bien; tope de 200 muy justo (hallazgo 9) |
| Producto archivado o en borrador | No hay restricción; el guard solo mira `deletedAt`. Aceptable |
| Venta offline sincronizada después | Funciona por el camino normal; falta la fila (hallazgo 3) |
| Pedido pagado que se reembolsa después | Stock sin lote; falta documentarlo (hallazgo 3) |
| Permisos: dos juntos, dueño | OK en la acción. Vista previa rompe la fila (hallazgo 1) |

## 6. Preguntas D1 y D2 del escritor (punto 7 del pedido)

- **D2 (desfase no declarable): se resuelve leyendo el código, no es de producto.** Un producto sin control casi no puede tener lotes con cantidad > 0 (`PRODUCT_HAS_ACTIVE_BATCHES` impide desactivar con lotes) y producción no tiene stock negativo. Recomiendo (a) rechazar, tal como lo planteó el escritor, y completar la interfaz (hallazgo 4). La salida real es «Ajustar stock», no «Igualar a los lotes» (que solo existe con control activo): el escritor lo había supuesto bien en la pregunta, pero el texto del error del spec dice lo contrario.
- **D1 (formulario de edición): son datos ya verificados, pero la solución es de criterio.** Confirmado en `map-form-state-to-update-input.ts:96-132` que el switch nunca guarda `tracksExpiry` y que la sección «Lote inicial» tampoco se guarda. Recomiendo la opción 2 del escritor (aviso + ocultar «Lote inicial» y «Agregar lote» mientras el producto no controla), con la condición del aviso simplificada (hallazgo 8). Va a Horacio como pregunta.

## 7. Preguntas para el usuario

1. **Ventana de `tracksExpiry` en las ventas (hallazgo 2).** Opciones: (a) dejarla documentada como limitación, sin tocar ventas; (b) releer `tracksExpiry` después de tomar los locks en `deductOrderStockData` y `restockOrderInventoryData` (cambio chico en `features/sales`, zona de Horacio, que se suma a la sección 11). **Recomendación: (a) para este trabajo** (la ventana es de milisegundos y es la misma del toggle de hoy), y abrir (b) como ítem aparte con un test propio.
2. **Texto del aviso para pedidos ya cobrados (hallazgo 3).** El punto «al cobrarse descontarán de los lotes nuevos» no vale para pedidos `PAID` / `PARTIALLY_PAID`. Opciones: (a) mantener el texto y sumar un quinto punto («los pedidos ya cobrados que se reembolsen volverán como stock sin lote»); (b) mostrar solo los pedidos por cobrar (cambia la decisión de «cualquier estado de pago»). **Recomendación: (a).**
3. **Aviso del formulario de edición (D1 + hallazgo 8).** Opciones: (a) lo decidido: aviso solo si hay stock sin lote; (b) aviso siempre que el switch esté encendido y el producto no controle hoy, sin dato extra, más ocultar «Lote inicial» / «Agregar lote» (opción 2 del escritor); (c) reemplazar el switch por una fila con el enlace. **Recomendación: (b)** (se saca el cableado de `hasStockWithoutLots`, cierra la trampa y es lo que Horacio quiso: que el switch no guarde nada hasta activar desde el detalle).
4. **Lectura de D-2 (hallazgo 11).** ¿Confirmás que, si un producto sin control tuviera lotes sueltos, el asistente pide solo la diferencia (`stock − lotes`) y no el stock entero? **Recomendación: sí** (es la única lectura con la que el stock no cambia y no queda desfase).

## 8. Conclusión

**BLOQUEADO.** Sin bloqueantes de requisitos, pero con 5 `importante` (1 a 5) y 8 `menor`. El diseño transaccional, el orden de locks, la cobertura de requisitos y el cumplimiento de la regla de Prisma están bien; los hallazgos 1, 4 y 5 son correcciones al plan; el 2 y el 3 necesitan la decisión de Horacio (preguntas 1 y 2). Con eso resuelto, la vuelta 2 debería quedar en `LISTO` o `CON OBSERVACIONES`.

## 9. Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-11-30-expiry-activation-with-lots\reviews\plan-review-1.md` (este informe, nuevo).
- No se editó `spec.md`, `tasks.md` ni código.
