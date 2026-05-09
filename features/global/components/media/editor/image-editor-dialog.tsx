'use client'

import { Crop } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, useCallback } from 'react'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog'
import { BackgroundRemoverView } from '@/features/global/components/media/editor/background-remover-view'
import { CropView } from '@/features/global/components/media/editor/crop-view'
import type { ImageEditorDialogProps } from '@/features/global/types/media.types'
import { cn } from '@/features/shadcn/utils/cn'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/shadcn/components/ui/tabs'

/**
 * ImageEditorDialog — combined crop + background removal editor in a responsive dialog.
 *
 * On mobile: slides up as a bottom drawer (responsive="drawer-mobile").
 * On desktop: centered modal.
 *
 * Tabs:
 * - "Recortar" (always shown when enableCrop is true)
 * - "Quitar Fondo" (only shown when enableBackgroundRemoval is true)
 *
 * Flow:
 * 1. User starts on the Crop tab (default active).
 * 2. When crop is confirmed, the cropped file becomes the "active file" and
 *    the dialog auto-advances to the BG removal tab (if enabled).
 *    If BG removal is not enabled, onEditComplete is called directly.
 * 3. BG removal always operates on the active file (cropped or original).
 * 4. When BG removal is confirmed, onEditComplete is called.
 *
 * If only one tab is enabled, that tab is shown without a tab bar.
 *
 * @example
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
}: ImageEditorDialogProps) {
  const t = useTranslations('media.imageEditor')
  const showBothTabs = enableCrop && enableBackgroundRemoval

  const [activeTab, setActiveTab] = useState<'crop' | 'bg-removal'>('crop')
  // The file that flows from crop into BG removal (starts as the original)
  const [activeFile, setActiveFile] = useState<File | null>(null)

  // Reset state when dialog opens/closes
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setActiveTab('crop')
        setActiveFile(null)
      }
      onOpenChange(nextOpen)
    },
    [onOpenChange]
  )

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

  const fileForBg = activeFile ?? imageFile
  const fileForCrop = imageFile

  const title = showBothTabs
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
              {showBothTabs ? (
                <Tabs
                  className="flex-1 min-h-0 flex flex-col"
                  value={activeTab}
                  onValueChange={(v) => setActiveTab(v as 'crop' | 'bg-removal')}
                >
                  <TabsList className="grid w-full grid-cols-2 mb-4 shrink-0">
                    <TabsTrigger value="crop">{t('tabCrop')}</TabsTrigger>
                    <TabsTrigger value="bg-removal" disabled={!enableBackgroundRemoval}>
                      {t('tabBgRemoval')}
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="crop" className="flex-1 min-h-0 flex flex-col">
                    {fileForCrop && (
                      <CropView
                        file={fileForCrop}
                        aspectRatio={aspectRatio}
                        onComplete={handleCropComplete}
                        onCancel={handleCancel}
                      />
                    )}
                  </TabsContent>

                  <TabsContent value="bg-removal" className="flex-1 min-h-0 flex flex-col">
                    {fileForBg && (
                      <BackgroundRemoverView
                        file={fileForBg}
                        onComplete={handleBgComplete}
                        onCancel={handleCancel}
                      />
                    )}
                  </TabsContent>
                </Tabs>
              ) : enableCrop && fileForCrop ? (
                <CropView
                  file={fileForCrop}
                  aspectRatio={aspectRatio}
                  onComplete={handleCropComplete}
                  onCancel={handleCancel}
                />
              ) : enableBackgroundRemoval && fileForBg ? (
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
