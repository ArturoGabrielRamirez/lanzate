import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { resendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

/**
 * Resend Digital Link Service (sales-digital-delivery-plan.md, fase 6)
 *
 * "Reenviar link" in the order's digital delivery: for the email that never
 * arrived, a buyer who lost it, or an offline POS sale that had no email. A
 * different email replaces the order's (noted in its history, with both), then
 * every live download goes out again.
 *
 * @throws PosOrderError(DIGITAL_NOTHING_TO_SEND) when nothing is downloadable
 *   (not released yet, or revoked); (DIGITAL_EMAIL_FAILED) when the email
 *   couldn't be sent — the order's email change, if any, stays.
 */
export async function resendDigitalLinkService(input: { orderId: string; email: string; actorUserId: string }): Promise<void> {
  const { orderId, actorUserId } = input
  const email = input.email.trim()

  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { customerEmail: true } })
  if (!order) throw new PosOrderError(ORDER_ERROR_MESSAGES.NOT_FOUND)

  if ((order.customerEmail ?? '').trim() !== email) {
    await prisma.$transaction([
      prisma.order.update({ where: { id: orderId }, data: { customerEmail: email } }),
      prisma.orderEvent.create({
        data: createOrderEventData(orderId, actorUserId, {
          eventType: 'NOTE_ADDED',
          message: 'Buyer email changed to resend the download links.',
          metadata: { customerEmailChanged: { from: order.customerEmail ?? null, to: email } },
        }),
      }),
    ])
  }

  const outcome = await resendDigitalDownloadEmailService(orderId)
  if (outcome === 'NOTHING_TO_SEND' || outcome === 'NO_EMAIL') throw new PosOrderError(ORDER_ERROR_MESSAGES.DIGITAL_NOTHING_TO_SEND)
  if (outcome === 'FAILED') throw new PosOrderError(ORDER_ERROR_MESSAGES.DIGITAL_EMAIL_FAILED)
}
