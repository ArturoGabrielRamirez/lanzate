import { getDigitalDownloadGrantData } from '@/features/storefront/orders/data/get-digital-download-grant.data'
import type { DigitalDownloadPageView } from '@/features/storefront/orders/types/digital-download.types'
import { getDigitalDownloadBlock, getDownloadsLeft } from '@/features/storefront/orders/utils/digital-download-block'

/**
 * Get Digital Download Page Service (sales-digital-delivery-plan.md, fase 4)
 *
 * What the store's download page shows for a token: the product, the file
 * name, downloads left and, if it can't be downloaded, why. Only a permit of
 * this store's orders (the token of another store's sale answers "not
 * found"), and never the real file link — that only leaves the server as the
 * download route's redirect. Reading the page doesn't count a download.
 */
export async function getDigitalDownloadPageService(token: string, subdomain: string): Promise<DigitalDownloadPageView | null> {
  const grant = await getDigitalDownloadGrantData(token)
  if (!grant || grant.store.subdomain !== subdomain) return null

  return {
    productName: [grant.productName, grant.variantName].filter(Boolean).join(' — '),
    fileName: grant.file?.fileName ?? null,
    downloadsLeft: getDownloadsLeft(grant),
    block: getDigitalDownloadBlock(grant),
    storeName: grant.store.name,
    orderNumber: String(grant.saleNumber).padStart(4, '0'),
  }
}
