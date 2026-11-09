/**
 * startDigitalDownloadService (sales-digital-delivery-plan.md, fase 4)
 *
 * The click on "Descargar": redirects to the real link only after counting the
 * download; never counts one that can't happen (blocked, no file, a link that
 * isn't http/https); a lost race for the last download says why.
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { DigitalDownloadGrantView } from '@/features/storefront/orders/types/digital-download.types'

let grant: DigitalDownloadGrantView | null
let freshGrant: DigitalDownloadGrantView | null
let reads = 0
const consume = mock(async (_grantId: string) => true)

mock.module('@/features/storefront/orders/data/get-digital-download-grant.data', () => ({
  getDigitalDownloadGrantData: async () => (reads++ === 0 ? grant : freshGrant),
}))
mock.module('@/features/storefront/orders/data/consume-digital-download.data', () => ({
  consumeDigitalDownloadData: consume,
}))

const { startDigitalDownloadService } = await import('@/features/storefront/orders/services/start-digital-download.service')

function view(overrides: Partial<DigitalDownloadGrantView> = {}): DigitalDownloadGrantView {
  return {
    id: 'grant-1',
    downloadLimit: 3,
    downloadCount: 0,
    revokedAt: null,
    digitalStatus: 'AVAILABLE',
    productName: 'Ebook',
    variantName: null,
    file: { url: 'https://files.example/ebook.pdf', fileName: 'ebook.pdf', downloadLimit: 3 },
    store: { name: 'Libros', subdomain: 'libros' },
    saleNumber: 7,
    ...overrides,
  }
}

beforeEach(() => {
  reads = 0
  grant = view()
  freshGrant = null
  consume.mockClear()
  consume.mockImplementation(async () => true)
})

describe('startDigitalDownloadService', () => {
  it('counts the download and redirects to the real link', async () => {
    expect(await startDigitalDownloadService('tok')).toEqual({ kind: 'redirect', url: 'https://files.example/ebook.pdf' })
    expect(consume).toHaveBeenCalledWith('grant-1')
  })

  it('answers not found for an unknown token', async () => {
    grant = null
    expect(await startDigitalDownloadService('tok')).toEqual({ kind: 'not_found' })
  })

  it("doesn't count a blocked download", async () => {
    grant = view({ downloadCount: 3 })
    expect(await startDigitalDownloadService('tok')).toEqual({ kind: 'blocked', reason: 'LIMIT_REACHED', subdomain: 'libros' })
    expect(consume).not.toHaveBeenCalled()
  })

  it("doesn't count a link that isn't http(s)", async () => {
    grant = view({ file: { url: 'javascript:alert(1)', fileName: null, downloadLimit: null } })
    expect(await startDigitalDownloadService('tok')).toEqual({ kind: 'blocked', reason: 'NO_FILE', subdomain: 'libros' })
    expect(consume).not.toHaveBeenCalled()
  })

  it('says why when another click took the last download', async () => {
    consume.mockImplementation(async () => false)
    freshGrant = view({ downloadCount: 3 })
    expect(await startDigitalDownloadService('tok')).toEqual({ kind: 'blocked', reason: 'LIMIT_REACHED', subdomain: 'libros' })
  })

  it('says revoked when it was revoked between the read and the click', async () => {
    consume.mockImplementation(async () => false)
    freshGrant = view({ revokedAt: new Date() })
    expect(await startDigitalDownloadService('tok')).toEqual({ kind: 'blocked', reason: 'REVOKED', subdomain: 'libros' })
  })
})
