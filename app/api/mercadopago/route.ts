/**
 * MercadoPago Unified Webhook Handler
 *
 * Single entry point for all MercadoPago webhook notifications.
 * MP only allows one webhook URL per application, so we route internally
 * (block 1, audit C2.4):
 *
 * — `user_id` (URL or body — MercadoPago sends it in the body) of a connected
 *   store → that store's order payment. Handled by
 *   handleMpOrderPaymentWebhookService; if no order of the store matches, the
 *   notification falls through to billing (the owner may use the same MP
 *   account as Lanzate).
 *
 * — Anything else → Lanzate billing event (payment.created, payment.updated,
 *   subscription_preapproval.updated).
 *
 * Both paths are processed BEFORE answering: on Vercel, work left after the
 * response may never run, and answering 5xx on a transient failure is what
 * makes MercadoPago retry. Processing is idempotent (payments are re-read from
 * MercadoPago), and the scheduled reconciliation covers anything still missed.
 *
 * The signature (x-signature + x-request-id, against the webhook secret env
 * var) is verified before routing. Only `next dev` and tests may run without
 * the secret; elsewhere a missing secret answers 503 so MercadoPago keeps
 * retrying until it's set.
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
import { findStoreByMpSellerUserIdData } from '@/features/marketplace/data/find-store-by-mp-seller-user-id.data'
import { handleMpOrderPaymentWebhookService } from '@/features/sales/services/handle-mp-order-payment-webhook.service'
import {
  getMpWebhookSignatureAgeSeconds,
  verifyMpWebhookSignature,
} from '@/features/sales/services/verify-mp-webhook-signature.service'
import { isTransientError } from '@/features/sales/utils/is-transient-error'

const maySkipSignature = () => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'

function parseBody(rawBody: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(rawBody)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function isPaymentNotification(body: Record<string, unknown> | null, url: URL): boolean {
  const type = String(body?.type ?? body?.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '')
  const action = String(body?.action ?? '')
  return type === 'payment' || action.startsWith('payment.')
}

export async function POST(req: Request): Promise<Response> {
  const rawBody = await req.text()
  const url = new URL(req.url)
  const body = parseBody(rawBody)
  const bodyData = body?.data as { id?: unknown } | undefined
  const dataId = url.searchParams.get('data.id') ?? (bodyData?.id != null ? String(bodyData.id) : null)

  const secret = process.env.MP_WEBHOOK_SECRET
  const xSignature = req.headers.get('x-signature')
  if (secret) {
    const valid = verifyMpWebhookSignature({ xSignature, xRequestId: req.headers.get('x-request-id'), dataId, secret })
    if (!valid) {
      console.warn('[mp-webhook] Invalid signature — request rejected')
      return new Response(null, { status: 401 })
    }
    const age = getMpWebhookSignatureAgeSeconds(xSignature)
    if (age !== null && age > 300) console.log(`[mp-webhook] notification signed ${age}s ago (retry?)`)
  } else if (!maySkipSignature()) {
    console.error('[mp-webhook] Webhook secret is not set — rejecting until it is (MercadoPago will retry)')
    return new Response(null, { status: 503 })
  } else {
    console.warn('[mp-webhook] Webhook secret not set — skipping signature verification (dev/test only)')
  }

  // ── Orders path (a connected store's payment) ─────────────────────────────
  const mpSellerUserId = url.searchParams.get('user_id') ?? (body?.user_id != null ? String(body.user_id) : null)
  if (mpSellerUserId && isPaymentNotification(body, url)) {
    const connection = await findStoreByMpSellerUserIdData(mpSellerUserId)
    if (connection) {
      const result = await handleMpOrderPaymentWebhookService(sha256(rawBody), body ?? { raw: rawBody }, connection)
      if (result.status === 'retry') return new Response(null, { status: 500 })
      if (result.status === 'done') return Response.json({ ok: true, ...(result.duplicate && { duplicate: true }) })
      // 'not_an_order': none of the store's orders — maybe Lanzate's own billing
    }
  }

  // ── Billing path (Lanzate subscriptions / own payments) ────────────────────
  if (!body) {
    console.error('[mp-webhook] Failed to parse billing payload')
    return new Response(null, { status: 200 })
  }
  const notification = body as unknown as WebhookNotification

  console.log(`[mp-webhook] Billing event: type=${notification.type}, action=${notification.action}, id=${notification.data?.id}`)

  try {
    await processBilling(notification)
  } catch (err) {
    console.error('[mp-webhook] Billing processing error:', err)
    if (isTransientError(err)) return new Response(null, { status: 500 })
  }

  return new Response(null, { status: 200 })
}

async function processBilling(body: WebhookNotification): Promise<void> {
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
