import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import {
  MAX_OPEN_UNPAID_ORDERS_PER_BUYER,
  MAX_OPEN_UNPAID_ORDERS_PER_IP,
  MAX_ORDERS_PER_IP_PER_HOUR,
} from '@/features/storefront/orders/constants/order-limits.constants'
import type { StorefrontOrderLimitsInput } from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

/**
 * Limits against fake online orders that empty the store (block 3, C4) —
 * checked before creating one, guest or signed in, per store:
 * - at most MAX_OPEN_UNPAID_ORDERS_PER_BUYER open unpaid orders per buyer
 *   (same email, or same account);
 * - at most MAX_OPEN_UNPAID_ORDERS_PER_IP open unpaid orders per IP — higher
 *   than the buyer limit, since an IP can be several real buyers at once;
 * - at most MAX_ORDERS_PER_IP_PER_HOUR orders per IP in the last hour.
 * The IP only ever exists as an HMAC (orders.client_ip_hash). Soft limits:
 * two orders racing each other may both pass, which is fine for this purpose.
 */
export async function checkStorefrontOrderLimitsService({ storeId, userId, customerEmail, clientIpHash }: StorefrontOrderLimitsInput, now = new Date()): Promise<void> {
  const openUnpaid = { storeId, channel: 'STOREFRONT' as const, lifecycleStatus: 'OPEN' as const, paymentStatus: 'UNPAID' as const }

  const buyer = [
    ...(customerEmail ? [{ customerEmail: { equals: customerEmail.trim(), mode: 'insensitive' as const } }] : []),
    ...(userId ? [{ userId }] : []),
  ]
  if (buyer.length > 0) {
    const pending = await prisma.order.count({ where: { ...openUnpaid, OR: buyer } })
    if (pending >= MAX_OPEN_UNPAID_ORDERS_PER_BUYER) throw new Error(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS)
  }

  if (clientIpHash) {
    const [pendingFromIp, lastHourFromIp] = await Promise.all([
      prisma.order.count({ where: { ...openUnpaid, clientIpHash } }),
      prisma.order.count({
        where: { storeId, channel: 'STOREFRONT', clientIpHash, createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) } },
      }),
    ])
    if (pendingFromIp >= MAX_OPEN_UNPAID_ORDERS_PER_IP) throw new Error(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS_FROM_IP)
    if (lastHourFromIp >= MAX_ORDERS_PER_IP_PER_HOUR) throw new Error(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_ORDERS)
  }
}
