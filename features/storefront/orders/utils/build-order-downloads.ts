
import type { OrderTrackingDownload } from '@/features/storefront/types/tracking.types'
import { buildDigitalDownloadUrl } from '@/features/storefront/utils/digital-download-url'

import type { DigitalStatus, FulfillmentType } from '@prisma/client'

interface DownloadSourceItem {
  id: string
  productNameSnapshot: string
  variantNameSnapshot: string | null
  isDigitalSnapshot: boolean
  fulfillmentId: string
}

interface DownloadSourceFulfillment {
  id: string
  type: FulfillmentType
  digitalStatus: DigitalStatus | null
  digitalGrants: { orderItemId: string; token: string; revokedAt: Date | null }[]
}

/**
 * The "Descargas" of an order on its tracking page (sales-digital-delivery-plan.md, fase 6):
 * one row per digital line — a link to the store's download page once it's
 * released, "pending" until the order is charged, "revoked" once the order was
 * cancelled, the line given back or access pulled. The page is public by
 * order id, so the link is the same one the buyer got by email (the download
 * page counts each download), never the real file.
 */
export function buildOrderDownloads(
  items: DownloadSourceItem[],
  fulfillments: DownloadSourceFulfillment[],
  subdomain: string,
): OrderTrackingDownload[] {
  const fulfillmentById = new Map(fulfillments.map((f) => [f.id, f]))
  const grantByItem = new Map(fulfillments.flatMap((f) => f.digitalGrants.map((g) => [g.orderItemId, g] as const)))

  return items
    .filter((item) => item.isDigitalSnapshot)
    .map((item) => {
      const productName = [item.productNameSnapshot, item.variantNameSnapshot].filter(Boolean).join(' — ')
      const fulfillment = fulfillmentById.get(item.fulfillmentId)
      const fulfillmentRevoked = fulfillment?.digitalStatus === 'REVOKED' || fulfillment?.digitalStatus === 'EXPIRED'
      const grant = grantByItem.get(item.id)

      if (grant && !grant.revokedAt && !fulfillmentRevoked) {
        return { productName, state: 'AVAILABLE' as const, url: buildDigitalDownloadUrl(subdomain, grant.token) }
      }
      if (grant || fulfillmentRevoked) return { productName, state: 'REVOKED' as const, url: null }
      return { productName, state: 'PENDING' as const, url: null }
    })
}
