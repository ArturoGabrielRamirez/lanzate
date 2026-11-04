'use client'

import { MediaItem } from '@/features/global/components/media/gallery/media-item'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
import type { MediaGridProps, MediaItem as MediaItemData } from '@/features/global/types/media.types'
import { canEditMediaItem } from '@/features/global/utils/media/can-edit-media-item'

interface MediaGridExtendedProps extends MediaGridProps {
  onFilesSelected?: (files: File[]) => void
  onCameraOpen?: () => void
  accept?: string[]
  maxItems?: number
  uploadProgress?: Record<string, number>
  /** Which items get the edit button. By default the ones the editor can open (canEditMediaItem). */
  canEdit?: (item: MediaItemData) => boolean
}

/**
 * MediaGrid — responsive grid of MediaItem thumbnails with an upload zone appended.
 *
 * Delegates all actions (remove, edit, reorder, primary) to parent via callbacks.
 * The upload zone is shown at the end unless maxItems is reached.
 */
export function MediaGrid({
  items,
  onRemove,
  onEdit,
  canEdit = canEditMediaItem,
  onReorder,
  onSetPrimary,
  columns = 3,
  disabled,
  onFilesSelected,
  onCameraOpen,
  accept,
  maxItems,
  uploadProgress = {},
}: MediaGridExtendedProps) {
  const colClass =
    columns === 1
      ? 'grid-cols-1'
      : columns === 2
        ? 'grid-cols-2'
        : columns === 4
          ? 'grid-cols-2 sm:grid-cols-4'
          : 'grid-cols-2 sm:grid-cols-3'

  const isAtLimit = maxItems !== undefined && items.length >= maxItems

  return (
    <div className={`grid ${colClass} gap-2`}>
      {items.map((item, index) => (
        <MediaItem
          key={item.id}
          item={item}
          index={index}
          total={items.length}
          disabled={disabled}
          uploadProgress={uploadProgress[item.id]}
          onRemove={onRemove ? () => onRemove(item.id) : undefined}
          onEdit={onEdit && canEdit(item) ? () => onEdit(item.id) : undefined}
          onSetPrimary={onSetPrimary ? () => onSetPrimary(item.id) : undefined}
          onMoveUp={
            onReorder && index > 0 ? () => onReorder(index, index - 1) : undefined
          }
          onMoveDown={
            onReorder && index < items.length - 1
              ? () => onReorder(index, index + 1)
              : undefined
          }
        />
      ))}

      {/* Upload zone: always show if no maxItems, or if below limit */}
      {!isAtLimit && onFilesSelected && (
        <MediaUploadZone
          onFilesSelected={onFilesSelected}
          onCameraOpen={onCameraOpen}
          accept={accept}
          multiple
          disabled={disabled}
          maxItems={maxItems}
          currentCount={items.length}
          className="aspect-square min-h-0"
        />
      )}
    </div>
  )
}
