/**
 * getDigitalDownloadBlock / getDownloadsLeft (sales-digital-delivery-plan.md, fase 4)
 *
 * Which message the download page shows: revoked first, then not released yet,
 * then used up, then a product without a file; null when it can be downloaded.
 */
import { describe, expect, it } from 'bun:test'

import { getDigitalDownloadBlock, getDownloadsLeft } from '@/features/storefront/orders/utils/digital-download-block'

const file = { url: 'https://files.example/a.pdf', fileName: 'a.pdf', downloadLimit: 3 }
const ok = { revokedAt: null, digitalStatus: 'AVAILABLE' as const, downloadLimit: 3, downloadCount: 1, file }

describe('getDigitalDownloadBlock', () => {
  it('lets an available permit with downloads left through', () => {
    expect(getDigitalDownloadBlock(ok)).toBeNull()
    expect(getDigitalDownloadBlock({ ...ok, digitalStatus: 'DELIVERED' })).toBeNull()
    expect(getDigitalDownloadBlock({ ...ok, downloadLimit: null, downloadCount: 99 })).toBeNull()
  })

  it('says revoked before anything else', () => {
    expect(getDigitalDownloadBlock({ ...ok, revokedAt: new Date(), downloadCount: 3 })).toBe('REVOKED')
    expect(getDigitalDownloadBlock({ ...ok, digitalStatus: 'REVOKED' })).toBe('REVOKED')
  })

  it('waits for the release', () => {
    expect(getDigitalDownloadBlock({ ...ok, digitalStatus: 'PENDING' })).toBe('NOT_AVAILABLE')
  })

  it('stops at the limit', () => {
    expect(getDigitalDownloadBlock({ ...ok, downloadCount: 3 })).toBe('LIMIT_REACHED')
  })

  it('reports a product without a file last', () => {
    expect(getDigitalDownloadBlock({ ...ok, file: null })).toBe('NO_FILE')
    expect(getDigitalDownloadBlock({ ...ok, file: null, downloadCount: 3 })).toBe('LIMIT_REACHED')
  })
})

describe('getDownloadsLeft', () => {
  it('counts down to zero, null without a limit', () => {
    expect(getDownloadsLeft({ downloadLimit: 3, downloadCount: 1 })).toBe(2)
    expect(getDownloadsLeft({ downloadLimit: 3, downloadCount: 5 })).toBe(0)
    expect(getDownloadsLeft({ downloadLimit: null, downloadCount: 5 })).toBeNull()
  })
})
