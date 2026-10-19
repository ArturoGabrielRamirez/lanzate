# Tasks: feature/refund-polish

Orden de ejecución: los A1-A4 deben completarse antes de A5-A8 para que el test del refund MP sea real.

---

## Bloque 1 — Fix mpPaymentId en flujo QR (base funcional)

### T01 — Actualizar `PosMpPaymentStatus` type
**Archivo:** `features/marketplace/types/` (buscar dónde está definido `PosMpPaymentStatus`)
- Agregar campo `mpPaymentId?: string` al tipo
- Agregar el mismo campo a `MpDynamicQrBlockProps.onQrPaid` callback signature

### T02 — `checkPosMpPaymentAction` retorna `mpPaymentId`
**Archivo:** `features/marketplace/actions/check-pos-mp-payment.action.ts`
- En el branch `approvedPayment`: incluir `mpPaymentId: approvedPayment.id?.toString() ?? undefined` en el return de `formatSuccess`
- En el branch `paidOrder` (fallback merchant orders): incluir `mpPaymentId: undefined` (merchant order no tiene payment ID directo)

### T03 — `MpDynamicQrBlock` propaga el ID
**Archivo:** `features/marketplace/components/mp-dynamic-qr-block.tsx`
- Cambiar `onQrPaidRef.current?.()` → `onQrPaidRef.current?.(result.payload.mpPaymentId)`

### T04 — Form almacena `mpPaymentId` por fila de pago
**Archivos:**
- `features/sales/types/checkout-form.types.ts` — agregar `mpPaymentId?: string` a la interfaz de fila de pago
- `features/sales/components/checkout-form/steps/checkout-single-step.tsx` — en `onMpQrPaid` handler, escribir `mpPaymentId` en la fila MERCADOPAGO del form state

### T05 — `createPosOrderService` guarda `mpPaymentId`
**Archivos:**
- `features/sales/types/order-creation.types.ts` — agregar `mpPaymentId?: string` a `PosPaymentInput`
- `features/sales/services/create-pos-order.service.ts` — pasar `mpPaymentId` al `orderPayment.create` (campo opcional, no rompe órdenes viejas)

---

## Bloque 2 — Botón "Devolver" unificado

### T06 — Leer `order-detail-actions-fetcher.tsx` y entender estructura actual
**Objetivo:** mapear dónde están el botón de cancel, el de refund manual y el `OrderMpRefundFetcher`.
No codear nada todavía.

### T07 — Helper `getOrderRefundableEntries`
**Archivo:** `features/sales/utils/get-order-refundable-entries.ts` (nuevo)
- Recibe `order.payments` y `order.refunds`
- Retorna array de `OrderRefundableEntry`:
  ```ts
  interface OrderRefundableEntry {
    orderPaymentId: string
    method: CheckoutPaymentMethod
    amount: number
    currency: string
    mpPaymentId?: string | null
    existingRefund?: { status: 'SUCCEEDED' | 'FAILED'; processedAt?: Date | null; mpRefundId?: string }
  }
  ```
- Filtra métodos con `paidAmount > 0`
- No incluye entradas que ya tienen `SUCCEEDED`

### T08 — Type `OrderRefundDialogProps`
**Archivo:** `features/sales/types/order-detail.types.ts`
- Agregar `OrderRefundableEntry` y `OrderRefundDialogProps`
- Eliminar `OrderMpRefundSectionProps` y `OrderMpRefundFetcherProps` (reemplazadas)

### T09 — Componente `OrderRefundDialog`
**Archivo:** `features/sales/components/order-detail/order-refund-dialog.tsx` (nuevo)
- Dialog Radix con botón trigger "Devolver" + icono según método dominante
- Para cada `entry` en `entries`:
  - Renderiza el contenido apropiado según `entry.method`
  - CASH: texto informativo + confirm
  - MERCADOPAGO: texto informativo MP + confirm → `processMpRefundAction(orderId)` → refresh
  - CARD: texto "gestioná en tu terminal" + confirm
  - TRANSFER: texto + campo `alias` → confirm → `createOrderRefundAction({ ..., reason: alias })`
  - ACCOUNT: texto + confirm
- Para todos los manuales: llama `createOrderRefundAction` con `orderPaymentId` para linkear
- Estado `loading`, `error`, `succeeded` por entrada
- i18n para todos los textos

### T10 — Integrar en order detail
**Archivo:** `features/sales/components/order-detail/order-detail-actions-fetcher.tsx`
- Importar `getOrderRefundableEntries` y `OrderRefundDialog`
- Mostrar el botón cuando `lifecycleStatus === 'COMPLETED' || lifecycleStatus === 'CANCELLED'`
- Pasar `entries` derivadas de la orden
- Eliminar import de `OrderMpRefundFetcher`

### T11 — Eliminar componentes obsoletos
- Borrar `features/sales/components/order-detail/order-mp-refund-fetcher.tsx`
- Borrar `features/sales/components/order-detail/order-mp-refund-section.tsx`
- Limpiar exports en barrel index.ts correspondiente
- Limpiar tipos obsoletos en `order-detail.types.ts`

---

## Bloque 3 — i18n

### T12 — Agregar claves en `messages/es.json` y `messages/en.json`
Ver spec `refund-polish.md` sección "i18n keys a agregar".
Namespace: `orders.detail.refund.*`

---

## Bloque 4 — Items MEDIA

### T13 — Mostrar `mpRefundId` en SUCCEEDED de MP
En el `OrderRefundDialog` (estado cerrado) y/o en el order detail payments card:
- Cuando `existingRefund.mpRefundId` está disponible, mostrar "Op. MP: {id}" con botón copiar

### T14 — Investigar bug "CASH en vez de MERCADOPAGO"
- Agregar `console.log` temporal en el submit del form para ver `values.payments` al momento del confirm
- Reproducir el caso con una venta QR de $1
- Identificar si es un problema de form state o de fallback en `createPosOrderService`
- Fixear si se confirma el bug

---

## Bloque 5 — Items BAJA

### T15 — `OrderRefund.FAILED` en `processMpRefundService`
**Archivo:** `features/marketplace/services/process-mp-refund.service.ts`
- En el catch block: llamar `createMpApiRefundData` con `status: 'FAILED'` y `metadata: { source: 'mp_api_refund', error: e.message }`
- Esto requiere actualizar `createMpApiRefundData` para aceptar `status` como parámetro

### T16 — Diferenciar error 400 "already refunded"
**Archivo:** `features/marketplace/services/process-mp-refund.service.ts`
- Al capturar error 400 del SDK: chequear si el mensaje contiene "already refunded"
- Si sí: crear `OrderRefund { status: FAILED, metadata: { error: 'ALREADY_REFUNDED_IN_MP' } }`
- El dialog muestra mensaje específico: "Este pago ya fue reembolsado en MercadoPago"

### T17 — Analytics: verificar descuento de refunds
- Buscar queries de revenue en `features/stores/data/`
- Verificar si suman `OrderRefund.amount WHERE status = SUCCEEDED` como descuento
- Si no: agregar join/subquery
- Si sí: documentar que ya está correcto

---

## Bloque 6 — Cierre

### T18 — Test manual completo
- [ ] Crear venta con pago QR MP → verificar que `mpPaymentId` queda guardado en DB
- [ ] Desde el order detail de esa venta → hacer refund MP → verificar que aparece en actividad MP
- [ ] Crear venta con CASH → hacer refund CASH → verificar badge correcto
- [ ] Crear venta con TRANSFER → hacer refund → dialog pide alias → queda registrado
- [ ] Verificar que NO aparece el botón "Devolver" si ya hay `OrderRefund.SUCCEEDED`

### T19 — Commit, bump minor a v1.0.0, push
- Esta rama suma la funcionalidad de refund unificado + fix del flujo QR
- Minor bump: `0.99.1 → 1.0.0` (es el cierre del ciclo MP completo, apropiado para un minor)
- Alternativamente: `0.99.1 → 1.0.0` como hito o `0.99.1 → 0.100.0` si se prefiere conservar semver
