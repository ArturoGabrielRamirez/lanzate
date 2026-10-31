'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'

import { CameraDialog } from '@/features/global/components/media/camera/camera-dialog'
import { ImageEditorDialog } from '@/features/global/components/media/editor/image-editor-dialog'
import { MediaGrid } from '@/features/global/components/media/gallery/media-grid'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
import { useMediaManager } from '@/features/global/hooks/media/use-media-manager'
import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import type { CropCoords } from '@/features/global/types/media.types'
import { canEditMediaItem } from '@/features/global/utils/media/can-edit-media-item'
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'
import { PRODUCT_IMAGE_CONFIG, PRODUCT_MAX_IMAGES } from '@/features/products/constants'
import { useCreateProductContext } from '@/features/products/hooks'
import type { MediaStepProps } from '@/features/products/types/components'

/**
 * MediaStep - Step 2 of product creation/editing
 *
 * Manages product images via useMediaManager (upload, camera, editor).
 * Syncs manager.items → form context via setValues on every change.
 * Uses entityId as the Supabase Storage prefix (storeId for create, productId for edit).
 *
 * Re-crop: for uploaded images, a Crop icon button opens ImageEditorDialog in
 * non-destructive mode. The confirmed CropCoords are stored on the MediaItem
 * (via cropCoords field) and carried through to the action mapper at submit time.
 * No immediate save — coordinates are persisted when the product form is submitted.
 */
export function MediaStep({ entityId, deferDeletion = false }: MediaStepProps) {
  const t = useTranslations("products.create.steps.media");
  const { setValues, setStepValid, values } = useCreateProductContext()

  // Media step is optional — always valid
  useStepValidation(true, 2, setStepValid)

  // Restore already-uploaded images when remounting (e.g. after step navigation or dialog reopen).
  // Only 'uploaded' items are restored — blob: URLs for local/uploading/error items are
  // invalidated when the component unmounts and cannot be recovered.
  const restoredItems = values.media.images.filter((i) => i.status === 'uploaded')

  const manager = useMediaManager({
    mediaConfig: PRODUCT_IMAGE_CONFIG,
    entityId: entityId,
    maxItems: PRODUCT_MAX_IMAGES,
    enableCamera: true,
    enableEditor: true,
    initialItems: restoredItems,
    // Editing a saved product: the files it points to are deleted once the form is saved
    deferDeletion,
  })

  // Sync manager.items → form context whenever items change
  useEffect(() => {
    setValues({ media: { images: manager.items } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager.items])

  const hasItems = manager.items.length > 0
  const isAtLimit = manager.items.length >= PRODUCT_MAX_IMAGES

  // ── Edit state for images that are already uploaded ──────────────────────────
  // Tracks which item (by id) has the frame / background dialog open.
  const [cropTargetId, setCropTargetId] = useState<string | null>(null)

  const cropTargetItem = cropTargetId
    ? manager.items.find((i) => i.id === cropTargetId) ?? null
    : null

  const handleCropDialogOpenChange = useCallback((open: boolean) => {
    if (!open) setCropTargetId(null)
  }, [])

  // The background can only be removed from files of our storage (others cannot be downloaded)
  const handleBackgroundRemoved = (file: File) => {
    if (cropTargetId) manager.replaceItem(cropTargetId, file)
    setCropTargetId(null)
  }

  const handleCropCoordsComplete = useCallback(
    (coords: CropCoords) => {
      if (!cropTargetId) return
      // Update the cropCoords on the matching item and push to form context.
      // The mapper (mapFormStateToActionInput / mapFormStateToUpdateInput) reads
      // item.cropCoords when building ImageInput[] for the server action.
      setValues({
        media: {
          images: manager.items.map((item) =>
            item.id === cropTargetId ? { ...item, cropCoords: coords } : item,
          ),
        },
      })
      setCropTargetId(null)
    },
    [cropTargetId, manager.items, setValues],
  )

  // ── Standard editor handlers ──────────────────────────────────────────────

  const handleCameraCapture = (file: File) => {
    manager.setCameraOpen(false)
    manager.addFiles([file])
  }

  const handleEditorComplete = (editedFile: File) => {
    manager.setEditorOpen(false)
    if (manager.editorTarget) manager.replaceItem(manager.editorTarget.id, editedFile)
    else manager.addFiles([editedFile])
  }

  // One edit button per image: an uploaded one opens frame + background removal, one that still
  // has its file opens the editor (crop + background removal)
  const handleEdit = (itemId: string) => {
    const item = manager.items.find((i) => i.id === itemId)
    if (item?.status === 'uploaded') setCropTargetId(itemId)
    else void manager.openEditor(itemId)
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {hasItems ? (
        <MediaGrid
          items={manager.items}
          onRemove={manager.removeItem}
          onEdit={handleEdit}
          canEdit={(item) => item.status === 'uploaded' || canEditMediaItem(item)}
          onReorder={manager.reorder}
          onSetPrimary={manager.setPrimary}
          columns={3}
          onFilesSelected={!isAtLimit ? manager.addFiles : undefined}
          onCameraOpen={!isAtLimit ? manager.openCamera : undefined}
          accept={PRODUCT_IMAGE_CONFIG.accept}
          maxItems={PRODUCT_MAX_IMAGES}
          uploadProgress={manager.uploadProgress}
        />
      ) : (
        <MediaUploadZone
          onFilesSelected={manager.addFiles}
          onCameraOpen={manager.openCamera}
          accept={PRODUCT_IMAGE_CONFIG.accept}
          multiple
          maxItems={PRODUCT_MAX_IMAGES}
          currentCount={0}
          className="min-h-40"
        />
      )}

      <CameraDialog
        open={manager.cameraOpen}
        onOpenChange={manager.setCameraOpen}
        onCapture={handleCameraCapture}
        title={t("cameraTitle")}
        maxWidth={PRODUCT_IMAGE_CONFIG.maxWidth}
        maxHeight={PRODUCT_IMAGE_CONFIG.maxHeight}
        quality={PRODUCT_IMAGE_CONFIG.quality}
      />

      {/* Destructive crop + bg removal editor (local files, and uploaded ones downloaded first) */}
      {manager.editorTarget?.file && (
        <ImageEditorDialog
          open={manager.editorOpen}
          onOpenChange={manager.setEditorOpen}
          imageFile={manager.editorTarget.file}
          onEditComplete={handleEditorComplete}
          aspectRatio={PRODUCT_IMAGE_CONFIG.aspectRatio}
          enableCrop
          enableBackgroundRemoval
        />
      )}

      {/* Frame (coordinates only) + background removal (new file) for already-uploaded images */}
      {cropTargetItem && cropTargetItem.status === 'uploaded' && (
        <ImageEditorDialog
          open={!!cropTargetId}
          onOpenChange={handleCropDialogOpenChange}
          imageFile={null}
          onEditComplete={handleBackgroundRemoved}
          imageUrl={cropTargetItem.url}
          initialCropCoords={cropTargetItem.cropCoords}
          enableBackgroundRemoval={isOwnStorageUrl(cropTargetItem.url)}
          enableNonDestructiveCrop
          onCropCoordsComplete={handleCropCoordsComplete}
          aspectRatio={PRODUCT_IMAGE_CONFIG.aspectRatio}
        />
      )}
    </div>
  )
}
