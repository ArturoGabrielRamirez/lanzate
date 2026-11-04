import type { MediaItem } from '@/features/global/types/media.types'
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'

/**
 * The files of our storage that something saved already points to and that an item stops needing
 * when it is removed or replaced: the uploaded file it shows and, while a replacement is being
 * uploaded, the file it showed before. A file that was never uploaded (object URL) has nothing in
 * the storage, and neither do external photos.
 */
export function getSavedUrlsOfItem(item: MediaItem): string[] {
  const urls = [item.status === 'uploaded' ? item.url : null, item.replaced?.status === 'uploaded' ? item.replaced.url : null]

  return urls.filter((url): url is string => url !== null && isOwnStorageUrl(url))
}
