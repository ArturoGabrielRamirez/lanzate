import type { PrismaTransactionClient } from '@/features/global/types'
import type { RestockOrderInventoryInput } from '@/features/sales/types'

import type { PrismaClient } from '@prisma/client'


type Tx = PrismaTransactionClient | PrismaClient

export async function restockOrderInventoryData(
  input: RestockOrderInventoryInput & { tx: Tx }
): Promise<void> {
  const { tx, orderId, items, createdByUserId, orderRefundId } = input
  const movementType = orderRefundId ? 'RETURN_RESTOCK' : 'CANCEL_RESTOCK'

  // Idempotency: skip if restock movements of the same type already exist for this order/refund
  const alreadyRestocked = await tx.inventoryMovement.findFirst({
    where: orderRefundId
      ? { orderRefundId, type: 'RETURN_RESTOCK' }
      : { orderId, type: 'CANCEL_RESTOCK' },
    select: { id: true },
  })

  if (alreadyRestocked) return

  // Group quantities by (variantId, branchId) to handle mixed fulfillment correctly
  const quantitiesByKey = new Map<
    string,
    { variantId: string; branchId: string; quantity: number }
  >()

  for (const item of items) {
    if (!item.variantId) continue
    const key = `${item.variantId}_${item.branchId}`
    const current = quantitiesByKey.get(key)
    quantitiesByKey.set(key, {
      variantId: item.variantId,
      branchId: item.branchId,
      quantity: (current?.quantity ?? 0) + item.quantity,
    })
  }

  if (quantitiesByKey.size === 0) return

  const variantIds = Array.from(new Set(Array.from(quantitiesByKey.values()).map((e) => e.variantId)))

  const variants = await tx.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { product: { select: { trackInventory: true } } },
  })

  const trackMap = new Map(variants.map((v) => [v.id, v.product.trackInventory]))

  for (const { variantId, branchId, quantity } of quantitiesByKey.values()) {
    if (!trackMap.get(variantId)) continue

    await tx.variantInventory.upsert({
      where: { variantId_branchId: { variantId, branchId } },
      create: { variantId, branchId, quantity },
      update: { quantity: { increment: quantity } },
    })

    await tx.inventoryMovement.create({
      data: {
        variantId,
        branchId,
        type: movementType,
        quantityDelta: quantity,
        orderId,
        orderRefundId,
        createdByUserId,
      },
    })
  }
}
