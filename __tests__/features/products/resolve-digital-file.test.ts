/**
 * resolveDigitalFile (sales-digital-delivery-plan.md, fase 1)
 *
 * Which file a buyer downloads: the variant's own link wins, otherwise the
 * product's DigitalProduct; the limit travels with the link it belongs to.
 */
import { describe, expect, it } from 'bun:test'

import { resolveDigitalFile } from '@/features/products/utils/resolve-digital-file'

const product = { downloadUrl: 'https://drive.example/product', fileName: 'libro.pdf', downloadLimit: 5 }

describe('resolveDigitalFile', () => {
  it('uses the variant when it has its own link', () => {
    const variant = { downloadUrl: 'https://drive.example/epub', fileName: 'libro.epub', downloadLimit: 3 }
    expect(resolveDigitalFile(variant, product)).toEqual({
      url: 'https://drive.example/epub',
      fileName: 'libro.epub',
      downloadLimit: 3,
    })
  })

  it("doesn't borrow the product's limit for a variant link without one", () => {
    const variant = { downloadUrl: 'https://drive.example/epub', fileName: null, downloadLimit: null }
    expect(resolveDigitalFile(variant, product)).toEqual({ url: 'https://drive.example/epub', fileName: null, downloadLimit: null })
  })

  it('falls back to the product when the variant has no link', () => {
    const variant = { downloadUrl: null, fileName: 'ignored.pdf', downloadLimit: 1 }
    expect(resolveDigitalFile(variant, product)).toEqual({
      url: 'https://drive.example/product',
      fileName: 'libro.pdf',
      downloadLimit: 5,
    })
  })

  it('treats a blank link as no link', () => {
    expect(resolveDigitalFile({ downloadUrl: '   ', fileName: null, downloadLimit: null }, product)?.url).toBe(
      'https://drive.example/product'
    )
  })

  it('trims the link and the file name', () => {
    const variant = { downloadUrl: '  https://drive.example/x  ', fileName: '  x.pdf ', downloadLimit: null }
    expect(resolveDigitalFile(variant, null)).toEqual({ url: 'https://drive.example/x', fileName: 'x.pdf', downloadLimit: null })
  })

  it('returns null when neither has a link', () => {
    expect(resolveDigitalFile({ downloadUrl: null, fileName: null, downloadLimit: null }, null)).toBeNull()
    expect(resolveDigitalFile(null, undefined)).toBeNull()
  })
})
