/**
 * MercadoPago Unified Webhook Handler
 *
 * Single entry point for all MercadoPago webhook notifications.
 * MP only allows one webhook URL per application, so we route internally:
 *
 * — With `user_id` query param → marketplace order payment (a connected
 *   seller's customer paid). Delegates to handleMpOrderPaymentWebhookService
 *   which deduplicates and records the event synchronously.
 *
 * — Without `user_id` → Lanzate billing event (payment.created,
 *   payment.updated, subscription_preapproval.updated). Processed
 *   asynchronously so MP receives 200 immediately and does not retry.
 *
 * Signature verification runs before routing using the x-signature header
 * (ts=<ts>,v1=<hmac>) and the MP_WEBHOOK_SECRET env var. Skipped in local
 * dev when the var is absent; enforced in production.
 */

import {
  handlePaymentCreated,
  handlePaymentUpdated,
  handleSubscriptionPreapprovalUpdated,
} from '@/features/billing/services'
import type { WebhookNotification } from '@/features/billing/types/billing'
import { BillingChargebackAlertEmail } from '@/features/global/components/email-templates/BillingChargebackAlertEmail'
import { sendEmail } from '@/features/global/services/email.service'
import { sha256 } from '@/features/global/utils/hash'
import { handleMpOrderPaymentWebhookService } from '@/features/sales/services/handle-mp-order-payment-webhook.service'
import { verifyMpWebhookSignature } from '@/features/sales/services/verify-mp-webhook-signature.service'

export async function POST(req: Request): Promise<Response> {
  const rawBody = await req.text()
  const url = new URL(req.url)

  // Signature verification — skipped when MP_WEBHOOK_SECRET is absent (local dev).
  if (process.env.MP_WEBHOOK_SECRET) {
    const valid = verifyMpWebhookSignature(
      req.headers.get('x-signature'),
      url.searchParams.get('data.id'),
    )
    if (!valid) {
      console.warn('[mp-webhook] Invalid signature — request rejected')
      return new Response(null, { status: 400 })
    }
  } else {
    console.warn('[mp-webhook] MP_WEBHOOK_SECRET not set — skipping signature verification')
  }

  const mpSellerUserId = url.searchParams.get('user_id') ?? undefined

  // ── Orders path (marketplace payment) ──────────────────────────────────────
  if (mpSellerUserId) {
    let payload: unknown
    try {
      payload = JSON.parse(rawBody)
    } catch {
      payload = { raw: rawBody }
    }

    const result = await handleMpOrderPaymentWebhookService(sha256(rawBody), payload, mpSellerUserId)
    return Response.json(result)
  }

  // ── Billing path (Lanzate subscriptions / own payments) ────────────────────
  // Return 200 immediately so MP does not retry; process asynchronously.
  let body: WebhookNotification
  try {
    body = JSON.parse(rawBody)
  } catch {
    console.error('[mp-webhook] Failed to parse billing payload')
    return new Response(null, { status: 200 })
  }

  console.log(`[mp-webhook] Billing event: type=${body.type}, action=${body.action}, id=${body.data?.id}`)

  processBillingAsync(body).catch((err) => {
    console.error('[mp-webhook] Billing processing error:', err)
  })

  return new Response(null, { status: 200 })
}

async function processBillingAsync(body: WebhookNotification): Promise<void> {
  const { type, action, data } = body

  const notificationType = action?.includes('.')
    ? action
    : type && action
      ? `${type}.${action}`
      : action || type

  switch (notificationType) {
    case 'payment.created':
      await handlePaymentCreated(data.id)
      break
    case 'payment.updated':
      await handlePaymentUpdated(data.id)
      break
    case 'subscription_preapproval.updated':
      await handleSubscriptionPreapprovalUpdated(data.id)
      break
    case 'payment':
      await handlePaymentCreated(data.id)
      break
    case 'subscription_preapproval':
      await handleSubscriptionPreapprovalUpdated(data.id)
      break
    case 'chargebacks':
    case 'chargeback': {
      const alertEmail = process.env.LANZATE_ALERT_EMAIL
      if (alertEmail) {
        sendEmail({
          to: alertEmail,
          subject: `⚠️ Contracargo en facturación Lanzate — ID: ${data.id}`,
          react: BillingChargebackAlertEmail({ chargebackId: String(data.id) }),
        }).catch((e) => console.error('[mp-webhook] Billing chargeback alert email error:', e))
      } else {
        console.warn(`[mp-webhook] Billing chargeback received: id=${data.id} (set LANZATE_ALERT_EMAIL to receive alerts)`)
      }
      break
    }

    default:
      console.log(`[mp-webhook] Unknown billing event type: ${notificationType}`)
  }
}
