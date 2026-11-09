import type { DigitalFileSource, ResolvedDigitalFile } from '@/features/products/types/digital-file.types'

/**
 * The file a buyer of this variant downloads (sales-digital-delivery-plan.md, fase 1).
 *
 * The variant wins when it has its own link (e.g. PDF and EPUB as two variants);
 * otherwise the product's DigitalProduct. Each field falls back on its own only
 * as part of the source that owns the link: a variant with a link but no limit
 * means "no limit", it does not borrow the product's.
 *
 * Returns null when neither has a link — the download page then tells the
 * buyer the store hasn't uploaded the file yet.
 */
export function resolveDigitalFile(
  variant: DigitalFileSource | null | undefined,
  digitalProduct: DigitalFileSource | null | undefined
): ResolvedDigitalFile | null {
  const source = hasLink(variant) ? variant : hasLink(digitalProduct) ? digitalProduct : null
  if (!source) return null

  return {
    url: source.downloadUrl.trim(),
    fileName: source.fileName?.trim() || null,
    downloadLimit: source.downloadLimit ?? null,
  }
}

function hasLink(source: DigitalFileSource | null | undefined): source is DigitalFileSource & { downloadUrl: string } {
  return !!source?.downloadUrl?.trim()
}
