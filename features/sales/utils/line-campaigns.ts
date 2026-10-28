import type { LineCampaigns } from '@/features/sales/types/receipt.types'

/**
 * Get Line Campaigns
 *
 * Reads, from the order's CREATED event, the campaign name applied to each
 * order line — a snapshot taken at sale time, so renaming or deleting the
 * campaign later never changes what a receipt shows.
 *
 * Returns orderItemId → campaign name. Empty for legacy orders (created before
 * lineCampaigns was recorded) or orders without a CREATED event.
 */
export function getLineCampaigns(events: Array<{ type: string; metadata: unknown }>): Map<string, string> {
  const created = events.find((e) => e.type === 'CREATED')
  const metadata = created?.metadata
  if (!metadata || typeof metadata !== 'object') return new Map()

  const lineCampaigns = (metadata as { lineCampaigns?: unknown }).lineCampaigns
  if (!lineCampaigns || typeof lineCampaigns !== 'object') return new Map()

  const campaigns = new Map<string, string>()
  for (const [orderItemId, snapshot] of Object.entries(lineCampaigns as LineCampaigns)) {
    if (snapshot && typeof snapshot.name === 'string' && snapshot.name.trim()) {
      campaigns.set(orderItemId, snapshot.name)
    }
  }
  return campaigns
}

/**
 * Build Line Campaigns
 *
 * Snapshot saved in the CREATED event when an order is created: for each order
 * line with a campaign, its id and name at that moment. Lines without campaign
 * are left out.
 */
export function buildLineCampaigns(
  lines: Array<{ orderItemId: string; saleEventId: string | null; eventName: string | null }>,
): LineCampaigns {
  const result: LineCampaigns = {}
  for (const line of lines) {
    if (line.saleEventId && line.eventName) {
      result[line.orderItemId] = { saleEventId: line.saleEventId, name: line.eventName }
    }
  }
  return result
}
