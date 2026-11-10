import { DigitalDownloadEmail } from '@/features/global/components/email-templates/DigitalDownloadEmail'
import { sendEmail } from '@/features/global/services/email.service'
import type { DigitalDownloadEmailOutcome } from '@/features/sales/types/order-management.types'
import { errorMessageOf } from '@/features/sales/utils/is-transient-error'
import { buildDigitalDownloadUrl } from '@/features/storefront/utils/digital-download-url'
import { prisma } from '@/lib/prisma'

/**
 * Send Digital Download Email Service (sales-digital-delivery-plan.md, fase 3)
 *
 * After an order's digital products were released, emails the buyer one
 * download button per product. Every service that can leave an order paid
 * (or release it by hand) calls it after its commit; calling it when there's
 * nothing new is one query and no email.
 *
 * - Only grants not emailed yet, not revoked, of a fulfillment still
 *   AVAILABLE/DELIVERED. No buyer email (an offline POS sale) → nothing; the
 *   store sends it later with "Reenviar link".
 * - The grants are claimed (emailSentAt set where it's still null) before
 *   sending, so two calls at once never send two emails; if Resend fails they
 *   go back to null and the panel shows the email as not sent.
 * - Never throws: the sale or payment already committed, an email problem
 *   only gets logged. Awaited by its callers — on Vercel, work left after the
 *   response may never run.
 */
export async function sendDigitalDownloadEmailService(orderId: string): Promise<void> {
  try {
    await sendDigitalDownloads(orderId, { resend: false })
  } catch (error) {
    console.error(`[sendDigitalDownloadEmailService] order ${orderId}:`, errorMessageOf(error))
  }
}

/**
 * "Reenviar link" (fase 6): sends every live download of the order again,
 * emailed before or not, to the order's current email. Tells the panel what
 * happened instead of swallowing it.
 */
export async function resendDigitalDownloadEmailService(orderId: string): Promise<DigitalDownloadEmailOutcome> {
  try {
    return await sendDigitalDownloads(orderId, { resend: true })
  } catch (error) {
    console.error(`[resendDigitalDownloadEmailService] order ${orderId}:`, errorMessageOf(error))
    return 'FAILED'
  }
}

async function sendDigitalDownloads(orderId: string, { resend }: { resend: boolean }): Promise<DigitalDownloadEmailOutcome> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { customerEmail: true, customerName: true, saleNumber: true, store: { select: { name: true, subdomain: true } } },
  })
  const to = order?.customerEmail?.trim()
  if (!order || !to) return 'NO_EMAIL'

  const liveWhere = {
    revokedAt: null,
    fulfillment: { orderId, digitalStatus: { in: ['AVAILABLE' as const, 'DELIVERED' as const] } },
  }
  const grantSelect = { id: true, token: true, orderItem: { select: { productNameSnapshot: true, variantNameSnapshot: true } } } as const

  // A resend sends every live link and only marks them once it went out; a
  // first send claims the ones not emailed yet, so two calls never send twice
  let grants
  const claimedAt = new Date()
  if (resend) {
    grants = await prisma.digitalDownloadGrant.findMany({ where: liveWhere, select: grantSelect, orderBy: { createdAt: 'asc' } })
  } else {
    const pendingWhere = { ...liveWhere, emailSentAt: null }
    const candidates = await prisma.digitalDownloadGrant.findMany({ where: pendingWhere, select: { id: true } })
    const ids = candidates.map((grant) => grant.id)
    if (ids.length > 0) {
      await prisma.digitalDownloadGrant.updateMany({ where: { ...pendingWhere, id: { in: ids } }, data: { emailSentAt: claimedAt } })
    }
    grants = await prisma.digitalDownloadGrant.findMany({
      where: { id: { in: ids }, emailSentAt: claimedAt },
      select: grantSelect,
      orderBy: { createdAt: 'asc' },
    })
  }
  if (grants.length === 0) return 'NOTHING_TO_SEND'

  const orderNumber = String(order.saleNumber).padStart(4, '0')
  try {
    await sendEmail({
      to,
      subject: `Tu compra en ${order.store.name} ya se puede descargar`,
      react: DigitalDownloadEmail({
        customerName: order.customerName,
        storeName: order.store.name,
        orderNumber,
        downloads: grants.map((grant) => ({
          productName: [grant.orderItem.productNameSnapshot, grant.orderItem.variantNameSnapshot].filter(Boolean).join(' — '),
          url: buildDigitalDownloadUrl(order.store.subdomain, grant.token),
        })),
      }),
    })
  } catch (error) {
    // A first send that failed goes back to "not sent"; a resend never marked anything
    if (!resend) {
      await prisma.digitalDownloadGrant.updateMany({
        where: { id: { in: grants.map((grant) => grant.id) }, emailSentAt: claimedAt },
        data: { emailSentAt: null },
      })
    }
    throw error
  }

  if (resend) {
    await prisma.digitalDownloadGrant.updateMany({ where: { id: { in: grants.map((grant) => grant.id) } }, data: { emailSentAt: new Date() } })
  }
  return 'SENT'
}
