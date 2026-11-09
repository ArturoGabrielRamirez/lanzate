import type { DigitalDownloadBlock, DigitalDownloadGrantView } from '@/features/storefront/orders/types/digital-download.types'

/**
 * Why this permit can't be downloaded now, or null when it can
 * (sales-digital-delivery-plan.md, fase 4). Same rules the atomic consume
 * applies in the database — this one only picks the message.
 *
 * Order matters: a revoked permit says so even with downloads left, and a
 * missing file is checked last (the buyer can't do anything about the others).
 */
export function getDigitalDownloadBlock(
  grant: Pick<DigitalDownloadGrantView, 'revokedAt' | 'digitalStatus' | 'downloadLimit' | 'downloadCount' | 'file'>,
): DigitalDownloadBlock | null {
  if (grant.revokedAt || grant.digitalStatus === 'REVOKED' || grant.digitalStatus === 'EXPIRED') return 'REVOKED'
  if (grant.digitalStatus !== 'AVAILABLE' && grant.digitalStatus !== 'DELIVERED') return 'NOT_AVAILABLE'
  if (grant.downloadLimit !== null && grant.downloadCount >= grant.downloadLimit) return 'LIMIT_REACHED'
  if (!grant.file) return 'NO_FILE'
  return null
}

/** Downloads left, or null when there's no limit. */
export function getDownloadsLeft(grant: Pick<DigitalDownloadGrantView, 'downloadLimit' | 'downloadCount'>): number | null {
  return grant.downloadLimit === null ? null : Math.max(0, grant.downloadLimit - grant.downloadCount)
}
