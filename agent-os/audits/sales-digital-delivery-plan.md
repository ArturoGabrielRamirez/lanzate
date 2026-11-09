# Entrega de productos digitales — plan técnico

**Estado: las 7 fases hechas (2026-11-08); los cuatro pendientes cerrados (2026-11-09, ver "Pendientes cerrados" al final). Falta la prueba manual (sección DG de `pos-manual-test-plan.md`, DG.1 a DG.27) y correr los `*.dbtest.ts` cuando haya base de pruebas.** Diseño cerrado en [`sales-digital-delivery-design.md`](sales-digital-delivery-design.md): este documento dice cómo se construye.

> Antes de implementar cada fase, volvé a leer los archivos citados: otras sesiones trabajan en este mismo checkout y los números de línea se mueven.

## Resumen de lo decidido

- El servidor arma las entregas según `Product.isDigital`: solo físicos → como hoy; solo digitales → una entrega `DIGITAL`, sin sucursal de retiro, sin dirección, envío 0; mixto → dos entregas.
- Los digitales son siempre ilimitados, cualquier sucursal de la tienda los vende, tope de 1 por línea, en la tienda y en el POS.
- La entrega digital **se libera sola cuando el pedido queda cobrado del todo** y sale un email al comprador. "Hacer disponible" queda para el pedido sin cobrar del todo (D9).
- El archivo sigue siendo un **link externo** que carga el vendedor. El comprador nunca lo recibe: recibe una **URL de Lanzate** que valida cada descarga contra la base y recién ahí redirige.
- **Límite de descargas por compra** (por línea del pedido), sobre esa URL. **Sin vencimiento.**
- Manda el archivo de la **variante**; si no tiene, el del producto.
- Cancelar el pedido o devolver la línea digital **revoca** el acceso.
- En el POS, un carrito con digitales **exige el email** del comprador.
- Botón **"Reenviar link"** en el panel.
- Fuera de alcance: mostrar las compras del POS en "Mis pedidos" de la tienda (feature futuro de clientes).

## Cómo queda armado

### Modelo nuevo: `DigitalDownloadGrant`

Un permiso de descarga por cada línea digital de un pedido liberado.

| Columna | Para qué |
|---|---|
| `id` | cuid |
| `token` | `String @unique`, 32 bytes aleatorios en base64url (`crypto.randomBytes`). Es la llave de la URL, igual que el id del pedido en la página de seguimiento. |
| `orderItemId` | `@unique`, FK a `OrderItem`. Uno por línea (el tope de 1 por línea hace que línea = unidad). |
| `fulfillmentId` | FK a `OrderFulfillment` (la entrega `DIGITAL`). |
| `downloadLimit` | `Int?`, copiado del archivo (variante → producto) al liberar. `null` = sin límite. |
| `downloadCount` | `Int @default(0)` |
| `revokedAt` | `DateTime?`: devolución de esa línea, cancelación o "Revocar acceso". |
| `emailSentAt` | `DateTime?`: para no mandar dos veces y para saber si "Reenviar" hace falta. |
| `lastDownloadAt`, `createdAt` | |

- **El link real no se copia:** se resuelve en cada descarga desde la variante o el producto. Si el vendedor arregla un link roto, los que ya compraron lo reciben arreglado.
- `DigitalProduct.downloadCount`, `DigitalProduct.expirationDate`, `ProductVariant.expirationDate` y los campos `downloadUrl` / `downloadLimit` / `downloadCount` / `expiresAt` de `OrderFulfillment` quedan **sin uso** (sin migración que los borre; se puede limpiar después). *Decisión del usuario (2026-11-09): se dejan como están, sin migración.*

### Ciclo de vida

```
Pedido creado ── entrega DIGITAL en PENDING, sin grants
   │
   ├─ el pedido queda PAID ──► releaseDigitalFulfillments: AVAILABLE / COMPLETED,
   │                           un grant por línea digital, evento "liberado automáticamente"
   │                           └─ después del commit: email con las URLs de Lanzate
   │
   ├─ "Hacer disponible" sin cobrar del todo (D9) ──► lo mismo, a mano
   │
   ├─ primera descarga ──► digitalStatus DELIVERED (el panel muestra "Descargado")
   │
   └─ cancelación / devolución de la línea / "Revocar acceso" ──► grant.revokedAt;
                           si no queda ninguna línea viva, la entrega pasa a REVOKED
```

## Fases

Cada fase es un commit (o varios) que deja todo andando. El orden importa: la 2 necesita el modelo de la 1, y la 3 necesita los grants.

### Fase 1 — Modelo, archivo y formularios del producto — ✅ hecha (2026-11-08)

> **Cómo quedó:** migración `20261108233740_digital_download_grants`; `resolveDigitalFile` en `features/products/utils/resolve-digital-file.ts` (test en `__tests__/features/products/resolve-digital-file.test.ts`). El vencimiento salió de los formularios, del detalle de la variante, de los esquemas, de los tipos y de todo lo que guarda o duplica un producto. El límite tiene el texto nuevo en los dos formularios y el de la variante pide mínimo 1. Se borraron el servicio, la acción, el esquema, los datos y los mensajes de la descarga vieja, y su test de integración.
> **De paso:** al editar un producto simple digital, borrar el límite no lo borraba (`downloadLimit ?? undefined` deja el valor viejo en Prisma); `update-full-product.data.ts` ahora guarda `null`. Nota: para un producto **sin variantes** el formulario guarda el archivo en la variante oculta, no en `DigitalProduct` (lo confirma `create-product-form.test.ts`), así que `resolveDigitalFile` la encuentra primero.

1. **Migración:** `DigitalDownloadGrant` (con sus índices y FKs, `onDelete: Cascade` desde `OrderItem`).
2. **`resolveDigitalFile(variant, digitalProduct)`** (`features/products/utils/`): devuelve `{ url, fileName, downloadLimit }` o `null`. Manda la variante si tiene `downloadUrl`; si no, `DigitalProduct`. Test unitario.
3. **Sacar el vencimiento** de los formularios y de lo que se guarda:
   - `options-variants-step.tsx` (campos digitales del paso de variantes), `edit-variant-form.tsx`, `product-details-card.tsx` / `variant-details-card.tsx` (detalle del panel).
   - `product.schema.ts`, `edit-variant.schema.ts`, `create-product-form.types.ts`, `edit-variant-form.types.ts`, y los `.data.ts` que escriben `expirationDate` (`create-full-product`, `update-full-product`, `duplicate-full-product`, `update-variant`): dejan de escribirlo.
4. **Texto del límite** en los dos formularios (ayuda debajo del campo): "Limita las veces que funciona el link que le mandamos al comprador. Si el comprador comparte la dirección real del archivo, no lo podemos controlar."
5. **Borrar lo que queda viejo:** `get-download-url.service.ts`, `get-download-url.action.ts`, `getDownloadUrlSchema`, `incrementDownloadCountData` y `get-download-url.integration.test.ts` (nadie los llama; los reemplaza la fase 4).

### Fase 2 — Crear el pedido con entregas digitales (servidor) — ✅ hecha (2026-11-08)

> **Cómo quedó:**
> - `resolveOrderLinesData` devuelve `isDigital` por línea, y ahora corre antes de los chequeos de sucursal (todavía dentro de la transacción, después del candado de la sucursal).
> - `planOrderFulfillments` (`features/sales/utils/plan-order-fulfillments.ts`) decide las entregas. El grupo de las líneas digitales es `DIGITAL_FULFILLMENT_GROUP`, y `createOrderFulfillmentsData` le arma su propia entrega `DIGITAL` en la sucursal del pedido.
> - Un pedido solo digital pasa a `fulfillmentType: 'DIGITAL'`, sin dirección, notas ni fecha programada. Los chequeos de retiro y envío no lo frenan porque comparan contra el tipo.
> - Reglas nuevas, con los mensajes `errors.order.digitalQuantityMax`, `digitalEmailRequired` y `fulfillmentTypeRequired`; sin conexión van como avisos `DIGITAL_QUANTITY_ADJUSTED` y `DIGITAL_EMAIL_MISSING`.
> - Envío: `computeOrderTotals` acepta `isDigital` por línea. Sin ninguna línea digital calcula todo igual que antes. La vista previa del POS marca los digitales desde la base (`getDigitalVariantIdsData`).
> - Reservas y stock: no hizo falta tocar nada. `reserveOrderInventoryData`, `validateVariantAvailabilityData` y `deductOrderStockData` ya saltean variantes ilimitadas.
> - Tests: `plan-order-fulfillments.test.ts`, casos nuevos en `compute-order-totals.test.ts` y en la paridad de esquemas, y `digital-order-fulfillments.dbtest.ts` (listo para `bun run test:db`, sin correr: no hay base de pruebas).
>
> ~~Hasta la fase 6, la pantalla de la tienda no sabe qué es digital~~: resuelto en la fase 6 (el checkout calcula el envío igual que el servidor).

Todo en `createOrderTransaction` y lo que llama, así vale para el POS (también sin conexión) y para la tienda (con cuenta e invitado).

1. **`resolveOrderLinesData`** (`resolve-order-lines.data.ts`) también trae `product.isDigital` y lo devuelve por línea.
2. **Reglas nuevas, antes de escribir nada:**
   - Una línea digital con cantidad mayor a 1, o la misma variante digital en dos líneas → `DIGITAL_QUANTITY_MAX`. Sin conexión: no se rechaza (la venta ya se cobró); se guarda con cantidad 1 en el grant y un aviso `DIGITAL_QUANTITY_ADJUSTED`.
   - Hay líneas digitales y no hay `customerEmail` → `DIGITAL_EMAIL_REQUIRED` (en la tienda nunca pasa: el esquema ya pide el email; el POS sí). Sin conexión: aviso `DIGITAL_EMAIL_MISSING` en lugar de rechazo; el vendedor lo completa con "Reenviar link".
3. **Armado de las entregas** (`createOrderFulfillmentsData` + una función pura nueva `planOrderFulfillments(lines, fulfillmentType)`, con test):
   - Solo digitales → una entrega `DIGITAL` (se ignora el `fulfillmentType` que mande la pantalla), `branchId` del pedido, sin dirección ni notas.
   - Mixto → `useMixedFulfillment` con un grupo `digital` para las líneas digitales. **Arreglo necesario:** hoy cada grupo copia el mismo `baseData`; el grupo digital tiene que salir con `type: 'DIGITAL'`, `digitalStatus: 'PENDING'`, sin dirección ni retiro en otra sucursal.
   - Solo físicos → como hoy.
4. **Chequeos de sucursal** (`supportsDelivery` / `supportsPickup` en `create-order-transaction.service.ts`): se aplican solo si hay líneas físicas. Un pedido solo digital no exige ninguno.
5. **Envío** (`computeShippingTotal`, `compute-order-totals.ts`, y quien lo llama: `pricePosCartService`, `preview-pos-cart.service.ts`, `checkout-totals.ts`): el umbral de envío gratis se mide sobre el subtotal de las líneas físicas; un pedido sin físicas paga 0.
6. **Esquemas:** `create-storefront-order.schema.ts` deja la forma de entrega opcional; el servidor rechaza su falta solo si hay líneas físicas (`FULFILLMENT_TYPE_REQUIRED`). `posOrderSchema` queda igual (la forma que manda el POS es la de los físicos).
7. **Reservas y stock:** los digitales son ilimitados, así que ni reservan ni descuentan. Revisar que `reserveOrderInventoryData` y `deductOrderStockData` salteen variantes sin control de stock (deberían; confirmarlo con un test).

### Fase 3 — Liberar al cobrar y el email — ✅ hecha (2026-11-08)

> **Cómo quedó:**
> - `releaseDigitalFulfillmentsData` (`features/sales/data/release-digital-fulfillments.data.ts`) corre dentro de `recalculateOrderPaymentStatus` cada vez que da `PAID` (también en el pedido de $0). No libera nada en un pedido cancelado.
> - Los permisos los crea `createDigitalGrantsData`, con el token de `generateDownloadToken` (32 bytes, base64url). "Hacer disponible" a mano también los crea (`update-order-fulfillment.service.ts`, paso 4b).
> - Email: plantilla `DigitalDownloadEmail` y `sendDigitalDownloadEmailService`, que nunca tira error. La URL la arma `buildDigitalDownloadUrl` (`/s/<subdominio>/descargas/<token>`, el mismo formato que `buildStorefrontOrderUrl`).
> - El email se manda, esperando la respuesta, desde `createOrderTransaction` (si hay digitales), `addOrderPaymentService` y `changeOrderPaymentMethodService` (si quedó `PAID`), `applyMpPaymentToOrderService` (que cubre el aviso de Mercado Pago, la conciliación y la vuelta del comprador) y `updateOrderFulfillmentService` (al hacer disponible).
> - No hay `replyTo`: la tienda no tiene un email propio en el modelo. El email le dice al comprador que le escriba a la tienda con el número de pedido.
> - Tests: `digital-download-email.test.tsx` (plantilla y URL) y `digital-release.dbtest.ts` (listo para `bun run test:db`, sin correr: no hay base de pruebas).
>
> ~~Hasta la fase 4 el link del email da 404~~: la página existe desde la fase 4.

1. **`releaseDigitalFulfillmentsData(tx, orderId, actorUserId | null)`** (`features/sales/data/`): para cada entrega `DIGITAL` en `PENDING` del pedido, la pasa a `AVAILABLE` / `COMPLETED` (mismo `updateMany` con guarda de estado que usa `updateOrderFulfillmentData`), crea los grants con `createMany({ skipDuplicates: true })` y deja un `FULFILLMENT_UPDATED` con `metadata.autoReleased: true`. Después, `maybeCompleteOrderLifecycle`.
2. **Dónde se llama:** dentro de `recalculateOrderPaymentStatus` cuando el resultado es `PAID`. Es el único lugar donde un pedido pasa a cobrado (lo usan el alta del POS, "Agregar pago", el aviso de Mercado Pago en sus tres caminos, "Cambiar medio" y la conciliación), así que ningún camino se queda afuera. Actor `null` = sistema. Los caminos de devolución también pasan por ahí, pero nunca dan `PAID`.
3. **"Hacer disponible" a mano** (`update-order-fulfillment.service.ts`, transición a `AVAILABLE`): crea los grants con la misma función (`createDigitalGrantsData`), así el pedido sin cobrar liberado a mano también tiene links.
4. **Email** (`sendDigitalDownloadEmailService(orderId)`, después del commit):
   - Toma los grants sin `emailSentAt` y sin revocar; si el pedido no tiene `customerEmail`, no hace nada.
   - Los "reserva" con `updateMany ... where emailSentAt null` antes de mandar (dos llamadas a la vez no mandan dos emails); si Resend falla, los vuelve a `null` y loguea.
   - Una plantilla nueva en `features/global/components/email-templates/` (como `OrdersClaimedEmail`): nombre de la tienda, número de pedido y, por producto, un botón a la URL de Lanzate. `replyTo` = email de la tienda.
   - **Quién lo llama:** cada servicio que puede dejar un pedido cobrado o liberarlo a mano, después de su transacción: alta del POS y de la tienda, agregar pago, cambiar medio, aplicar pago de Mercado Pago (aviso y conciliación) y actualizar entrega. Llamarlo de más es inofensivo (no encuentra grants pendientes).
5. **URL de Lanzate:** `https://<subdominio>.<dominio>/descargas/<token>`, con el helper que ya arma URLs de la tienda (buscar el que usan los `back_urls` de Mercado Pago).

### Fase 4 — La descarga — ✅ hecha (2026-11-08)

> **Cómo quedó:**
> - Página `app/[locale]/s/[subdomain]/descargas/[token]/page.tsx`, con `noindex`. Muestra el producto, el archivo y cuántas descargas quedan, o el motivo si no se puede: revocada, todavía no liberada, sin descargas o sin archivo. Un token de otra tienda da "no encontramos esta descarga".
> - La arma `getDigitalDownloadPageService`, que nunca pasa el link real a la página. Textos en `storefront.digitalDownload`.
> - Ruta `app/api/storefront/downloads/[token]/route.ts`: el `POST` cuenta y responde 303 al link real; si no se puede, vuelve a la página con `?error=`. El `GET` solo vuelve a la página y nunca cuenta.
> - `startDigitalDownloadService` no cuenta si no hay archivo o si el link no es `http(s)`.
> - `consumeDigitalDownloadData` cuenta en una sola sentencia SQL, solo si no está revocado, está bajo el límite y la entrega sigue disponible. La primera descarga pasa la entrega a `DELIVERED`.
> - Tests: `digital-download-block.test.ts`, `start-digital-download.test.ts`, y casos de descarga en `digital-release.dbtest.ts` (dos clicks a la vez con una sola descarga; revocado no cuenta).
> - Sin probar en el navegador: no había servidor de desarrollo corriendo.

1. **Página** `app/[locale]/s/[subdomain]/descargas/[token]/page.tsx` (el proxy ya reescribe el subdominio a `/s/[subdomain]`): muestra el producto, el nombre del archivo, "Te quedan N descargas" y un botón **Descargar**. Si está revocado, agotado o el pedido no es de esa tienda: un mensaje claro, sin botón.
   - **El GET no cuenta descargas.** Los filtros de correo (Outlook, Gmail) abren los links de los emails para revisarlos; si contara al abrir, se gastarían solas.
2. **Ruta** `app/api/storefront/downloads/[token]/route.ts`, **POST** (el botón): en una sola sentencia, `UPDATE ... SET download_count = download_count + 1, last_download_at = now() WHERE token = $1 AND revoked_at IS NULL AND (download_limit IS NULL OR download_count < download_limit)` con la entrega en `AVAILABLE`/`DELIVERED`, `RETURNING`. Si no actualizó nada, vuelve a la página con el motivo. Si actualizó, resuelve el link real con `resolveDigitalFile` y responde **303** a esa dirección.
   - La primera descarga pasa la entrega a `DELIVERED` (sin tocar el pedido, que ya está completado).
   - Sin archivo cargado (`resolveDigitalFile` da `null`): no cuenta, y la página dice "La tienda todavía no cargó el archivo; escribile".
3. **Límite de pedidos por IP:** no hace falta; cada intento ya está acotado por el límite del grant.

### Fase 5 — Revocar — ✅ hecha (2026-11-08)

> **Cómo quedó:** una sola función, `revokeDigitalGrantsData` (`features/sales/data/revoke-digital-grants.data.ts`). Revoca los permisos de las líneas indicadas, o todos los del pedido. Una entrega digital liberada a la que no le queda ningún permiso vivo pasa a `CANCELLED`/`REVOKED`, con un evento `metadata.autoRevoked` que dice `CANCELLED` o `REFUNDED`. Se usa en:
> - **"Revocar acceso"** (`revoke-digital-access.service.ts`): además de la entrega, revoca sus permisos.
> - **Cancelar** (`cancel-order.service.ts`), después de `cancelOrderFulfillmentsData`.
> - **Devolver una línea:** dentro de `createOrderRefundItemsData`, el único lugar donde se registran las líneas devueltas. Lo usan la devolución a mano, la de Mercado Pago (recién cuando la plata ya volvió) y las líneas que se asignan a una devolución hecha en el panel de MP. Una entrega con dos digitales, de los que se devuelve uno, sigue disponible para el otro.
> - **Devolución total** (`recalculateOrderPaymentStatus` da `REFUNDED`): revoca todo, aunque la devolución no diga qué líneas se devolvieron.
> - **Reabrir** (`reopen-cancelled-order.service.ts`): no hubo que tocarlo, porque ya deja afuera las entregas `REVOKED`.
>
> Tests: casos nuevos en `digital-release.dbtest.ts` (sin correr: no hay base de pruebas). En `order-activity-log-wiring.test.ts`, la transacción simulada suma `digitalDownloadGrant`.

1. **"Revocar acceso"** (`revoke-digital-access.service.ts`): además de la entrega, pone `revokedAt` en sus grants.
2. **Cancelar** (`cancel-order.service.ts`): `cancelOrderFulfillmentsData` no toca entregas `COMPLETED`, y una digital liberada lo es. Después de cancelar, las entregas `DIGITAL` en `AVAILABLE`/`DELIVERED` pasan a `CANCELLED` / `REVOKED` y sus grants a revocados. (Un pedido 100 % digital y cobrado ya está completado y no se puede cancelar: su camino es la devolución.)
3. **Devolver** (`create-order-refund.service.ts` y `assign-order-refund-items.service.ts`, el de Mercado Pago): si la devolución incluye una línea digital, su grant se revoca; si la entrega no tiene más grants vivos, pasa a `REVOKED`. Una devolución que deja el pedido `REFUNDED` revoca todos.
4. **Reabrir** (`reopen-cancelled-order.service.ts`): ya deja afuera lo digital revocado (M23); confirmarlo con un test.

### Fase 6 — Pantallas — ✅ hecha (2026-11-08)

> **Cómo quedó.** Horacio autorizó cambios mínimos en la tienda pública, que el registro de refactor excluye. Quedaron anotados en `agent-os/refactor-log.md` §5.
>
> **Tienda:**
> - La disponibilidad trae `isDigital` por variante, desde la base.
> - `getStorefrontMaxPerOrder` pone el tope de 1 en el carrito y en "Agregar al carrito".
> - Checkout:
>   - Toma `isDigital` de la disponibilidad en vivo, nunca del carrito guardado.
>   - El total usa `isDigital` (mismo cálculo que el servidor).
>   - Todo digital: "Entrega digital" en lugar del paso de sucursal, sin dirección, y no manda `fulfillment`. La sucursal se elige sola, para los medios de pago.
>   - Mixto: una nota sobre los digitales.
> - Página del pedido:
>   - `buildOrderDownloads` arma las filas de "Descargas": botón a la página de descarga, "se habilita al acreditar el pago" o "desactivada".
>   - Se leen todas las entregas.
>   - `fulfillmentType` es el físico, o `null` si todo es digital.
>
> **POS:**
> - `isDigital` viaja en `PosVariantResult` (búsqueda y código de barras) y en el `CartItem`, con tope de 1 y el aviso "se vende de a una unidad".
> - Checkout: el POS no tenía campo de email. Ahora `DigitalEmailItem` lo pide cuando hay digitales, y "Confirmar" se bloquea sin un email válido.
> - Todo digital: oculta modalidad, sucursal, fecha y dirección, y se manda como venta de mostrador.
> - Ticket: "Descarga por email a …" en cada línea digital.
>
> **Panel:**
> - El detalle trae los permisos de descarga, sin el token.
> - `DigitalDownloadsPanel` reemplaza la fila vieja de "Descargas" (leía `OrderFulfillment.downloadCount`, que nadie escribe). Muestra cada producto con "N de M descargas", "Revocada" y si el link se mandó.
> - **"Reenviar link"** (`resendDigitalLinkAction`, permiso `can_update_orders`): si cambia el email, se guarda en el pedido con una nota en el historial (`customerEmailChanged`). Manda todos los links vivos y avisa si no había nada que mandar o si falló el envío.
>
> **Tests:** `digital-storefront-helpers.test.ts` y `is-valid-email.test.ts`. Se corrieron los 90 archivos de tests sin base de ventas, tienda, productos y global: los únicos que fallan son 9 que ya fallaban antes (7 escritos con `vitest`, `restock-order-inventory` y `order-replay-side-effects`).
>
> **Sin probar en el navegador:** no había servidor de desarrollo corriendo.
>
> **Pendiente (cerrado 2026-11-09, ver "Pendientes cerrados" al final):**
> - ✅ **Hecho (2026-11-09):** en un pedido mixto, "Revocar acceso" aparecía solo si la digital era la primera entrega (el pie de la tarjeta miraba `fulfillments[0]`, y la digital se crea después de la física). Ahora, con más de una entrega, cada tarjeta lleva su estado y sus botones. La revocación por cancelación o devolución nunca dependió de eso.
> - ✅ **No aplica (2026-11-09):** una tienda cuyas sucursales no hacen ni retiro ni envío no se puede armar desde M25: `branchFulfillmentSchema` (`features/stores/schemas/branch.schema.ts`) rechaza una sucursal sin ninguna de las dos, y retiro viene prendido por defecto. Solo quedaría con datos anteriores a M25. Una tienda solo digital deja "retiro" prendido.

**Tienda**
- `get-storefront-availability.data.ts`: devuelve `isDigital` por variante; un digital está disponible con cualquier sucursal activa (sin pedir retiro o envío). El checkout toma `isDigital` de ahí y no del carrito guardado en el navegador, que puede ser viejo.
- Carrito (`use-cart-storage.ts` y el selector de cantidad): un digital no sube de 1.
- Checkout (`checkout-form.tsx`, `checkout-branch-section.tsx`, `checkout-order-summary.tsx`): solo digitales → sin pasos de sucursal, forma de entrega ni dirección, y el texto "Te mandamos el link de descarga por email cuando se acredite el pago"; mixto → la forma de entrega dice que es para los productos físicos.
- Seguimiento (`get-storefront-order-tracking.data.ts`, `order-tracking-client.tsx`, `order-status-timeline.tsx`): leer todas las entregas, no solo la primera; una sección "Descargas" con cada producto y su botón a la página de descarga, o "Se habilita cuando se acredite el pago".

**POS**
- `PosVariantResult` y el `CartItem` del POS suman `isDigital` (`get-variant-by-barcode.action.ts`, la búsqueda de productos, `use-pos-cart.ts`); cantidad tope 1.
- Checkout del POS (`pos-checkout-form-content.tsx`, `checkout-single-step.tsx`): con digitales en el carrito, el email pasa a obligatorio, con el texto "Le mandamos el link de descarga a este email". Solo digitales → sin selector de retiro o envío.
- Ticket (`order-receipt.tsx`): una línea "Se envía por email a …" para los digitales.

**Panel**
- Entrega digital en el detalle del pedido (`order-detail-fulfillment.tsx`, `fulfillment-action-buttons.tsx`): cada producto con "N de M descargas" (o "N descargas"), "Revocado" si corresponde, y el estado del email.
- **"Reenviar link"** (acción nueva, permiso `can_update_orders`): diálogo con el email del pedido, editable. Si se cambia, se guarda en `Order.customerEmail` con un evento en el historial. Manda el email con los grants vivos (aunque ya tengan `emailSentAt`).

### Fase 7 — Tests, traducciones y documentos — ✅ hecha (2026-11-08)

> **Cómo quedó:**
> - **Tests unitarios:** se escribieron en cada fase. No hay uno de la URL suelto: la cubre el test de la plantilla.
> - **Tests contra la base:** `digital-order-fulfillments.dbtest.ts` y `digital-release.dbtest.ts` cubren liberar, descargar y revocar. Ninguno se corrió: `TEST_DATABASE_URL` no está configurada.
> - **Traducciones:** se agregaron en `es` y `en` en cada fase. Las claves de error van en `errors.order` (el único bloque `order` dentro de `errors`; el otro es `success.order`).
> - **Prueba manual:** sección **DG** (DG.1 a DG.23) en `pos-manual-test-plan.md`.
> - **Auditoría:** el bajo del esquema con sesión apunta a este plan, con el estado.

- **Unitarios:** `resolveDigitalFile`, `planOrderFulfillments`, envío sobre el subtotal físico, regla de cantidad, armado de la URL.
- **Base de datos** (`*.dbtest.ts`, corren con `bun run test:db`): se libera al cobrar por cada camino (POS pagado, agregar pago, Mercado Pago, cambiar medio); grants idempotentes; dos descargas a la vez con una sola disponible (solo una pasa); revocar al cancelar y al devolver; "Hacer disponible" a mano crea grants.
- **Traducciones:** claves nuevas en `messages/es.json` (y `en.json` si la tienda lo usa). *(Corregido 2026-11-09: `errors` tiene un solo bloque `"order"`; el otro es `success.order`. Las claves de error van en `errors.order`.)*
- **Prueba manual:** sección nueva **DG** en `pos-manual-test-plan.md` (tienda solo digital, mixto, invitado, POS con y sin email, Mercado Pago, límite agotado, revocar, reenviar, link desde un cliente de correo).
- **Auditoría:** en `sales-full-audit-2026-10-28.md`, la línea "Lo que sigue" del bajo del esquema con sesión apunta a este plan; actualizar el diseño con el estado.

## Riesgos y cosas a vigilar

- **Efecto dentro de `recalculateOrderPaymentStatus`:** pasa a escribir entregas y grants. Es a propósito (un solo lugar), pero los tests que lo llaman con pedidos de prueba pueden necesitar ajustes.
- **Ventas sin conexión:** una venta encolada antes de este cambio puede traer un digital con cantidad mayor a 1 o sin email. Se guarda con avisos, nunca se rechaza.
- **El email puede no salir** (Resend caído): queda `emailSentAt = null` y el panel lo muestra; "Reenviar link" lo resuelve. No hay reintento automático en esta versión. *Límite aceptado por decisión del usuario (2026-11-09): no se agrega reintento. Si falla, el panel lo muestra y el cajero o el dueño usa "Reenviar link"; es responsabilidad de ellos.*
- **La página de seguimiento es pública por id:** quien tenga el link del pedido ve los botones de descarga. Es el mismo nivel de acceso que ya tiene el pedido, y cada descarga sigue contando contra el límite.

## Pendientes cerrados (2026-11-09)

| Pendiente | Estado | Qué se hizo |
|---|---|---|
| Pedido mixto: "Revocar acceso" solo en la primera entrega | ✅ Hecho | Botones por entrega (abajo) |
| Tienda sin retiro ni envío no vende un carrito todo digital | ✅ No aplica | Ver la nota de la fase 6. Se revisaron los tres caminos que crean o editan sucursales: crear tienda (`createStoreAction` → `createStoreMultiStepSchema`), crear sucursal (`createBranchAction` → `createBranchSchema`) y editar sucursal (`updateBranchAction` → `createBranchSchema().partial()`); los tres incluyen `branchFulfillmentSchema` y rechazan "sin retiro ni envío". No hay otra escritura de `supportsPickup` / `supportsDelivery` |
| Columnas sin uso (`DigitalProduct.downloadCount`, `expirationDate`, los de `OrderFulfillment`) | Decisión del usuario | Se dejan como están, sin migración |
| Email sin reintento | Límite aceptado (decisión del usuario) | Sin reintento; el panel muestra que no salió y se usa "Reenviar link" |

### Botones por entrega

- `order-detail-fulfillment.tsx`: con más de una entrega (mixto, o varios grupos físicos), cada `FulfillmentCard` lleva sus propios `FulfillmentActionButtons` (nueva prop `actions`, en el pie de la tarjeta de esa entrega) con la misma condición que usaba el pie: `status !== 'COMPLETED'`, o se puede deshacer, o es digital disponible/descargada. Con una sola entrega, igual que antes: los botones en el pie de la tarjeta de afuera.
- **"Deshacer entrega" pasa a ser por entrega:** `OrderDetailFulfillmentFetcher` calculaba `canUndoHandover` solo para `fulfillments[0]` y el mismo booleano iba a la tarjeta. Ahora calcula `undoableFulfillmentIds` con `getHandoverUndoBlockerData` para cada entrega física `COMPLETED` (las demás no pueden calificar y no consultan la base), así nunca se ofrece en la entrega equivocada.
- **Estado por entrega:** con varias entregas, el badge del encabezado (que mostraba el estado de la primera, o sea de la física en un mixto) se saca y cada tarjeta muestra el suyo. El fondo azul de "activa" mira si alguna entrega sigue abierta, no solo la primera.
- **Atajo "E" (despachar):** cada `FulfillmentActionButtons` escuchaba el evento; con dos envíos pendientes se habrían abierto dos diálogos. Nueva prop `listenDispatchShortcut`: solo lo escucha el primer envío pendiente.
- **Test:** `__tests__/features/sales/components/order-detail-fulfillment.test.tsx` (4 casos, con `render-with-intl`, sin base).
- **Prueba manual:** DG.24 a DG.27.

### Hallazgos (sin cambiar)

- `order-details-card.tsx`, `order-fulfillment-hero-card.tsx` y `timeline-full.tsx` muestran el tipo (y la tarjeta de detalles, el estado) de `fulfillments[0]`. En un mixto es la entrega física: no es incorrecto, pero no menciona la digital. Se deja así.
- `get-store-orders-paginated.data.ts` trae `fulfillments: { take: 1 }` sin `orderBy`, así que en un mixto puede traer cualquiera de las dos. Hoy `fulfillmentStatus` del listado no se muestra en ninguna pantalla, así que no se ve.
- `updateBranchAction` valida con `createBranchSchema().partial()`, y `branchFulfillmentSchema` tiene `default(true)` en retiro y envío: una llamada con solo algunos campos (por ejemplo, solo el nombre) devolvería los dos en `true` y los guardaría. Hoy el único que llama (el formulario de edición, `mapBranchFormStateToUpdateInput`) siempre manda los dos, así que no pasa.
