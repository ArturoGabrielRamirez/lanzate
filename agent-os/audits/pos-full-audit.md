# Auditoría completa del POS (`/new-sale`) — 2026-10-25

Rama: `refactor/pos-and-promotions`. Solo lectura, no se cambió código. Cinco agentes en paralelo (promociones, lotes, medios de pago/fiado, mobile, corrección general); los hallazgos ALTA se verificaron a mano en el código. Nada se probó en navegador ni en dispositivo.

## Resumen ejecutivo

| Aspecto | Veredicto |
|---|---|
| Promociones | Se aplican **a medias**: el carrito muestra el precio de promo, pero el cobro usa el precio de lista y el servidor confía en el `eventPrice` del cliente. |
| Lotes con vencimiento | FEFO existe y corre en la transacción, pero **consume lotes vencidos primero**, es todo o nada, no corre cuando la orden se cobra después y no se revierte al cancelar. |
| Fiado | **No funciona de punta a punta.** Se registra como dinero cobrado (PAID/COMPLETED), no hay entidad cliente, no hay saldo y no se puede cobrar la deuda después. |
| Otros medios de pago | Funcionan en el caso feliz. Con **impuesto configurado toda venta queda PARTIALLY_PAID**; el vuelto infla `paidTotal`; sin recargos; MP sin verificación en servidor. |
| Mobile | Usable, pero pensado para escritorio: "Cobrar" y el botón de escanear se van con el scroll, botones de 28px, zoom de iOS en el monto, rango tablet 768–1023px roto. |
| General | Pipeline de orden prolijo (transacción, locks, reintento de número), pero el servidor acepta dinero del cliente sin validar, venta PAID ignora reservas, cola offline pierde ventas, 1/3 de los tests de sales fallan. |

---

## 0. Problemas transversales (los más graves, aparecen en varios aspectos)

**T1. ALTA — El servidor confía en montos del cliente.** `create-pos-order.action.ts:79-81` valida con `posOrderSchema` pero le pasa al service el `input` crudo. `eventPrice`, `taxRate` y `shippingTotal` no están en el schema y llegan sin validar:
- `calculate-order-total.ts:40-43` / `create-order-items.data.ts:66-75` usan cualquier `eventPrice` menor al de DB → `eventPrice: 0` = producto gratis, aunque la promo esté vencida o el producto tenga `allowPromotions=false`.
- `taxRate: -100` o `shippingTotal: -5000` bajan el total.
- Cualquier empleado con `can_create_orders` puede hacerlo con una llamada directa.
- **Fix:** usar el valor casteado por yup (`stripUnknown`), tomar `taxRate` de la tienda, calcular envío y promo en el servidor (`resolveEffectivePricesBatch`, como `create-storefront-order.data.ts:93`).

**T2. ALTA — Cliente y servidor calculan totales distintos.** Hay al menos 5 cálculos de subtotal en el cliente, todos con `item.price` (ignoran `eventPrice`): `pos-checkout-footer.tsx:33`, `pos-page-content.tsx:174,427`, `pos-checkout-form-content.tsx:147`, `pos-checkout-dialog.tsx:32`. Además el checkout ignora el impuesto: `taxTotal` se pasa a `CheckoutSingleStep` pero no se desestructura (`checkout-single-step.tsx:67`, `orderTotal = cartTotal + shipping` en `:120`).
- **Con promo:** se cobra precio de lista, la orden se graba con descuento → sobrepago, `paidTotal > total`, refund permite devolver de más.
- **Con impuesto:** el pago no cubre el total del servidor → orden `PARTIALLY_PAID`, lifecycle OPEN, **no descuenta stock**, pero sí corre FEFO de lotes (desincroniza). El cajero ve "venta OK".
- **Fix:** una sola función de totales (precio efectivo, impuesto, envío, redondeo) compartida, idealmente una preview del servidor; el servidor rechaza PAID con pagado < total.

**T3. ALTA — `addOrderPaymentData` concentra varios bugs** (`add-order-payment.data.ts`):
- Todo pago se crea `CAPTURED` (`:49-61`), incluido ACCOUNT (fiado).
- La rama "sin reservas" descuenta stock pero **no llama a FEFO** (`:73-126`) → órdenes cobradas después nunca consumen lotes.
- Compara contra stock crudo sin restar reservas activas (`:96-105`) → puede vender lo que un comprador online ya reservó; cuando llega el webhook de MP, la orden del comprador falla. Contradice `docs/inventory-sale-deduction.md`.
- No bloquea la orden ni controla sobrepago; un segundo pago sobre una orden PAID/OPEN podría volver a descontar stock (sospecha).

---

## A. Promociones / campañas (`features/sale-events`)

1. **ALTA — T1 y T2** (confianza en `eventPrice`, totales sin descuento).
2. **ALTA — Base de precio inconsistente entre canales.** `get-variant-prices.data.ts:~40` (POS servidor) usa `promotionalPrice ?? price`; el motor de promos (`resolve-effective-price.service.ts:55`, `resolve-effective-prices-batch.service.ts:211`) y el carrito del POS (`use-pos-cart.ts:61`) usan `price`. Resultado: en POS el servidor cobra `promotionalPrice` y lo graba como `unitPrice` (se pierde el precio de lista); en la tienda online se ignora `promotionalPrice` y `lineDiscount` puede salir negativo. El mismo producto cuesta distinto según el canal.
3. **MEDIA — FIXED_PRICE puede subir el precio.** `resolve-effective-price.service.ts:139-144` no compara contra el precio de lista. Una promo ALL_STORE de precio fijo encarece los productos baratos (en tienda online se cobra).
4. **MEDIA — BUNDLE/COMBO_PRICE es código muerto pero seleccionable.** `bundleId` se fuerza a `null` (`create-sale-event.data.ts:30`, `update-sale-event.data.ts:47`); `COMBO_PRICE` sigue en el schema y cae como precio fijo por unidad. Si se reactivara, asigna el precio del combo a cada ítem.
5. **MEDIA — Promo resuelta una sola vez, async, sin revalidar** (`use-pos-cart.ts:69-95`). Si el cajero cobra antes de que vuelva, no hay descuento; si falla, se ignora en silencio; no se reevalúa al cambiar sucursal ni al abrir checkout.
6. **MEDIA — No se guarda qué promo aplicó.** `OrderItem` no tiene `saleEventId` ni snapshot del nombre → no hay reporte por campaña.
7. **MEDIA — Corrimiento horario al editar promo.** `sale-event-form.tsx:40-44` formatea en UTC y reparsea como local → en Argentina la promo se corre +3h cada vez que se guarda sin tocar la fecha.
8. **BAJA — `update-sale-event.data.ts:26-35`** borra `saleEventProducts` filtrando solo por `id`, antes del update con `storeId` y fuera de transacción → un dueño puede vaciar productos de una promo de otra tienda.
9. **BAJA —** promos sin alcance por sucursal ni variante (decisión de producto); botón "Descuento" del toolbar no hace nada (`pos-page-content.tsx:165`); `resolveEffectivePriceAction` sin auth.

## B. Lotes con vencimiento (`features/product-expiry`)

Lo bueno: FEFO (`deduct-batch-inventory-fifo.ts`) corre dentro de la transacción de venta tras el `FOR UPDATE`, por sucursal y variante; no hay doble consumo en webhook/reintentos.

1. **ALTA — Consume lotes vencidos primero.** `deduct-batch-inventory-fifo.ts:47-56` no filtra `expiryDate`. El cajero entrega una unidad buena, el sistema descuenta la vencida: la merma real nunca pasa por `BatchAdjustment` y desaparece de las alertas. Si solo hay stock vencido, se vende sin aviso.
2. **ALTA — Todo o nada.** Si los lotes no cubren la cantidad (`:58-62`), se lanza error, se captura con `console.warn` y **no se descuenta ningún lote**.
3. **ALTA — Órdenes cobradas después no consumen lotes** (T3). Afecta "Pagar después", presupuestos y cualquier cobro posterior.
4. **ALTA — Resincronización `stock = SUM(lotes)` resucita o borra desvíos** (`create-batch.service.ts:78-87`, `approve-batch-adjustment.service.ts:38-55`, `resolve-batch-hold.service.ts:60-69`). Combinado con 2, 3 y B5: al cargar el próximo lote reaparece stock fantasma vendible, o se pierden reposiciones de cancelaciones.
5. **MEDIA — Cancelar/reembolsar no revierte `BatchConsumption`** (`restock-order-inventory.data.ts:59-98`). La trazabilidad ya existe en el schema; el razonamiento de `docs/inventory-cancel-refund.md:94` quedó viejo.
6. **MEDIA — Lotes en hold (`PENDING_CREDIT`) siguen sumando como stock vendible**, pero FEFO los excluye → dispara el todo o nada.
7. **MEDIA — Chip de vencimiento del POS es código muerto.** `ExpiryWarningChip` (`pos-cart-items.tsx:116-119`) lee `item.expiryStatus` que nadie asigna. La idea de `branch-plan.md:213` no está implementada.
8. **BAJA —** `tracksExpiry` + `trackInventory=false` baja lotes pero no stock; lotes con `variantId=null` nunca se consumen; `getNearestExpiryBatchAction` sin auth (hoy sin uso).

**Fix sugerido en orden:** mover FEFO adentro de `addOrderPaymentData` (un solo lugar para todos los caminos) → excluir vencidos → descuento parcial → resync por delta → reversa al cancelar → chip en el POS.

## C. Medios de pago y fiado

### Fiado (ACCOUNT) — veredicto: no utilizable hoy
- **Selección:** solo en cliente (`resolve-payment-methods.ts:28-30`); el servidor acepta ACCOUNT aunque `fiadoEnabled` esté apagado.
- **Cliente:** no existe modelo de cliente; `storeCustomerId` es un string suelto sin FK. El POS pide solo un nombre, y con `customerRequirement === 'NONE'` ni siquiera eso. Se puede fiar sin identificar a nadie.
- **Estado final:** pago `CAPTURED` → orden `PAID` / `COMPLETED`, stock descontado. **Cuenta como ingreso cobrado** en analytics (`get-analytics-kpis.data.ts:26-30`).
- **Seguimiento:** no hay filtro por método en la lista de órdenes, ni saldo por cliente; "Últimas ventas" lo muestra con badge **Pagado**; el ticket lo muestra como pago.
- **Cobrar la deuda después: imposible.** Agregar pago está oculto (orden terminal), anular bloqueado en COMPLETED, y "Cambiar método" ACCOUNT→CASH **se muestra pero siempre falla** (`change-order-payment-method.service.ts:69` → guarda de lifecycle en `add-order-payment.data.ts:42-44`).
- **Workaround "Pagar después":** deja la orden UNPAID y cobrable, pero no descuenta stock aunque la mercadería salió, y al cobrar puede fallar con "Insufficient stock".
- **Falta:** modelo `StoreCustomer` + libro de movimientos (Parte B de `custom-payment-methods-and-customer-accounts.md`, cuyas afirmaciones siguen vigentes), ACCOUNT como pago pendiente excluido de `paidTotal`, cliente obligatorio al fiar, filtro "A cuenta", saldo por cliente y cobro independiente del stock.

### Por método

| Método | Qué se crea | Estado (PAID + retiro) | Downstream |
|---|---|---|---|
| CASH | CAPTURED por el monto **entregado** (incluye vuelto) | PAID/COMPLETED | Refund permite devolver más que el total (C4) |
| CARD | CAPTURED, sin marca/cuotas/recargo | PAID/COMPLETED | Recargo del método nunca se aplica; marcas configuradas no se usan |
| TRANSFER | CAPTURED + snapshot del alias del comercio | PAID/COMPLETED | OK |
| MP (QR) | CAPTURED con `mpPaymentId` enviado por el cliente | PAID/COMPLETED | Sin verificación en servidor; refund solo si llegó el id |
| MP (alias) | CAPTURED sin verificación | PAID/COMPLETED | No reembolsable por API; `aliasMpSnapshot` nunca se guarda |
| OTHER / propio | CAPTURED `OTHER` | PAID/COMPLETED | ~~No se sabe cuál método propio fue (keys duplicadas en el select)~~ Resuelto el 2026-11-08: el pago guarda `customKey` y `methodLabel`, y el POS lista cada uno aparte (`sales-bajo-custom-method-surcharge.md`) |
| ACCOUNT | CAPTURED | PAID/COMPLETED | Ver arriba |
| Mixto | Un CAPTURED por fila | Según suma | OK salvo T2 y vuelto mixto |

### Hallazgos
1. **ALTA — Con impuesto, toda venta queda PARTIALLY_PAID** (T2).
2. **ALTA — Fiado = dinero cobrado** (T3).
3. **ALTA — Agregar/anular/cambiar pago solo funciona para el dueño.** `add-order-payment.service.ts:34-40`, `void-order-payment.service.ts:21-27`, `change-order-payment-method.service.ts:24-30` filtran `store: { ownerId: userId }`; un empleado con `can_update_orders` recibe "Order not found or access denied".
4. **ALTA — "Cambiar método" visible en órdenes COMPLETED y siempre falla** (`payment-card-row.tsx:40-43`). Afecta a casi todas las ventas de POS.
5. **MEDIA — Vuelto infla `paidTotal`.** Guardar `min(entregado, saldo)` y el vuelto en `metadata`. Además devolver el total deja la orden PARTIALLY_REFUNDED.
6. **MEDIA — MP:** el servidor no verifica pago/monto/pertenencia contra la API; en el fallback por merchant order no viaja `mpPaymentId`; no se guardan `externalReference`/`preferenceId`.
7. **MEDIA — QR no expira de verdad.** `generate-pos-mp-qr.action.ts` sin `expiration_date_to`; preferencias viejas (también las regeneradas al cambiar monto) siguen cobrables sin orden asociada.
8. **MEDIA — Doble envío:** `clientReferenceId` se regenera en cada `handleComplete` (`pos-checkout-form-content.tsx:211-223`); un reintento tras perder la respuesta duplica la orden.
9. **BAJA —** `taxTotal`/`shippingTotal` no se guardan en la orden (`create-order.data.ts:43-68`) → ticket y detalle no cierran; vuelto mal calculado en pago mixto (`order-receipt.tsx:187-203`); drawer muestra el primer pago aunque esté anulado; mientras cargan métodos se habilitan los 6 (incluido MP no conectado); servidor no valida método habilitado en la sucursal.

## D. Mobile

1. **ALTA — "Cobrar" y escanear no quedan fijos** (`pos-page-content.tsx:404,421-422`, `pos-scan-fab.tsx:18`). En `<lg` no hay altura limitada; el `sticky` nunca se pega. Con 6-8 ítems ambos salen de pantalla. Fix: layout `h-dvh overflow-hidden` o footer `sticky bottom-0`, FAB `fixed` con safe-area.
2. **ALTA — Botones del carrito de 28px** (`pos-cart-items.tsx:153,165,176`, `icon-sm`), papelera pegada al +. Usar `NumberStepper` con tamaño táctil y separar la papelera.
3. **ALTA — Zoom de iOS en el monto** (`number-field.tsx:145` hereda `text-sm`), también en `customer-item.tsx:71` y `date-item.tsx:161` (inputs nativos, contra el catálogo). Fix: `text-base md:text-sm`, pasar a `InputField`.
4. **MEDIA — Dos `useIsMobile`:** `pos-page-content.tsx:45` usa el de shadcn (768px), el resto el global (1024px). En tablets 768–1023 no hay acceso a últimas ventas ni más vendidos.
5. **MEDIA — Checkout apretado a 360px** (`checkout-single-step.tsx:383,385`, `grid-cols-2` sin breakpoint; `vh` en vez de `dvh`).
6. **MEDIA —** drawers anidados sin `nested`; toolbar con 3 de 4 botones deshabilitados ocupando 2 filas ("Proximamente" sin i18n); cantidad solo de a una (sin escribir ni mantener apretado).
7. **MEDIA — Rendimiento:** dos `PosSearchResults` montados (uno oculto) re-renderizando en cada tecla; `PosTopProducts`/`PosLastOrders` piden datos aunque no se vean; `next/image fill` sin `sizes`.
8. **MEDIA — Escáner:** al negar permiso de cámara el diálogo se cierra antes de mostrar "Reintentar" (`barcode-scanner-view.tsx:44-47`); sin vibración al leer.
9. **MEDIA — Pantalla completa** con `z-200` tapa diálogos/selects portaleados (`z-50`); en iPhone el botón no hace nada.
10. **BAJA —** componentes a mano en vez de globales (badge de evento, píldora de entrega, collapsible, link, verde de "Cobrar"); `aria-label` faltantes en botones de ícono; sin `viewportFit: cover`.

**A probar en dispositivo:** carrito con 8+ ítems; teclado abierto en el drawer de checkout (¿"Confirmar" tapado?); foco del input oculto del escáner USB en iOS; Select de Radix dentro del drawer de Vaul.

## E. Otros hallazgos generales

1. **ALTA — Cola offline pierde ventas** (`use-offline-order-sync.ts:41-49`): marca `syncing` antes de llamar a la action, sin try/catch → si falla la red a mitad, queda `syncing` para siempre y nunca se reintenta. `requires_review` no tiene UI. `userId: 'unknown'`.
2. **MEDIA — Validación de pertenencia a la tienda:** variantes y `pickupBranchId` no se filtran por `storeId` (`get-variant-prices.data.ts:28`, `create-order-fulfillments.data.ts:34-35`).
3. **MEDIA — Actions sin auth/acceso:** `getTopProductsAction` sin auth alguna; `getLastSaleNumberAction` sin chequeo de tienda.
4. **MEDIA — Rechequeo de stock al cambiar sucursal roto:** `getVariantsStockAction` exige ser dueño (falla en silencio para empleados); variantes sin control de stock quedan `outOfStock` y bloquean el cobro.
5. **MEDIA — Restock al cancelar no chequea que hubo descuento:** cancelar con `RESTOCK_ALL` una orden UNPAID/QUOTE/seña suma stock fantasma; y se descuenta en `order.branchId` pero se repone en `fulfillment.branchId`.
6. **MEDIA — Numeración de ventas** max+1 fuera de la transacción con 3 reintentos; en ráfaga multi-caja puede tirar P2002 crudo al cajero.
7. **MEDIA — Tests:** `bun test features/sales` → 85 pasan, 32 fallan, 10 errores. Fakes desactualizados (`variant.trackInventory`), renders rotos del drawer y del overlay. Ningún test cubre totales cliente/servidor, PAID con impuesto ni PAID contra reservas.
8. **BAJA — Capas:** Prisma directo en services (N+1 en `pos-order-transaction.service.ts:194-197`); `'use server'` en services que reciben `userId` (riesgo si un cliente los importa); `void insertActivityLog()` en try/catch no atrapa el rechazo (✅ resuelto 2026-11-05: las llamadas de ventas pasaron a `fireLog`, ver `sales-bajo-activity-log-firelog.md`); `pending-orders-queue.data.ts` (IndexedDB) vive en `data/`.
9. **BAJA — i18n:** "Últimas ventas" (`pos-last-orders-drawer.tsx:223`), "Navegar", "Clear search", "Proximamente", `PAYMENT_METHOD_LABEL` en español fijo, `'es-AR'` y `toLocaleDateString('es')` fijos.
10. **BAJA — Carrito/UX:** carrito en `useState` (se pierde al recargar); `+` sin tope de stock (el servidor responde con error en inglés); `customUnitPrice` en schema sin UI ni permiso; sin permiso por sucursal para empleados; `pos-checkout-dialog.tsx` es código muerto.
11. **Producto:** "Entrega" en POS crea fulfillment DELIVERY con envío calculado en cliente; la orden queda OPEN. PREORDER sigue aceptado por el servidor aunque oculto en UI.

---

## Plan de ataque sugerido

1. **Integridad de dinero (T1 + T2 + C5):** servidor recalcula precio efectivo, impuesto y envío; una función de totales compartida; rechazar PAID con pago insuficiente; vuelto a `metadata`; guardar `taxTotal`/`shippingTotal`. Resuelve también A1/A5 y B (PAID parcial).
2. **`addOrderPaymentData` (T3):** FEFO adentro, restar reservas, permisos de empleado en pagos (C3), arreglar/ocultar "Cambiar método" en COMPLETED (C4).
3. **Lotes:** excluir vencidos, descuento parcial, resync por delta, reversa al cancelar, chip en POS.
4. **Fiado:** feature nueva (`StoreCustomer` + libro de movimientos), no un fix.
5. **Mobile:** C1–C4 de mobile (footer fijo, botones táctiles, zoom iOS, `useIsMobile` global).
6. **Resto:** cola offline, auth de actions sueltas, tests rotos, i18n, promos (base de precio común, FIXED_PRICE, COMBO, zona horaria, `saleEventId`).
