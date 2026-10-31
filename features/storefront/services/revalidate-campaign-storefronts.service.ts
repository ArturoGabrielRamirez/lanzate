import { getStoresWithCampaignBoundaryData } from '@/features/sale-events/data/get-stores-with-campaign-boundary.data'
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service'

/**
 * How far back each run looks. The job runs every 10 minutes; the extra 5
 * cover a late or slow run (revalidating a store twice is harmless).
 */
export const CAMPAIGN_BOUNDARY_WINDOW_MS = 15 * 60 * 1000

/**
 * Revalidate Campaign Storefronts (M28)
 *
 * Campaigns start and end by date with nobody touching them, so no action
 * regenerates the store's cached pages at that moment. This finds the stores
 * whose campaign started or ended in the last window and regenerates them.
 */
export async function revalidateCampaignStorefrontsService(now = new Date()): Promise<{ revalidated: number }> {
  const subdomains = await getStoresWithCampaignBoundaryData(new Date(now.getTime() - CAMPAIGN_BOUNDARY_WINDOW_MS), now)
  for (const subdomain of subdomains) {
    await revalidateStorefront({ subdomain })
  }
  return { revalidated: subdomains.length }
}
