import type { PrismaTransactionClient } from '@/features/global/types'

import type { Prisma } from '@prisma/client'

/**
 * A refund made in the MercadoPago panel whose returned products were already
 * reviewed — marked, or "nothing came back" (A1-MP, phase 3): it stops asking.
 */
export async function markOrderRefundItemsReviewedData(
  tx: PrismaTransactionClient,
  orderRefundId: string,
  metadata: Prisma.JsonValue,
) {
  await tx.orderRefund.update({
    where: { id: orderRefundId },
    data: { metadata: { ...((metadata as Prisma.JsonObject | null) ?? {}), itemsReviewed: true } },
  })
}
