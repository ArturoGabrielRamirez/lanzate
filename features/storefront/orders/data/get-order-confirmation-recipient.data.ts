import type { OrderConfirmationRecipient } from '@/features/storefront/orders/types/order-confirmation-email.types'
import { prisma } from '@/lib/prisma'

/**
 * Who an online order's confirmation goes to and which store it is from. Null
 * when the order does not exist, is not an online one, or has no email (a buyer
 * who gave none gets no mail, and that is not an error).
 */
export async function getOrderConfirmationRecipientData(orderId: string): Promise<OrderConfirmationRecipient | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, channel: 'STOREFRONT' },
    select: { customerEmail: true, customerName: true, store: { select: { name: true, subdomain: true } } },
  })
  const customerEmail = order?.customerEmail?.trim()
  if (!order || !customerEmail) return null

  return {
    customerEmail,
    customerName: order.customerName?.trim() || null,
    storeName: order.store.name,
    storeSubdomain: order.store.subdomain,
  }
}
