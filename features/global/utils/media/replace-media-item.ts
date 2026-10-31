import type { MediaItem } from '@/features/global/types/media.types'

/**
 * Puts an edited file in the place of an item: same id, position, primary flag and alt text, so
 * the image does not jump to the end of the list or stop being the main one. The new file waits
 * to be uploaded (`status: 'local'`) and the item remembers what it was in `replaced`, to go back
 * to it if the upload fails. The crop coordinates are dropped: the edited file is already cropped.
 *
 * `url` is the object URL of `file`, made by the caller (this stays free of side effects).
 */
export function replaceMediaItem(items: MediaItem[], itemId: string, file: File, url: string): MediaItem[] {
  return items.map((item) => {
    if (item.id !== itemId) return item

    // Replacing again before the first upload ends keeps the oldest snapshot: that is the one to go back to
    const { replaced: previous, ...current } = item

    return {
      ...current,
      url,
      file,
      status: 'local',
      cropCoords: null,
      errorMessage: undefined,
      errorMessageValues: undefined,
      replaced: previous ?? current,
    }
  })
}

/** Goes back to the item as it was before it was replaced (the upload of the new file failed). */
export function revertMediaReplacement(items: MediaItem[], itemId: string): MediaItem[] {
  return items.map((item) => (item.id === itemId && item.replaced ? item.replaced : item))
}
