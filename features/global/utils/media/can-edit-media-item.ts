import type { MediaItem } from '@/features/global/types/media.types'
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'

/**
 * Whether the editor (crop, background removal) can open an item: one that still has its file, or
 * one already uploaded to our storage, which is downloaded first.
 */
export function canEditMediaItem(item: MediaItem): boolean {
  if (item.file) return true
  return item.status === 'uploaded' && isOwnStorageUrl(item.url)
}
