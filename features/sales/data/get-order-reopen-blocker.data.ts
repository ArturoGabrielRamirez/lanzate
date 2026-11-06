import type { PrismaTransactionClient } from '@/features/global/types'
import type { OrderReopenBlocker } from '@/features/sales/types/order-reopen.types'
import { prisma } from '@/lib/prisma'

import type { PrismaClient } from '@prisma/client'

/**
 * Get Order Reopen Blocker Data (M23)
 *
 * Why a cancelled order can't go back to open, or null if it can. Only an
 * order whose stock was held (reserved) and never taken qualifies: its
 * reservations can be held again. One whose sale already deducted stock, or
 * that handed goods over, is out — reopening it would have to undo a restock.
 */
export async function getOrderReopenBlockerData(
  orderId: string,
  tx: PrismaTransactionClient | PrismaClient = prisma,
): Promise<OrderReopenBlocker | null> {
  const deducted = await tx.inventoryMovement.count({ where: { orderId, type: 'SALE_DEDUCT' } })
  if (deducted > 0) return 'STOCK_DEDUCTED'
  const handedOver = await tx.orderFulfillment.count({ where: { orderId, status: 'COMPLETED' } })
  if (handedOver > 0) return 'HANDED_OVER'
  return null
}
