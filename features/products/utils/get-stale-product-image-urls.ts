import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'

/**
 * Files of our storage that a product had when the edit form opened and that the saved product no
 * longer points to (an image that was removed, or replaced by an edited one). They are deleted once
 * the save succeeded: until then the database still points to them, so deleting earlier would leave
 * the product with broken images if the person cancels.
 */
export function getStaleProductImageUrls(originalUrls: string[], savedUrls: string[]): string[] {
  const saved = new Set(savedUrls)
  return originalUrls.filter((url) => !saved.has(url) && isOwnStorageUrl(url))
}
