import { consumeDigitalDownloadData } from '@/features/storefront/orders/data/consume-digital-download.data'
import { getDigitalDownloadGrantData } from '@/features/storefront/orders/data/get-digital-download-grant.data'
import type { StartDigitalDownloadResult } from '@/features/storefront/orders/types/digital-download.types'
import { getDigitalDownloadBlock } from '@/features/storefront/orders/utils/digital-download-block'

/**
 * Start Digital Download Service (sales-digital-delivery-plan.md, fase 4)
 *
 * The click on "Descargar": checks the permit, counts the download and hands
 * back the real file link to redirect to. Nothing is counted when the store
 * hasn't loaded a link, or the link isn't http(s) — a download that can't
 * happen never spends one.
 *
 * The count is atomic (consumeDigitalDownloadData): if two clicks race for the
 * last download, the loser gets LIMIT_REACHED. The redirect is the only place
 * the real link leaves the server; past it, the buyer can see and share it —
 * the limit only covers the Lanzate link (decided, see the design doc).
 */
export async function startDigitalDownloadService(token: string): Promise<StartDigitalDownloadResult> {
  const grant = await getDigitalDownloadGrantData(token)
  if (!grant) return { kind: 'not_found' }

  const subdomain = grant.store.subdomain
  const block = getDigitalDownloadBlock(grant)
  if (block) return { kind: 'blocked', reason: block, subdomain }
  if (!grant.file || !isHttpUrl(grant.file.url)) return { kind: 'blocked', reason: 'NO_FILE', subdomain }

  if (!(await consumeDigitalDownloadData(grant.id))) {
    // Revoked or used up between the read and the click: say which
    const fresh = await getDigitalDownloadGrantData(token)
    return { kind: 'blocked', reason: (fresh && getDigitalDownloadBlock(fresh)) ?? 'LIMIT_REACHED', subdomain }
  }

  return { kind: 'redirect', url: grant.file.url }
}

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}
