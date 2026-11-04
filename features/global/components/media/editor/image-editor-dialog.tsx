'use client'

import { Crop } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, useCallback, useEffect } from 'react'
import { toast } from 'sonner'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { BackgroundRemoverView } from '@/features/global/components/media/editor/background-remover-view'
import { CropView } from '@/features/global/components/media/editor/crop-view'
import { NonDestructiveCropView } from '@/features/global/components/media/editor/non-destructive-crop-view'
import { Spinner } from '@/features/global/components/spinner/spinner'
import type { CropCoords, ImageEditorDialogProps } from '@/features/global/types/media.types'
import { fetchAsFile } from '@/features/global/utils/media/fetch-as-file'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/shadcn/components/ui/tabs'
import { cn } from '@/features/shadcn/utils/cn'

/**
 * ImageEditorDialog — combined crop + background removal editor in a responsive dialog.
 *
 * On mobile: slides up as a bottom drawer (responsive="drawer-mobile").
 * On desktop: centered modal.
 *
 * Modes:
 * - "crop-coords" (non-destructive): activated when `imageUrl` is provided and
 *   `enableNonDestructiveCrop` is true (or defaults to true when `imageUrl` is set).
 *   Renders `NonDestructiveCropView` and calls `onCropCoordsComplete(coords)` on confirm.
 *   The original URL is never modified; only coordinates are emitted.
 *
 * - "frame + background" (an image that is already uploaded): when `imageUrl` comes with
 *   `enableBackgroundRemoval`, two tabs are shown. "Encuadre" is the non-destructive crop above
 *   (coordinates only, the file is untouched); "Quitar fondo" downloads the image (or uses
 *   `imageFile` when given) and, on confirm, calls `onEditComplete` with the new file so the
 *   caller replaces the old one.
 *
 * Tabs (destructive path — unaffected by non-destructive mode):
 * - "Recortar" (always shown when enableCrop is true)
 * - "Quitar Fondo" (only shown when enableBackgroundRemoval is true)
 *
 * Both `onEditComplete` (destructive path) and `onCropCoordsComplete` (non-destructive path)
 * coexist; callers choose which path to use.
 *
 * Flow (destructive path):
 * 1. User starts on the Crop tab (default active).
 * 2. When crop is confirmed, the cropped file becomes the "active file" and
 *    the dialog auto-advances to the BG removal tab (if enabled).
 *    If BG removal is not enabled, onEditComplete is called directly.
 * 3. BG removal always operates on the active file (cropped or original).
 * 4. When BG removal is confirmed, onEditComplete is called.
 *
 * If only one tab is enabled, that tab is shown without a tab bar.
 *
 * @example — non-destructive re-crop of an existing image
 * <ImageEditorDialog
 *   open={open}
 *   onOpenChange={setOpen}
 *   imageFile={null}
 *   onEditComplete={() => {}}
 *   imageUrl={store.logoUrl}
 *   onCropCoordsComplete={(coords) => saveCrop(coords)}
 * />
 *
 * @example — destructive crop + bg removal
 * <ImageEditorDialog
 *   open={open}
 *   onOpenChange={setOpen}
 *   imageFile={file}
 *   onEditComplete={(editedFile) => handleFileReady(editedFile)}
 *   enableCrop
 *   enableBackgroundRemoval
 * />
 */
export function ImageEditorDialog({
  open,
  onOpenChange,
  imageFile,
  onEditComplete,
  aspectRatio,
  enableCrop = true,
  enableBackgroundRemoval = false,
  imageUrl,
  enableNonDestructiveCrop,
  initialCropCoords,
  onCropCoordsComplete,
}: ImageEditorDialogProps) {
  const t = useTranslations('media.imageEditor')
  const tField = useTranslations('media.mediaField')

  // Non-destructive mode is active when imageUrl is provided and not explicitly disabled.
  const isNonDestructiveMode = Boolean(imageUrl) && (enableNonDestructiveCrop !== false)

  // An image that is already uploaded: frame it (coordinates) or remove its background (new file)
  const isFrameAndBgMode = isNonDestructiveMode && enableBackgroundRemoval

  const showBothTabs = isFrameAndBgMode || (!isNonDestructiveMode && enableCrop && enableBackgroundRemoval)

  const [activeTab, setActiveTab] = useState<'crop' | 'bg-removal'>('crop')
  // The file that flows from crop into BG removal (starts as the original)
  const [activeFile, setActiveFile] = useState<File | null>(null)
  // The image downloaded from imageUrl, for the background removal of an uploaded image
  const [downloadedFile, setDownloadedFile] = useState<File | null>(null)

  // Reset state when dialog opens/closes
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setActiveTab('crop')
        setActiveFile(null)
        setDownloadedFile(null)
      }
      onOpenChange(nextOpen)
    },
    [onOpenChange]
  )

  // ── Non-destructive path ───────────────────────────────────────────────────

  const handleCropCoordsComplete = useCallback(
    (coords: CropCoords) => {
      onCropCoordsComplete?.(coords)
      handleOpenChange(false)
    },
    [onCropCoordsComplete, handleOpenChange]
  )

  // ── Destructive path ───────────────────────────────────────────────────────

  const handleCropComplete = useCallback(
    (croppedFile: File) => {
      if (enableBackgroundRemoval) {
        setActiveFile(croppedFile)
        setActiveTab('bg-removal')
      } else {
        onEditComplete(croppedFile)
        handleOpenChange(false)
      }
    },
    [enableBackgroundRemoval, onEditComplete, handleOpenChange]
  )

  const handleBgComplete = useCallback(
    (processedFile: File) => {
      onEditComplete(processedFile)
      handleOpenChange(false)
    },
    [onEditComplete, handleOpenChange]
  )

  const handleCancel = useCallback(() => {
    handleOpenChange(false)
  }, [handleOpenChange])

  const fileForBg = activeFile ?? imageFile ?? downloadedFile
  const fileForCrop = imageFile

  // The file to remove the background from is downloaded the first time its tab is opened
  useEffect(() => {
    if (!open || !isFrameAndBgMode || activeTab !== 'bg-removal' || fileForBg || !imageUrl) return

    let cancelled = false
    fetchAsFile(imageUrl)
      .then((file) => {
        if (!cancelled) setDownloadedFile(file)
      })
      .catch((err) => {
        console.error('ImageEditorDialog: could not download the image', err)
        if (cancelled) return
        toast.error(tField('editLoadFailed'))
        setActiveTab('crop')
      })

    return () => {
      cancelled = true
    }
  }, [open, isFrameAndBgMode, activeTab, fileForBg, imageUrl, tField])

  const title = (isNonDestructiveMode && !isFrameAndBgMode)
    ? t('titleCrop')
    : showBothTabs
      ? t('titleEdit')
      : enableCrop
        ? t('titleCrop')
        : t('titleBgRemoval')

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} responsive="drawer-mobile">
      {/*
        When both tabs are shown: fixed height so Recortar and Quitar fondo
        occupy the same space regardless of content size.
        Single-tab mode keeps auto-height so the dialog sizes to content.
      */}
      <DialogContent
        size="lg"
        className={cn(
          "p-0 overflow-hidden",
          showBothTabs && "flex flex-col h-[90vh] md:h-[620px]"
        )}
      >
        <DialogHeader className={cn("px-6 pt-6 pb-0", showBothTabs && "shrink-0")}>
          <DialogTitle className="flex items-center gap-2">
            <Crop className="h-5 w-5" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <div className={cn("p-6", showBothTabs && "flex-1 min-h-0 flex flex-col")}>
          {open && (
            <>
              {/* ── Non-destructive crop mode ───────────────────────────── */}
              {isNonDestructiveMode && !isFrameAndBgMode && imageUrl ? (
                <NonDestructiveCropView
                  src={imageUrl}
                  aspectRatio={aspectRatio}
                  initialCoords={initialCropCoords ?? undefined}
                  onComplete={handleCropCoordsComplete}
                  onCancel={handleCancel}
                />
              ) : showBothTabs ? (
                /* ── Destructive: both tabs ─────────────────────────────── */
                <Tabs
                  className="flex-1 min-h-0 flex flex-col"
                  value={activeTab}
                  onValueChange={(v) => setActiveTab(v as 'crop' | 'bg-removal')}
                >
                  <TabsList className="grid w-full grid-cols-2 mb-4 shrink-0">
                    <TabsTrigger value="crop">{isFrameAndBgMode ? t('tabFrame') : t('tabCrop')}</TabsTrigger>
                    <TabsTrigger value="bg-removal" disabled={!enableBackgroundRemoval}>
                      {t('tabBgRemoval')}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="crop" className="flex-1 min-h-0 flex flex-col">
                    {isFrameAndBgMode && imageUrl ? (
                      <NonDestructiveCropView
                        src={imageUrl}
                        aspectRatio={aspectRatio}
                        initialCoords={initialCropCoords ?? undefined}
                        onComplete={handleCropCoordsComplete}
                        onCancel={handleCancel}
                      />
                    ) : (
                      fileForCrop && (
                        <CropView
                          file={fileForCrop}
                          aspectRatio={aspectRatio}
                          onComplete={handleCropComplete}
                          onCancel={handleCancel}
                        />
                      )
                    )}
                  </TabsContent>

                  <TabsContent value="bg-removal" className="flex-1 min-h-0 flex flex-col">
                    {fileForBg ? (
                      <BackgroundRemoverView
                        file={fileForBg}
                        onComplete={handleBgComplete}
                        onCancel={handleCancel}
                      />
                    ) : (
                      isFrameAndBgMode && (
                        <div className="flex flex-1 items-center justify-center">
                          <Spinner size="lg" className="text-primary" />
                        </div>
                      )
                    )}
                  </TabsContent>
                </Tabs>
              ) : enableCrop && fileForCrop ? (
                /* ── Destructive: crop only ─────────────────────────────── */
                <CropView
                  file={fileForCrop}
                  aspectRatio={aspectRatio}
                  onComplete={handleCropComplete}
                  onCancel={handleCancel}
                />
              ) : enableBackgroundRemoval && fileForBg ? (
                /* ── Destructive: bg removal only ───────────────────────── */
                <BackgroundRemoverView
                  file={fileForBg}
                  onComplete={handleBgComplete}
                  onCancel={handleCancel}
                />
              ) : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
