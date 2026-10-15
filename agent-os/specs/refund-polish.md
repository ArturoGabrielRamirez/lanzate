# Spec: Refund Polish — Botón Devolver Unificado

**Rama**: `feature/refund-polish`  
**Base**: `dev` (v0.99.1)  
**Estado**: Planificación

---

## Contexto

La funcionalidad de reembolso en Lanzate tenía dos caminos incompletos:

1. **Botón manual** (`createOrderRefundAction`) — registra un `OrderRefund` en la DB sin ejecutar nada en MP ni guiar al vendedor por método.
2. **`OrderMpRefundFetcher`** — sección específica de MP que solo aparecía en órdenes `CANCELLED`, pero los pagos QR completan en `COMPLETED`, y `cancelOrderService` tiene un hard-block para órdenes COMPLETED (`CANNOT_CANCEL_COMPLETED_ORDER`). Dead-end total.

**Bug adicional:** `checkPosMpPaymentAction` detecta el pago QR vía polling, pero nunca retorna el `mpPaymentId` real de MP. El `OrderPayment` queda con `mpPaymentId: null`, lo que impide que el webhook lo matchee y que `processMpRefundService` encuentre el pago para reembolsar.

Esta rama cierra ambos problemas con una sola solución UX: un botón "Devolver" unificado que adapta su comportamiento al método de pago, sin requerir cancelación previa.

---

## Decisiones de diseño

| Decisión | Elección | Razón |
|----------|----------|-------|
| ¿Cancelar la orden antes del refund? | No — el botón funciona en COMPLETED y CANCELLED | El flujo de cancelación es ortogonal al de reembolso. Un reembolso no requiere cancelar la entrega. |
| ¿Un botón por método o uno unificado? | Uno unificado con icono+dialog contextual | Consistencia visual y menor superficie de UI. El vendedor ve "Devolver" y el dialog le explica qué pasará según el medio. |
| ¿MP Point con API de refund? | Fuera de scope — MP Point sería `MP_POINT` (nuevo método), no `CARD` | `CARD` hoy = cualquier terminal física sin API. Si en el futuro se integra MP Point, debe tener su propio método para que el `mpPaymentId` sea rastreable. |
| ¿Recoger alias del cliente en checkout? | Fuera de scope — se pide al momento del refund en esta V1 | Cambio en el form de checkout es scope propio (`feature/refund-polish-v2`). |
| ¿Reembolso parcial por ítem? | Fuera de scope — V1 reembolsa el total del método | `feature/refund-partial-items` |

---

## Flujo de pago QR (bug mpPaymentId)

### Estado actual
```
checkPosMpPaymentAction
  ↓ encuentra approvedPayment (Payment.search)
  ↓ retorna: { status: 'paid', paidAmount }   ← approvedPayment.id NO se retorna
  ↓
MpDynamicQrBlock.onQrPaid()
  ↓ solo setea flag UI (isMpQrPaid = true)
  ↓ mpPaymentId NO sube a ningún lado
  ↓
createPosOrderAction
  ↓ payments: [{ method: 'MERCADOPAGO', amount: X }]
  ↓ mpPaymentId: null                          ← OrderPayment queda sin ID
  ↓
processMpRefundService
  ↓ findCapturedMpOrderPaymentData → WHERE mpPaymentId IS NOT NULL → null
  ↓ error: "no MP payment found"               ← refund imposible
```

### Estado deseado
```
checkPosMpPaymentAction
  ↓ retorna: { status: 'paid', paidAmount, mpPaymentId: approvedPayment.id }

MpDynamicQrBlock.onQrPaid(mpPaymentId: string)
  ↓ forma guarda mpPaymentId en la fila de pago

createPosOrderAction
  ↓ payments: [{ method: 'MERCADOPAGO', amount: X, mpPaymentId: '...' }]
  ↓ OrderPayment.mpPaymentId = '...'           ← guardado

processMpRefundService
  ↓ findCapturedMpOrderPaymentData → encuentra el pago
  ↓ PaymentRefund.create({ payment_id: mpPaymentId }) ← OK
```

---

## Botón "Devolver" unificado

### Dónde vive
En `order-detail-actions-fetcher.tsx` (RSC), junto a los botones existentes.  
Se muestra cuando:
- `lifecycleStatus === 'COMPLETED' || lifecycleStatus === 'CANCELLED'`
- `paidTotal > 0` (hay algo que reembolsar)
- No tiene un `OrderRefund.status = 'SUCCEEDED'` previo para TODOS los métodos (no reembolsar dos veces)

### Dialog por método

| Método | Ícono | Contenido del dialog | Acción |
|--------|-------|---------------------|--------|
| CASH | ícono billete / POS | "Devolvé $X en efectivo al cliente. Una vez entregado, confirmá para registrar la devolución." | `createOrderRefundAction` |
| MERCADOPAGO | logo SiMercadopago | "Se procesará la devolución de $X directamente en la cuenta de MercadoPago del comprador. El dinero aparece en minutos." | `processMpRefundAction` |
| CARD | ícono tarjeta | "Procesá la devolución de $X en tu terminal de tarjetas (o con tu proveedor de cobros). Una vez realizada, confirmá aquí para registrar." | `createOrderRefundAction` |
| TRANSFER | ícono transferencia | "Hacé una transferencia de $X al cliente. [Si hay alias guardado lo muestra; si no, campo de texto para ingresar alias/CBU]" | `createOrderRefundAction` + guarda alias en metadata |
| ACCOUNT | ícono cuenta | "Acreditá $X en la cuenta del cliente. Una vez aplicado, confirmá para registrar." | `createOrderRefundAction` |

### Órdenes con pagos mixtos
Si la orden tiene más de un método (ej: $50 CASH + $50 MERCADOPAGO):
- El dialog muestra una fila por método con su monto
- Cada fila tiene su propio confirm
- Se pueden confirmar de a uno

### SUCCEEDED — estado post-refund
- MERCADOPAGO: badge verde con fecha + `mpRefundId` (número de operación para disputes)
- Otros: badge verde con fecha + método
- Reemplaza el botón "Devolver" — no se puede reembolsar dos veces

---

## Items por prioridad

### ALTA — Fix mpPaymentId en flujo QR

#### A1. `checkPosMpPaymentAction` retorna `mpPaymentId`
- `features/marketplace/types/components.ts` (o donde esté `PosMpPaymentStatus`) — agregar campo `mpPaymentId?: string`
- `features/marketplace/actions/check-pos-mp-payment.action.ts` — incluir `mpPaymentId: approvedPayment.id?.toString()` en el return

#### A2. `MpDynamicQrBlock` propaga el ID
- `features/marketplace/types/components.ts` — `onQrPaid?: (mpPaymentId?: string) => void`
- `features/marketplace/components/mp-dynamic-qr-block.tsx` — pasar `approvedPayment.mpPaymentId` en el callback

#### A3. Form guarda `mpPaymentId` por fila
- `features/sales/types/checkout-form.types.ts` — campo `mpPaymentId?: string` en la fila de pago
- `features/sales/components/checkout-form/steps/checkout-single-step.tsx` — capture del callback y escritura en el form state

#### A4. `createPosOrderService` guarda `mpPaymentId`
- `features/sales/types/order-creation.types.ts` — campo `mpPaymentId?: string` en `PosPaymentInput`
- `features/sales/services/create-pos-order.service.ts` — pasar al `orderPayment.create`

---

### ALTA — Botón "Devolver" unificado

#### A5. Tipos y helpers
- `features/sales/types/order-detail.types.ts` — `OrderRefundableEntry` (método, monto, mpPaymentId?, existingRefund?)
- `features/sales/utils/get-order-refundable-entries.ts` — deriva las entradas desde `order.payments` y `order.refunds`

#### A6. Componente `OrderRefundDialog`
- `features/sales/components/order-detail/order-refund-dialog.tsx` — dialog unificado
  - Props: `entries: OrderRefundableEntry[]`, `orderId`, `canProcessRefunds`
  - Internamente switcha el contenido según el método
  - Para MERCADOPAGO: llama `processMpRefundAction`
  - Para el resto: llama `createOrderRefundAction` con `orderPaymentId` para linkear correctamente
  - Para TRANSFER: campo de texto para alias + lo guarda en `reason` o metadata del refund

#### A7. Botón integrado en order detail
- `features/sales/components/order-detail/order-detail-actions-fetcher.tsx` — reemplaza `OrderMpRefundFetcher` + botón manual con el nuevo `OrderRefundDialog`
- Muestra para `COMPLETED` y `CANCELLED`
- Oculta si todos los pagos ya tienen `OrderRefund.SUCCEEDED`

#### A8. Eliminar componentes obsoletos
- `features/sales/components/order-detail/order-mp-refund-fetcher.tsx` — eliminar
- `features/sales/components/order-detail/order-mp-refund-section.tsx` — eliminar (la lógica de MP migra al dialog)
- Limpiar exports de `index.ts` y types

---

### MEDIA

#### M1. Mostrar `mpRefundId` en estado SUCCEEDED de MP
En el dialog cerrado (post-confirm) o en el badge del order detail, mostrar el número de operación MP para disputes.

#### M2. Investigar bug "CASH en vez de MERCADOPAGO"
Reproducir el caso donde una orden pagada con QR aparece como CASH. Trazar el submit del form al momento del confirm de pago. Probablemente: `payments[0].method` tiene valor distinto cuando se clickea confirmar sin haber seleccionado explícitamente MERCADOPAGO antes del QR.

---

### BAJA

#### B1. Persistir `OrderRefund.FAILED` en `processMpRefundService`
Actualmente si la API de MP falla, no queda registro. Capturar en catch y crear `OrderRefund { status: FAILED, metadata: { error } }`.

#### B2. Diferenciar error 400 "already refunded" de MP
Parsear el mensaje del SDK, lanzar error `ALREADY_REFUNDED_IN_MP` con mensaje específico al usuario.

#### B3. Analytics: verificar descuento de refunds en revenue
Revisar queries de analytics (`features/stores/data/get-store-analytics*`) para confirmar que suman `OrderRefund.status = SUCCEEDED` como descuento. Si no, agregar el join.

---

## Cambios de schema Prisma

Ninguno. El campo `OrderPayment.mpPaymentId` ya existe. El campo `OrderRefund.metadata` (Json?) ya existe y ya tiene `{ source, mpRefundId }`. El campo `OrderRefund.orderPaymentId` también existe — en esta rama se usa correctamente en `createOrderRefundAction` para linkar el refund al pago correspondiente.

---

## Archivos a crear / modificar

| Archivo | Tipo | Qué cambia |
|---------|------|-----------|
| `features/marketplace/actions/check-pos-mp-payment.action.ts` | Modificar | Retorna `mpPaymentId` en response |
| `features/marketplace/types/components.ts` | Modificar | `PosMpPaymentStatus.mpPaymentId?`, `onQrPaid` signature |
| `features/marketplace/components/mp-dynamic-qr-block.tsx` | Modificar | Pasa `mpPaymentId` al callback |
| `features/sales/types/checkout-form.types.ts` | Modificar | `mpPaymentId?` en fila de pago |
| `features/sales/types/order-creation.types.ts` | Modificar | `mpPaymentId?` en `PosPaymentInput` |
| `features/sales/components/checkout-form/steps/checkout-single-step.tsx` | Modificar | Captura y almacena `mpPaymentId` del callback |
| `features/sales/services/create-pos-order.service.ts` | Modificar | Guarda `mpPaymentId` en `orderPayment.create` |
| `features/sales/types/order-detail.types.ts` | Modificar | Agrega `OrderRefundableEntry` |
| `features/sales/utils/get-order-refundable-entries.ts` | Crear | Helper para derivar entradas reembolsables |
| `features/sales/components/order-detail/order-refund-dialog.tsx` | Crear | Dialog unificado |
| `features/sales/components/order-detail/order-detail-actions-fetcher.tsx` | Modificar | Integra el dialog, reemplaza fetcher MP |
| `features/sales/components/order-detail/order-mp-refund-fetcher.tsx` | Eliminar | Reemplazado por dialog unificado |
| `features/sales/components/order-detail/order-mp-refund-section.tsx` | Eliminar | Lógica migra al dialog |
| `features/marketplace/services/process-mp-refund.service.ts` | Modificar | B1: catch → OrderRefund FAILED |
| `messages/es.json` | Modificar | Claves nuevas en `orders.detail.refund.*` |
| `messages/en.json` | Modificar | Ídem |

---

## i18n keys a agregar

```
orders.detail.refund.button              — "Devolver"
orders.detail.refund.dialogTitle         — "Registrar devolución"
orders.detail.refund.cash.description    — "Devolvé ${amount} en efectivo al cliente. Una vez entregado, confirmá para registrar."
orders.detail.refund.mp.description      — "Se procesará la devolución de ${amount} directamente en la cuenta de MercadoPago del comprador."
orders.detail.refund.card.description    — "Procesá la devolución de ${amount} en tu terminal de tarjetas. Una vez realizada, confirmá para registrar."
orders.detail.refund.transfer.description — "Transferí ${amount} al cliente. Ingresá el alias o CBU a donde enviar el dinero."
orders.detail.refund.transfer.aliasLabel — "Alias o CBU del cliente"
orders.detail.refund.transfer.aliasPlaceholder — "alias.ejemplo o 0000000000000000000000"
orders.detail.refund.account.description — "Acreditá ${amount} en la cuenta del cliente. Una vez aplicado, confirmá para registrar."
orders.detail.refund.confirm             — "Confirmar devolución"
orders.detail.refund.processing          — "Procesando..."
orders.detail.refund.succeededMp         — "Devuelto vía MercadoPago"
orders.detail.refund.succeededManual     — "Devolución registrada"
orders.detail.refund.mpRefundId          — "Op. MP: {id}"
orders.detail.refund.failed              — "El reembolso no se pudo procesar"
orders.detail.refund.alreadyRefunded     — "Ya fue reembolsado en MercadoPago"
```

---

## Edge cases

| Caso | Comportamiento |
|------|---------------|
| Token MP expirado (`NEEDS_REAUTH`) | `processMpRefundAction` falla → `OrderRefund.FAILED` + mensaje "Reconectá tu cuenta MP en Configuración" |
| MP ya reembolsado desde el portal | API devuelve 400 "already refunded" → diferenciado (B2): "Ya fue reembolsado en MercadoPago" |
| Orden con `mpPaymentId: null` (órdenes viejas o alias) | El botón MP aparece pero la acción falla en `findCapturedMpOrderPaymentData` → mostrar error + link portal MP (mismo fallback del payer email existente) |
| Orden ya con `OrderRefund.SUCCEEDED` | Botón "Devolver" no se muestra — ya fue devuelto |
| Pago parcial (suma de pagos < total) | Se reembolsa solo `paidTotal`, no `total` |
| Pagos mixtos (CASH + MERCADOPAGO) | Dialog muestra dos filas, una por método, independientes |
