'use client'

import {
  Star,
  X,
  Pencil,
  CloudUpload,
  AlertCircle,
  ChevronUp,
  ChevronDown,
  Check,
  Crop,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { Spinner } from '@/features/global/components/spinner/spinner';
import type { MediaItemProps } from '@/features/global/types/media.types'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'

interface MediaItemExtendedProps extends MediaItemProps {
  uploadProgress?: number
}

/**
 * MediaItem — single thumbnail with status overlays and action buttons.
 *
 * Statuses:
 * - local     → shows "upload" button + hint
 * - uploading → spinner + progress bar
 * - uploaded  → subtle checkmark badge
 * - error     → red overlay with error message + retry option
 *
 * Hover overlay: remove, edit (if onEdit), crop (if onCrop), setPrimary (star), reorder arrows.
 */
export function MediaItem({
  item,
  index,
  total,
  onRemove,
  onEdit,
  onCrop,
  onMoveUp,
  onMoveDown,
  onSetPrimary,
  disabled,
  uploadProgress,
}: MediaItemExtendedProps) {
  const t = useTranslations('media.gallery')
  const tCommon = useTranslations()
  const isUploading = item.status === 'uploading'

  // Re-crop is only available for successfully uploaded images that have a stable URL
  const canCrop = onCrop && item.status === 'uploaded'

  return (
    <div className="group relative aspect-square rounded-lg overflow-hidden bg-muted border">
      {/* Thumbnail */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.url}
        alt={item.altText || t('imageAlt', { index: index + 1 })}
        className="w-full h-full object-cover"
        draggable={false}
      />

      {/* Primary badge */}
      {item.isPrimary && (
        <div className="absolute top-1.5 left-1.5 z-10">
          <div className="flex items-center gap-1 bg-yellow-400 text-yellow-900 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
            <Star className="w-2.5 h-2.5 fill-current" />
            {t('imagePrimary')}
          </div>
        </div>
      )}

      {/* Uploaded checkmark */}
      {item.status === 'uploaded' && !item.isPrimary && (
        <div className="absolute top-1.5 right-1.5 z-10">
          <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
            <Check className="w-3 h-3 text-white" />
          </div>
        </div>
      )}

      {/* Uploading overlay */}
      {isUploading && (
        <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-2 z-20">
          <Spinner size="md" className="text-white" />
          {uploadProgress !== undefined && (
            <div className="w-3/4">
              <div className="h-1.5 bg-white/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error overlay */}
      {item.status === 'error' && (
        <div className="absolute inset-0 bg-destructive/80 flex flex-col items-center justify-center gap-1 p-2 z-20">
          <AlertCircle className="w-5 h-5 text-white" />
          <p className="text-[10px] text-white text-center leading-tight line-clamp-2">
            {translateMessageKey(
              item.errorMessage,
              tCommon,
              t('uploadError'),
              item.errorMessageValues
            )}
          </p>
        </div>
      )}

      {/* Local (not yet uploaded) hint */}
      {item.status === 'local' && (
        <div className="absolute bottom-0 inset-x-0 bg-black/50 py-1 flex items-center justify-center gap-1 z-10">
          <CloudUpload className="w-3 h-3 text-white/80" />
          <span className="text-[10px] text-white/80">{t('statusPending')}</span>
        </div>
      )}

      {/* Hover action overlay */}
      {!isUploading && !disabled && (
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors z-30 flex items-center justify-center">
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center gap-1">
            {/* Top row: remove + edit + crop */}
            <div className="flex gap-1">
              {onRemove && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove()
                  }}
                  aria-label={t('removeImage')}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              )}
              {onEdit && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit()
                  }}
                  aria-label={t('editImage')}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
              )}
              {canCrop && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onCrop()
                  }}
                  aria-label={t('cropImage')}
                  tooltip={t('cropImage')}
                >
                  <Crop className="w-3.5 h-3.5" />
                </Button>
              )}
              {onSetPrimary && !item.isPrimary && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSetPrimary()
                  }}
                  aria-label={t('setPrimary')}
                >
                  <Star className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>

            {/* Reorder buttons */}
            {(onMoveUp || onMoveDown) && (
              <div className="flex gap-1">
                {onMoveUp && index > 0 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoveUp()
                    }}
                    aria-label={t('moveUp')}
                  >
                    <ChevronUp className="w-3 h-3" />
                  </Button>
                )}
                {onMoveDown && index < total - 1 && (
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoveDown()
                    }}
                    aria-label={t('moveDown')}
                  >
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
