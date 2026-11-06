'use client'

import { CameraDialog } from '@/features/global/components/media/camera/camera-dialog'
import { ImageEditorDialog } from '@/features/global/components/media/editor/image-editor-dialog'
import type { MediaManagerDialogsProps } from '@/features/global/types/media.types'

/**
 * MediaManagerDialogs — the camera and the image editor of a `useMediaManager`.
 *
 * Every place that lets people pick images (product images, the store creation form, `MediaField`)
 * drew these two dialogs and wrote the same handlers: a photo is added to the list, and an edited
 * file REPLACES the item that was edited (keeping its position and role) instead of being added at
 * the end. Put this component next to the grid and open the dialogs with `manager.openCamera()`
 * and `manager.openEditor(itemId)`.
 */
export function MediaManagerDialogs({
  manager,
  mediaConfig,
  enableCamera = false,
  cameraTitle,
  enableEditor = true,
  enableBackgroundRemoval = true,
}: MediaManagerDialogsProps) {
  const handleCapture = (file: File) => {
    manager.setCameraOpen(false)
    void manager.addFiles([file])
  }

  const handleEditComplete = (editedFile: File) => {
    manager.setEditorOpen(false)
    if (manager.editorTarget) manager.replaceItem(manager.editorTarget.id, editedFile)
    else void manager.addFiles([editedFile])
  }

  return (
    <>
      {enableCamera && (
        <CameraDialog
          open={manager.cameraOpen}
          onOpenChange={manager.setCameraOpen}
          onCapture={handleCapture}
          title={cameraTitle}
          maxWidth={mediaConfig.maxWidth}
          maxHeight={mediaConfig.maxHeight}
          quality={mediaConfig.quality}
        />
      )}

      {enableEditor && manager.editorTarget?.file && (
        <ImageEditorDialog
          open={manager.editorOpen}
          onOpenChange={manager.setEditorOpen}
          imageFile={manager.editorTarget.file}
          onEditComplete={handleEditComplete}
          aspectRatio={mediaConfig.aspectRatio}
          enableCrop
          enableBackgroundRemoval={enableBackgroundRemoval}
        />
      )}
    </>
  )
}
