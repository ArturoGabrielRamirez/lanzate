'use client'

import { useTranslations } from 'next-intl'
import { useEffect } from 'react'

import { CameraDialog } from '@/features/global/components/media/camera/camera-dialog'
import { ImageEditorDialog } from '@/features/global/components/media/editor/image-editor-dialog'
import { MediaGrid } from '@/features/global/components/media/gallery/media-grid'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
import { useMediaManager } from '@/features/global/hooks/media/use-media-manager'
import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import { MEDIA_CONFIGS } from '@/features/global/types/media.types'
import { useCreateProductContext } from '@/features/products/hooks'

const MAX_IMAGES = 8
const PRODUCT_CONFIG = MEDIA_CONFIGS['product-image']

interface MediaStepProps {
  storeId: string
}

/**
 * MediaStep - Step 2 of product creation
 *
 * Manages product images via useMediaManager (upload, camera, editor).
 * Syncs manager.items → form context via setValues on every change.
 * Uses storeId as entityId so images can be uploaded before the product exists.
 */
export function MediaStep({ storeId }: MediaStepProps) {
  const t = useTranslations("products.create.steps.media");
  const { setValues, setStepValid, values } = useCreateProductContext()

  // Media step is optional — always valid
  useStepValidation(true, 2, setStepValid)

  // Restore already-uploaded images when remounting (e.g. after step navigation or dialog reopen).
  // Only 'uploaded' items are restored — blob: URLs for local/uploading/error items are
  // invalidated when the component unmounts and cannot be recovered.
  const restoredItems = values.media.images.filter((i) => i.status === 'uploaded')

  const manager = useMediaManager({
    mediaConfig: PRODUCT_CONFIG,
    entityId: storeId,
    maxItems: MAX_IMAGES,
    enableCamera: true,
    enableEditor: true,
    initialItems: restoredItems,
  })

  // Sync manager.items → form context whenever items change
  useEffect(() => {
    setValues({ media: { images: manager.items } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager.items])

  const hasItems = manager.items.length > 0
  const isAtLimit = manager.items.length >= MAX_IMAGES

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

  const handleOpenEditor = (itemId: string) => {
    const item = manager.items.find((i) => i.id === itemId)
    if (item?.file) manager.openEditor(itemId)
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {hasItems ? (
        <MediaGrid
          items={manager.items}
          onRemove={manager.removeItem}
          onEdit={handleOpenEditor}
          onReorder={manager.reorder}
          onSetPrimary={manager.setPrimary}
          columns={3}
          onFilesSelected={!isAtLimit ? manager.addFiles : undefined}
          onCameraOpen={!isAtLimit ? manager.openCamera : undefined}
          accept={PRODUCT_CONFIG.accept}
          maxItems={MAX_IMAGES}
          uploadProgress={manager.uploadProgress}
        />
      ) : (
        <MediaUploadZone
          onFilesSelected={manager.addFiles}
          onCameraOpen={manager.openCamera}
          accept={PRODUCT_CONFIG.accept}
          multiple
          maxItems={MAX_IMAGES}
          currentCount={0}
          className="min-h-40"
        />
      )}

      <CameraDialog
        open={manager.cameraOpen}
        onOpenChange={manager.setCameraOpen}
        onCapture={handleCameraCapture}
        title={t("cameraTitle")}
        maxWidth={PRODUCT_CONFIG.maxWidth}
        maxHeight={PRODUCT_CONFIG.maxHeight}
        quality={PRODUCT_CONFIG.quality}
      />

      {manager.editorTarget?.file && (
        <ImageEditorDialog
          open={manager.editorOpen}
          onOpenChange={manager.setEditorOpen}
          imageFile={manager.editorTarget.file}
          onEditComplete={handleEditorComplete}
          aspectRatio={PRODUCT_CONFIG.aspectRatio}
          enableCrop
          enableBackgroundRemoval
        />
      )}
    </div>
  )
}
