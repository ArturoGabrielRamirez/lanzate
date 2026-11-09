import { DigitalDownloadEmail } from '@/features/global/components/email-templates/DigitalDownloadEmail'
import { sendEmail } from '@/features/global/services/email.service'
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
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { customerEmail: true, customerName: true, saleNumber: true, store: { select: { name: true, subdomain: true } } },
    })
    const to = order?.customerEmail?.trim()
    if (!order || !to) return

    const pendingWhere = {
      emailSentAt: null,
      revokedAt: null,
      fulfillment: { orderId, digitalStatus: { in: ['AVAILABLE' as const, 'DELIVERED' as const] } },
    }
    const candidates = await prisma.digitalDownloadGrant.findMany({ where: pendingWhere, select: { id: true } })
    if (candidates.length === 0) return

    const claimedAt = new Date()
    const ids = candidates.map((grant) => grant.id)
    await prisma.digitalDownloadGrant.updateMany({ where: { ...pendingWhere, id: { in: ids } }, data: { emailSentAt: claimedAt } })
    const grants = await prisma.digitalDownloadGrant.findMany({
      where: { id: { in: ids }, emailSentAt: claimedAt },
      select: { id: true, token: true, orderItem: { select: { productNameSnapshot: true, variantNameSnapshot: true } } },
      orderBy: { createdAt: 'asc' },
    })
    if (grants.length === 0) return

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
      await prisma.digitalDownloadGrant.updateMany({
        where: { id: { in: grants.map((grant) => grant.id) }, emailSentAt: claimedAt },
        data: { emailSentAt: null },
      })
      throw error
    }
  } catch (error) {
    console.error(`[sendDigitalDownloadEmailService] order ${orderId}:`, errorMessageOf(error))
  }
}
