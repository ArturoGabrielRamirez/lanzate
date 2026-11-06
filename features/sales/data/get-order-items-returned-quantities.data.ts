import type { PrismaTransactionClient } from '@/features/global/types'
import { computeReturnedQuantities } from '@/features/sales/utils/compute-returned-quantities'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

/**
 * Units already returned per line of an order — successful refunds' items,
 * or RETURN_RESTOCK movements for refunds made before OrderRefundItem existed.
 * Read under the order lock so two refunds can't both return the same unit.
 */
export async function getOrderItemsReturnedQuantitiesData(tx: Tx, orderId: string): Promise<Map<string, number>> {
  const refundItems = await tx.orderRefundItem.findMany({
    where: { orderItem: { orderId }, refund: { status: 'SUCCEEDED' } },
    select: { orderItemId: true, quantity: true },
  })
  const movements = await tx.inventoryMovement.findMany({
    where: { orderId, type: 'RETURN_RESTOCK' },
    select: { orderItemId: true, quantityDelta: true },
  })
  return computeReturnedQuantities(refundItems, movements)
}
