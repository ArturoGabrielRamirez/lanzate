# M21 — Guardar los medios de pago sin cambiarles el ID, y sin dejar medios que no se pueden cobrar

**Estado: implementado 2026-10-31.** QA manual pendiente. Tests: `__tests__/features/stores/branch-payment-methods-stable-ids.integration.test.ts` (14, contra la base de dev). La pantalla del POS (C2) no tiene test de componente: se verifica a mano.

**Diferencias con el plan:**
- El botón "Confirmar" del POS esperaba el pago del QR dinámico aunque la tienda no estuviera conectada, así que una venta con Mercado Pago a mano quedaba bloqueada en "Esperando el pago del QR" (`pos-checkout-form-content.tsx`, `waitsForMpQr`). Ahora solo espera con conexión.
- Sin conexión tampoco se muestra la lista de transferencias recibidas (`MpTransferCandidatesList`), que consulta Mercado Pago.
- El formulario lee la conexión con una acción nueva, `getStoreMpConnectedAction` (permiso `can_manage_branches`): `getMercadoPagoConnectionStatusAction` es solo para el dueño.
- El alta y la edición de sucursal también frenan en el paso Pagos (toast + vuelve al paso 6). Si no, el alta creaba la sucursal y recién después fallaban los medios.
- Los 16 tests viejos de `branch-payment-methods*` y `pos-payment-methods` siguen fallando igual que antes del cambio (mismos 16 con y sin M21): son mocks desactualizados, no regresiones.

Auditoría: `sales-full-audit-2026-10-28.md`, M21.

---

## Estado en código (2026-10-30)

**Guardar borra y recrea todo.** `updateBranchPaymentMethodsData` (`features/stores/data/update-branch-payment-methods.data.ts:21-22`) hace `deleteMany({ branchId })` y después `createMany` con los habilitados. El comentario de la acción dice "upsert semantics", pero no es así.

Consecuencias, de la más grave a la menos:

| Dónde | Qué pasa | Archivo |
|---|---|---|
| Checkout abierto en la tienda | El comprador tiene en pantalla el `id` viejo. Al confirmar, `findStorefrontPaymentMethodData` no lo encuentra y el pedido se rechaza con `PAYMENT_METHOD_NOT_ENABLED`, aunque el medio sigue habilitado igual que antes | `features/sales/data/find-storefront-payment-method.data.ts:20`, `create-order-transaction.service.ts:320-322` |
| Seguimiento de pedidos sin pagar | `selectedPaymentMethod.branchPaymentMethodId` apunta a un ID que ya no existe. La página deja de mostrar el alias / CBU / QR del medio elegido (M18 queda sin efecto después del primer guardado) | `features/storefront/orders/data/get-storefront-order-tracking.data.ts:82-85` |
| Apagar un medio | Solo se recrean los habilitados (`methods.filter(isEnabled)`), así que **apagar un medio borra sus datos**: alias, CBU, titular, QR, recargo. Al volver a prenderlo, arranca vacío. En dev no hay ni una fila con `is_enabled = false`, justamente por esto | `update-branch-payment-methods.data.ts:23` |
| Medios personalizados apagados | Mismo caso: un "Otro" apagado desaparece del todo, con nombre y todo | ídem |

**No se valida que el medio se pueda cobrar.** `branchPaymentMethodConfigSchema` (`features/stores/schemas/branch-payment-methods.schema.ts`) deja todos los datos de cobro opcionales. Solo hay un aviso en pantalla (`isMissingRequired`, `branch-payment-methods.utils.ts:78`) que nadie obliga a resolver:
- **Transferencia** sin alias ni CBU: en el POS y en la tienda se ofrece, pero no hay a dónde transferir.
- **Mercado Pago** sin conectar: la tienda online lo **esconde en silencio** (`get-storefront-payment-methods.data.ts:36-39`), y en el POS no se puede verificar el pago (`verify-order-mp-payment.action.ts:31`). Si además no tiene alias MP, link ni QR, el cajero no tiene nada para mostrar.

**Base de dev (2026-10-30):** 0 pedidos con `selectedPaymentMethod` (todavía nadie quedó colgado), 1 transferencia habilitada sin alias ni CBU, 2 Mercado Pago habilitados en tiendas sin conectar (1 de ellos sin alias MP, link ni QR), 0 filas repetidas por `(branch_id, method, custom_key)`.

**Ojo con el `@@unique([branchId, method, customKey])`:** en Postgres los `NULL` no chocan entre sí, así que para los medios estándar (`customKey = null`) esa restricción no protege nada, y Prisma no deja usarla en un `upsert` con `customKey: null`. Por eso el cambio de abajo empareja a mano.

---

## Decisiones

1. **Los medios apagados se guardan con `isEnabled: false`, no se borran.** Conservan sus datos. Todos los lectores que importan ya filtran `isEnabled: true` (POS: `getBranchPaymentMethodsData` por defecto; tienda: `STOREFRONT_PAYMENT_METHOD_WHERE`; listados: `get-branches-with-payment-methods`, `get-main-branch-payment-methods`, `get-branches-setup-status`). El formulario de edición ya lee todos (`get-all-branch-payment-methods.action.ts`, `enabledOnly = false`) y `buildInitialState` los mezcla con los fijos.
   - Solo se **borra** una fila cuando el usuario elimina un medio personalizado (ya no viene en la lista). Si un pedido abierto lo había elegido, el seguimiento simplemente no muestra instrucciones (ya maneja `undefined`). El recargo no se pierde: está en el snapshot.
2. **Mercado Pago sin conectar — decidido 2026-10-31: se permite con datos manuales**, y el POS se arregla para mostrarlos bien (ver C2). La tienda online sigue sin ofrecerlo; un "Mercado Pago a mano" ahí sería otro cambio.
   - **Se rechaza** habilitarlo si la tienda no está conectada **y** no tiene alias MP, link de pago ni QR: no hay forma de cobrar.
   - **Se permite** si no está conectada pero tiene alias MP, link o QR (cobro manual en el POS), con un aviso en el formulario: "No aparece en la tienda online ni se puede verificar el pago hasta que conectes Mercado Pago."
   - Alternativa más estricta: exigir siempre la conexión. Rompe a quien hoy cobra en el POS con un alias MP sin haber conectado.
   - **Cómo se ve hoy sin conexión (revisado 2026-10-31):**
     - **Tienda online:** Mercado Pago no aparece, ni siquiera el alias (`get-storefront-payment-methods.data.ts:39`). Elegirlo en el checkout lleva siempre al pago de Mercado Pago (`checkout-form.tsx:264`); no hay modo manual.
     - **POS, QR dinámico** (`MpDynamicQrBlock`, con el monto y verificación automática): necesita la conexión. Sin ella no muestra nada.
     - **POS, QR subido como imagen** (`qrImageUrl`): no necesita la conexión, pero hoy solo aparece en el popover "ver datos", y ese popover solo existe si **no** hay alias MP y **sí** hay link (`checkout-single-step.tsx:392-398`). Con solo el QR subido no se ve nunca.
     - **POS con alias MP:** salen las pestañas "QR / Alias" y arranca en "QR" (`pos-ui-store.ts:20`), que sin conexión queda vacía. El alias y el link están en la segunda pestaña.
     - En todos los casos el pago no se verifica: lo confirma el cajero a mano.
3. **Transferencia habilitada exige alias o CBU** (cualquiera de los dos). Hoy `isMissingRequired` pide solo alias; se alinea a "alias o CBU" para que el aviso y la validación digan lo mismo.
4. **Los datos existentes no se migran.** La transferencia vacía y el MP sin nada de dev siguen como están hasta que alguien guarde; ahí el formulario le pide completarlos o apagarlos. Las pantallas de sucursal ya muestran la marca "falta configurar".

---

## Cambios

### A. Guardado que mantiene los IDs
`features/stores/data/update-branch-payment-methods.data.ts`, dentro de la misma transacción y después de verificar que la sucursal es de la tienda:
1. Leer las filas actuales de la sucursal (`id, method, customKey`).
2. Emparejar cada config recibida por clave `customKey ?? method` (la misma que `getKey` en utils).
   - Existe → `update` por `id` con todos los campos (incluido `isEnabled`).
   - No existe → `create`. **Se crea aunque venga apagada** solo si es un personalizado o trae algún dato; un fijo apagado y vacío no hace falta guardarlo.
3. Filas de la sucursal que no vinieron en la lista → `deleteMany({ id: { in: [...] } })`.
4. Sacar el mapeo de campos a un helper local (`toPaymentMethodRowData(config)`) para que `update` y `create` usen el mismo y no se repita el bug de M15 (un campo que se guarda en uno y no en el otro).
5. Corregir el comentario de `update-branch-payment-methods.action.ts` ("upsert semantics" pasa a ser cierto; describir el emparejamiento).

### B. Validación en el servidor
- `branchPaymentMethodConfigSchema`: claves repetidas en `methods` → error (`DUPLICATE_METHOD`), ya que la base no lo impide para los fijos.
- Regla de cobro como **función compartida** en `branch-payment-methods.utils.ts`, por ejemplo `getMissingCollectionData(config, { isMpConnected })` que devuelve la clave del error o `null`. La usan:
  - el schema / la acción (rechaza el guardado con el mensaje traducido),
  - `isMissingRequired` (el aviso de la pantalla), que pasa a ser un envoltorio de la misma regla.
- La acción lee `getStoreMpConnectionData(storeId)` una vez y pasa `isMpConnected` a la validación (decisión 2).
- Solo se valida lo **habilitado**: un medio apagado puede quedar a medio llenar.
- Mensajes nuevos en `PAYMENT_METHOD_VALIDATION_KEYS` y en `messages/*.json`: transferencia sin alias ni CBU, Mercado Pago sin conexión ni datos manuales, medio repetido.

### C. Formulario
- `payment-methods-step.tsx` / `payment-method-config-dialog.tsx`: con la regla compartida, no dejar guardar el diálogo de un medio habilitado que no cumple (mismo texto que el servidor), en vez de solo mostrar la marca.
- Mercado Pago sin conectar con datos manuales: aviso fijo en el diálogo (decisión 2) con link a la conexión (`mercadopago-connect-card`). Usar los componentes del catálogo de `agent-os/refactor-log.md` (aviso/alerta global), no un `<div>` a mano.
- El alta de sucursal usa el mismo paso, así que hereda todo.

### C2. POS: Mercado Pago sin conexión (decidido 2026-10-31)
Hoy el POS se entera de que no hay conexión recién cuando `MpDynamicQrBlock` llama a `generatePosMpQrAction` y recibe `payload: null` (`mp-dynamic-qr-block.tsx:108`). Por eso no puede armar la pantalla de antemano.
- **Saber la conexión desde el principio:** sumar `isMpConnected` a `PosStore` (`features/sales/types/pos.types.ts`), calculado en `get-user-pos-stores.service.ts` junto a `mpFeeRate` (`store.mpConnection?.status === 'CONNECTED'`), y pasarlo al paso de cobro como ya se pasa `mpFeeRate` (`pos-checkout-form-content.tsx:494`).
- **Sin conexión no hay QR dinámico:** no se renderizan ni la pestaña "QR" ni `MpDynamicQrBlock` (`checkout-single-step.tsx:608-640` y el uso en `pos-checkout-form-content.tsx`). Se muestra directo lo manual, sin pestañas.
- **Datos manuales en un solo lugar:** sin conexión, para Mercado Pago se muestra `PaymentCollectionCard` (que ya arma el QR subido, el alias MP, el link y los botones para compartir) respetando `posShowQr` / `posShowCollectionCard` / `posShowShareButtons`.
  - Cubre el caso de **solo QR subido**: hoy la fila (`checkout-single-step.tsx:392-398`) devuelve `null` porque no tiene alias ni link. La condición pasa a ser "tiene alias MP, link o QR".
  - Con conexión **y** alias se mantienen las pestañas "QR / Alias", y el QR subido se suma a la pestaña "Alias".
- **Aviso al cajero:** una línea corta debajo, "El pago no se verifica solo: confirmá que llegó antes de cerrar la venta". Mismo componente de aviso global que en C.
- Revisar que no quede `mpPaymentMode = 'qr'` (`pos-ui-store.ts:20`) apuntando a una pestaña que no existe: sin conexión se ignora.

### D. Tests
En `__tests__/features/stores/` (los de `branch-payment-methods.data.test.ts` e `.integration.test.ts` ya pegan contra la base):
- Guardar dos veces seguidas → mismos `id`.
- Checkout: tomar el `id` de un medio, guardar la configuración sin cambios, crear el pedido con ese `id` → se crea.
- Apagar transferencia con alias → la fila queda con `isEnabled: false` y el alias intacto; el POS y la tienda no la ofrecen; volver a prenderla trae el alias.
- Quitar un personalizado → se borra solo ese.
- Transferencia habilitada sin alias ni CBU → rechazo. Con solo CBU → pasa.
- Mercado Pago según la decisión 2 (conectado / sin conectar con link / sin conectar sin nada).
- Lista con el mismo medio dos veces → rechazo.
- POS (componente, C2): sin conexión con alias → no hay pestaña "QR", se ve el alias; sin conexión con solo QR subido → se ve el QR; con conexión y alias → siguen las dos pestañas, y el QR subido aparece en "Alias".
- `getUserPosStoresService` devuelve `isMpConnected` según el estado de la conexión.
- Revisar los tests existentes que dan por hecho que los apagados no se guardan (`branch-payment-methods.data.test.ts`, `-collection-data.data.test.ts`).
- Acotar los `deleteMany` de limpieza por sucursal (memoria: un `where` con `undefined` borra todo).

---

## Fuera de alcance
- Sincronizar medios entre sucursales cuando "Mismos medios para todas" está prendido: ya lee de la principal (`resolveStorefrontPaymentBranchIdData`), no copia filas.
- M22 (el recargo cambia entre el resumen y la confirmación): sigue aparte. Con A, al menos el `id` deja de cambiar; el recargo nuevo se sigue cobrando sin avisar.
- Arreglar el `@@unique` con `NULL` (por ejemplo `customKey` no nulo con `''` para los fijos, o `NULLS NOT DISTINCT`): requiere migración. A no lo necesita porque empareja en código; se puede hacer después si se quiere la garantía en la base.
