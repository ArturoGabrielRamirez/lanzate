import type { OfflineSaleInfo } from '@/features/sales/types/offline-queue.types'
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types'

/**
 * Get Offline Sale Info
 *
 * For an order created from the POS offline queue, returns when it was charged
 * at the counter, when it reached the server, and the warnings the server
 * recorded instead of rejecting it (CREATED event metadata.offline, point 4).
 * Null for sales created online.
 */
export function getOfflineSaleInfo(
  events: Array<{ type: string; metadata: unknown; createdAt: string | Date }>,
): OfflineSaleInfo | null {
  const created = events.find((e) => e.type === 'CREATED')
  const metadata = created?.metadata
  if (!created || !metadata || typeof metadata !== 'object') return null

  const offline = (metadata as { offline?: { queuedAt?: string | null; warnings?: OfflineSaleWarning[] } }).offline
  if (!offline) return null

  return {
    queuedAt: offline.queuedAt ?? null,
    syncedAt: new Date(created.createdAt).toISOString(),
    warnings: Array.isArray(offline.warnings) ? offline.warnings : [],
  }
}
