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

- **`constants/locale-format.constants.ts`**: `INTL_LOCALE_BY_APP_LOCALE` (`es → es-AR`; `en` usa la región de formato fija `AR` según las secciones 7 y 9, no `en-US`: a decidir en 3k-a qué etiqueta de `Intl` lo implementa, y como los presets llevan el mes escrito el orden día/mes no se confunde), `BUSINESS_TIME_ZONE`, y los presets de formato (`numeric`: `20/10/2026`, `short`: `20 oct 2026`, `long`: `20 de octubre de 2026`, `dayMonth`: `20 oct`, sin año, para listas compactas como las campanas, `dateTime`: con hora).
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
| 3k-g | Los 29 archivos con `es-AR` escrito a mano (sección 2.2) que 3k-b no reemplaza por tener su propio formato inline, incluidas las campanas `account-notification-bell` y `store-notifier-button`: pasan al formateador con `useLocale()`, preset `dayMonth` y `kind: 'instant'` (`createdAt`) o `'calendar'` (`expiryDate`, UTC fija) | Medio |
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
5. Campanas (3k-g): con `/en` la fecha sale "Nov 24" y con `/es` "24 nov"; una notificación creada entre las 21:00 y las 23:59 (Argentina) muestra el día correcto; un vencimiento no se corre un día.
6. Correr los tests nuevos de 3k-a.

## 6. Decisiones que faltan

1. **Zona de negocio:** fija `America/Argentina/Buenos_Aires` (simple, es lo que se hace hoy) o por tienda (más correcto si hay tiendas en otros países, pero requiere guardar la zona de cada tienda).
2. **Inglés:** ya no se resuelve con `en-US`/`en-GB` sino separando idioma y región (ver sección 7). Queda decidir si la región de formato es fija `AR` o configurable por usuario.
3. **Tablas con fecha numérica** (`payment-card-row`, `format.utils`): mantener `20/10/2026` o pasar todo a `20 oct 2026`. Propuesta: preservar cada formato con el preset `numeric` y decidir el cambio en una rama visual aparte.
4. **Emails y PDF:** incluirlos en una 3k-f con su propio criterio de idioma, o dejarlos fuera.

## 7. Escenarios de uso reales (idioma ≠ país ≠ zona horaria)

El idioma de la interfaz (`es`/`en`, viene de la URL) es **solo una de tres cosas** que influyen en cómo se muestra un dato. Hoy el código las mezcla. Conviene separarlas:

| Cosa | De dónde sale | Qué controla |
|---|---|---|
| Idioma | URL (`/es`, `/en`) | Textos, nombres de mes y día, "hace 2 días" |
| Región de formato | Hoy no existe; propuesta: fija `AR` hasta que haya preferencia de usuario | Orden día/mes, separador decimal |
| Zona horaria de los datos | Hoy no existe en tienda ni usuario; propuesta: `America/Argentina/Buenos_Aires` | A qué hora y qué día ocurrió algo |

Datos que ya existen y **no deben depender del idioma**: la moneda (`currency` en órdenes y pagos). Un pago en `ARS` se muestra como pesos aunque la interfaz esté en inglés.

### Escenarios

| Quién | Qué ve | Criterio |
|---|---|---|
| Usuario en Argentina, interfaz en español | Todo en formato argentino | Caso base, no cambia |
| Usuario en Argentina, interfaz en **inglés** | Textos en inglés, pero **mismo día y hora y misma separación** que el resto del negocio | El idioma no cambia la zona ni la región. Usar nombres de mes (`20 Oct 2026`) y no `10/20/2026`, que un argentino leería como mes 20 |
| Usuario en EE. UU., interfaz en inglés o español, viendo una tienda argentina | La orden de las 10:28 se ve **10:28**, igual que para el dueño | Los datos de negocio (órdenes, pagos, cierres de caja, horarios de sucursal) se muestran en la zona de la tienda. Si cada espectador viera su zona, el dueño en Buenos Aires y su contador en Nueva York hablarían de horas distintas para la misma venta |
| Usuario en el exterior con interfaz en español | Español, formato argentino | Es una app para tiendas argentinas (Mercado Pago, `ARS`); `es-AR` es coherente. `es-US` usa punto decimal y confundiría con los precios |

### Qué implica para el diseño

1. **No derivar región ni zona del idioma.** `en` no significa EE. UU. La asociación `en → en-US` que hay hoy en 2 archivos de billing se reemplaza por una región fija configurable, con el idioma solo para los textos.
2. **Preferir formatos con mes escrito** (`20 oct 2026`, `Oct 20, 2026`) en toda la interfaz. El formato numérico (`20/10/2026`) es el único ambiguo entre regiones; queda como preset opcional solo en tablas en español.
3. **La zona horaria de negocio es un dato, no una suposición.** Hoy es una constante porque todas las tiendas son argentinas. Si alguna vez hay tiendas en otro país, hay que agregar `timeZone` (y `country`) a `Store`. La constante única `BUSINESS_TIME_ZONE` permite ese cambio en un solo lugar.
4. **Decisión futura (no de esta rama):** una preferencia de usuario "mostrar fechas en mi zona horaria". Requiere leer la zona del navegador solo después de montar el componente, porque si el servidor la desconoce vuelve el error de hidratación.
5. **Probar** cada escenario: `/en` con el navegador en zona de Buenos Aires, `/en` con el sistema operativo en zona de Nueva York (la hora mostrada no debe cambiar) y `/es` con el sistema en otra zona.

## 8. Opción B: guardar en UTC y mostrar en la zona de cada persona

Es el patrón estándar y no requiere guardar datos nuevos.

**Qué se guarda.** Nada nuevo. Los instantes (`createdAt`, `paidAt`) ya quedan en UTC en la base (Prisma/Postgres). Lo único que hace falta es saber en qué zona mostrarlos.

**De dónde sale la zona** (en este orden, la primera que exista):

1. **Cookie `tz`** con la zona del navegador (`Intl.DateTimeFormat().resolvedOptions().timeZone`, p. ej. `America/New_York`). Un componente cliente chico la escribe la primera vez y cuando cambia. Es lo más exacto: refleja la zona real del dispositivo, incluso si viaja o usa VPN.
2. **Cabecera `x-vercel-ip-timezone`** que Vercel agrega a cada request según la IP. Sirve solo para la primera visita, antes de que exista la cookie. No hace falta librería, pero es aproximada (VPN, redes corporativas).
3. **`BUSINESS_TIME_ZONE`** (`America/Argentina/Buenos_Aires`) si no hay ninguna.

La IP sola no conviene: es aproximada, depende de la infraestructura y es dato personal. El navegador es la fuente confiable.

**Cómo se conecta, sin inventar nada.** `next-intl` (v4.3.4, ya instalado) acepta `timeZone` en `i18n/request.ts` y lo aplica igual en servidor y cliente a todo lo que se formatee con `useFormatter()` / `getFormatter()`. Hoy `request.ts` no la define, así que `next-intl` cae a la zona del servidor (UTC), que es la causa del desfase. La propuesta: leer la cookie `tz` ahí (validándola contra una lista de zonas válidas) y devolverla como `timeZone`. Con eso el servidor y el cliente renderizan con la **misma** zona y no hay error de hidratación.

**Por qué esto cubre "que cada país transforme su caso".** Cada persona ve las horas en su propia zona sin que la app conozca su país. Alguien en Nueva York ve la venta de las 10:28 de Buenos Aires como 09:28; alguien en Madrid, como 14:28.

### Lo que NO se transforma (aunque se use la opción B)

| Dato | Zona | Motivo |
|---|---|---|
| Fecha de calendario (vencimiento de lote, entrega programada) | `UTC` fija | Es un día, no un momento. Si se la convierte, se corre al día anterior |
| Agrupaciones por día (analíticas, cierre de caja, "ventas de hoy") | `BUSINESS_TIME_ZONE` fija | Si cada espectador agrupara por su zona, el total "de hoy" cambiaría según quién mire. Las cifras del negocio deben coincidir para todos |
| Horarios de apertura de una sucursal | Zona de la sucursal | "Abre a las 9" significa las 9 del local, no las 9 de quien mira |

### Costos y riesgos

- **Primera visita:** si no hay cookie, se usa la cabecera de Vercel; si tampoco, Buenos Aires. Cuando el navegador informe una zona distinta, se guarda la cookie y se refresca una vez.
- **Páginas dinámicas:** leer la cookie en `request.ts` vuelve dinámicas las rutas que formatean fechas. El área privada ya es dinámica (requiere sesión). La landing y las páginas públicas no formatean fechas de usuario.
- **Más para probar:** hay que revisar la misma pantalla con el sistema operativo en tres zonas.
- **Mensajes para el usuario:** conviene mostrar la zona (`GMT-3`) en el detalle de una orden cuando difiera de la de la tienda, para que quien compare con el dueño sepa por qué ve otra hora.

### Comparación con la opción A (zona de negocio fija)

| | A: zona fija | B: zona del navegador |
|---|---|---|
| Datos nuevos | Ninguno | Una cookie |
| Hidratación | Resuelta | Resuelta (con la cookie en `request.ts`) |
| El dueño y su contador ven la misma hora | Sí | No, cada uno la suya |
| Sirve si hay tiendas en otros países | No sin agregar `timeZone` a `Store` | Sí |
| Esfuerzo | Menor | Mayor (cookie, validación, pruebas en varias zonas) |

**Recomendación:** empezar con A en la sub-rama 3k-a (núcleo) y dejar el punto de entrada preparado para B: que `timeZone` salga de **una sola función** (`resolveDisplayTimeZone()`), hoy devolviendo la constante. Pasar a B después significa cambiar esa función y sumar la cookie, sin tocar ningún componente.

## 9. Decisión tomada (2026-10-21)

1. **3k usa la zona fija `America/Argentina/Buenos_Aires`** para los instantes, UTC fijo para fechas de calendario, y región de formato fija `AR`. Nada de zona del navegador en esta rama.
2. **Todo pasa por una sola función**, `resolveDisplayTimeZone()`, que hoy devuelve la constante. Ningún componente decide la zona por su cuenta.
3. **La opción B (zona de cada persona) queda para una rama posterior.** Cuando se haga, la cadena de respaldo es: cookie `tz` del navegador → cabecera `x-vercel-ip-timezone` → Buenos Aires. Si el usuario rechaza o no puede guardar la cookie, la app sigue mostrando una hora válida.
4. **Pendiente de confirmar antes de la opción B:** si la cookie `tz` entra como cookie funcional (sin consentimiento) según la política de cookies de la app y el banner (`features/global/components/cookie-banner`).
