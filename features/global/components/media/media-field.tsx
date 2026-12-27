'use client'

import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { Controller } from 'react-hook-form'

import { MediaGrid } from '@/features/global/components/media/gallery/media-grid'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
import { MediaManagerDialogs } from '@/features/global/components/media/media-manager-dialogs'
import { Text } from '@/features/global/components/typography/text/text'
import { useMediaManager } from '@/features/global/hooks/media/use-media-manager'
import type {
  MediaFieldProps,
  MediaItem,
  MediaManagerConfig,
} from '@/features/global/types/media.types'
import { Label } from '@/features/shadcn/components/ui/label'

// ─── Inner component (owns useMediaManager) ──────────────────────────────────

interface MediaFieldInnerProps {
  value: MediaItem[]
  onChange: (items: MediaItem[]) => void
  config: MediaManagerConfig['mediaConfig'] & { entityId: string }
  multiple?: boolean
  maxItems?: number
  enableCamera?: boolean
  enableEditor?: boolean
  disabled?: boolean
}

function MediaFieldInner({
  value,
  onChange,
  config,
  multiple = false,
  maxItems,
  enableCamera = false,
  enableEditor = false,
  disabled = false,
}: MediaFieldInnerProps) {
  const t = useTranslations('media.mediaField')
  // Suppress unused-vars warning — value is used for external reset detection
  void value

  const effectiveMaxItems = multiple ? maxItems : 1

  const manager = useMediaManager({
    mediaConfig: config,
    entityId: config.entityId,
    maxItems: effectiveMaxItems,
    enableCamera,
    enableEditor,
  })

  // Sync manager.items → RHF field value whenever items change
  useEffect(() => {
    onChange(manager.items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager.items])

  const hasItems = manager.items.length > 0
  const isAtLimit = effectiveMaxItems !== undefined && manager.items.length >= effectiveMaxItems

  // The editor opens for items with a local File and for ones already uploaded (downloaded first)
  const handleOpenEditor = enableEditor ? (itemId: string) => void manager.openEditor(itemId) : undefined

  return (
    <div className="flex flex-col gap-3">
      {hasItems ? (
        <MediaGrid
          items={manager.items}
          onRemove={!disabled ? manager.removeItem : undefined}
          onEdit={handleOpenEditor && !disabled ? handleOpenEditor : undefined}
          onReorder={multiple && !disabled ? manager.reorder : undefined}
          onSetPrimary={multiple && !disabled ? manager.setPrimary : undefined}
          columns={3}
          disabled={disabled}
          onFilesSelected={!isAtLimit && !disabled ? manager.addFiles : undefined}
          onCameraOpen={enableCamera && !isAtLimit && !disabled ? manager.openCamera : undefined}
          accept={config.accept}
          maxItems={effectiveMaxItems}
          uploadProgress={manager.uploadProgress}
        />
      ) : (
        <MediaUploadZone
          onFilesSelected={!disabled ? manager.addFiles : () => {}}
          onCameraOpen={enableCamera && !disabled ? manager.openCamera : undefined}
          accept={config.accept}
          multiple={multiple}
          disabled={disabled}
          maxItems={effectiveMaxItems}
          currentCount={0}
          className="min-h-[120px]"
        />
      )}

      <MediaManagerDialogs
        manager={manager}
        mediaConfig={config}
        enableCamera={enableCamera}
        cameraTitle={t('cameraTitle')}
        enableEditor={enableEditor}
      />
    </div>
  )
}

// ─── Public MediaField (RHF Controller wrapper) ───────────────────────────────

/**
 * MediaField — React Hook Form wrapper for the media manager system.
 *
 * Supports single and multiple image management with upload, camera capture,
 * and image editing (crop + background removal).
 *
 * Field value type: `MediaItem[]`
 *
 * @example
 * <MediaField
 *   name="media.images"
 *   control={control}
 *   config={{ ...MEDIA_CONFIGS['product-image'], entityId: storeId }}
 *   multiple
 *   maxItems={8}
 *   enableCamera
 *   enableEditor
 *   label="Imágenes del producto"
 * />
 */
export function MediaField({
  name,
  control,
  config,
  multiple = false,
  maxItems,
  enableCamera = false,
  enableEditor = false,
  disabled = false,
  label,
  description,
}: MediaFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      {label && <Label className="text-sm font-medium">{label}</Label>}
      {description && <Text size="caption">{description}</Text>}

      <Controller
        name={name}
        control={control}
        defaultValue={[]}
        render={({ field }) => (
          <MediaFieldInner
            value={field.value ?? []}
            onChange={field.onChange}
            config={config}
            multiple={multiple}
            maxItems={maxItems}
            enableCamera={enableCamera}
            enableEditor={enableEditor}
            disabled={disabled}
          />
        )}
      />
    </div>
  )
}
