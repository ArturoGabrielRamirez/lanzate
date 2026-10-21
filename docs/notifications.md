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
- **Override por producto** → columna `Product.expiryAlertDaysOverride`, seteado vía [`handle-update-expiry-alert-days.action.ts`](../features/product-expiry/actions/handle-update-expiry-alert-days.action.ts). Gana siempre sobre el umbral de tienda cuando está seteado.

### C) Otros consumidores del mismo concepto de "alerta de vencimiento" (no son campana, pero comparten override/threshold)
- **Tabla de lotes** (`/products/expiry` y la pestaña de Lotes del detalle de producto) → `get-batches-by-store.service.ts` / `get-batches-by-product.service.ts` → `deriveExpiryStatus` (resuelve el override correctamente, es la implementación canónica).
- **Alta de lote** → `create-batch.service.ts` (resuelve el override correctamente).
- **Lote más próximo a vencer en checkout/POS** → `get-nearest-expiry-batch.action.ts` (resuelve el override correctamente).
- **Card "Vencimientos" en `/stores/{subdomain}/operations`** → `get-store-detail.action.ts` → [`get-expiry-alert-count.data.ts`](../features/product-expiry/data/get-expiry-alert-count.data.ts) → renderizada en [`admin-panel-section.tsx`](../features/stores/components/admin-panel-section.tsx). **No resuelve el override** — ver Hallazgo 3.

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

**Lectura — alertas itemizadas** (`getStoreAlertItemsData`): trae hasta 200 lotes candidatos (`quantity > 0`, sin filtro de fecha en SQL porque el umbral varía por producto), resuelve el umbral efectivo de cada uno (`product.expiryAlertDaysOverride ?? storeThreshold ?? 7`), clasifica con `deriveExpiryStatus` (la misma función que usa la tabla de lotes), descarta `OK`, excluye lo descartado por ese usuario puntual, y recorta a 10 por tipo para mostrar.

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

## Qué queda explícitamente diferido (no implementado, decisión consciente)

- **Agrupamiento/roll-up de notificaciones de alto volumen** en la campana global (ej. "5 pedidos nuevos en Tienda X") si el feed se vuelve ruidoso para un owner con varias tiendas activas — no hay evidencia de volumen real todavía como para diseñarlo.
- **Dedupe de `fireNotification`** si `create-pos-order.action.ts` se reintenta por timeout de red — el service ya es idempotente por `clientReferenceId`, pero la notificación en sí no chequea duplicados.
- **Filtro por `storeId` en `/notifications`** — hoy "ver toda la actividad" desde la campana de tienda linkea a `/notifications?category=operational`, que es cross-tienda. Agregar el filtro es trivial (un parámetro más) pero no se hizo.
- **Unificación de la 3ra campana** (follow requests) con las otras dos — explícitamente fuera de alcance, pedido del usuario.

## Observaciones

- `StoreTopNavProps.notificationsData` sigue siendo un prop que se pasa pero nunca se renderiza en `store-top-nav.tsx` (confirmado de nuevo con el código actual) — deuda preexistente documentada antes de esta sesión, no tocada.
- Hay una línea muerta comentada en `layout.tsx` (`{/* <StoreAdminSidebar ... expiryAlertCount={expiryAlertCount} /> */}`) que referencia una variable que ya ni siquiera existe en ese scope — inofensiva, candidata a limpieza menor si se toca ese archivo por otra razón.
- Antes de que una tienda visite `/settings/alerts` al menos una vez, no existe fila de `StoreAlertSettings` — todo el sistema (bell, tabla de lotes, y ahora también debería el card de `/operations`) cae al default canónico `DEFAULT_EXPIRY_THRESHOLD_DAYS = 7`, no al que usaba el viejo `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS = 30`.

---

## Hallazgos

Numeración propia de este documento (empieza en 1). Severidad: 🔴 bug/contradicción confirmada en código, 🟡 gap real pero de menor impacto, ⚪ cosa a verificar o decisión de producto pendiente.

1. ✅ 🔴 **El bell de tienda no resolvía el override por producto (`Product.expiryAlertDaysOverride`) — solo miraba el umbral de tienda, con fallback a 30 días en vez de 7, mostrando lotes como "por vencer" semanas antes de que correspondiera según su propia configuración.** Confirmado con datos reales de la tienda "Lo de Mauri": dos productos "Coca" con `expiryAlertDaysOverride = 7`, lotes venciendo en 15 y 28 días, sin ninguna fila en `StoreAlertSettings` (cae al default). Con el fallback viejo de 30 días, `thresholdDate = hoy+30` cubría ambas fechas → ambos lotes aparecían como `NEAR_EXPIRY` cuando en realidad, con el override real de 7 días, ninguno debería estar marcado todavía.
   **Resuelto (2026-10-21):** [`get-store-alert-items.data.ts`](../features/stores/data/get-store-alert-items.data.ts) reescrito para traer un pool de lotes candidatos (`quantity > 0`, sin filtro de fecha en SQL — no se puede, el umbral varía por producto) y clasificar cada uno en JS con `deriveExpiryStatus` (la misma función que ya usa correctamente la tabla de lotes), resolviendo el umbral efectivo como `product.expiryAlertDaysOverride ?? storeThreshold ?? DEFAULT_EXPIRY_THRESHOLD_DAYS` (7, no 30). Tests de regresión en [`get-store-alert-items.data.test.ts`](../features/stores/__tests__/get-store-alert-items.data.test.ts) que reproducen el caso real (override 7, batch a 18 días → no debe aparecer) y confirman el fallback correcto a 7 cuando no hay override ni config de tienda.

2. ✅ 🔴 **Las fechas de vencimiento en la campana de tienda se mostraban un día antes de la fecha real, por conversión de timezone.** `item.expiryDate.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })` sin `timeZone: 'UTC'` — un lote guardado como `2026-11-05 00:00:00` (medianoche UTC) se convierte a hora de Argentina (UTC-3) antes de formatear, mostrando "04-nov" en vez de "05-nov". Mismo bug ya parchado antes en otro componente del mismo feature ([`expiry-tracked-section.tsx`](../features/product-expiry/components/expiry-tracked-section.tsx), con el comentario `timeZone: 'UTC' prevents the UTC-midnight date from shifting back one day`), pero no se había aplicado en el código nuevo de la campana.
   **Resuelto (2026-10-21):** agregado `timeZone: 'UTC'` en [`store-notifier-button.tsx`](../features/stores/components/store-notifier-button.tsx), con el mismo comentario explicativo que la referencia original.

3. 🔴 **`getExpiryAlertCountData` (card "Vencimientos" de `/stores/{subdomain}/operations`) tiene el mismo bug que el Hallazgo 1, todavía sin corregir.** [`get-expiry-alert-count.data.ts`](../features/product-expiry/data/get-expiry-alert-count.data.ts): usa `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS` (30) como fallback y nunca resuelve `product.expiryAlertDaysOverride` — exactamente el mismo patrón que tenía la campana de tienda antes del fix de hoy. Cualquier tienda sin `StoreAlertSettings` configurado va a ver en esa card un número de "productos por vencer" inflado respecto a lo que realmente corresponde según el override de cada producto (el mismo caso de los dos "Coca" aplicaría acá también). **Fix propuesto:** mismo tratamiento que el Hallazgo 1 — traer los batches candidatos con su `product.expiryAlertDaysOverride` y clasificar con `deriveExpiryStatus` en vez de un único filtro de fecha SQL con umbral de tienda.

4. 🟡 **`DEFAULT_ALERT_BADGE_THRESHOLD_DAYS` (30) no tiene ningún caso de uso legítimo que justifique diferir del default canónico (`DEFAULT_EXPIRY_THRESHOLD_DAYS`, 7, el mismo que ya está en el schema de Prisma vía `@default(7)`).** Se investigó si tenía un propósito real distinto (ej. ventana de aviso más amplia antes de borrar una sucursal) — no es así: su único consumidor activo hoy es `get-expiry-alert-count.data.ts` (Hallazgo 3), que es conceptualmente el mismo contador que el bell, no algo con semántica distinta. **Fix propuesto:** una vez resuelto el Hallazgo 3, eliminar `DEFAULT_ALERT_BADGE_THRESHOLD_DAYS` de [`defaults.ts`](../features/product-expiry/constants/defaults.ts) — no debería quedar ningún consumidor.
