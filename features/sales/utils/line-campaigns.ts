import type { AppliedSaleEvent } from '@/features/sale-events/types'
import type { LineCampaigns } from '@/features/sales/types/receipt.types'

/**
 * Get Line Campaigns
 *
 * Reads, from the order's CREATED event, the campaign name(s) applied to each
 * order line — a snapshot taken at sale time, so renaming or deleting the
 * campaign later never changes what a receipt shows.
 *
 * Returns orderItemId → campaign name, joined with " + " when chained (D1). Empty for legacy orders (created before
 * lineCampaigns was recorded) or orders without a CREATED event.
 */
export function getLineCampaigns(events: Array<{ type: string; metadata: unknown }>): Map<string, string> {
  const created = events.find((e) => e.type === 'CREATED')
  const metadata = created?.metadata
  if (!metadata || typeof metadata !== 'object') return new Map()

  const lineCampaigns = (metadata as { lineCampaigns?: unknown }).lineCampaigns
  if (!lineCampaigns || typeof lineCampaigns !== 'object') return new Map()

  const campaigns = new Map<string, string>()
  for (const [orderItemId, entry] of Object.entries(lineCampaigns as LineCampaigns)) {
    // A list since combinable campaigns (D1); a single object on older orders
    const snapshots: unknown[] = Array.isArray(entry) ? entry : [entry]
    const names = snapshots
      .map((snapshot) => (snapshot && typeof snapshot === 'object' ? (snapshot as { name?: unknown }).name : null))
      .filter((name): name is string => typeof name === 'string' && name.trim() !== '')
    if (names.length > 0) campaigns.set(orderItemId, names.join(' + '))
  }
  return campaigns
}

/**
 * Build Line Campaigns
 *
 * Snapshot saved in the CREATED event when an order is created: for each order
 * line with campaigns, their ids and names at that moment, in the order they
 * were applied. Lines without campaign are left out.
 */
export function buildLineCampaigns(
  lines: Array<{ orderItemId: string; appliedEvents: AppliedSaleEvent[] }>,
): LineCampaigns {
  const result: LineCampaigns = {}
  for (const line of lines) {
    if (line.appliedEvents.length > 0) {
      result[line.orderItemId] = line.appliedEvents.map((event) => ({ saleEventId: event.id, name: event.name }))
    }
  }
  return result
}
