# Bajo (Medios de pago): los medios propios cobran recargo en la tienda pero no en el POS

**Estado: implementado (2026-11-08).** El usuario aprobó el camino A "tal cual": las decisiones 2 a 9 como se propusieron, y los opcionales O1, O2 y O3. O4 queda afuera, como mejora futura (ver "Fuera de alcance"). Migración `20261108135733_order_payment_custom_method`, aplicada limpia. Lo que pide un navegador queda en la sección MPR de `pos-manual-test-plan.md`. Diferencias con el plan: "Lo que cambió al implementar", al final.

Auditoría: `sales-full-audit-2026-10-28.md`, sección "⚪ Bajos (resumen)" → "Medios de pago". La línea dice: *"Los medios propios (OTHER) cobran recargo en la tienda pero no en el POS."* Verificado el 2026-10-31 y de nuevo el 2026-11-07; sigue ⏳. También aparece como "⏳ Bajo" en el nodo `p_pay` ("Medio de cada pago") de `flujo-de-compra.html`.

Relacionados (no se cambian sus decisiones):
- `pos-point-14-payment-surcharges.md`: la regla del recargo y las decisiones 1 a 4. En `:70` y `:163` deja anotado que el POS no distingue los medios propios y que distinguirlos "es aparte". Este plan es ese "aparte".
- `custom-payment-methods-and-customer-accounts.md` (análisis del 2026-10-24, diferido), parte A: proponía guardar en cada pago qué medio propio fue (opciones A1 metadata, **A2 columnas, recomendada**, A3 tabla). Dejaba pendiente "si el recargo de un método propio se aplica hoy en el POS": no se aplica (ver tabla).
- `pos-full-audit.md:86`: "No se sabe cuál método propio fue (keys duplicadas en el select)".
- `sales-m21-payment-methods-save.md`: desde M21 las filas de medios se guardan sin cambiar su `id` ni su `customKey`. Este plan se apoya en eso.
- `pos-point-13-later-payments.md` ("Agregar pago", cambiar y anular), `sales-bajo-mp-payment-change.md` (cambiar medio), M22 (recargo que cambia antes de confirmar en la tienda), M6-M8 (ventas sin conexión).

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos de "Cambio". Otra sesión puede haberlos cambiado desde el 2026-11-08. Al revisar este plan (HEAD `10f3f5e0d`) no había cambios sin commitear en ninguno de ellos.

---

## El problema, en simple

Un medio propio es un "Otro" con nombre que arma la tienda: "Ualá", "Cheque", "Cuenta DNI". Se configura con nombre y recargo, como los demás medios.

- **En la tienda online** cada medio propio es una opción aparte. Si "Ualá" tiene 10% de recargo, el comprador lo ve y el pedido lo cobra.
- **En el POS** no existen como medios separados: todos son `OTHER`. Pasa esto:
  - el recargo nunca se cobra (el cálculo los saltea a propósito, porque no sabría de cuál de todos tomarlo);
  - con dos medios propios, la lista muestra dos "Otro" con el mismo nombre (el del último), y elegir cualquiera de los dos es lo mismo;
  - la venta queda guardada como "Otro": ni el detalle, ni el ticket, ni el comprador saben si fue Ualá o un cheque.

O sea, el mismo medio cobra distinto según el canal, y en el POS ni siquiera se puede elegir bien.

## Decisiones

### 1. Qué camino tomar

- **(A) Completo (recomendado).** Cada pago del POS sabe qué medio propio fue. La clave del medio viaja desde la pantalla hasta el servidor y queda guardada en el pago. El recargo se calcula por medio, no por tipo. La lista, las etiquetas, el detalle, el ticket y el seguimiento muestran cada medio propio con su nombre.
  - Por qué: es lo único que deja al POS igual que la tienda, arregla la lista rota (dos "Otro" iguales) y responde "¿con qué pagó?". La regla del recargo no cambia: solo cambia la llave con la que se busca (`customKey` en vez de `OTHER`), así que casi todo el cálculo del punto 14 queda igual.
  - Costo: una migración chica (decisión 2) y unos 25 archivos, casi todos de pantalla.
- **(B) Corto: sin recargo en medios propios.** La pantalla de configuración deja de ofrecer recargo para un medio propio, el servidor lo rechaza al guardar, y la tienda deja de cobrarlo. POS y tienda quedan iguales (los dos en 0).
  - Qué pasa con los que ya tienen recargo cargado: propuesta, **se ignoran al leer y quedan en 0 la próxima vez que se guarden** (sin migración de datos). Alternativa: un `UPDATE` que los pone en 0 (es una migración de datos; ver "Migración").
  - Los pedidos de la tienda ya creados con ese recargo lo conservan: es lo que el comprador aceptó (`selectedPaymentMethod`).
  - No arregla la lista rota ni el "¿con qué pagó?". Quita una función que la tienda ya ofrece.
- **(C) Intermedio: el POS cobra bien pero no guarda cuál fue.** La clave viaja de la pantalla al servidor solo para calcular el recargo y validar que el medio esté habilitado; el pago se sigue guardando como `OTHER`. Sin migración.
  - Funciona para la plata: anular y cambiar medio usan el recargo ya guardado en el pago (`surchargeAmount`), no lo recalculan.
  - Pero el detalle y el ticket siguen diciendo "Otro", "Cambiar medio" no puede pasar de Ualá a Cheque (los dos son `OTHER`), y si después se quiere el nombre hay que volver a tocar los mismos archivos.
- **(D) B + arreglar solo la lista del POS.** Sin recargo en medios propios, y en la pantalla del POS cada medio propio aparece una vez con su nombre. Sin guardar cuál fue. Es lo más barato que deja de verse roto, pero el pago sigue diciendo "Otro".

**Propuesta: A.** Si se prefiere no migrar ahora, C es la mitad de A sin la parte de guardar: se puede hacer C y después completar A sin rehacer nada.

### 2. (Si A) Dónde se guarda qué medio propio fue

- **Propuesta: dos columnas nuevas, opcionales, en `OrderPayment`:** `customKey` (la clave del medio, igual que en `BranchPaymentMethod`) y `methodLabel` (copia del nombre al momento de cobrar). Es la A2 de `custom-payment-methods-and-customer-accounts.md`. Migración aditiva, sin relleno.
  - Se puede filtrar y agrupar (reportes futuros, filtro de órdenes).
  - `metadata` hoy se rearma en varios lugares: "Cambiar medio" crea la fila nueva con **solo** `reference` (`change-order-payment-method.service.ts:112`), y el efectivo guarda ahí el vuelto. Una clave en `metadata` hay que acordarse de copiarla en cada uno.
- *Alternativa:* `metadata.customKey` y `metadata.customLabel`, sin migración, con el mismo estilo que `aliasSnapshot` (`snapshot-payment-alias.data.ts`). Sirve igual para mostrar; es peor para filtrar.

### 3. (Si A) Qué identifica a un medio propio

- **Propuesta: `customKey`.** Es la misma clave que usa el formulario de configuración (`getKey`, `branch-payment-methods.utils.ts:7`), la que guarda la tienda en `selectedPaymentMethod`, y desde M21 no cambia al guardar. Es un UUID: nunca choca con `CASH`, `CARD`, etc., así que la tabla de recargos se puede indexar por `customKey ?? method` sin otra estructura.
- *Alternativa:* `branchPaymentMethodId`. También es estable desde M21, pero los medios estándar también lo tienen y el resto del POS habla en `method`: habría que pasar a ids en todos lados.
- Ojo: con medios por sucursal, "Ualá" en dos sucursales son dos claves distintas. Con medios compartidos (`perBranchPaymentMethods` apagado) todas usan las de la principal. Un reporte futuro que quiera juntar "Ualá" de todas las sucursales agrupa por nombre.

### 4. (Si A) De dónde sale el nombre que se guarda

- **Propuesta: del servidor**, de la fila del medio en la sucursal al momento de cobrar. El POS manda además el nombre que vio (`customLabel`), pero el servidor solo lo usa si no encuentra el medio (venta sin conexión con el medio ya borrado, decisión 6). Es un dato para mostrar, no toca montos.
- *Alternativa:* no mandar el nombre; si el medio se borró antes de sincronizar, el pago queda "Otro" con su clave y sin nombre.

### 5. (Si A) Un "Otro" sin medio propio

Puede llegar un `OTHER` sin clave: una venta que quedó en la cola sin conexión **antes** de este cambio, una pestaña del POS abierta con la versión vieja, o una sucursal con una fila vieja de "Otro" estándar (`customKey` nulo; el formulario de hoy ya no las crea, `FIXED_METHODS` no incluye `OTHER`, y las borra al guardar).

- **Propuesta:**
  - si la sucursal tiene un "Otro" estándar habilitado, vale como hoy (con el recargo de esa fila);
  - si no, **en línea se rechaza** con `PAYMENT_METHOD_NOT_ENABLED`, que ya hace recargar los medios en la pantalla (`resolve-pos-order-error.ts:29`);
  - **sin conexión se graba "Otro"** sin recargo y sin aviso nuevo: la venta ya se cobró, y una encolada antes del cambio no tenía forma de mandar la clave.
- *Alternativa:* aceptarlo siempre como hoy (sin recargo). Más simple, pero deja un camino para cobrar un medio propio sin su recargo.

### 6. (Si A) Venta sin conexión con un medio propio que cambió o se borró antes de sincronizar

**Propuesta: la misma regla que ya tiene cualquier medio** (punto 14, C.3): se usa la configuración que hay al sincronizar y lo distinto queda como aviso, sin rechazar.
- **Cambió el recargo:** se recalcula con el actual; aviso `SURCHARGE_DIFFERENCE` (ya existe, `create-order-transaction.service.ts:318-324`).
- **Se deshabilitó o se borró:** aviso `METHOD_NOT_ENABLED` con el nombre del medio (hoy muestra el texto crudo del método), y el pago se graba con la clave y el nombre que mandó el POS (decisión 4). Sin configuración no hay recargo, así que el monto entero cuenta como pago de la venta: si sobra, aviso `PAYMENT_OVER_NON_CASH`, igual que una tarjeta a la que le sacaron el recargo antes de sincronizar.
- *Alternativa:* que la cola guarde también el recargo que vio el cajero y el servidor lo use si el medio ya no existe. Más exacto en ese caso raro, pero es una segunda fuente de recargo que hoy no tiene ningún otro medio.

### 7. (Si A) Cambiar el medio entre dos medios propios

- **Propuesta: pasa a ser un cambio real.** Hoy Ualá → Cheque no hace nada, porque los dos son `OTHER` y el servicio corta si el medio es el mismo (`change-order-payment-method.service.ts:87`). Se compara por `customKey ?? method`.
- El monto y la parte de recargo se conservan (decisión 4 del punto 14): no cambia.
- El evento `PAYMENT_METHOD_CHANGED` guarda también el nombre (`from.label`, `to.label`, opcionales), para el historial y para el seguimiento del comprador (`get-order-event-context.ts:37`).

### 8. (Si A) Pagos viejos y medios borrados

- **Pagos viejos** (`OTHER` sin `customKey`): sin relleno. No hay forma de saber cuál fue. Se siguen viendo como "Otro".
- **Un medio propio que se borra después:** los pagos conservan su `customKey` y su `methodLabel`: siguen diciendo "Ualá". Si después se crea otro "Ualá", tiene otra clave.
- **Cambiar o agregar con un medio borrado:** no aparece en las listas y el servidor lo rechaza, como cualquier medio deshabilitado. En "Cambiar medio" el pago de un medio borrado abre con el medio vacío y hay que elegir otro.

### 9. (Si A) Pedido de la tienda con un medio propio, pagado en el local

- **Propuesta:** "Agregar pago" ofrece cada medio propio por separado. Si el cajero elige el mismo que eligió el comprador, el recargo se calcula con la configuración **actual** de ese medio, como pasa hoy con una tarjeta (decisión 3 del punto 14: "se recalcula con el medio real"). Si elige otro medio, el recargo es el de ese otro, y queda la nota en el historial (`refresh-order-surcharge.data.ts`, ya existe).
- *Alternativa:* si es el mismo medio, usar el recargo de la foto (`selectedPaymentMethod`), lo que se le prometió al comprador. Es más justo si el recargo subió en el medio, pero hoy ningún medio lo hace así.
- **Opcional (O4):** que "Agregar pago" abra con el medio que eligió el comprador ya seleccionado. **No se hizo** (2026-11-08): queda como mejora futura.

### Opcionales (hallazgos chicos para hacer de paso, si A)

- **O1. "Agregar pago" ofrece Mercado Pago y el servidor lo rechaza.** El diálogo arma la lista con todos los medios habilitados de la sucursal (`add-payment-dialog.tsx:81-88`, solo filtra `isEnabled`), pero el esquema (`order-management.schema.ts:17-19`) y el servicio (`add-order-payment.service.ts:61-62`) solo aceptan `MANUAL_PAYMENT_METHOD_VALUES`. Elegir Mercado Pago da un error de validación con el texto crudo de Yup. Arreglo: filtrar por `MANUAL_PAYMENT_METHOD_VALUES`. Hay que tocar esa lista igual.
- **O2. El POS no saca de las filas un medio que se deshabilitó.** Al recargar los medios, `pos-checkout-form-content.tsx:154-163` pasa a otro medio las filas de medios "explícitamente deshabilitados", pero la lista que llega solo trae los habilitados (`get-branch-payment-methods.action.ts:29` usa `enabledOnly = true`): ese conjunto siempre está vacío y el arreglo nunca corre. Con medios propios es más probable (se borran). Arreglo: pasar a la primera opción habilitada toda fila cuya clave ya no está en la lista.
- **O3. La cola sin conexión muestra el método crudo** ("CASH + OTHER") en `pos-offline-queue-drawer.tsx:103` y `:180`. Arreglo: el nombre del medio propio, o la etiqueta traducida.

## Auditoría contra el código

| Lo que dice la auditoría / el pedido | Lo que hay hoy (2026-11-08) | ¿Sigue? |
|---|---|---|
| `buildSurchargeConfigs` saltea los medios propios | `features/sales/utils/payment-surcharge.ts:55-63`: `if (m.customKey \|\| !m.isEnabled \|\| !(value > 0)) continue` (`:59`). La tabla se indexa por `m.method`. Lo usan la pantalla (`use-surcharged-payment-rows.ts:25`, `pos-checkout-form-content.tsx:188,388`) y el servidor (`get-pos-order-context.data.ts:33`) | Sí |
| La tienda cobra el recargo del medio propio tal cual | `find-storefront-payment-method.data.ts:19-31` toma la fila elegida (con `customKey`) y su recargo; `create-order-transaction.service.ts:328-337` lo suma con `surchargeForBase`; queda en `Order.selectedPaymentMethod` | Sí |
| El POS lista solo `m.method` | `resolve-payment-methods.ts:24-27`: `.map((m) => m.method)`. Dos medios propios → `['OTHER', 'OTHER']` | Sí |
| Las etiquetas se pisan | `resolve-payment-methods.ts:38-53`: `labels[config.method] = config.label`, gana la última | Sí |
| La pantalla repite claves | `payment-item.tsx:125-130` (`key={method}`, y los dos quedan "activos" a la vez, `:126`), `payment-item.tsx:205-206` y `checkout-single-step.tsx:573-574` (`SelectItem key={m} value={m}`): el segundo "Otro" no se puede elegir | Sí (hallazgo de esta revisión, ya lo anotaba `pos-full-audit.md:86`) |
| Las filas de pago solo tienen `method` | `CheckoutPaymentRow` (`checkout-form.types.ts:53-60`); `map-checkout-form-to-order-input.ts:56-62` manda `method`, `amount` y datos de MP | Sí |
| El esquema del pedido solo valida `method` | `order-creation.schema.ts:108-123` | Sí |
| `OrderPayment` no guarda cuál fue | `prisma/schema.prisma:1421-1459`: `method`, `provider`, `amount`, `surchargeAmount`, `metadata`. Sin `customKey` ni nombre | Sí |
| El servidor valida medios por tipo | `check-payment-methods-allowed.ts:25`: conjunto de `m.method` habilitados; `PosOrderContext.branchMethods` es `{ method, isEnabled }` (`order-creation.types.ts:484-490`) | Sí: un `OTHER` pasa si hay **cualquier** medio propio habilitado |
| `validatePosPayments` busca el recargo por tipo | `validate-pos-payments.ts:59` y `:77` (`surcharges[p.method]`, `surcharges.CASH`) | Sí |
| "Agregar pago" tiene el mismo problema | `add-payment-dialog.tsx:81-92`: `value: m.method`, dos "Otro" con el mismo valor; `AddOrderPaymentInput.payments` es `{ method, amount }` (`order-creation.types.ts:392-399`) | Sí |
| "Cambiar medio" tiene el mismo problema | `change-payment-method-dialog.tsx:35-46` (mismo armado), `change-order-payment-method.service.ts:87-90` corta si `payment.method === newMethod` | Sí |
| Recalcular el recargo al anular o agregar | `refresh-order-surcharge.data.ts:29-77` suma el `surchargeAmount` guardado de cada pago; no vuelve a mirar la configuración | No necesita cambio |
| La decisión anterior | `pos-point-14-payment-surcharges.md:70` y `:163` | Sí (dice "aparte") |
| Hay datos cargados | Base de dev, 2026-11-08: 0 medios propios, 0 pagos `OTHER`, 0 filas "Otro" estándar. No se sabe en producción | — |

### Todos los caminos revisados

- **Pantalla del POS** (`checkout-single-step.tsx`, `payment-item.tsx`, `use-surcharged-payment-rows.ts`, `pos-checkout-form-content.tsx`, `checkout-confirm-view.tsx`):
  - la lista sale de `resolvePaymentMethods` + `resolveMethodLabels`; las filas guardan `method`; el recargo de cada fila sale de `buildSurchargeConfigs(...)[method]`, en tres lugares (el hook, el `surchargeTotal` que se manda como `expectedSurchargeTotal`, y el reacomodo del monto cuando el servidor pide recotizar, `:384-392`);
  - la confirmación usa `PAYMENT_METHOD_LABEL[p.method]` (castellano fijo, `checkout-confirm-view.tsx:59-61`): diría "Otro";
  - la tarjeta de datos de cobro solo mira `TRANSFER` y `MERCADOPAGO` (`checkout-single-step.tsx:391-394`, `:614-615`); los medios propios no tienen alias ni CBU (`hasCollectionData` y `getMissingCollectionData` devuelven nada si hay `customKey`, `branch-payment-methods.utils.ts:94,112`). No cambia;
  - el QR de MP solo existe para filas `MERCADOPAGO`. No cambia.
- **Precio del carrito** (`use-pos-cart-pricing`, `preview-pos-cart.service.ts`, `price-pos-cart.service.ts`): no miran medios ni recargos (el recargo lo suma la pantalla por fila y el servidor en `validatePosPayments`). No cambian.
- **`pos-checkout-dialog.tsx`:** no lo importa nadie (código muerto, con su propia lista de medios). No se toca; queda como hallazgo.
- **Servidor de la venta** (`create-order-transaction.service.ts`):
  - `getPosOrderContextData` lee los medios de la sucursal o de la principal **antes** de la transacción (`:141`) y arma `branchMethods` y `surcharges`;
  - `validatePosPayments` (`:298-304`) calcula cobertura, vuelto y recargo;
  - `checkPaymentMethodsAllowed` (`:348-361`) valida; sin conexión, solo avisa;
  - `addOrderPaymentData` graba las filas (`:504-523` y el camino de PAID).
- **Verificación de MP** (`verify-pos-mp-payments.service.ts`): solo filas `MERCADOPAGO`. No cambia.
- **"Agregar pago"** (`add-payment-dialog.tsx` → `addOrderPaymentAction` → `addOrderPaymentService`): mismos `checkPaymentMethodsAllowed` y `validatePosPayments` con el contexto de la sucursal de la orden, `refreshOrderSurchargeData` antes de crear, `addOrderPaymentData`. La acción no tiene esquema Yup del lado del servidor (valida a mano `amount > 0`, `add-order-payment.action.ts:21-27`).
- **"Cambiar medio"** (`change-payment-method-dialog.tsx` → `changeOrderPaymentMethodAction` → servicio): la acción valida contra `CHANGEABLE_PAYMENT_METHOD_VALUES` (`change-order-payment-method.action.ts:21-22`); el servicio valida habilitado, toma el candado, cancela la fila y crea otra con el mismo monto y recargo, y solo copia `reference` de `metadata`.
- **Anular** (`void-order-payment.data.ts` + `refreshOrderSurchargeData`): usa lo guardado. No cambia.
- **Recalcular el recargo** (`refresh-order-surcharge.data.ts`): suma lo guardado más, para un pedido de la tienda, el recargo pendiente de la foto. No cambia.
- **Ventas sin conexión** (`enqueuePendingOrder` en `pos-checkout-form-content.tsx:310-339`, `use-offline-order-sync.ts`): la cola guarda el `orderData` entero y lo vuelve a mandar tal cual por `createPosOrderAction`. Nada de la cola mira medios: lo que se agregue a cada pago (`customKey`, `customLabel`) viaja solo. El servidor decide con lo que hay al sincronizar (decisión 6). El cajón de la cola muestra el método crudo (O3).
- **Recibos e impresión:** `order-receipt.tsx:212` y `order-refund-receipt.tsx:196` usan `PAYMENT_METHOD_LABEL[method]` (dicen "Otro"); los dos reciben la orden de `getOrderDetailData` (`include` de pagos completo, así que las columnas nuevas llegan solas).
- **Detalle de la orden:** `payment-card-row.tsx:102` (`t('paymentMethod.X')`), y el historial de `PAYMENT_METHOD_CHANGED` (`order-event-payloads.types.ts:136-138`; `order-status-timeline.tsx:44` lo filtra del resumen). La devolución (`get-order-refundable-entries.ts:27`, `order-refund-dialog.tsx:336-340`) usa el método solo para la ayuda de "tarjeta"/"transferencia": no cambia, salvo mostrar el nombre si se lista.
- **Últimas ventas del POS** (`get-last-orders-for-drawer.data.ts:22-37`, `pos-last-orders-drawer.tsx:186`): junta los métodos distintos de la venta; un Ualá + Cheque se ve "Otro".
- **Tienda** (seguimiento del comprador): `get-storefront-order-tracking.data.ts:58-62,164-169` manda los pagos con `method`; `order-tracking-client.tsx:360-367` los traduce: "Otro". El pago en sí de la tienda no cambia: el pedido nace sin pagos (salvo MP) y guarda la foto del medio elegido.
- **Pedido de la tienda pagado en el local:** decisión 9.
- **Copia del alias** (`snapshot-payment-alias.data.ts:52`): solo `TRANSFER` y `MERCADOPAGO` con `customKey: null`. Un medio propio no tiene alias. No cambia.
- **Reservas** (`reservation-deadline.ts`, `expire-reservations.service.ts:63`, `extend-order-reservation.service.ts:47`, `reopen-cancelled-order.service.ts:65`): miran `selectedPaymentMethod.method` (tipo, no clave). No cambian.
- **Reportes y estadísticas por medio de pago:** no existen. No hay ningún `groupBy` ni filtro de órdenes por medio (`features/analytics`, `features/dashboard`, `get-store-orders-paginated.data.ts`). Las columnas de la decisión 2 los dejarían posibles.
- **Configuración de medios** (`payment-method-config-dialog.tsx`, `branch-payment-methods.schema.ts`, `update-branch-payment-methods.data.ts`): solo se tocan en el camino B.

## Cambio (camino A, con las propuestas de cada decisión)

### Migración

- `prisma/schema.prisma`, modelo `OrderPayment`, al lado de `method`:
  - `customKey String? @map("custom_key")`: la clave del medio propio; nula para los estándar y los pagos viejos;
  - `methodLabel String? @map("method_label")`: copia del nombre al cobrar.
- Sin índice por ahora (no hay reportes). Sin relleno.
- **Regla del proyecto:** `prisma migrate dev` se corre una sola vez, y si da error o muestra drift, **se frena y se pregunta** antes de seguir. La base de dev es compartida entre sesiones; un drift puede ser trabajo sin commitear de otra sesión. Desde esta corrida no se corre nada.

### Una sola regla para la clave (nuevo `features/sales/utils/payment-method-key.ts`, sin Prisma)

- `paymentMethodKey({ method, customKey })` → `customKey ?? method`. Es la misma idea que `getKey` de `features/stores/utils/branch-payment-methods.utils.ts:7`, pero sin depender del tipo del formulario.
- `PaymentMethodOption` (tipo nuevo en `checkout-form.types.ts`): `{ key, method, customKey, label }`.

### Recargo

- `features/sales/utils/payment-surcharge.ts`:
  - `buildSurchargeConfigs` indexa por `paymentMethodKey(m)` y deja de saltear los medios propios. Sigue salteando los deshabilitados y los de valor 0. El comentario cambia.
  - `allocatePaymentSurcharges`: los pagos traen `customKey?`; busca `surcharges[paymentMethodKey(p)]`.
- `features/sales/types/order-totals.types.ts`: `AllocatePaymentSurchargesInput.payments` suma `customKey?: string | null`; el comentario de `SurchargeConfigByMethod` dice "por `customKey ?? method`".
- `features/sales/utils/validate-pos-payments.ts:59`: `surcharges[paymentMethodKey(p)]`. El efectivo sigue con `surcharges.CASH`.

### Pantalla del POS

- `features/sales/utils/resolve-payment-methods.ts`:
  - `resolvePaymentMethods` devuelve `PaymentMethodOption[]`: un elemento por fila habilitada (cada medio propio por separado), con su clave y nombre. El respaldo mientras carga sigue siendo los seis estándar. `ACCOUNT` se filtra igual.
  - `resolveMethodLabels` indexa por clave. Un medio estándar con `label` en la base (no debería haber) ya no pisa a otro.
- `features/sales/types/checkout-form.types.ts`: `CheckoutPaymentRow` suma `customKey?: string` y `customLabel?: string`.
- `features/sales/hooks/use-surcharged-payment-rows.ts`: `newPaymentRow`, `singlePaymentRow` y `updatePaymentRow` reciben una opción (método + clave), y `amountToCover` busca por clave.
- `features/sales/components/checkout-form/item-suffixes/payment-item.tsx` y `steps/checkout-single-step.tsx`: listas y selects por `option.key` (clave de React y `value`), "activo" por clave, etiqueta por clave; al elegir se guardan `method`, `customKey` y `customLabel` en la fila. El ícono sigue siendo el de `OTHER`.
- `features/sales/components/checkout-form/pos-checkout-form-content.tsx`:
  - `surchargeTotal` (`:182-190`) y el reacomodo al recotizar (`:384-392`) buscan por clave;
  - O2: al recargar los medios, toda fila cuya clave ya no está entre las opciones pasa a la primera opción (reemplaza `:154-163`).
- `features/sales/components/checkout-form/checkout-confirm-view.tsx:59-61`: `customLabel ?? PAYMENT_METHOD_LABEL[method]`.
- `features/sales/utils/map-checkout-form-to-order-input.ts:57-62`: manda `customKey` y `customLabel` cuando la fila los tiene.
- `features/sales/types/pos-order-rules.types.ts` (`PosPaymentInput`) y `order-creation.types.ts` (`OrderCreationInput.payments`): `customKey?: string`, `customLabel?: string`.

### Servidor

- `features/sales/schemas/order-creation.schema.ts:108-123`: cada pago acepta `customKey` (texto, máx. 64) y `customLabel` (texto, máx. 50, como `LABEL_MAX` de la configuración), y una prueba: `customKey` solo con `method = OTHER` (si no, `PAYMENT_METHOD_INVALID`, la clave que ya existe).
- `features/sales/data/get-pos-order-context.data.ts`: `branchMethods` pasa a `{ method, customKey, label, isEnabled }`. `PosOrderContext` (`order-creation.types.ts:484-490`) y `CheckPaymentMethodsAllowedInput` cambian el tipo.
- `features/sales/utils/check-payment-methods-allowed.ts`:
  - el conjunto de habilitados se arma con `paymentMethodKey`;
  - un pago con `customKey` tiene que coincidir con un medio habilitado con esa clave;
  - un `OTHER` sin clave pasa solo si hay un "Otro" estándar habilitado (decisión 5);
  - devuelve el **nombre** del medio que falla (si lo tiene) en vez de `OTHER`, para el aviso `METHOD_NOT_ENABLED`.
- Nuevo paso puro, `features/sales/utils/label-custom-payments.ts` (o dentro de `validate-pos-payments`, lo que quede más claro): a cada pago con `customKey` le pone `methodLabel` = nombre de la fila del contexto; si no está (decisión 6), `customLabel` del POS; si tampoco, nada. Lo usan `create-order-transaction.service.ts` (después de `validatePosPayments`, `:304`) y `add-order-payment.service.ts`.
- `features/sales/services/create-order-transaction.service.ts`: decisión 5 sin conexión (un `OTHER` sin clave no agrega aviso). Lo demás no cambia: las filas ya traen la clave y el nombre.
- `features/sales/data/add-order-payment.data.ts:59-85`: graba `customKey` y `methodLabel` cuando vienen. `ValidatedPosPayment` y `AddOrderPaymentDataInput` suman los dos campos.

### "Agregar pago"

- `features/sales/components/order-detail/add-payment-dialog.tsx:81-92`: opciones por clave, filtradas por `MANUAL_PAYMENT_METHOD_VALUES` (O1); al mandar, `{ method, customKey }`.
- `features/sales/schemas/order-management.schema.ts:11-22`: el campo del formulario pasa a ser la clave (`methodKey`), que el diálogo traduce a `method` + `customKey` antes de llamar a la acción. Así el `oneOf` de los medios estándar no choca con un UUID.
- `AddOrderPaymentInput.payments` (`order-creation.types.ts:394`): suma `customKey?`.
- `features/sales/services/add-order-payment.service.ts`: sin cambios de lógica; pasa la clave a `checkPaymentMethodsAllowed` y `validatePosPayments` y pone el nombre (paso de arriba).
- O4 (opcional, **no se hizo**): si la orden tiene `selectedPaymentMethod`, el diálogo abre con esa clave elegida.

### "Cambiar medio"

- `features/sales/components/order-detail/change-payment-method-dialog.tsx:35-46`: opciones por clave; valor inicial `paymentMethodKey(payment)`.
- `features/sales/schemas/order-management.schema.ts:68-73` y `change-order-payment-method.action.ts:21-22`: igual que en "Agregar pago", la clave del formulario se traduce a `newMethod` + `newCustomKey`; la acción sigue validando `newMethod` contra `CHANGEABLE_PAYMENT_METHOD_VALUES` y exige `newCustomKey` solo con `OTHER`.
- `features/sales/services/change-order-payment-method.service.ts`:
  - valida con la clave;
  - `select` suma `customKey` y `methodLabel`;
  - `:87` compara `paymentMethodKey(payment)` con la clave nueva;
  - la fila nueva graba `customKey` y `methodLabel` (del contexto);
  - el evento suma `label` en `from` y `to` (decisión 7). `order-event-payloads.types.ts:136-138`: `label?: string | null` en los dos.
- `features/storefront/utils/get-order-event-context.ts:37-46`: si `to.label` existe, lo usa.

### Mostrar el nombre

Regla para todos: `payment.methodLabel ?? <etiqueta traducida de payment.method>`.
- `features/sales/components/order-detail/payment-card-row.tsx:102`.
- `features/sales/components/print/order-receipt.tsx:212` y `order-refund-receipt.tsx:196`.
- `features/sales/data/get-last-orders-for-drawer.data.ts:22-37` (`select` suma `methodLabel`; la lista de métodos distintos pasa a nombres) y `pos-last-orders-drawer.tsx` (`describePaymentMethods`).
- `features/storefront/orders/data/get-storefront-order-tracking.data.ts:60,164-169` (suma `methodLabel`) y `features/storefront/components/order-tracking-client.tsx:360-367`. Es la tienda pública: **solo** el texto, sin tocar el diseño.
- O3: `features/sales/components/pos-offline-queue-drawer.tsx:103,180`.
- Tipos que suman el campo: `Payment` del detalle sale del `include` de Prisma (llega solo); `OrderTrackingData.payments`, el tipo del cajón de últimas ventas.

### Textos

- Sin claves nuevas de error: se reusan `PAYMENT_METHOD_NOT_ENABLED` y `PAYMENT_METHOD_INVALID`. El aviso `methodNotEnabled` (`messages/es.json:2753`) ya recibe `{method}`: ahora va el nombre.
- Si al implementar hace falta un texto (por ejemplo "Medio borrado" en "Cambiar medio"), va en `messages/es.json` y `messages/en.json` al lado del más cercano.

## Cambio (camino B, por si se elige)

- `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`: no se muestra el recargo si `isCustom`.
- `features/stores/schemas/branch-payment-methods.schema.ts`: con `customKey`, `surchargeValue` tiene que ser 0 (clave nueva `validation.branchPaymentMethod.surchargeValue.customNotAllowed`, en `es.json` y `en.json`).
- `features/stores/data/update-branch-payment-methods.data.ts` (`toPaymentMethodRowData`): con `customKey`, guarda 0 aunque llegue otra cosa (así los que ya tienen recargo quedan en 0 al próximo guardado).
- `features/storefront/orders/data/get-storefront-payment-methods.data.ts` y `features/sales/data/find-storefront-payment-method.data.ts`: un medio propio se lee con recargo 0, aunque la base diga otra cosa.
- `payment-surcharge.ts`: sin cambios (ya los saltea). Los pedidos ya creados con recargo de un medio propio lo conservan (`selectedPaymentMethod`).
- Sin migración, salvo que se elija el `UPDATE` de datos (decisión 1.B).

## Tests

Unitarios (sin base, se corren con `bun run test sales` y `bun run test stores`):
- **`__tests__/features/sales/payment-surcharge.test.ts`:** el caso actual "custom methods … are ignored" (`:52-62`) **cambia** (es el comportamiento que se arregla): `buildSurchargeConfigs` indexa un medio propio por su clave; dos medios propios con recargos distintos quedan separados; un deshabilitado o en 0 no entra. `allocatePaymentSurcharges` y `validatePosPayments` con un pago `OTHER` + clave: cobra el recargo de esa clave y no el de otra; un `OTHER` sin clave usa el "Otro" estándar si existe, o ninguno; efectivo + medio propio con recargo (decisión 1 del punto 14).
- **Nuevo `__tests__/features/sales/payment-method-key.test.ts`:** `paymentMethodKey`, y el paso que pone el nombre (fila encontrada, no encontrada con `customLabel`, sin nada).
- **`check-payment-methods-allowed`** (donde esté hoy, `pos-order-rules.test.ts`): clave habilitada pasa; clave deshabilitada o inexistente falla y devuelve el nombre; `OTHER` sin clave con y sin "Otro" estándar; `customKey` en un medio que no es `OTHER`.
- **`__tests__/features/sales/branch-payment-methods.pos-integration.test.ts`** (es unitario, a pesar del nombre): `resolvePaymentMethods` con dos medios propios devuelve dos opciones distintas con sus nombres; `resolveMethodLabels` no pisa.
- **Esquema del pedido:** `customKey` con `CARD` se rechaza; con `OTHER` pasa.
- **Pantalla:** si hay un test del selector de pago del POS que use `activeMethods`, se actualiza al tipo nuevo; uno nuevo con dos medios propios: se ven los dos nombres y elegir el segundo deja su clave en la fila.

Con base (**`*.dbtest.ts`, no se corren** contra la base del `.env`; quedan para `bun run test:db` con `TEST_DATABASE_URL`):
- **Nuevo `__tests__/features/sales/custom-method-surcharge.dbtest.ts`**, con su email de dueño y `cleanup()` por dueño, todo filtrado por tienda:
  - venta del POS con "Ualá" 10% por $1.100: `surchargeTotal` 100, el pago con `customKey` y `methodLabel = 'Ualá'`;
  - mixta: efectivo + "Ualá";
  - "Ualá" deshabilitado: en línea rechaza `PAYMENT_METHOD_NOT_ENABLED`; sin conexión graba con aviso `METHOD_NOT_ENABLED` y el nombre que mandó el POS;
  - sin conexión con el recargo cambiado: `SURCHARGE_DIFFERENCE`;
  - "Agregar pago" con "Cheque" en un pedido de la tienda elegido con "Ualá": recargo del Cheque y nota en el historial;
  - "Cambiar medio" de "Ualá" a "Cheque": fila nueva con la clave y el nombre del Cheque, mismo monto y recargo, evento con `from.label`/`to.label`;
  - borrar "Ualá" de la configuración: el pago viejo sigue con su nombre.

**Tests existentes que tienen que seguir pasando** (unitarios, se corren): `bun run test sales` y `bun run test stores` filtrados a los de medios, recargo y checkout (`payment-surcharge`, `pos-order-rules`, `branch-payment-methods.pos-integration`, `pos-screen-pricing`, `offline-queue-rules`, los del detalle de pagos y los que encuentre el filtro). Los de base que tocan estos servicios (`payment-surcharges.dbtest.ts`, `later-payments.dbtest.ts`, `offline-replay.integration.test.ts`, `branch-payment-methods.integration.dbtest.ts`) no se corren desde esta sesión.

`bunx tsc --noEmit` contra los fallos ya conocidos de `__tests__/` (auth, stores, billing y los fixtures sin `showInStorefront`) y `eslint` en cada archivo tocado.

## Pruebas manuales (sección MPR de `pos-manual-test-plan.md`, prefijo no usado)

Va al final de las secciones de auditoría, antes de "Cruce POS ↔ tienda online", con el título `## Auditoría 2026-10-28 · Bajo "recargo de los medios propios" — Cada medio propio cobra su recargo en el POS`.

**Preparación:** una sucursal con Efectivo y dos medios propios: "Ualá" con 10% de recargo y "Cheque" sin recargo, los dos habilitados y visibles en la tienda. "Pagos múltiples" prendido.

| # | Prueba | Pasos | Resultado esperado |
|---|---|---|---|
| MPR.1 | Dos medios propios en la lista | En el POS, armá una venta de $1000 y abrí el medio de pago | Aparecen "Ualá" y "Cheque" por separado, con su nombre; elegir uno marca solo ese |
| MPR.2 | Recargo en el POS | Elegí "Ualá" | Propone $1100, la línea "Recargo" dice $100 y el total $1100 |
| MPR.3 | Se guarda cuál fue | Confirmá la venta de MPR.2 y abrila en Ventas. Imprimí el ticket | El pago dice "Ualá" (no "Otro") con "incluye $100 de recargo"; el ticket también |
| MPR.4 | Mixto | Venta de $1000: $400 en efectivo y el resto con "Ualá" | "Ualá" propone $660; total $1060 |
| MPR.5 | Medio sin recargo | Venta de $1000 con "Cheque" | $1000, sin línea de recargo; el detalle dice "Cheque" |
| MPR.6 | Cambiar entre medios propios | En la venta de MPR.3, "Cambiar método" → "Cheque" | El pago pasa a "Cheque", mismo monto ($1100) y mismo recargo; el historial dice el cambio |
| MPR.7 | Igual que la tienda | En la tienda, pedí lo mismo ($1000) con retiro y elegí "Ualá" | El resumen muestra recargo $100, igual que el POS |
| MPR.8 | Pedido de la tienda pagado en el local | Abrí el pedido de MPR.7 y tocá "Agregar pago" | La lista muestra "Ualá" y "Cheque" (no Mercado Pago). Con "Ualá" cobra $1100; con "Cheque", $1000 y una nota en el historial de que el recargo se recalculó |
| MPR.9 | Medio borrado | Borrá "Ualá" de la configuración y volvé a la venta de MPR.3 | El pago sigue diciendo "Ualá". "Cambiar método" ya no lo ofrece |
| MPR.10 | Sin conexión, recargo cambiado | Sin conexión, vendé $1000 con "Cheque". Antes de reconectar, poné 5% al "Cheque". Reconectá | La venta sube con el aviso de recargo distinto en el detalle |
| MPR.11 | Sin conexión, medio borrado | Sin conexión, vendé con "Cheque". Antes de reconectar, borralo. Reconectá | La venta sube; el pago dice "Cheque" y el detalle avisa que se usó un medio no habilitado |
| MPR.12 | Venta vieja | Abrí una venta anterior a este cambio pagada con "Otro" | Sigue diciendo "Otro" |

(En `pos-manual-test-plan.md` quedó una prueba más, MPR.12 "El POS no se queda con un medio que ya no está" (O2), y la venta vieja pasó a MPR.13.)

## Documentación (al terminar)

- **Este doc:** `Estado` → `implementado (fecha)`, más "Lo que cambió al implementar" si hubo diferencias.
- **`sales-full-audit-2026-10-28.md`:**
  - la línea del bajo en "Medios de pago" (`:1059`) pasa a ✅ **Hecho (fecha)** con resumen y link a este doc, y "Prueba manual: sección MPR";
  - "Tablero de estado", fila Bajos: un hecho más, un pendiente menos;
  - "Qué queda: código": un bajo pendiente menos (y los hallazgos nuevos que queden, si alguno no se hace);
  - "Orden sugerido", punto 8: se suma a "Ya hechos".
- **`pos-point-14-payment-surcharges.md`:** en `:70` y `:163`, una nota: "Resuelto aparte en `sales-bajo-custom-method-surcharge.md` (fecha)".
- **`custom-payment-methods-and-customer-accounts.md`:** la parte A dice que se hizo A2 (o A1, según la decisión 2), y el "Pendiente de verificar" queda respondido; la etapa 1 de "Etapas sugeridas" pasa a hecha.
- **`pos-full-audit.md:86`:** la fila "OTHER / propio" dice que ahora se guarda cuál fue.
- **`flujo-de-compra.html`:** el nodo `p_pay` deja de decir "⏳ Bajo" y la regla "Los medios propios no cobran recargo en la caja" cambia; suma `payment-method-key.ts` a sus archivos y "🧪 Manual, sección MPR".
- **`pos-manual-test-plan.md`:** la sección MPR de arriba.

## Fuera de alcance

- Datos de cobro (alias, CBU, link) para medios propios: hoy no tienen, y no los necesita el recargo.
- Reportes o filtro de órdenes por medio de pago: las columnas los dejan posibles, pero no se hacen.
- Recargo distinto por cuotas o por marca de tarjeta.
- Que "Cambiar medio" recalcule el recargo (decisión 4 del punto 14: se conserva).
- Relleno de pagos viejos: no hay de dónde sacarlo.
- Un `@@unique` o índice nuevo en `OrderPayment.customKey`.
- `pos-checkout-dialog.tsx` (código muerto): no se borra en este bajo.
- Mostrar en el detalle de la orden qué medio eligió el comprador en la tienda (`selectedPaymentMethod` hoy solo se ve en el seguimiento).
- **Mejora futura (O4):** que "Agregar pago" abra con el medio que eligió el comprador en la tienda ya seleccionado (`selectedPaymentMethod.customKey ?? method`). El usuario lo dejó afuera de este bajo (2026-11-08).

## Hallazgos de esta revisión

- **Lista rota en el POS** con dos o más medios propios: claves de React repetidas, los dos quedan marcados, y el segundo no se puede elegir (`payment-item.tsx:125-130,205-206`, `checkout-single-step.tsx:573-574`). Lo arregla A o D.
- **O1.** "Agregar pago" ofrece Mercado Pago y después lo rechaza (`add-payment-dialog.tsx:81-88` vs. `order-management.schema.ts:17-19` y `add-order-payment.service.ts:61-62`).
- **O2.** El POS no saca de las filas un medio que se deshabilitó: la lista solo trae los habilitados, así que el conjunto de "deshabilitados" de `pos-checkout-form-content.tsx:157` siempre está vacío.
- **O3.** El cajón de la cola sin conexión muestra el método crudo (`pos-offline-queue-drawer.tsx:103,180`).
- **"Cambiar medio" entre dos medios propios no hace nada** (`change-order-payment-method.service.ts:87`): lo arregla A (decisión 7).
- **`pos-checkout-dialog.tsx` no lo usa nadie.**
- **El detalle de una orden de la tienda no muestra el medio que eligió el comprador**; solo el seguimiento (`get-storefront-order-tracking.data.ts:68`).

## Lo que cambió al implementar

- **La lista del POS son claves, no objetos.** `resolvePaymentMethods` devuelve `PaymentMethodKey[]` (`customKey ?? method`, tipo nuevo en `checkout-form.types.ts`) en vez del `PaymentMethodOption` del plan. Para los medios estándar la clave es el nombre del método, así que los tests existentes de `branch-payment-methods.pos-integration.test.ts` siguen iguales. Lo que lleva una fila sale de `paymentRowMethod(key, rows)` (nuevo, en `resolve-payment-methods.ts`): método, clave y nombre. `resolveMethodLabels` indexa por clave, y un medio propio sin nombre se ve "Otro".
- **El hook** (`use-surcharged-payment-rows.ts`): `newPaymentRow` y `singlePaymentRow` reciben una clave, y `updatePaymentRow(id, { key })` cambia el medio (`{ method }` ya no se acepta). Las pantallas usan `paymentMethodKey(row)` como `value` de los selects.
- **Los diálogos del detalle** no cambiaron el nombre del campo: `method` guarda la clave (`addOrderPaymentSchema` y `changeOrderPaymentMethodSchema` aceptan un medio permitido o una clave propia, `isManualOrCustomKey`). El diálogo la separa con `splitPaymentMethodKey` antes de llamar a la acción. "Agregar pago" ya no deja elegir Mercado Pago ni del lado del formulario.
- **El nombre** lo pone `labelCustomPayments` (`features/sales/utils/label-custom-payments.ts`), en la venta, en "Agregar pago" y en "Cambiar medio". `paymentMethodKey` y `splitPaymentMethodKey` están en `features/sales/utils/payment-method-key.ts`.
- **Decisión 5:** `checkPaymentMethodsAllowed` recibe `allowUnkeyedOther` (la venta lo pasa cuando es sin conexión) y devuelve el nombre del medio propio que falla.
- **"Agregar pago", la acción** (`add-order-payment.action.ts`) ahora arma cada pago solo con `method`, `amount` y `customKey`. Antes pasaba al servicio lo que mandara el cliente, y `validatePosPayments` lo copiaba (`{ ...p }`): un `mpPaymentId` en un pago en efectivo llegaba hasta `addOrderPaymentData`. Hacía falta tocarla para la clave; de paso se cierra eso.
- **"Cambiar medio", la acción** rechaza un `newCustomKey` que no venga con `OTHER`, y le pasa al servicio solo los cuatro campos.
- **Seguimiento del comprador:** `buyer-order-events.ts` deja pasar también `label` del evento `PAYMENT_METHOD_CHANGED` (es el nombre que la tienda ya muestra en su checkout). Sin eso, `get-order-event-context.ts` no lo recibía.
- **Últimas ventas del POS:** `PosLastOrderDrawerRow` suma `customMethodLabels` (nombre por clave); `paymentMethods` cuenta por clave, así que Ualá + Cheque son dos medios.
- **O3:** la cola sin conexión muestra los medios traducidos (`orders.paymentMethod`) o el nombre del medio propio.
- **Tests:** los casos nuevos de reglas puras quedaron en `__tests__/features/sales/custom-payment-methods.test.ts` (en vez de `payment-method-key.test.ts` y `pos-order-rules.test.ts`). `payment-surcharge.test.ts` cambia el caso de `buildSurchargeConfigs` (antes fijaba que los medios propios se ignoraban) y suma cinco. El `*.dbtest.ts` es `custom-method-surcharge.dbtest.ts`; no se corrió.
- No hizo falta ningún texto nuevo en `messages/*.json`.

