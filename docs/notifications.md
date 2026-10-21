# Sistema de notificaciones

> Documento guía único para todo lo relacionado a "notificaciones" en el proyecto — las tres campanas que existen, el modelo persistido nuevo, los gauges de tienda, y los bugs encontrados en el camino. Escrito el 2026-10-21 tras una sesión larga de diseño + implementación en `refactor/notifications-again`; pensado para no tener que reconstruir el contexto desde cero en sesiones futuras.

## Alcance

Hay **tres sistemas de campana** distintos en el repo, con propósitos distintos:

1. **Campana de cuenta** (header global, `features/notifications/`) — feed de eventos persistidos, cross-tienda, por usuario.
2. **Campana de tienda** (`StoreNotifierButton`, dentro de cada tienda) — mezcla de gauges operativos en vivo + los mismos eventos persistidos filtrados a esa tienda.
3. **Campana de "follow requests"** (`features/global/components/notification-bell/`, usada en el perfil público) — lista de solicitudes de seguimiento pendientes. **Explícitamente fuera de alcance de este documento y de todo el trabajo descripto acá** — el usuario pidió dejarla afuera ("Dejemos la 3er campana de lado, eso es otra cosa"). No comparte modelo de datos ni componentes con las otras dos.

Este documento cubre en profundidad las campanas 1 y 2, su modelo de datos, qué se implementó en esta sesión, qué quedó explícitamente diferido, y los bugs reales encontrados (algunos ya resueltos, otros pendientes).

## Puntos de entrada

### A) Campana de cuenta (`features/notifications/`)
- **Modelo** → `Notification` / enum `NotificationType` en `schema.prisma`.
- **Crear notificación (fan-out por permiso)** → [`fire-notification.ts`](../features/notifications/utils/fire-notification.ts) (`fireNotification`, `fireNotificationTo`) → [`resolve-notification-recipients.data.ts`](../features/notifications/data/resolve-notification-recipients.data.ts) → [`create-notification.data.ts`](../features/notifications/data/create-notification.data.ts).
- **Leer (bell del header)** → [`account-notification-bell-container.tsx`](../features/notifications/components/account-notification-bell-container.tsx) → [`get-notifications.data.ts`](../features/notifications/data/get-notifications.data.ts) → [`account-notification-bell.tsx`](../features/notifications/components/account-notification-bell.tsx).
- **Leer (página completa)** → `/notifications` → [`notifications-page-fetcher.tsx`](../features/notifications/components/notifications-page-fetcher.tsx) → [`get-notifications-page.action.ts`](../features/notifications/actions/get-notifications-page.action.ts) → [`get-notifications-page.data.ts`](../features/notifications/data/get-notifications-page.data.ts) → [`notifications-page-container.tsx`](../features/notifications/components/notifications-page-container.tsx).
- **Marcar leída** → [`mark-notification-read.action.ts`](../features/notifications/actions/mark-notification-read.action.ts) (individual) / [`mark-notifications-read.action.ts`](../features/notifications/actions/mark-notifications-read.action.ts) (todas) → [`mark-notifications-read.data.ts`](../features/notifications/data/mark-notifications-read.data.ts).
- **Formato de mensaje por tipo** (compartido entre bell y página) → [`format-notification-message.ts`](../features/notifications/utils/format-notification-message.ts).
- **Los 10 puntos de negocio instrumentados** (ver tabla abajo).

### B) Campana de tienda (`StoreNotifierButton`)
- **Componente** → [`store-notifier-button.tsx`](../features/stores/components/store-notifier-button.tsx), montado desde [`store-header-toolbar.tsx`](../features/stores/components/store-header-toolbar.tsx) → `store-header-visual.tsx` → `store-header-bar.tsx`.
- **Gauges + eventos + alertas itemizadas** → [`get-store-notifications.data.ts`](../features/stores/data/get-store-notifications.data.ts), que compone:
  - [`get-store-alert-items.data.ts`](../features/stores/data/get-store-alert-items.data.ts) — lotes near-expiry/expired/pending-credit, itemizados, con dismissal.
  - `openOrderCount` — pedidos abiertos, agregado, sin dismissal (inline en el mismo archivo).
  - Eventos (`Notification` filtrados por `storeId`) — reutiliza el mismo modelo que la campana de cuenta.
- **Resolución de origen** → [`get-store-layout-data.action.ts`](../features/stores/actions/get-store-layout-data.action.ts), invocado desde [`layout.tsx`](../app/[locale]/(private)/stores/[subdomain]/layout.tsx) (que aplica el filtro por permiso `canSeeExpiry`/`canSeeOrders`).
- **Descartar una alerta puntual** → [`dismiss-store-alert.action.ts`](../features/stores/actions/dismiss-store-alert.action.ts) → [`dismiss-store-alert.data.ts`](../features/stores/data/dismiss-store-alert.data.ts) → modelo `StoreAlertDismissal`.
- **Configuración del umbral de días** → `/stores/{subdomain}/settings/alerts` → [`alert-settings-content.tsx`](../features/stores/components/settings/alerts/alert-settings-content.tsx) → [`update-store-alert-settings.action.ts`](../features/stores/actions/update-store-alert-settings.action.ts) → modelo `StoreAlertSettings.expiryAlertDaysThreshold`. Es el único campo funcional de ese formulario — el resto (emails de nueva orden/stock bajo/resumen diario/etc.) son toggles deshabilitados, "coming soon", nunca implementados.
- **Override por producto** → columna `Product.expiryAlertDaysOverride`, configurable en `/stores/{subdomain}/products/expiry` → [`ExpiryTrackedSection`](../features/product-expiry/components/expiry-tracked-section.tsx) → componente `AlertDaysEditor` (el steppper "🔔 Nd" que aparece en cada card de producto, con su lápiz al hover) → [`handle-update-expiry-alert-days.action.ts`](../features/product-expiry/actions/handle-update-expiry-alert-days.action.ts). Gana siempre sobre el umbral de tienda cuando está seteado.
  - **Granularidad real: por `Product`, no por `ProductVariant`.** Confirmado contra el schema — no existe ningún campo de override en `ProductVariant`. `AlertDaysEditor` recibe `productId`, no `variantId`. Un producto con múltiples variantes (ej. distintos sabores/tamaños bajo el mismo producto) comparte un único override para todas sus variantes — no se puede configurar distinto por variante hoy. Fuente de confusión real: si en el catálogo hay dos productos *distintos* con el mismo nombre (ej. dos filas de `Product` llamadas "Coca"), cada uno tiene su propio override independiente, y a simple vista puede parecer "una configuración por variante de un mismo producto" cuando en realidad son dos productos separados.

### C) Otros consumidores del mismo concepto de "alerta de vencimiento" (no son campana, pero comparten override/threshold)
- **Tabla de lotes** (`/products/expiry` y la pestaña de Lotes del detalle de producto) → `get-batches-by-store.service.ts` / `get-batches-by-product.service.ts` → `deriveExpiryStatus` (resuelve el override correctamente, es la implementación canónica).
- **Alta de lote** → `create-batch.service.ts` (resuelve el override correctamente).
- **Lote más próximo a vencer en checkout/POS** → `get-nearest-expiry-batch.action.ts` (resuelve el override correctamente).
- **Card "Vencimientos" en `/stores/{subdomain}/operations`** → `get-store-detail.action.ts` → [`get-expiry-alert-count.data.ts`](../features/product-expiry/data/get-expiry-alert-count.data.ts) → renderizada en [`admin-panel-section.tsx`](../features/stores/components/admin-panel-section.tsx). Deliberadamente independiente de `StoreAlertDismissal` — siempre muestra el número real, sin importar lo que cada usuario haya descartado en su propia campana (decisión de producto confirmada).
- **Clasificación compartida (bell + card de `/operations`)** → [`classify-store-batch-alerts.service.ts`](../features/product-expiry/services/classify-store-batch-alerts.service.ts) — resuelve el umbral efectivo por lote (`product.expiryAlertDaysOverride ?? storeThreshold ?? DEFAULT_EXPIRY_THRESHOLD_DAYS`) y clasifica con `deriveExpiryStatus`. Único punto de verdad para "¿este lote está por vencer o vencido?" fuera de la tabla de lotes — lo usan tanto `getStoreAlertItemsData` (bell) como `getExpiryAlertCountData` (card de `/operations`).

## Cambios en la DB (esta sesión)

| Tabla/enum | Qué es | Migración |
|---|---|---|
| `notifications` (renombrada de `account_notifications`) | Modelo `Notification`: `userId`, `storeId` (nullable), `type`, `payload` (JSON), `readAt`, `createdAt`. `storeId` null = evento de cuenta (empleados/billing); seteado = evento de negocio de una tienda puntual. | `20261021000358_rename_account_notification_to_notification` (hand-written, preserva las filas existentes) |
| `NotificationType` (enum, renombrado de `AccountNotificationType`) | 6 valores viejos (`EMPLOYEE_INVITE_ACCEPTED`, `EMPLOYEE_INVITE_REJECTED`, `ADDED_TO_STORE`, `PLAN_CHANGED`, `PLAN_ACTIVATED`, `PLAN_CANCELLED`) + 6 nuevos (`ORDER_RECEIVED`, `ORDER_CANCELLED`, `REFUND_PROCESSED`, `PRODUCT_CREATED`, `BATCH_ADJUSTMENT_SUBMITTED`, `BATCH_ADJUSTMENT_APPROVED`) | misma migración de arriba |
| `store_alert_dismissals` | Modelo `StoreAlertDismissal`: `userId`, `storeId`, `batchId` (FK real a `ProductBatch`, cascade delete), `alertType`, `dismissedAt`. Único por `(userId, batchId, alertType)`. | `20261021011708_add_store_alert_dismissals` |
| `StoreAlertType` (enum nuevo) | `NEAR_EXPIRY`, `EXPIRED`, `PENDING_CREDIT` | misma migración de arriba |

## Flujo / secuencia

**Creación de un evento de negocio** (`fireNotification`): fire-and-forget, igual convención que `fireLog` — nunca bloquea ni hace fallar la acción de negocio que lo dispara. Resuelve destinatarios (`owner` + empleados con el permiso indicado, excluyendo siempre al actor) y el nombre de la tienda en una sola función (`resolveNotificationRecipientsData`), después hace `createMany`. El caso especial `BATCH_ADJUSTMENT_APPROVED` no pasa por esa resolución — el destinatario es específicamente `BatchAdjustment.reportedById`, vía `fireNotificationTo`.

**Los 10 puntos de negocio instrumentados:**

| Evento | Archivo | Destinatarios |
|---|---|---|
| `PRODUCT_CREATED` | `create-product.action.ts`, `create-bundle.action.ts`, `duplicate-product.action.ts` | owner (excluye actor) |
| `ORDER_RECEIVED` | `create-pos-order.action.ts`, `create-storefront-order.action.ts`, `create-guest-storefront-order.action.ts` | owner + `can_update_orders` |
| `ORDER_CANCELLED` | `cancel-order.action.ts` | owner + `can_update_orders` |
| `REFUND_PROCESSED` | `create-order-refund.action.ts` | owner + `can_process_refunds` |
| `BATCH_ADJUSTMENT_SUBMITTED` | `report-batch-for-review.action.ts` | owner + `can_approve_batch_adjustments` |
| `BATCH_ADJUSTMENT_APPROVED` | `approve-batch-adjustment.action.ts` | solo `reportedById` |

(`ai-create-product.action.ts` se consideró pero se excluyó a propósito — no crea un producto real, solo genera un borrador.)

**Lectura — campana de tienda** (`getStoreNotificationsData(storeId, userId)`): compone 3 cosas en paralelo — `alertItems` (ver abajo), `openOrderCount` (count simple, sin dismissal), y los últimos 5 eventos (`Notification` filtrados por `storeId` + `userId`, sin necesitar refiltrar por permiso porque ya nacen scoped al destinatario correcto). `totalCount = alertItems.length + openOrderCount + unreadEventCount`.

**Lectura — alertas itemizadas** (`getStoreAlertItemsData`): delega la clasificación en `classifyStoreBatchAlertsService(storeId)` (sin tope de cantidad — clasifica *todos* los lotes activos de la tienda), excluye lo descartado por ese usuario puntual, y recorta a 10 por tipo solo para mostrar en el popover (el tope es de visualización, no de clasificación — nunca hace que un lote se "pierda" antes de poder escalar de severidad).

**Lectura — card "Vencimientos" de `/operations`** (`getExpiryAlertCountData`): llama al mismo `classifyStoreBatchAlertsService(storeId)` y devuelve `{ nearExpiry: ..., expired: ... }` como las longitudes exactas — sin `userId`, sin dismissal, conteo real e independiente de la campana.

**Descarte (dismissal)**: clave `(userId, batchId, alertType)` — por eso la escalada de severidad funciona sola: descartar `NEAR_EXPIRY` de un lote no oculta su futuro `EXPIRED`, porque son filas distintas. Scoped por usuario, no por tienda — cada persona decide qué ya vio.

**Visibilidad de la campana de tienda**: el owner siempre la ve (aunque esté vacía). Un empleado la ve solo si tiene algo propio para mostrar (`totalCount > 0`) — antes de esta sesión, los empleados nunca la veían, sin importar si tenían contenido relevante o no.

## Qué se implementó en esta sesión (nuevo)

1. Generalización de `AccountNotification` → `Notification` con `storeId`, preservando datos existentes.
2. 6 tipos de evento nuevos + 10 puntos de negocio instrumentados (tabla arriba).
3. Fix de un bug preexistente: "marcar como leídas" en la campana de cuenta actualizaba la DB pero nunca refrescaba la UI (`onMarkRead={() => {}}` era un no-op real).
4. Marcado individual como leído (antes solo existía "marcar todas").
5. Página `/notifications` nueva, paginada, con filtro Cuenta/Operación.
6. Extensión de la campana de tienda con la sección "Actividad reciente" (eventos reales, filtrados por tienda).
7. Visibilidad de la campana de tienda extendida a empleados con contenido propio (antes solo el owner la veía).
8. Itemización de los gauges de lotes (antes agregados tipo "3 lotes por vencer", ahora uno por uno) + tabla `StoreAlertDismissal` para poder descartar un lote puntual sin ocultar los demás, con escalada de severidad automática.
9. Dos bugs reales encontrados y corregidos durante la verificación manual del punto 8 (ver Hallazgos 1 y 2).
10. La lógica de clasificación del punto 9 se extrajo a un service compartido (`classifyStoreBatchAlertsService`), que también se usó para arreglar el mismo bug en la card "Vencimientos" de `/operations` y para eliminar la constante de default duplicada (Hallazgos 3 y 4).

## Qué queda explícitamente diferido (no implementado, decisión consciente)

- **Agrupamiento/roll-up de notificaciones de alto volumen** en la campana global (ej. "5 pedidos nuevos en Tienda X") si el feed se vuelve ruidoso para un owner con varias tiendas activas — no hay evidencia de volumen real todavía como para diseñarlo.
- **Dedupe de `fireNotification`** si `create-pos-order.action.ts` se reintenta por timeout de red — el service ya es idempotente por `clientReferenceId`, pero la notificación en sí no chequea duplicados.
- **Filtro por `storeId` en `/notifications`** — hoy "ver toda la actividad" desde la campana de tienda linkea a `/notifications?category=operational`, que es cross-tienda. Agregar el filtro es trivial (un parámetro más) pero no se hizo.
- **Unificación de la 3ra campana** (follow requests) con las otras dos — explícitamente fuera de alcance, pedido del usuario.

## Observaciones

- `StoreTopNavProps.notificationsData` sigue siendo un prop que se pasa pero nunca se renderiza en `store-top-nav.tsx` (confirmado de nuevo con el código actual) — deuda preexistente documentada antes de esta sesión, no tocada.
- Hay una línea muerta comentada en `layout.tsx` (`{/* <StoreAdminSidebar ... expiryAlertCount={expiryAlertCount} /> */}`) que referencia una variable que ya ni siquiera existe en ese scope — inofensiva, candidata a limpieza menor si se toca ese archivo por otra razón.
- Antes de que una tienda visite `/settings/alerts` al menos una vez, no existe fila de `StoreAlertSettings` — todo el sistema (bell, tabla de lotes, y la card de `/operations`) cae al único default canónico `DEFAULT_EXPIRY_THRESHOLD_DAYS = 7`. `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS = 30` ya no existe en el código (eliminado, Hallazgo 4).

---

## Hallazgos

Numeración propia de este documento (empieza en 1). Severidad: 🔴 bug/contradicción confirmada en código, 🟡 gap real pero de menor impacto, ⚪ cosa a verificar o decisión de producto pendiente.

1. ✅ 🔴 **El bell de tienda no resolvía el override por producto (`Product.expiryAlertDaysOverride`) — solo miraba el umbral de tienda, con fallback a 30 días en vez de 7, mostrando lotes como "por vencer" semanas antes de que correspondiera según su propia configuración.** Confirmado con datos reales de la tienda "Lo de Mauri": dos productos "Coca" con `expiryAlertDaysOverride = 7`, lotes venciendo en 15 y 28 días, sin ninguna fila en `StoreAlertSettings` (cae al default). Con el fallback viejo de 30 días, `thresholdDate = hoy+30` cubría ambas fechas → ambos lotes aparecían como `NEAR_EXPIRY` cuando en realidad, con el override real de 7 días, ninguno debería estar marcado todavía.
   **Resuelto (2026-10-21):** [`get-store-alert-items.data.ts`](../features/stores/data/get-store-alert-items.data.ts) reescrito para traer un pool de lotes candidatos (`quantity > 0`, sin filtro de fecha en SQL — no se puede, el umbral varía por producto) y clasificar cada uno en JS con `deriveExpiryStatus` (la misma función que ya usa correctamente la tabla de lotes), resolviendo el umbral efectivo como `product.expiryAlertDaysOverride ?? storeThreshold ?? DEFAULT_EXPIRY_THRESHOLD_DAYS` (7, no 30). Tests de regresión en [`get-store-alert-items.data.test.ts`](../features/stores/__tests__/get-store-alert-items.data.test.ts) que reproducen el caso real (override 7, batch a 18 días → no debe aparecer) y confirman el fallback correcto a 7 cuando no hay override ni config de tienda.

2. ✅ 🔴 **Las fechas de vencimiento en la campana de tienda se mostraban un día antes de la fecha real, por conversión de timezone.** `item.expiryDate.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })` sin `timeZone: 'UTC'` — un lote guardado como `2026-11-05 00:00:00` (medianoche UTC) se convierte a hora de Argentina (UTC-3) antes de formatear, mostrando "04-nov" en vez de "05-nov". Mismo bug ya parchado antes en otro componente del mismo feature ([`expiry-tracked-section.tsx`](../features/product-expiry/components/expiry-tracked-section.tsx), con el comentario `timeZone: 'UTC' prevents the UTC-midnight date from shifting back one day`), pero no se había aplicado en el código nuevo de la campana.
   **Resuelto (2026-10-21):** agregado `timeZone: 'UTC'` en [`store-notifier-button.tsx`](../features/stores/components/store-notifier-button.tsx), con el mismo comentario explicativo que la referencia original.

3. ✅ 🔴 **`getExpiryAlertCountData` (card "Vencimientos" de `/stores/{subdomain}/operations`) tenía el mismo bug que el Hallazgo 1.** [`get-expiry-alert-count.data.ts`](../features/product-expiry/data/get-expiry-alert-count.data.ts): usaba `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS` (30) como fallback y nunca resolvía `product.expiryAlertDaysOverride` — exactamente el mismo patrón que tenía la campana de tienda antes del fix de hoy. Cualquier tienda sin `StoreAlertSettings` configurado veía en esa card un número de "productos por vencer" inflado respecto a lo que realmente correspondía según el override de cada producto (el mismo caso de los dos "Coca" aplicaba acá también). ~~**Fix propuesto:** mismo tratamiento que el Hallazgo 1 — traer los batches candidatos con su `product.expiryAlertDaysOverride` y clasificar con `deriveExpiryStatus` en vez de un único filtro de fecha SQL con umbral de tienda.~~
   **Resuelto (2026-10-21):** en vez de duplicar la lógica de clasificación una segunda vez, se extrajo a un service compartido nuevo, [`classify-store-batch-alerts.service.ts`](../features/product-expiry/services/classify-store-batch-alerts.service.ts) (`classifyStoreBatchAlertsService(storeId)`), que trae **todos** los lotes activos de la tienda (sin tope de cantidad — a diferencia del pool de candidatos del Hallazgo 1, acá un conteo necesita ser exacto, no aproximado), resuelve el umbral efectivo de cada uno y clasifica con `deriveExpiryStatus`. Tanto `getStoreAlertItemsData` (bell, Hallazgo 1) como `getExpiryAlertCountData` (esta card) ahora delegan en ese mismo service — `getExpiryAlertCountData` quedó en una línea: `const { expired, nearExpiry } = await classifyStoreBatchAlertsService(storeId); return { nearExpiry: nearExpiry.length, expired: expired.length };`. Se confirmó explícitamente con el usuario que esta card **no** debe tener en cuenta los descartes (`StoreAlertDismissal`) de la campana — son conteos independientes a propósito, por eso `getExpiryAlertCountData` no recibe `userId`. La firma pública no cambió, así que `get-store-detail.action.ts`/`admin-panel-section.tsx` no necesitaron ningún cambio. Tests nuevos en [`classify-store-batch-alerts.service.test.ts`](../features/product-expiry/__tests__/classify-store-batch-alerts.service.test.ts) (reproduce el caso real de los "Coca", fallback correcto a 7, sin tope de cantidad) y [`get-expiry-alert-count.data.test.ts`](../features/product-expiry/__tests__/get-expiry-alert-count.data.test.ts) (confirma la delegación sin `userId`). `get-store-alert-items.data.test.ts` se reescribió para mockear el service compartido en vez de las queries de Prisma inline. Suite completa de `features/stores` y `features/product-expiry` (28 archivos, 149 tests) y `tsc --noEmit` del proyecto, verificados en verde.

4. ✅ 🟡 **`DEFAULT_ALERT_BADGE_THRESHOLD_DAYS` (30) no tenía ningún caso de uso legítimo que justificara diferir del default canónico (`DEFAULT_EXPIRY_THRESHOLD_DAYS`, 7, el mismo que ya está en el schema de Prisma vía `@default(7)`).** Se investigó si tenía un propósito real distinto (ej. ventana de aviso más amplia antes de borrar una sucursal) — no era así: su único consumidor activo era `get-expiry-alert-count.data.ts` (Hallazgo 3), que es conceptualmente el mismo contador que el bell, no algo con semántica distinta. ~~**Fix propuesto:** una vez resuelto el Hallazgo 3, eliminar `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS` de [`defaults.ts`](../features/product-expiry/constants/defaults.ts) — no debería quedar ningún consumidor.~~
   **Resuelto (2026-10-21):** eliminada de [`defaults.ts`](../features/product-expiry/constants/defaults.ts) y de su export en `features/product-expiry/constants/index.ts`. Confirmado por grep post-fix: cero referencias en código, solo quedan menciones históricas en specs de `agent-os/` (no se tocan, son registro histórico). Con esto, los 4 hallazgos de este documento quedan resueltos.
