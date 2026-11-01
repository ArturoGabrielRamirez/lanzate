import { getMercadoPagoPayment } from '@/features/billing/utils/getMercadoPagoPayment'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { applyMpPaymentToOrderService } from '@/features/sales/services/apply-mp-payment-to-order.service'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import type { StorefrontMpReturnResult } from '@/features/storefront/orders/types/storefront-mp-payment.types'
import { prisma } from '@/lib/prisma'

/**
 * The buyer came back from Mercado Pago with `payment_id` (block 2, D.3).
 *
 * Never trusts the URL: the payment is fetched from Mercado Pago with the
 * store's own token, must carry this order's id as external_reference, and is
 * applied with the same rules as the webhook (applyMpPaymentToOrderService:
 * collector, amount, duplicates). Usually the webhook got there first and
 * this is a no-op; it covers a late or missing notification while the buyer
 * is looking at the page.
 */
export async function confirmStorefrontMpReturnService(
  orderId: string,
  subdomain: string,
  paymentId: string,
): Promise<StorefrontMpReturnResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, channel: 'STOREFRONT', store: { subdomain } },
    select: { id: true, storeId: true },
  })
  if (!order) throw new Error(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)

  // Already captured for this order (usually by the webhook): nothing to ask
  // Mercado Pago again on each reload of the page (A5)
  const captured = await prisma.orderPayment.findFirst({
    where: { orderId: order.id, mpPaymentId: paymentId, status: 'CAPTURED' },
    select: { mpStatus: true, order: { select: { paymentStatus: true } } },
  })
  if (captured) return { mpStatus: captured.mpStatus ?? 'approved', paid: captured.order.paymentStatus === 'PAID' }

  const connection = await prisma.storeMercadoPagoConnection.findFirst({
    where: { storeId: order.storeId, status: 'CONNECTED', store: { deletedAt: null } },
  })
  if (!connection?.accessTokenEncrypted || !connection.mpSellerUserId) throw new Error(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)

  const mpPayment = await getMercadoPagoPayment(paymentId, decryptToken(connection.accessTokenEncrypted))
  if (mpPayment.external_reference !== order.id) throw new Error(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)

  await applyMpPaymentToOrderService({ storeId: order.storeId, mpSellerUserId: connection.mpSellerUserId, mpPayment })

  const after = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, select: { paymentStatus: true } })
  return { mpStatus: mpPayment.status, paid: after.paymentStatus === 'PAID' }
}
