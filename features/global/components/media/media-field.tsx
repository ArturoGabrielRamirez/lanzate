'use client'

import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { Controller } from 'react-hook-form'

import { CameraDialog } from '@/features/global/components/media/camera/camera-dialog'
import { ImageEditorDialog } from '@/features/global/components/media/editor/image-editor-dialog'
import { MediaGrid } from '@/features/global/components/media/gallery/media-grid'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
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

  const handleCameraCapture = (file: File) => {
    manager.setCameraOpen(false)
    manager.addFiles([file])
  }

  const handleEditorComplete = (editedFile: File) => {
    if (manager.editorTarget) {
      manager.removeItem(manager.editorTarget.id)
    }
    manager.setEditorOpen(false)
    manager.addFiles([editedFile])
  }

  const hasItems = manager.items.length > 0
  const isAtLimit = effectiveMaxItems !== undefined && manager.items.length >= effectiveMaxItems

  // Only open the editor for items that still have a local File
  const handleOpenEditor = enableEditor
    ? (itemId: string) => {
        const item = manager.items.find((i) => i.id === itemId)
        if (item?.file) manager.openEditor(itemId)
      }
    : undefined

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

      {/* Camera dialog */}
      {enableCamera && (
        <CameraDialog
          open={manager.cameraOpen}
          onOpenChange={manager.setCameraOpen}
          onCapture={handleCameraCapture}
          title={t('cameraTitle')}
          maxWidth={config.maxWidth}
          maxHeight={config.maxHeight}
          quality={config.quality}
        />
      )}

      {/* Image editor dialog — only for local items with a File */}
      {enableEditor && manager.editorTarget?.file && (
        <ImageEditorDialog
          open={manager.editorOpen}
          onOpenChange={manager.setEditorOpen}
          imageFile={manager.editorTarget.file}
          onEditComplete={handleEditorComplete}
          aspectRatio={config.aspectRatio}
          enableCrop
          enableBackgroundRemoval
        />
      )}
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
      {description && <p className="text-xs text-muted-foreground">{description}</p>}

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
