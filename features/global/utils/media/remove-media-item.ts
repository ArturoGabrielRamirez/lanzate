import type { MediaItem } from '@/features/global/types/media.types'

export interface RemoveMediaItemResult {
  items: MediaItem[]
  /** The removed item, null when there is no item with that id. */
  removed: MediaItem | null
}

/**
 * Takes an item out of the list: positions are renumbered and, if it was the main image, the
 * first one that is left becomes the main image.
 */
export function removeMediaItem(items: MediaItem[], itemId: string): RemoveMediaItemResult {
  const removed = items.find((item) => item.id === itemId) ?? null
  if (!removed) return { items, removed: null }

  const remaining = items
    .filter((item) => item.id !== itemId)
    .map((item, index) => ({ ...item, position: index }))

  if (removed.isPrimary && remaining.length > 0) {
    remaining[0] = { ...remaining[0], isPrimary: true }
  }

  return { items: remaining, removed }
}
