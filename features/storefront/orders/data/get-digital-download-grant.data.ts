import { resolveDigitalFile } from '@/features/products/utils/resolve-digital-file'
import type { DigitalDownloadGrantView } from '@/features/storefront/orders/types/digital-download.types'
import { prisma } from '@/lib/prisma'

const FILE_FIELDS = { downloadUrl: true, fileName: true, downloadLimit: true } as const

/**
 * Get Digital Download Grant Data (sales-digital-delivery-plan.md, fase 4)
 *
 * A download permit by its token — the token is the key, like an order id on
 * the tracking page. The real file link is resolved here, live, from the
 * variant (or the product): it only ever leaves the server as the route's
 * redirect, never on the page.
 */
export async function getDigitalDownloadGrantData(token: string): Promise<DigitalDownloadGrantView | null> {
  const grant = await prisma.digitalDownloadGrant.findUnique({
    where: { token },
    select: {
      id: true,
      downloadLimit: true,
      downloadCount: true,
      revokedAt: true,
      fulfillment: { select: { digitalStatus: true } },
      orderItem: {
        select: {
          productNameSnapshot: true,
          variantNameSnapshot: true,
          variant: { select: FILE_FIELDS },
          product: { select: { digitalProduct: { select: FILE_FIELDS } } },
          order: { select: { saleNumber: true, store: { select: { name: true, subdomain: true } } } },
        },
      },
    },
  })
  if (!grant) return null

  const { orderItem } = grant
  return {
    id: grant.id,
    downloadLimit: grant.downloadLimit,
    downloadCount: grant.downloadCount,
    revokedAt: grant.revokedAt,
    digitalStatus: grant.fulfillment.digitalStatus,
    productName: orderItem.productNameSnapshot,
    variantName: orderItem.variantNameSnapshot,
    file: resolveDigitalFile(orderItem.variant, orderItem.product.digitalProduct),
    store: orderItem.order.store,
    saleNumber: orderItem.order.saleNumber,
  }
}
