import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Has Sale Deduction Data
 *
 * True when the order already has SALE_DEDUCT inventory movements — used to
 * avoid deducting stock twice when a payment completes an order whose stock
 * was already deducted (offline sale charged short at the counter).
 */
export async function hasSaleDeductionData(tx: PrismaTransactionClient, orderId: string): Promise<boolean> {
  const count = await tx.inventoryMovement.count({
    where: { orderId, type: 'SALE_DEDUCT' },
  })
  return count > 0
}
