# Formateo de fechas y números por idioma (rama 3k)

Análisis hecho el 2026-10-21 sobre `dev` v0.104.6. **No hay código cambiado todavía**: este documento es el insumo para la rama `refactor/locale-formatting` (3k). Excluye la tienda pública (`features/storefront`, `app/[locale]/s/...`) porque se va a rediseñar aparte.

## 1. Por qué existe esta rama

La app tiene dos idiomas (`es`, `en`, ver `i18n/routing.ts`) pero el formateo de fechas y números no sigue ese idioma ni una zona horaria única. Pasan tres cosas distintas:

1. **Un usuario en inglés ve fechas en formato argentino.** El locale está escrito a mano en el código (`'es-AR'`).
2. **Error de hidratación.** El servidor corre en UTC y el navegador en Argentina (UTC−3). Si la fecha se formatea sin zona fija, el texto del servidor y el del cliente no coinciden. Pasó en `/orders` en móvil (arreglado puntualmente en `formatOrderDate`, v0.104.6).
3. **Día equivocado.** Una hora entre las 21:00 y la medianoche en Argentina ya es "mañana" en UTC. En fechas sin hora, ni siquiera salta error: se muestra otro día.

Además hay textos de fecha que ni siquiera pasan por `Intl`: `date-fns` `formatDistanceToNow` sin locale muestra "1 day ago" aun en español (se ve en el Historial).

## 2. Inventario (63 archivos con formateo, fuera de storefront y tests)

| Qué | Archivos |
|---|---|
| `toLocaleDateString` | 28 |
| `toLocaleString` | 15 |
| `Intl.DateTimeFormat` | 13 |
| `Intl.NumberFormat` | 6 |
| `date-fns` (`formatDistance...`) | 6 (solo 1 pasa locale `es`) |
| `Intl.RelativeTimeFormat` | 3 |
| `toLocaleTimeString` | 2 |
| `.toFixed(` (decimales sin localizar) | 13 |

Cómo eligen el idioma:

| Estrategia | Archivos | Estado |
|---|---|---|
| Locale escrito a mano `'es-AR'` | 29 | Funciona solo para español |
| Locale escrito a mano `'es-ES'` | 5 | Inconsistente con el resto (`es-AR`) |
| Sin locale (usa el del entorno) | 14 | Servidor y navegador pueden diferir: riesgo de hidratación |
| Locale por variable (`useLocale`, props) | 12 | Es el patrón correcto, pero cada uno arma su mapa `es → es-AR` (2 copias idénticas en billing) |
| Zona horaria fijada a mano (`timeZone: 'UTC'`) | 6 | Correcto para fechas de calendario, repetido a mano |

### 2.1 Helpers de fecha duplicados

Ya hay un global: `features/global/utils/date-formatting.ts` (`formatShortDate`, `formatAbsoluteDate`, `formatDateTime`, `formatRelativeDate`), usado por 9 archivos. Pero conviven copias locales con pequeñas diferencias:

- `formatDate` local: `billing/payment-card-row` (numérico `20/10/2026`), `employees/employee-card-row` (es-ES), `employees/invitation-card-row` (es-ES), `sale-events/sale-events-table` (es-AR corto).
- `stores/utils/format.utils.ts` → `formatDate(date, 'short' | 'long')`.
- `sales/utils/format-order-date.ts` (con zona fija desde v0.104.6) y `sales/utils/order-timeline.utils.ts` → `formatEventDate`.
- `billing/utils/subscription-status-card.utils.ts` → `formatDateForArgentina`; `billing/utils/invoice-pdf-template.ts` → `formatDateAR` y `formatLongDateAR`.
- `global/utils/format-time.ts` → `formatTime` (solo hora).

### 2.2 Archivos con locale fijo `es-AR` (29)

`auth/claimable-order-card`, `auth/global-buyer-order-card`, `billing/plan-card`, `billing/handle-subscription-preapproval-updated.service`, `billing/invoice-pdf-template`, `global/email-templates/ChargebackNotificationEmail`, `marketplace/mp-account-balance-card`, `marketplace/mp-recent-payments-table`, `notifications/account-notification-bell`, `notifications/notification-item-row`, `product-expiry/expiry-tracked-section`, `product-expiry/report-batch-dialog`, `products/create-form/scan-product-content`, `profile/request-deletion.action`, `sale-events/sale-events-table`, `sale-events/generate-flyer.service`, `sales/order-detail/add-payment-dialog`, `sales/order-detail/fulfillment-card`, `sales/order-detail/order-detail-fulfillment`, `sales/order-detail/order-details-card`, `sales/order-detail/payment-card-row`, `sales/order-detail/refund-order-dialog`, `sales/pos-last-orders-drawer`, `sales/pos-last-orders`, `sales/utils/format-order-date`, `sales/utils/order-timeline.utils`, `sales/utils/receipt-format`, `stores/store-notifier-button`, `stores/utils/format.utils`.

### 2.3 Archivos con locale `es-ES` (5)

`employees/employee-card-row`, `employees/invitation-card-row`, `global/email-templates/EmailFooter`, `products/product-data-table`, `products/product-reviews`.

### 2.4 Archivos sin locale explícito (14)

`app/[locale]/(private)/profile/account/page`, `activity-log/activity-log-card-row`, `ai-assistant/conversation-list-view`, `ai-assistant/constants/ai-assistant.constants`, `legal/legal-edit-form`, `marketplace/mercadopago-connect-card`, `profile/services/deletion.service`, `sales/checkout-form/item-suffixes/date-item`, `sales/utils/scheduled-date`, `shadcn/ui/calendar`, `shadcn/ui/chart`, `stores/branch-card-default`, `stores/branch-card-row`, `stores/branch-stock-summary-stats`.

`shadcn/ui/calendar` y `shadcn/ui/chart` son de la librería base: se evalúan aparte y probablemente no se tocan.

### 2.5 `date-fns` sin locale (6)

`activity-log/activity-log-card-default`, `activity-log/activity-log-card-row`, `notifications/notification-item-row`, `products/data/get-product-sales-stats.data`, `sale-events/sale-event-detail-sheet` (único con `es`), `sales/pos-last-orders-drawer`.

## 3. Hallazgo de diseño: hay dos tipos de fecha

Un solo formateador no alcanza porque los valores guardados son de dos naturalezas:

| Tipo | Ejemplo | Cómo se guarda | Zona correcta |
|---|---|---|---|
| **Instante** | creada, pagada, enviada | momento exacto (UTC) | Una zona de negocio fija (`America/Argentina/Buenos_Aires`) para que servidor y cliente coincidan |
| **Fecha de calendario** | vencimiento de un lote, entrega programada | medianoche UTC | `UTC`, porque convertirla a Argentina la corre al día anterior |

Hoy los 6 archivos con `timeZone: 'UTC'` ya resolvieron el segundo caso a mano. El primer caso no tiene solución en ningún lado salvo `formatOrderDate`.

## 4. Propuesta

### 4.1 Núcleo (todo en `features/global/`, nada suelto en componentes)

- **`constants/locale-format.constants.ts`**: `INTL_LOCALE_BY_APP_LOCALE` (`es → es-AR`, `en → en-US`), `BUSINESS_TIME_ZONE`, y los presets de formato (`numeric`: `20/10/2026`, `short`: `20 oct 2026`, `long`: `20 de octubre de 2026`, `dateTime`: con hora).
- **`utils/date-formatting.ts`** (ampliar el existente): una función base `formatDate(value, { preset, kind: 'instant' | 'calendar', locale })`. La zona sale de `kind`. Normaliza los espacios especiales (`\s`). Las funciones actuales (`formatShortDate`, etc.) se mantienen como atajos para no romper a los 9 usuarios.
- **`hooks/use-date-formatter.ts`**: devuelve el formateador ya atado a `useLocale()`, para componentes cliente. Para servidor, una versión que recibe el locale de `getLocale()`.
- **Fecha relativa**: un `formatRelative(value, locale)` con `Intl.RelativeTimeFormat` para reemplazar `date-fns formatDistanceToNow` ("hace 1 día" en vez de "1 day ago"), y evitar cargar los locales de `date-fns`.

### 4.2 Sub-ramas sugeridas (en este orden)

| Sub-rama | Alcance | Riesgo |
|---|---|---|
| 3k-a | Núcleo + tests unitarios (instante vs calendario, es/en, hora 21:00–23:59 Argentina, espacios especiales) | Bajo, no toca pantallas |
| 3k-b | Reemplazar copias locales (`formatDate` ×5, `formatEventDate`, `formatOrderDate`, `format.utils`) por el global, **manteniendo el formato visible de cada tabla** | Medio, muchas pantallas |
| 3k-c | `date-fns` → `formatRelative` (Historial, notificaciones, POS) | Bajo |
| 3k-d | Los 14 archivos sin locale y los 5 con `es-ES` | Medio |
| 3k-e | Números: unificar `Intl.NumberFormat` y revisar los `.toFixed(` en UI | Bajo-medio |

### 4.3 Fuera de alcance (decidir antes)

- **`features/storefront` y `app/[locale]/s/`**: excluido, el estilo lo define el compañero.
- **Emails, PDF de factura y flyer** (`email-templates/*`, `invoice-pdf-template`, `generate-flyer.service`): el idioma depende del destinatario, no de la URL. Conviene tratarlos aparte.
- **`shadcn/ui/calendar` y `chart`**: son de la librería base.

## 5. Cómo probarlo (obligatorio, toca comportamiento)

1. Recorrer cada pantalla migrada en `/es` y en `/en`. El formato de `es` tiene que quedar **igual** al actual salvo donde se corrige una inconsistencia (`es-ES` → `es-AR`).
2. Buscar errores de hidratación en la consola al cargar con la ventana en ancho móvil y en escritorio.
3. Probar con una orden creada entre las 21:00 y las 23:59 (Argentina): tiene que mostrar el día correcto en servidor y cliente.
4. Probar un vencimiento (fecha de calendario): no tiene que correrse un día.
5. Correr los tests nuevos de 3k-a.

## 6. Decisiones que faltan

1. **Zona de negocio:** fija `America/Argentina/Buenos_Aires` (simple, es lo que se hace hoy) o por tienda (más correcto si hay tiendas en otros países, pero requiere guardar la zona de cada tienda).
2. **Inglés:** `en-US` (como usan hoy las 2 copias de billing) o `en-GB`. Cambia el orden día/mes.
3. **Tablas con fecha numérica** (`payment-card-row`, `format.utils`): mantener `20/10/2026` o pasar todo a `20 oct 2026`. Propuesta: preservar cada formato con el preset `numeric` y decidir el cambio en una rama visual aparte.
4. **Emails y PDF:** incluirlos en una 3k-f con su propio criterio de idioma, o dejarlos fuera.
