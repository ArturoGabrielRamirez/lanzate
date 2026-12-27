'use client'

import {
  Star,
  X,
  Pencil,
  CloudUpload,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  MoreHorizontal,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer'
import { Spinner } from '@/features/global/components/spinner/spinner';
import type { MediaItemProps } from '@/features/global/types/media.types'
import { translateMessageKey } from '@/features/global/utils/translate-message-key'
import { cn } from '@/features/shadcn/utils/cn'

import type { ReactNode } from 'react'

/** Buttons over the photo: solid dark so they read on any image, 36px so a finger can hit them. */
const ACTION_BUTTON_CLASSNAME = 'h-9 w-9 bg-black/70 text-white hover:bg-primary hover:text-primary-foreground'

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
 * Actions (always visible, also on touch): edit, remove and a "more" menu with set primary and
 * reorder. The menu is a popover on desktop and a bottom sheet on phones (PopoverDrawer).
 */
export function MediaItem({
  item,
  index,
  total,
  onRemove,
  onEdit,
  onMoveUp,
  onMoveDown,
  onSetPrimary,
  disabled,
  uploadProgress,
}: MediaItemExtendedProps) {
  const t = useTranslations('media.gallery')
  const tCommon = useTranslations()
  const isUploading = item.status === 'uploading'

  const hasMenu =
    (onSetPrimary && !item.isPrimary) || (onMoveUp && index > 0) || (onMoveDown && index < total - 1)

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
        <div className="absolute bottom-12 inset-x-0 bg-black/50 py-1 flex items-center justify-center gap-1 z-10">
          <CloudUpload className="w-3 h-3 text-white/80" />
          <span className="text-[10px] text-white/80">{t('statusPending')}</span>
        </div>
      )}

      {/* Actions: always visible (no hover needed, so they also work on touch) */}
      {!isUploading && !disabled && (onEdit || onRemove || hasMenu) && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex justify-end gap-1 bg-gradient-to-t from-black/70 to-transparent p-1.5 pt-6">
          {onEdit && (
            <Button
              type="button"
              size="icon"
              className={ACTION_BUTTON_CLASSNAME}
              onClick={(e) => {
                e.stopPropagation()
                onEdit()
              }}
              aria-label={t('editImage')}
              tooltip={t('editImage')}
            >
              <Pencil className="w-4 h-4" />
            </Button>
          )}
          {onRemove && (
            <Button
              type="button"
              size="icon"
              className={cn(ACTION_BUTTON_CLASSNAME, 'hover:bg-destructive hover:text-destructive-foreground')}
              onClick={(e) => {
                e.stopPropagation()
                onRemove()
              }}
              aria-label={t('removeImage')}
              tooltip={t('removeImage')}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
          {hasMenu && (
            <PopoverDrawer
              title={t('moreActions')}
              description={t('moreActionsDescription')}
              closeLabel={t('close')}
              contentClassName="w-56"
              trigger={
                <Button
                  type="button"
                  size="icon"
                  className={ACTION_BUTTON_CLASSNAME}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={t('moreActions')}
                  tooltip={t('moreActions')}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              }
            >
              {(close) => (
                <div className="flex flex-col">
                  {onSetPrimary && !item.isPrimary && (
                    <MenuAction
                      icon={<Star className="w-4 h-4" />}
                      label={t('setPrimary')}
                      onSelect={() => {
                        onSetPrimary()
                        close()
                      }}
                    />
                  )}
                  {onMoveUp && index > 0 && (
                    <MenuAction
                      icon={<ArrowLeft className="w-4 h-4" />}
                      label={t('moveUp')}
                      onSelect={() => {
                        onMoveUp()
                        close()
                      }}
                    />
                  )}
                  {onMoveDown && index < total - 1 && (
                    <MenuAction
                      icon={<ArrowRight className="w-4 h-4" />}
                      label={t('moveDown')}
                      onSelect={() => {
                        onMoveDown()
                        close()
                      }}
                    />
                  )}
                </div>
              )}
            </PopoverDrawer>
          )}
        </div>
      )}
    </div>
  )
}

interface MenuActionProps {
  icon: ReactNode
  label: string
  onSelect: () => void
}

/** One row of the "more actions" panel: a big, labelled touch target. */
function MenuAction({ icon, label, onSelect }: MenuActionProps) {
  return (
    <Button type="button" variant="ghost" className="h-11 justify-start gap-3 px-3" onClick={onSelect}>
      {icon}
      {label}
    </Button>
  )
}
