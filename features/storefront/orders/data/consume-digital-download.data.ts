import { Prisma } from '@prisma/client'

import { prisma } from '@/lib/prisma'

/**
 * Consume Digital Download Data (sales-digital-delivery-plan.md, fase 4)
 *
 * Counts one download, in a single statement, only if the permit can still be
 * used: not revoked, under its limit, and its fulfillment AVAILABLE or
 * DELIVERED. Two clicks at once with one download left: only one row update
 * wins. The first download moves the fulfillment to DELIVERED (the panel
 * shows "Descargado"); the order is already completed, so it isn't touched.
 *
 * @returns true when this call counted the download
 */
export async function consumeDigitalDownloadData(grantId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.$queryRaw<{ fulfillment_id: string }[]>(Prisma.sql`
      UPDATE "digital_download_grants" AS g
      SET download_count = g.download_count + 1, last_download_at = now(), updated_at = now()
      FROM "order_fulfillments" AS f
      WHERE g.id = ${grantId}
        AND f.id = g.fulfillment_id
        AND g.revoked_at IS NULL
        AND (g.download_limit IS NULL OR g.download_count < g.download_limit)
        AND f.digital_status IN ('AVAILABLE', 'DELIVERED')
      RETURNING g.fulfillment_id
    `)
    const fulfillmentId = updated[0]?.fulfillment_id
    if (!fulfillmentId) return false

    await tx.orderFulfillment.updateMany({
      where: { id: fulfillmentId, digitalStatus: 'AVAILABLE' },
      data: { digitalStatus: 'DELIVERED' },
    })
    return true
  })
}
