import type { MediaItem } from '@/features/global/types/media.types'
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'

/**
 * The files of our storage that a list of items already uploaded: what a creation form leaves
 * behind if it is closed before the thing it creates exists. Items that are still local, are
 * uploading or failed have nothing in the storage, and neither do external photos (the ones found
 * by barcode), which are not ours to delete.
 */
export function getUploadedStorageUrls(items: MediaItem[]): string[] {
  return items
    .filter((item) => item.status === 'uploaded' && isOwnStorageUrl(item.url))
    .map((item) => item.url)
}
