# Auditoría: Integración MercadoPago

**Rama:** `audit/mp-integration`
**Fecha:** 2026-10-10
**Autor:** Claude Sonnet 4.6

---

## Contexto

Esta auditoría mapea todos los puntos de contacto entre Lanzate y MercadoPago, identifica gaps, bugs y oportunidades de valor para el comerciante. Cubre cuatro capas:

1. **Billing** — suscripciones de Lanzate (paga el dueño de la tienda a Lanzate)
2. **Marketplace (OAuth)** — el dueño conecta su propia cuenta MP para recibir pagos directos
3. **Storefront checkout** — el comprador paga a la tienda vía MP
4. **Webhook** — procesamiento de eventos de ambas capas

---

## Variables de entorno MP (estado actual)

| Variable | Uso | Scope |
|---|---|---|
| `MP_ACCESS_TOKEN` | Token de Lanzate (billing, PreApproval, OAuth flow) | Server secret |
| `MP_WEBHOOK_SECRET` | HMAC para verificar firma del webhook unificado | Server secret |
| `MP_WEBHOOK_URL` | URL documentada en .env.example (referencia) | Config |
| `MP_MARKETPLACE_CLIENT_ID` | Client ID de la app marketplace para OAuth | Config |
| `MP_MARKETPLACE_CLIENT_SECRET` | Client secret de la app marketplace para OAuth | Server secret |
| `MP_TOKEN_ENCRYPTION_KEY` | AES-256-GCM key para tokens de vendedores | Server secret |
| `MP_TOKEN_REFRESH_SECRET` | Guard del endpoint de cron de refresh | Server secret |
| ~~`MP_ORDERS_WEBHOOK_URL`~~ | **OBSOLETA** — todavía leída en código (ver Sección 5) | — |

---

## 1. Billing — Suscripciones de Lanzate

### Flujo completo

```
Usuario elige plan PRO/ENTERPRISE
  → createSubscriptionCheckout (PreApproval.create)
  → redirige a MP → usuario paga
  → MP dispara webhook → /api/mercadopago (sin user_id → billing path)
  → handleSubscriptionPreapprovalUpdated
  → AUTHORIZED → promueve accountType (FREE→PRO/ENTERPRISE)
  → CANCELLED → revierte accountType a FREE
```

### Estado

| Ítem | Estado | Notas |
|---|---|---|
| Creación de PreApproval | ✅ | `create-subscription-checkout.service.ts` |
| Persistencia de preapprovalId + pendingAccountType | ✅ | Se escribe en `Subscription` inmediatamente |
| Promoción de plan al recibir AUTHORIZED | ✅ | `handle-subscription-preapproval-updated.service.ts:68` |
| Reversión a FREE en CANCELLED | ✅ | Incluye fix de #48 (comisión de marketplace) |
| Manejo de payment.created / payment.updated | ✅ | Actualiza `Payment` en DB |
| Cancelación de suscripciones anónimas (cron) | ✅ | `cancel-anonymized-subscriptions.service.ts` |
| `external_reference` en PreApproval | ⚠️ | Usa `userEmail`, no `userId` — frágil si el email cambia |
| Back URL | ✅ | `/${locale}/profile/billing` |

### Gaps de billing

- **BAJA**: `external_reference` usa `userEmail` en lugar de `userId`. Si el usuario cambia su email, la referencia queda inconsistente. No impide el funcionamiento actual pero es deuda técnica.

---

## 2. Marketplace — OAuth (conectar cuenta propia)

### Flujo completo

```
Dueño de tienda inicia conexión
  → initiateMercadoPagoConnectService → estado PENDING en DB → URL de OAuth MP
  → dueño autoriza en MP → MP redirige a /api/marketplace/mercadopago/callback?code=...&state=...
  → completeMercadoPagoConnectService
    → verifica HMAC del state (qué tienda inició el flujo)
    → OAuth.create (intercambia code por tokens)
    → GET /users/me (obtiene mp_user_id del vendedor)
    → cifra accessToken + refreshToken con AES-256-GCM
    → upsertStoreMpConnection → CONNECTED
  → desconectar: disconnectMercadoPagoService → limpia tokens → DISCONNECTED
```

### Estado

| Ítem | Estado | Notas |
|---|---|---|
| HMAC firmado en `state` | ✅ | `connect-state.ts` |
| Tokens cifrados en reposo (AES-256-GCM) | ✅ | `token-encryption.ts` |
| Verificación de conexión live (GET /users/me) | ✅ | `get-mercadopago-connection-status.service.ts` |
| Fallback a datos almacenados si falla la verificación | ✅ | |
| Estado NEEDS_REAUTH al fallar refresh | ✅ | Escrito en DB |
| NEEDS_REAUTH visible en UI para el dueño | ❌ | El status se almacena pero no hay notificación/badge que avise al dueño de tienda |
| Manejo de P2002 (cuenta ya conectada a otra tienda) | ✅ | Responde con error específico |
| Token refresh por cron | ✅ | Endpoint en `/api/marketplace/mercadopago/refresh-tokens` |
| Cron programado en Vercel | ⚠️ | El endpoint existe pero no hay `vercel.json` con la entrada `cron` — debe programarse manualmente |
| Revocación en MP al desconectar | ⚠️ | MP no expone endpoint de revocación para el SDK Node — sólo se limpian los tokens del lado de Lanzate. Documentado en el service. |

### Gaps de marketplace

- **MEDIA**: Estado `NEEDS_REAUTH` no se superficie al dueño. Si el token expira antes del cron de refresh, la tienda queda sin poder ofrecer MP en checkout y el dueño no sabe por qué → `feature/mp-connection-status-alerts`
- **BAJA**: Cron de refresh no está en `vercel.json` → tarea de ops antes de producción.

---

## 3. Storefront Checkout — Flujo de pago del comprador

Hay **dos flows paralelos** implementados con comportamientos diferentes:

### Flow A: Redirect checkout (createMercadoPagoOrderCheckoutService)

```
Buyer hace clic en "Pagar con MP"
  → createMercadoPagoOrderCheckoutService
    → findOrderForCheckoutData + idempotencia por PENDING payment
    → Preference.create (con getMercadoPagoConfig — TOKEN DE LANZATE)
    → notification_url = MP_ORDERS_WEBHOOK_URL (var obsoleta — undefined)
    → redirige a init_point de MP
```

**Estado:**

| Ítem | Estado | Notas |
|---|---|---|
| Idempotencia (PENDING existente) | ✅ | |
| Usa token del VENDEDOR para el pago | ❌ | **BLOCKER**: usa `getMercadoPagoConfig()` = `MP_ACCESS_TOKEN` de Lanzate. El dinero iría a la cuenta de Lanzate, no al vendedor |
| marketplace_fee aplicada | ❌ | Consecuencia del punto anterior — sin split payment no hay comisión |
| notification_url | ❌ | Lee `process.env.MP_ORDERS_WEBHOOK_URL` (var obsoleta) → será `undefined` |

### Flow B: MP Bricks (createMpBricksPreferenceAction)

```
Buyer abre checkout → Bricks widget embebido
  → createMpBricksPreferenceAction
    → findOrderForMpBricksData + idempotencia
    → resolveSellerCheckoutCredentialsService (token del vendedor + marketplace_fee)
    → Preference.create con sellerAccessToken y marketplace_fee
    → notification_url = MP_ORDERS_WEBHOOK_URL (var obsoleta → undefined)
    → devuelve preferenceId para @mercadopago/sdk-react
```

**Estado:**

| Ítem | Estado | Notas |
|---|---|---|
| Idempotencia (PENDING existente) | ✅ | |
| Usa token del VENDEDOR para el pago | ✅ | `resolveSellerCheckoutCredentialsService` |
| marketplace_fee aplicada | ✅ | Calculada por plan del dueño |
| Comisiones placeholder | ⚠️ | FREE=6%, PRO=4%, ENTERPRISE=2.5% — pendiente aprobación de negocio |
| notification_url | ⚠️ | Lee `process.env.MP_ORDERS_WEBHOOK_URL` (var obsoleta) → `undefined`. No es blocker porque el portal webhook lo cubre, pero es inconsistente |
| Guard: no ofrece MP si tienda no conectada | ✅ | `getStorefrontPaymentMethodsData` oculta MP para tiendas no conectadas |
| Defense in depth en la action | ✅ | Aunque el UI gate falle, la action también verifica conexión |

### Procesamiento de webhook de órdenes

```
MP POST /api/mercadopago?user_id=<mp_seller_user_id>&data.id=<payment_id>
  → verifica firma
  → handleMpOrderPaymentWebhookService
    → createOrderPaymentWebhookEventData (idempotencia por hash del payload)
    → processMpOrderPaymentWebhookService
      → findStoreByMpSellerUserIdData (busca qué tienda es por mp_user_id)
      → getMercadoPagoPayment (con token del vendedor)
      → transacción: updateOrderPaymentStatus + consumeReservations + maybeCompleteOrderLifecycle
      → si CAPTURED: activityLog, orderEvent, nota si la tienda fue cerrada
      → si refunded/charged_back: OrderRefund + recalculate payment status
```

**Estado:**

| Ítem | Estado | Notas |
|---|---|---|
| Idempotencia por hash del payload | ✅ | P2002 en `createOrderPaymentWebhookEventData` |
| Fetch de pago con token del vendedor | ✅ | |
| Fallback a token de plataforma si no hay vendedor | ✅ | Con warning en log |
| Consume reservas de stock al capturar | ✅ | |
| Completa ciclo de vida de la orden | ✅ | `maybeCompleteOrderLifecycle` |
| Registra refund MP en DB | ✅ | Crea `OrderRefund` con razón "MP refund via webhook" |
| Registra chargeback MP en DB | ✅ | Usa misma lógica de refund — `charged_back` crea `OrderRefund` |
| Notificación al dueño de tienda en captura | ❌ | No se envía email/push cuando una orden se paga vía MP |
| Notificación al dueño en chargeback | ❌ | Solo log en consola del webhook unificado (billing path), no llega a `processMpOrderPaymentWebhookService` — ver Sección 4 |
| Nota en timeline si la tienda fue cerrada | ✅ | |

---

## 4. Webhook Unificado — `/api/mercadopago`

```
POST /api/mercadopago
  → verifica x-signature con MP_WEBHOOK_SECRET (omite si var ausente, con warning)
  → si user_id en URL → orders path (sync)
  → si no hay user_id → billing path (async, fire-and-forget)
    → payment.created / payment.updated / subscription_preapproval.updated
    → chargebacks → console.warn únicamente
```

**Estado:**

| Ítem | Estado | Notas |
|---|---|---|
| Endpoint unificado (un solo URL en MP) | ✅ | Resuelve limitación de un slot en MP |
| Routing por user_id | ✅ | |
| Verificación de firma HMAC | ✅ | Timing-safe compare |
| Omisión de verificación en local dev | ✅ | Con warning explícito |
| Billing procesado async (MP no reintenta) | ✅ | |
| chargebacks del billing path | ⚠️ | Solo `console.warn` — ver Sección 5 |
| Eventos de tipo `payment` sin acción (legacy format) | ✅ | Mapeado a `handlePaymentCreated` |

### Problema con chargebacks (MEDIA)

El `chargebacks` event del billing path (sin `user_id`) llega por suscripciones de Lanzate. Actualmente solo se logea. El `charged_back` en el orders path (con `user_id`) sí crea un `OrderRefund` en DB. Los chargebacks de suscripciones (billing path) no tienen manejo → `feature/mp-chargebacks`

---

## 5. Bugs / Issues Activos

### ❌ ALTA — Redirect checkout usa token de Lanzate (no split payment)

**Archivo:** `features/storefront/orders/services/create-mercadopago-order-checkout.service.ts:38`

```ts
const preferenceClient = new Preference(getMercadoPagoConfig()) // ← MP_ACCESS_TOKEN de Lanzate
```

El flow Bricks usa `resolveSellerCheckoutCredentialsService` correctamente. El redirect flow no. Si hay compradores usando el redirect checkout, el dinero va a la cuenta de Lanzate.

**Fix:** Refactorizar para usar `resolveSellerCheckoutCredentialsService` igual que el Bricks flow. Si la tienda no está conectada, devolver error (no ofrecer redirect checkout tampoco).

**Rama sugerida:** `fix/mp-redirect-checkout-split`

---

### ⚠️ MEDIA — Env var obsoleta `MP_ORDERS_WEBHOOK_URL` todavía en código

**Archivos:**
- `features/storefront/orders/services/create-mercadopago-order-checkout.service.ts:40`
- `features/storefront/orders/actions/create-mp-bricks-preference.action.ts:67`

Ambos leen `process.env.MP_ORDERS_WEBHOOK_URL`. En `.env.example` la variable fue renombrada a `MP_WEBHOOK_URL`. Si el usuario borró la var vieja en Vercel, `notification_url` será `undefined` y la preferencia se crea sin notificación inline (MP igual notifica vía el webhook del portal, así que no rompe, pero es inconsistente y potencialmente problemático si cambia el comportamiento de MP).

**Fix:** Renombrar a `MP_WEBHOOK_URL` en ambos archivos. También verificar que en Vercel esté seteada `MP_WEBHOOK_URL`.

**Rama sugerida:** `fix/mp-env-var-rename` (o incluir en el fix anterior)

---

### ✅ Comisiones marketplace — definidas

**Archivo:** `features/marketplace/constants/commission.constants.ts`

```ts
FREE: 0.02,        // 2% — PRO y ENTERPRISE ya pagan suscripción mensual,
PRO: 0,            // por lo que Lanzate no aplica comisión adicional.
ENTERPRISE: 0,     // Solo FREE paga 2% (~5-7% total sumando el arancel de MP)
```

Modelo: FREE absorbe 2% de Lanzate + ~3-5% de MP ≈ 5-7% total. Sobre $20.000 = ~$1.000, considerado razonable. PRO/ENTERPRISE solo pagan el arancel que MP cobra directamente.

### IVA diferido — env var `LANZATE_FEE_VAT_RATE`

Lanzate arranca como **monotributista** → `LANZATE_FEE_VAT_RATE=0` (o ausente). El 2% llega limpio, sin IVA.

Cuando Lanzate se inscriba como **Responsable Inscripto**, setear `LANZATE_FEE_VAT_RATE=0.21` en Vercel. El servicio automáticamente calcula `2% × 1.21 = 2.42%` bruto, de modo que tras pagar el 21% de IVA a ARCA queda el 2% neto original.

Implementado en `resolveSellerCheckoutCredentialsService` — sin tocar código en el momento del cambio de figura legal.

**Costo neto de Lanzate por figura legal (orden de $10.000, plan FREE):**

| Figura | Fee bruto MP | IVA | IIBB ~4% | Neto aprox. |
|---|---|---|---|---|
| Monotributista | $200 (2%) | — | incluido en cuota | ~$200 |
| SAS / RI | $242 (2.42%) | −$42 | −$8 | ~$192 |

**Pendiente antes de facturar como RI:**
- Registrar el `marketplaceFee` por `payment_id` en DB para factura mensual consolidada por vendedor (hoy no se persiste ese monto)
- Verificar comportamiento del `marketplace_fee` ante devoluciones/contracargos en sandbox
- Evaluar mínimo de fee para tickets chicos (en $1.500 el 2% son $30)

---

### ⚠️ MEDIA — NEEDS_REAUTH no se notifica al dueño

Si el token de un vendedor falla al refrescarse, la conexión queda en `NEEDS_REAUTH` en DB, pero no hay:
- Badge/alerta en settings de tienda
- Email al dueño

El vendedor ve MP como opción de pago hasta que el comprador intenta pagar y falla.

**Rama sugerida:** `feature/mp-connection-status-alerts`

---

### ⚠️ MEDIA — Sin notificación al dueño en captura de pago MP

Cuando `processMpOrderPaymentWebhookService` captura un pago (`CAPTURED`) no hay email, push o in-app notification al dueño de la tienda. Para pagos en efectivo/transferencia el dueño registra manualmente. Para MP el pago es automático y silencioso.

**Rama sugerida:** agregar a `feature/mp-chargebacks` o a `project_global_notifier_future`

---

### ⚠️ MEDIA — Chargebacks de billing solo logeados

En el billing path del webhook (`chargebacks` sin `user_id`), solo hay `console.warn`. No se registra en DB ni se alerta al equipo de Lanzate. Un contracargo de una suscripción debería crear un evento en la `Subscription` y disparar una alerta interna.

**Rama sugerida:** `feature/mp-chargebacks`

---

### ⚠️ BAJA — Cron de refresh de tokens no programado

`/api/marketplace/mercadopago/refresh-tokens` está implementado y protegido por `MP_TOKEN_REFRESH_SECRET`. No hay entrada en `vercel.json`. Los tokens de OAuth de MP expiran en 180 días. Sin cron, todos los tokens expirarán eventualmente.

**Fix:** Agregar a `vercel.json`:
```json
{
  "crons": [
    { "path": "/api/marketplace/mercadopago/refresh-tokens", "schedule": "0 3 * * *" }
  ]
}
```

---

### ⚠️ BAJA — PENDING OrderPayments sin limpiar si el comprador abandona el checkout

Si el comprador inicia el checkout pero nunca paga, queda un `OrderPayment` en estado `PENDING` en DB para siempre. No hay cron ni TTL para limpiar estos registros.

---

## 6. UI — Visibilidad de comisiones y recargos

### Qué tiene el vendedor disponible hoy

| Elemento | Ubicación | Estado |
|---|---|---|
| Conectar/desconectar cuenta MP | Settings → Cobros (antes "Pagos"; renombrado el 2026-12-03, etapa 6b de [settings-reorganization](../specs/2026-12-01-settings-reorganization/spec.md)) → sección MercadoPago | ✅ |
| Estado de conexión (badge CONNECTED/NEEDS_REAUTH) | `MercadoPagoConnectCard` | ✅ |
| Fecha de conexión y seller ID | `MercadoPagoConnectCard` — solo cuando CONNECTED | ✅ |
| Configurar recargo para MercadoPago (% o fijo) | Settings → Pagos → sucursal → configurar → Avanzado | ✅ |
| Recargo visible al comprador en checkout | `CheckoutPaymentSection` y `CheckoutOrderSummary` | ✅ |

### Qué NO tiene el vendedor

| Gap | Impacto |
|---|---|
| La comisión de Lanzate (`marketplace_fee`) no se muestra en ningún lugar de la UI | El vendedor conecta sin saber que Lanzate descuenta 6%/4%/2.5% de cada cobro. Descubre la diferencia recién al ver los ingresos en su cuenta MP — riesgo de desconfianza |
| No hay orientación de cuánto recarga MP por su cuenta | La sección "Avanzado" existe pero no tiene un texto de ayuda que explique que MP también descuenta su arancel (~2.79%–4.99% según medio de pago), ni sugiere un recargo compensatorio |
| No hay desglose de descuentos al vendedor | El vendedor no puede ver "de $10.000, recibí $8.400 porque MP descontó $500 y Lanzate $1.100" |

### Cadena real de descuentos (lo que el vendedor necesita entender)

```
Precio de la orden: $10.000
  − arancel MP:         ~$499  (4.99% crédito 1 cuota — varía por medio de pago y cuotas)
  − marketplace_fee:    ~$600  (6% plan FREE, 4% PRO, 2.5% ENTERPRISE)
= recibe el vendedor: ~$8.901
```

### Rama sugerida

`feature/mp-commission-transparency` — Agregar a `MercadoPagoConnectCard`:
- Info card con la comisión de Lanzate según el plan del dueño ("Lanzate retiene el 6% de cada cobro con MercadoPago")
- Texto de ayuda en la sección Avanzado del método de pago explicando que MP también descuenta su arancel y sugiriendo configurar un recargo

---

## 8. Features MP no implementadas (próximas ramas)

| Feature | Prioridad | Rama sugerida | Descripción |
|---|---|---|---|
| **Fix redirect checkout split** | ALTA | `fix/mp-redirect-checkout-split` | Usar token del vendedor + marketplace_fee en el flow de redirect |
| **Fix env var rename** | ALTA | incluir en fix anterior | `MP_ORDERS_WEBHOOK_URL` → `MP_WEBHOOK_URL` |
| **Chargebacks** | MEDIA | `feature/mp-chargebacks` | DB + notificación dueño en chargeback de orden y suscripción |
| **Connection status alerts** | MEDIA | `feature/mp-connection-status-alerts` | Badge/email para NEEDS_REAUTH |
| **Cron refresh** | BAJA (ops) | ops task | Agregar a vercel.json |
| **QR Dinámico** | BAJA | `feature/mp-qr-dinamico` | Generar QR de cobro en POS para el vendedor conectado |
| **MP Point** | BAJA | `feature/mp-point` | Integrar terminal física para el vendedor |

---

## 9. Arquitectura MP — Diagrama de tokens

```
Lanzate Platform Account
  MP_ACCESS_TOKEN
  ├── Billing (PreApproval/Payment APIs)
  ├── OAuth app credentials (MP_MARKETPLACE_CLIENT_ID/SECRET)
  └── Webhook portal (un solo slot → /api/mercadopago)

Store Owner Account (conectado vía OAuth)
  accessTokenEncrypted (AES-256-GCM, MP_TOKEN_ENCRYPTION_KEY)
  ├── Checkout preference creation (Bricks + redirect)
  ├── Payment detail fetch (webhook processing)
  └── marketplace_fee deducted → settled to seller, fee to Lanzate
```

---

## 10. Decisión de merge

**No mergear mientras exista el bug de ALTA** (`create-mercadopago-order-checkout.service.ts` usando token de plataforma). Si el redirect checkout no está en uso en producción, se puede mergear el audit y deferir el fix, pero hay que confirmar que ningún comprador usa ese flow.

Las demás deudas son MEDIA/BAJA y pueden abordarse en ramas separadas post-merge.

---

## 11. Acciones inmediatas sugeridas

1. **Confirmar** si `createMercadoPagoOrderCheckoutService` (redirect) está activo en producción o si todos los checkouts van por Bricks
2. **Verificar** en Vercel que exista `MP_WEBHOOK_URL` (si se borró `MP_ORDERS_WEBHOOK_URL`)
3. **Decidir** las comisiones finales de marketplace con el equipo de negocio
4. **Programar** el cron de refresh en Vercel antes de que expiren los tokens de vendedores
