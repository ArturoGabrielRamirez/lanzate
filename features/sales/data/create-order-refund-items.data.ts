import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { revokeDigitalGrantsData } from '@/features/sales/data/revoke-digital-grants.data'
import type { ResolvedRefundItem } from '@/features/sales/types'

type Tx = PrismaTransactionClient | PrismaClient

/**
 * Records which lines and units a refund gave back (audit A1).
 *
 * A digital line given back loses its download access (fase 5 of
 * sales-digital-delivery-plan.md): every refund path records its lines here —
 * the manual refund, Mercado Pago's (once the money is back) and the lines
 * assigned later to a refund made in the MP panel — so none is left out.
 */
export async function createOrderRefundItemsData(
  tx: Tx,
  orderRefundId: string,
  items: ResolvedRefundItem[],
  returnToStock: boolean,
): Promise<void> {
  if (items.length === 0) return
  await tx.orderRefundItem.createMany({
    data: items.map((item) => ({
      orderRefundId,
      orderItemId: item.orderItemId,
      quantity: item.quantity,
      amount: new Prisma.Decimal(item.amount),
      returnToStock,
    })),
  })

  const refund = await tx.orderRefund.findUnique({ where: { id: orderRefundId }, select: { orderId: true } })
  if (refund) {
    await revokeDigitalGrantsData(tx, {
      orderId: refund.orderId,
      orderItemIds: items.map((item) => item.orderItemId),
      reason: 'REFUNDED',
      actorUserId: null,
    })
  }
}
