import type { PrismaTransactionClient } from '@/features/global/types'
import { resolveDigitalFile } from '@/features/products/utils/resolve-digital-file'
import { generateDownloadToken } from '@/features/sales/utils/generate-download-token'

/**
 * Create Digital Grants Data (sales-digital-delivery-plan.md, fase 3)
 *
 * One download permit per line of a DIGITAL fulfillment, created when it's
 * made available (automatically when the order is charged, or by hand with
 * "Hacer disponible"). The download limit is copied from the file the line
 * resolves to (variant first, then the product): changing it on the product
 * later doesn't change a purchase. The real link is never copied — it's
 * resolved on each download.
 *
 * Idempotent: a line that already has its grant keeps it (orderItemId is unique).
 * Must run inside the transaction that made the fulfillment available.
 */
export async function createDigitalGrantsData(tx: PrismaTransactionClient, fulfillmentId: string): Promise<void> {
  const fileFields = { downloadUrl: true, fileName: true, downloadLimit: true } as const
  const items = await tx.orderItem.findMany({
    where: { fulfillmentId },
    select: {
      id: true,
      variant: { select: fileFields },
      product: { select: { digitalProduct: { select: fileFields } } },
    },
  })
  if (items.length === 0) return

  await tx.digitalDownloadGrant.createMany({
    data: items.map((item) => ({
      token: generateDownloadToken(),
      orderItemId: item.id,
      fulfillmentId,
      downloadLimit: resolveDigitalFile(item.variant, item.product.digitalProduct)?.downloadLimit ?? null,
    })),
    skipDuplicates: true,
  })
}
