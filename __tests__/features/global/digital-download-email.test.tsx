/**
 * DigitalDownloadEmail (sales-digital-delivery-plan.md, fase 3)
 *
 * The buyer's download email: one button per product, each to the store's
 * download page (never the real file link), with the order number.
 */
import { render } from '@react-email/render'
import { describe, expect, it } from 'bun:test'

import { DigitalDownloadEmail } from '@/features/global/components/email-templates/DigitalDownloadEmail'
import { buildDigitalDownloadUrl } from '@/features/storefront/utils/digital-download-url'

describe('DigitalDownloadEmail', () => {
  it('links each product to its download page on the store', async () => {
    const html = await render(
      DigitalDownloadEmail({
        customerName: 'Ana',
        storeName: 'Libros Sur',
        orderNumber: '0042',
        downloads: [
          { productName: 'Novela — EPUB', url: 'https://libros.lanzate.app/s/libros/descargas/aaa' },
          { productName: 'Guía', url: 'https://libros.lanzate.app/s/libros/descargas/bbb' },
        ],
      }),
    )

    expect(html).toContain('Hola Ana')
    expect(html).toContain('#0042')
    expect(html).toContain('Novela — EPUB')
    expect(html).toContain('https://libros.lanzate.app/s/libros/descargas/aaa')
    expect(html).toContain('https://libros.lanzate.app/s/libros/descargas/bbb')
    expect(html).toContain('ya se pueden')
  })

  it('uses the singular for one product', async () => {
    const html = await render(
      DigitalDownloadEmail({
        customerName: null,
        storeName: 'Libros Sur',
        orderNumber: '0043',
        downloads: [{ productName: 'Guía', url: 'https://x.test/d' }],
      }),
    )
    expect(html).toContain('el producto digital')
    expect(html).toContain('ya se puede')
  })
})

describe('buildDigitalDownloadUrl', () => {
  it("points to the store's download page and escapes the token", () => {
    const url = buildDigitalDownloadUrl('libros', 'ab_c-1')
    expect(url).toEndWith('/s/libros/descargas/ab_c-1')
    expect(url).toContain('libros.')
  })
})
