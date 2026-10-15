# Spec: MP Order Refund

**Rama**: `feature/mp-order-refund`  
**Base**: `dev` (v0.97.9)  
**Estado**: Planificación

---

## Contexto

Cuando un vendedor cancela una orden que fue pagada via QR de MercadoPago, el dinero ya fue acreditado en su cuenta MP. Lanzate no procesa devoluciones automáticamente — hoy solo hay un banner que dice "vaya al portal de MP".

Este spec cierra el loop: permitir reembolsar el pago directamente desde Lanzate via la API de MP, o bien mostrar los datos del comprador para hacerlo manualmente si el refund via API falla.

**Infraestructura existente:**
- `OrderRefund` en Prisma (`PENDING / SUCCEEDED / FAILED`, `metadata Json?`)
- `OrderPayment.mpPaymentId` — el ID de pago MP ya está guardado
- `CancelOrderDialog` — tiene `hasMercadoPagoPayment` prop con banner actual
- MP access token del vendedor en `StoreMarketplace.mpAccessToken`

---

## Items por prioridad

### ALTA

#### 1. `processOrderRefundAction` — reembolso via API de MP
**Qué hace:**
- Busca el `OrderPayment` donde `method = MERCADOPAGO` y `status = CAPTURED` (pagado)
- Llama `POST /v1/payments/{mpPaymentId}/refunds` con el token del vendedor
- Crea `OrderRefund { status: SUCCEEDED, amount, metadata: { mpRefundId } }`
- Si falla: crea `OrderRefund { status: FAILED, metadata: { error } }`

**Guards:**
- Auth: `requireStoreAccessForAction` (owner only — `can_process_refunds`)
- El pago debe estar en status `CAPTURED` (no se puede reembolsar un pago que no llegó)
- No hay un `OrderRefund.status = SUCCEEDED` existente (idempotencia)

**Archivos:**
- `features/marketplace/services/process-mp-refund.service.ts` — llama a la MP SDK
- `features/marketplace/actions/process-mp-refund.action.ts` — action wrapper

#### 2. Sección "Devolución" en order detail
**Dónde:** en `order-detail` existente, bajo el bloque de pago, cuando:
- `lifecycleStatus === CANCELLED`
- Tiene `OrderPayment` con `method = MERCADOPAGO` y `mpPaymentId`

**Estados de UI:**
| Estado | Qué muestra |
|--------|-------------|
| Sin `OrderRefund` | Botón "Reembolsar pago vía MP" + monto a devolver |
| `OrderRefund.status = PENDING` | Spinner "Procesando reembolso..." |
| `OrderRefund.status = SUCCEEDED` | Badge verde "Reembolsado" + fecha |
| `OrderRefund.status = FAILED` | Error + link al portal MP |

**Archivos:**
- `features/sales/components/order-detail/order-refund-section.tsx` — nuevo componente

#### 3. Actualizar banner en `CancelOrderDialog`
**Cambio:** reemplazar el texto actual ("vaya al portal MP") por:
- "Si el cliente pagó vía QR, podés reembolsarlo desde el detalle de la orden una vez confirmada la cancelación."

Así el vendedor sabe que el reembolso viene después, no que tiene que salir de la app.

---

### MEDIA

#### 4. Datos del comprador como fallback
Si el reembolso via API falla, mostrar en el mismo componente los datos del pagador obtenidos de `GET /v1/payments/{mpPaymentId}`:
- Email del comprador
- Monto pagado

Ayuda al vendedor a hacer la devolución manual desde la app de MP.

**Archivos:**
- `features/marketplace/services/get-mp-payment-details.service.ts` — nuevo

---

### BAJA (diferidos)

- Reembolso parcial con selector de ítems — scope demasiado grande, próxima iteración
- Historial de múltiples reembolsos por orden — V1 asume reembolso único

---

## Cambios de schema Prisma

No se requiere migración. `OrderRefund.metadata` (Json?) almacena `{ mpRefundId, mpError }`.  
El campo `mpRefundId` en metadata sirve para idempotencia (verificar si ya se hizo el refund en MP antes de reintentar).

---

## Archivos a crear / modificar

| Archivo | Tipo | Notas |
|---------|------|-------|
| `features/marketplace/services/process-mp-refund.service.ts` | Nuevo | Llama MP API `/v1/payments/{id}/refunds` |
| `features/marketplace/services/get-mp-payment-details.service.ts` | Nuevo | Llama MP API `GET /v1/payments/{id}` |
| `features/marketplace/actions/process-mp-refund.action.ts` | Nuevo | Action wrapper + auth guard |
| `features/sales/components/order-detail/order-refund-section.tsx` | Nuevo | UI de devolución post-cancelación |
| `features/sales/components/order-detail/cancel-order-dialog.tsx` | Modificar | Actualizar texto del banner MP |
| `messages/es.json` | Modificar | Claves nuevas en `orders.detail.refund.*` |
| `messages/en.json` | Modificar | Ídem en inglés |

---

## i18n keys a agregar

```
orders.detail.refund.title           — "Devolución del pago"
orders.detail.refund.button          — "Reembolsar vía MercadoPago"
orders.detail.refund.pending         — "Procesando reembolso..."
orders.detail.refund.succeeded       — "Reembolsado"
orders.detail.refund.succeededAt     — "Reembolsado el {date}"
orders.detail.refund.failed          — "El reembolso no se pudo procesar"
orders.detail.refund.failedLink      — "Intentar desde MercadoPago"
orders.detail.refund.payerEmail      — "Email del comprador: {email}"
orders.detail.cancel.mpRefundWarning — (actualizar texto existente)
```

---

## Edge cases

| Caso | Comportamiento |
|------|---------------|
| Token MP expirado (`NEEDS_REAUTH`) | El service lanza error → `OrderRefund.status = FAILED` + mostrar link a reconectar MP |
| Pago ya reembolsado directamente en portal MP | La API de MP devuelve error 400 "already refunded" → capturar y mostrar "Ya fue reembolsado en MercadoPago" |
| Orden cancelada pero pago no capturado (PENDING) | No mostrar el botón de reembolso — no hubo cobro real |
| Orden con pago parcial (paidTotal < total) | Reembolsar `paidTotal`, no `total` |
