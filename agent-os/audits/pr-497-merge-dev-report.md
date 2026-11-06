# PR #497 (`refactor/pos-storefront-sales`) ↔ `dev`: informe del merge

Fecha: 2026-11-06 · Hecho por: Claude (sesión de Arturo) · Rama: `fix/pr-497-merge-dev`

Este informe es para Horacio y para su IA. Explica qué conflictos tenía el PR #497 contra `dev`, cómo
se resolvió cada uno, qué hay que **confirmar** (decisiones que son de producto, no mías) y qué se
encontró de paso. Se puede leer sin contexto de la conversación donde se hizo.

## 1. Qué es esta rama y cómo se usa

`fix/pr-497-merge-dev` es la rama de Horacio (`refactor/pos-storefront-sales`, commit `d388791e3`) con
`dev` **ya mergeado adentro** (commit `d8595b586`) y los conflictos resueltos. No se tocó `dev`, ni la
rama de Horacio, ni la base de datos.

Para que el PR #497 deje de tener conflictos, Horacio solo tiene que adelantar su rama a esta:

```bash
git fetch origin
git checkout refactor/pos-storefront-sales
git merge --ff-only origin/fix/pr-497-merge-dev   # sin commits nuevos: avanza al merge ya hecho
git push origin refactor/pos-storefront-sales
```

Si su rama tiene commits nuevos desde `d388791e3`, el `--ff-only` falla. En ese caso: hacer
`git merge origin/dev` en su rama y usar este informe para resolver los mismos archivos (la sección 3
dice qué conservar de cada lado).

**Antes de adoptarla, revisar la sección 4** (decisiones a confirmar): hay textos y un componente
que son una propuesta, no un hecho.

## 2. Contexto

- El PR salió de `dev` el 2026-11-03 (commit `d6213adf3`, v0.105.70) y le faltan 20 commits de `dev`:
  los PRs #494, #495 y #496 de Arturo y sus bumps (v0.105.71 a v0.105.73), todos en vencimientos y
  productos.
- Por eso chocan en las mismas zonas: Arturo y Horacio tocaron la fila de acciones de un lote, el
  diálogo de reporte, la lista de reportes y la página de Vencimientos al mismo tiempo.
- Merge simulado antes de tocar nada: 15 archivos en conflicto (los de la tabla de la sección 3).
- Las 13 migraciones de Prisma que ya están aplicadas en la base compartida vienen en este PR
  (`prisma/migrations/20261029162530_…` a `20261105120424_…`). No hace falta ninguna migración nueva.

## 3. Cómo se resolvió cada archivo

Método: se partió de la versión de `dev` de cada archivo y se le reaplicó el diff propio del PR
(lo que Horacio cambió desde el punto en que se separó), revisando a mano lo que no entró solo. Después
se comprobó que **ninguna línea de Horacio se perdió sin reemplazo equivalente** (ver sección 6).

| Archivo | Qué trae `dev` | Qué trae el PR | Resolución |
|---|---|---|---|
| `app/.../products/expiry/page.tsx` | Páginas por acciones; `ExpiryPermissionsProvider`, aviso de reportes pendientes, `pendingCount` | prop `canManageStock` en `ExpiryTrackedSection` | Unidos: `canManageStock={expiryPermissions.canReport}` (equivale a `isOwner \|\| can_manage_stock`) |
| `batch-row-actions.tsx` | "Reportar" visible en todo lote activo, "Revisar y aprobar", menú solo con lo secundario, permisos separados | `isRejected`, "Ver reporte cerrado" | Estructura de `dev` + su `isRejected`/`viewRejected` en el ítem de reporte cerrado |
| `report-row-actions.tsx` | Botones con texto en celular, `canReport` | `isRejected`, `viewRejected` | Unidos |
| `batch-table.tsx`, `expiry-tracked-section.tsx` (chip y fila) | `BatchReportChip` | `LotUnderReviewBadge` | **Decisión A** (sección 4): un solo chip |
| `expiry-tracked-section.tsx` (props) | `TrackedProductCardRowProps` en `types/` | `StockGapBadge`, `canManageStock` | Unidos; `canManageStock` pasó a `ExpiryTrackedSectionProps` y `TrackedProductCardRowProps` |
| `expiry-reports-filters.tsx` | `ToggleGroup` Pendientes / Aprobados / Todos con etiquetas | opción `REJECTED` en el `Select` | `ToggleGroup` + opción "Rechazados" |
| `recent-reports-dialog.tsx` | Tipos movidos a `types/`, contador en el botón | `reportStatusDisplay` | Unidos |
| `report-batch-dialog.tsx` | Frase por tipo bajo el selector, aviso "Ver reportes" | `CloseReportButton` ("Retirar reporte") | Unidos. Los textos por tipo cambiaron: **decisión B** |
| `constants/messages.ts` | 5 claves de éxito de las acciones nuevas | 4 claves (rechazo, retiro, declarar stock, igualar stock) | Todas, sin repetidas |
| `types/product-expiry.types.ts` | `pendingCount?` | `canManageStock` | Ambas; `canManageStock` quedó donde corresponde (ver nota) |
| `product-admin-info-fetcher.tsx` | `getCanManageStockService` | llamada directa a `getStoreAccessContextData` | Se dejó el servicio de `dev` (mismo criterio: dueño o `can_manage_stock`; sin datos directos en el componente) |
| `product-details-card.tsx` | lápiz de stock total en el encabezado | firma con `canManageStock = false` | Firma de Horacio |
| `products/constants/index.ts` | `PRODUCT_DETAIL_TAB_TRIGGER_CLASS` | constantes de ajuste de stock ampliadas | Ambos |
| `messages/es.json`, `messages/en.json` | claves de acciones/reportes de `dev` | claves de rechazo/retiro y `storefrontMp` | Unión de claves (ver sección 6) |

Nota: al reaplicar el diff con `patch`, dos cambios cayeron en el lugar equivocado y se corrigieron a
mano: una línea de `LotUnderReviewBadge` en `batch-table.tsx` (fuera de su `map`) y `canManageStock`
dentro de `BatchSubRowProps` (le correspondía a `ExpiryTrackedSectionProps`). Además,
`ProductDetailsCardProps` quedó con `subdomain` y `canManageStock` declarados dos veces (uno por cada
lado) y se unificó en `features/products/types/components.ts`.

## 4. Decisiones a confirmar (son una propuesta)

### A. Un solo chip para "este lote tiene un reporte pendiente"

Los dos lados mostraban una marca para lo mismo y no significaban igual:
`LotUnderReviewBadge` ("En revisión") solo para reportes que **bloquean la venta** del lote;
`BatchReportChip` ("Reporte pendiente") para cualquier reporte pendiente. Juntos habrían mostrado dos
etiquetas en el mismo lote.

Propuesta aplicada: `BatchReportChip` es la única marca. Si el reporte pendiente bloquea la venta
(`blocksSales(type)`, la regla de `lot-under-review.ts`) muestra **el `LotUnderReviewBadge` de Horacio**
tal cual; si no (corrección de cantidad), muestra "Reporte pendiente". `LotUnderReviewBadge` se
conserva como componente.

**Para confirmar con Horacio:** ¿le sirve que un reporte que no bloquea la venta también tenga marca?

### B. Textos del diálogo de reporte y de la ayuda en celular

La rama de Arturo decía "Hasta que se apruebe, el stock no cambia" y, bajo cada tipo, qué hace aprobarlo.
Con la regla de Horacio (un reporte **pendiente** de pérdida total, error de carga, reclamo o renovación
saca el lote de la venta) eso quedaba incompleto. Textos nuevos (`store.productExpiry.report.*`), en es y en:

- Pérdida total: "Mientras esté pendiente, el lote no se vende. Al aprobarse, queda en 0 y se descuenta del stock."
- Reclamo al proveedor: "Mientras esté pendiente, el lote no se vende. Al aprobarse, queda como «Crédito pendiente» hasta que el proveedor lo acredite."
- Renovado por proveedor: "Mientras esté pendiente, el lote no se vende. Al aprobarse, se cierra este lote y se crea uno nuevo con la cantidad y el vencimiento que ingrese quien aprueba."
- Error de carga: "El lote se cargó por error. Mientras esté pendiente, no se vende. Al aprobarse, queda en 0 y se descuenta del stock, sin impacto económico."
- Corrección de cantidad: "Mientras esté pendiente, el lote se sigue vendiendo. Al aprobarse, la cantidad del lote pasa a la que ingrese quien aprueba."

La ayuda de celular (`store.productExpiry.reportHint`) tiene dos variantes nuevas
(`pendingBlockingCanApprove`, `pendingBlockingWaiting`) que agregan "el lote no se vende".

**Para confirmar:** que las cinco frases dicen lo que el código hace. En particular que `RENOVADO` y
`RECLAMO_PROVEEDOR` bloquean la venta mientras están pendientes (lo dice `SALE_BLOCKING_REPORT_TYPES`).

### C. Filtro "Rechazados" y retiros

Se agregó "Rechazados" al filtro de estado de la lista de reportes. Como el retiro es una fila
`REJECTED` con `rejectedById === reportedById`, **"Rechazados" incluye también los retirados**; en la
fila se ven distintos ("Retirado" vs "Rechazado", por `reportStatusDisplay`).

**Para confirmar:** ¿alcanza, o conviene un filtro "Retirados" aparte?

## 5. Cambios de comportamiento que trae `dev` y que Horacio va a ver

- "Reportar" ahora es un botón visible en **todo** lote activo sin reporte pendiente (destacado si venció
  o está por vencer, con contorno si está vigente); antes era un ítem del menú "⋯".
- Reportar y editar un reporte piden `can_manage_stock`; aprobar pide `can_approve_batch_adjustments`
  (permisos separados). La pantalla solo ofrece cada acción a quien puede hacerla
  (`ExpiryPermissionsProvider` / `useExpiryPermissions`).
- La página de Vencimientos y su panel "Sin seguimiento" leen por acción → servicio → datos
  (`requireExpiryViewAccessService` es la puerta común).
- La lista de productos tiene lápices de precio y stock; el encabezado del detalle tiene el de stock total
  de un producto simple.
- Los nombres de las acciones cambiaron: "Reportar", "Revisar y aprobar", "Editar reporte",
  "Ver reporte aprobado" (y "Ver reporte cerrado" de Horacio para los rechazados/retirados).

## 6. Verificación hecha

Todo en una copia de trabajo aparte (`git worktree`), sin `.env` real: se usó un `.env` con las URL de la
base de datos **anuladas** (`postgresql://invalid…`), así que ningún test pudo tocar la base compartida.

1. **Tipos (`tsc --noEmit`):** sin errores nuevos. Quedan 5 archivos de test con errores de tipos
   (`checkout-payment-collection-card.test.ts`, `pickup-branch-stock.integration.test.ts`,
   `storefront-payment-methods.integration.test.ts`, `branch-payment-methods.integration.dbtest.ts`,
   `branch-payment-methods-collection-data.action.test.ts`: falta `showInStorefront`, `status`, etc.).
   **Son idénticos byte a byte a los de la rama de Horacio** (0 líneas de diferencia): ya estaban en su PR.
   (Faltan también los tipos de los `.svg`, que genera `next dev`; es un artefacto de la copia aparte.)
2. **Tests:** se corrió la suite completa en dos copias con el mismo entorno: la rama de Horacio sola
   (`d388791e3`) y el resultado del merge. **Los mismos 52 archivos fallan en las dos, con los mismos
   conteos (115 tests):** cero regresiones por el merge, cero arreglados. Los 52 fallan porque necesitan
   una base real (`P1001`: no se alcanza el servidor); lista en la sección 7.
   Los tests de Arturo que se tocaron para el nuevo significado (chip único, textos, filtro "Rechazados",
   "Ver reporte cerrado") pasan.
3. **Líneas de Horacio:** para cada uno de los 15 archivos se listaron las líneas de su versión que ya
   no están; todas son reemplazos intencionales por la versión equivalente de `dev` (por ejemplo sus
   llamadas directas a `*.data.ts` en la página de Vencimientos, ya cambiadas por acciones en `dev`).
4. **Mensajes (es/en):** ninguna clave de Horacio se perdió, salvo `actions.noPendingReport`, que `dev`
   había quitado porque ningún código la usa. Las 13 claves de `dev` que faltan en el resultado
   (`modes.QUOTE`, `quoteExpiration.*`, `itemsReturned*`, `stockAdjustReasonTooLong`,
   `initialBatchWarning`, `stockAdjust.reasonPlaceholder`) las **borró Horacio a propósito** y ningún
   código las usa. Las 8 claves cuyo texto cambió respecto de su versión son los nombres de acciones y
   los textos de reportes de las secciones 4 y 5.

**No verificado:** (a) los 52 archivos que necesitan base real, que cubren justo la lógica de Horacio
(bloqueo por reporte pendiente, rechazo, retiro, desfases de stock); hay que correrlos contra una base
descartable. (b) La pantalla: no se levantó la app con este merge.

## 7. Hallazgos para Horacio y su IA

### 7.1 Tests que escriben en la base real y corren con `bun run test`

El PR agrega **42 archivos `*.integration.test.ts`** (37 importan Prisma directo) cuyo encabezado dice
"Against the real dev DB". `bun run test` ejecuta todo `**/*.test.{ts,tsx}` y solo excluye `*.dbtest.ts`
(ver `scripts/run-unit-tests.ts`); `AGENTS.md` dice que `bun run test` "never touches a database" y que
los tests que crean o borran filas se llaman `*.dbtest.ts` y se corren con `bun run test:db`, que exige
una `TEST_DATABASE_URL` distinta de la de `.env`.

Consecuencias:
- Con `.env` apuntando a la base compartida, `bun run test` **crea y borra filas reales** (tiendas de
  prueba con dueños `…-test@example.com`).
- Sin base accesible, `bun run test` falla en 52 archivos (los de la lista de abajo).
- Revisados los borrados de esos tests: los que se miraron están **acotados** por el dueño de prueba
  (`where: { store: { owner: { email: … } } }`) y no hay `deleteMany()` sin filtro, así que no explican
  por sí solos que desaparezca el inventario de otras tiendas. Pero el patrón es frágil: un filtro
  `undefined` en Prisma significa "sin filtro" y borraría la tabla entera.

Propuesta: renombrarlos a `*.dbtest.ts` (`git mv`), o excluirlos del glob de `bun run test`, y correrlos
contra una base descartable con `bun run test:db`.

Los 15 archivos que fallan sin base y **no** se llaman `integration` (también dependen de una conexión):

- `__tests__/features/product-expiry/data/expiry-data-functions.test.ts`
- `__tests__/features/stores/branch-payment-methods.actions.test.ts`
- `__tests__/features/stores/branch-payment-methods-collection-data.action.test.ts`
- `__tests__/features/stores/branch-payment-methods-read-ownership.test.ts`
- `features/product-expiry/__tests__/enable-expiry-tracking.service.test.ts`
- `features/product-expiry/__tests__/resolve-batch-hold.service.test.ts`
- `features/product-expiry/__tests__/update-batch-adjustment-report.service.test.ts`
- `features/product-expiry/__tests__/variant-inventory-lock-order.service.test.ts`
- `features/sale-events/__tests__/sale-event-actions.test.ts`
- `features/sale-events/__tests__/sale-event-targets.test.ts`
- `features/sales/__tests__/order-permission-gating.test.ts`
- `features/sales/__tests__/refund-cancelled-order.test.ts`
- `features/sales/__tests__/restock-order-inventory.test.ts`
- `features/storefront/__tests__/buyer-orders-data.test.ts`
- `features/storefront/__tests__/server-actions.test.ts`

### 7.2 Migraciones y la base compartida

Las 13 migraciones del PR ya estaban aplicadas en la base compartida cuando sus archivos no estaban en
ninguna rama (`prisma migrate dev` desde `dev` detectaba "drift" y ofrecía **resetear el esquema
`public` entero**). Al mergear este PR se alinean. Mientras tanto y siempre: **no correr
`prisma migrate dev` ni `migrate reset` contra la base compartida**; generar con `--create-only` y
aplicar con `migrate deploy` solo después de mergear. También hay 8 bases temporales
`prisma_migrate_shadow_db_…` sin conexiones que dejaron esas corridas.

### 7.3 Menores (de su rama, no tocados)

- `StockGapBadge` (en `expiry-tracked-section.tsx`) tiene el tipo de las props escrito inline; la
  convención del proyecto es dejar los tipos en `types/`.
- La versión original de `product-admin-info-fetcher.tsx` llamaba directo a un `*.data.ts` desde un
  componente (la convención es acción → servicio → datos); la resolución usa el servicio de `dev`.
- Los 5 archivos de test con errores de tipos de la sección 6.1.

## 8. Preguntas para Horacio / su IA

1. ¿Confirmás la decisión A (un solo chip; "En revisión" cuando el reporte bloquea la venta, "Reporte
   pendiente" cuando no)?
2. ¿Confirmás los textos de la decisión B, sobre todo que `RENOVADO` y `RECLAMO_PROVEEDOR` bloquean la
   venta mientras están pendientes?
3. ¿"Rechazados" debe incluir los retirados, o querés un filtro aparte?
4. ¿Los `*.integration.test.ts` van a `*.dbtest.ts` (o se excluyen del glob)? ¿Hay una base descartable
   para correrlos?
5. ¿Hay algo en su rama con commits posteriores a `d388791e3` que haya que sumar antes de adoptar esta
   rama?

## 9. Cómo verificar en pantalla después de adoptarla

Tienda `test`, con un producto que controle vencimiento:
1. Un lote vigente muestra el botón "Reportar" (con contorno) en la tabla de Vencimientos y en la
   pestaña de lotes del producto.
2. Reportar una pérdida total: el lote queda con "En revisión" (no se vende); quien aprueba ve
   "Revisar y aprobar" y el aviso "Hay N reportes esperando tu aprobación" arriba de Vencimientos.
3. Rechazar o retirar el reporte: el lote vuelve a venderse y el reporte figura como "Rechazado" /
   "Retirado" en la lista, con la acción "Ver reporte cerrado".
4. Un reporte de corrección de cantidad: el lote muestra "Reporte pendiente" (no "En revisión") y se
   sigue vendiendo.

## Apéndice: los 52 archivos de test que necesitan base real

Idénticos en la rama de Horacio sola y en este merge.

- `__tests__/features/product-expiry/batch-stock-delta.integration.test.ts`
- `__tests__/features/product-expiry/data/expiry-data-functions.test.ts`
- `__tests__/features/product-expiry/lot-under-review.integration.test.ts`
- `__tests__/features/product-expiry/reserved-units.integration.test.ts`
- `__tests__/features/product-expiry/stock-lot-gaps.integration.test.ts`
- `__tests__/features/products/adjust-inventory.integration.test.ts`
- `__tests__/features/products/admin-stock-closed-branches.integration.test.ts`
- `__tests__/features/products/create-product-initial-batch.integration.test.ts`
- `__tests__/features/products/get-download-url.integration.test.ts`
- `__tests__/features/products/product-stock-edit.integration.test.ts`
- `__tests__/features/sales/cancel-order-deposit.integration.test.ts`
- `__tests__/features/sales/cash-simple-sale.integration.test.ts`
- `__tests__/features/sales/cash-variant-expiry-sale.integration.test.ts`
- `__tests__/features/sales/digital-fulfillment-completion.integration.test.ts`
- `__tests__/features/sales/digital-unpaid-handover.integration.test.ts`
- `__tests__/features/sales/expired-handover-and-closed-branch.integration.test.ts`
- `__tests__/features/sales/mp-partial-refunds.integration.test.ts`
- `__tests__/features/sales/mp-payments-block1.integration.test.ts`
- `__tests__/features/sales/offline-replay.integration.test.ts`
- `__tests__/features/sales/order-item-snapshots.integration.test.ts`
- `__tests__/features/sales/order-replay-alias-snapshot.integration.test.ts`
- `__tests__/features/sales/pickup-branch-stock.integration.test.ts`
- `__tests__/features/sales/refund-concurrency.integration.test.ts`
- `__tests__/features/sales/refund-items.integration.test.ts`
- `__tests__/features/sales/reservation-expiry.integration.test.ts`
- `__tests__/features/sales/revoke-digital-access.integration.test.ts`
- `__tests__/features/sales/sale-number-concurrency.integration.test.ts`
- `__tests__/features/sales/sale-round-trips.integration.test.ts`
- `__tests__/features/sales/undo-order-handover.integration.test.ts`
- `__tests__/features/sales/unpaid-handover.integration.test.ts`
- `__tests__/features/sales/update-order-fulfillment-guards.integration.test.ts`
- `__tests__/features/sales/void-payment-concurrency.integration.test.ts`
- `__tests__/features/storefront/buyer-data-exposure.integration.test.ts`
- `__tests__/features/storefront/storefront-availability.integration.test.ts`
- `__tests__/features/storefront/storefront-mp-action-guard.integration.test.ts`
- `__tests__/features/storefront/storefront-mp-link.integration.test.ts`
- `__tests__/features/storefront/storefront-payment-methods.integration.test.ts`
- `__tests__/features/stores/branch-payment-methods.actions.test.ts`
- `__tests__/features/stores/branch-payment-methods-collection-data.action.test.ts`
- `__tests__/features/stores/branch-payment-methods-read-ownership.test.ts`
- `__tests__/features/stores/branch-payment-methods-stable-ids.integration.test.ts`
- `features/product-expiry/__tests__/enable-expiry-tracking.service.test.ts`
- `features/product-expiry/__tests__/resolve-batch-hold.service.test.ts`
- `features/product-expiry/__tests__/update-batch-adjustment-report.service.test.ts`
- `features/product-expiry/__tests__/variant-inventory-lock-order.service.test.ts`
- `features/sale-events/__tests__/sale-event-actions.test.ts`
- `features/sale-events/__tests__/sale-event-targets.test.ts`
- `features/sales/__tests__/order-permission-gating.test.ts`
- `features/sales/__tests__/refund-cancelled-order.test.ts`
- `features/sales/__tests__/restock-order-inventory.test.ts`
- `features/storefront/__tests__/buyer-orders-data.test.ts`
- `features/storefront/__tests__/server-actions.test.ts`

