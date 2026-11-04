import type { MediaItem } from '@/features/global/types/media.types'
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'

/**
 * Files of our storage that were uploaded while editing a product and that the product does not
 * point to (new images, edited versions): what is left behind if the form is closed without saving.
 * Includes the new file of a replacement that finished uploading but whose item is still marked.
 */
export function getUnsavedProductImageUrls(originalUrls: string[], images: MediaItem[]): string[] {
  const original = new Set(originalUrls)

  return images
    .filter((image) => image.status === 'uploaded' && !original.has(image.url) && isOwnStorageUrl(image.url))
    .map((image) => image.url)
}
