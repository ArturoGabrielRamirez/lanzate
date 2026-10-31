'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useTransition } from 'react'
import { toast } from 'sonner'

import { useMediaManager } from '@/features/global/hooks/media/use-media-manager'
import { MEDIA_CONFIGS } from '@/features/global/types/media.types'
import { updateStoreMediaAction } from '@/features/stores/actions/update-store-media.action'
import type {
  UseStoreMediaSlotOptions,
  UseStoreMediaSlotReturn,
} from '@/features/stores/types/store-media-slot.types'
import { deleteReplacedStoreImage } from '@/features/stores/utils/delete-replaced-store-image'

/**
 * useStoreMediaSlot — one image of an existing store (its logo or its cover) that can be replaced
 * by choosing a file or taking a photo.
 *
 * The slot owns what the header and the "edit images" button used to repeat: the media hook with a
 * single item, the hidden file input, the camera dialog props, and the step that follows an
 * upload: save the URL in the store, take the item out of the list (its file now belongs to the
 * store, so it is not deleted), refresh the page so it shows the new image, delete the image the
 * store had before and tell the caller with `onSaved`. If saving fails the person sees an error and the previous image stays.
 *
 * Hooks are always called, so a caller that only shows the UI to the owner can still use it.
 */
export function useStoreMediaSlot({
  storeId,
  mediaType,
  currentImageUrl,
  onSaved,
}: UseStoreMediaSlotOptions): UseStoreMediaSlotReturn {
  const tMedia = useTranslations('store.media')
  const router = useRouter()
  const [, startTransition] = useTransition()
  const inputRef = useRef<HTMLInputElement>(null)

  const isLogo = mediaType === 'logo'
  const config = isLogo ? MEDIA_CONFIGS['store-logo'] : MEDIA_CONFIGS['store-banner']

  const manager = useMediaManager({
    mediaConfig: config,
    entityId: storeId,
    maxItems: 1,
    enableCamera: true,
    initialItems: [],
  })

  // Once the new image is uploaded, the store is updated to point to it
  const uploaded = manager.items.find((item) => item.status === 'uploaded')
  useEffect(() => {
    if (!uploaded?.url) return

    startTransition(async () => {
      const result = await updateStoreMediaAction(
        storeId,
        isLogo ? { logoUrl: uploaded.url } : { coverImage: uploaded.url },
      )

      if (result.hasError) {
        toast.error(tMedia('updateError'))
        return
      }

      // The new file is the store's now: out of the list without deleting it, the page shows it
      // (the store it was rendered with still has the old URL, and that file is about to go), and
      // the old file is deleted
      manager.discardItem(uploaded.id)
      router.refresh()
      void deleteReplacedStoreImage(currentImageUrl, uploaded.url, isLogo ? 'store-logo' : 'store-banner')
      onSaved?.(uploaded.url)
    })
    // Runs once per uploaded file; the rest is read as it was when the upload finished
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploaded?.url])

  return {
    manager,
    config,
    fileInputProps: {
      ref: inputRef,
      type: 'file',
      accept: config.accept.join(','),
      className: 'sr-only',
      'aria-hidden': true,
      tabIndex: -1,
      onChange: (event) => {
        const files = Array.from(event.target.files ?? [])
        if (files.length > 0) manager.addFiles(files)
        // Reset the value so the same file can be chosen again
        event.target.value = ''
      },
    },
    openFilePicker: () => inputRef.current?.click(),
    cameraDialogProps: {
      open: manager.cameraOpen,
      onOpenChange: manager.setCameraOpen,
      onCapture: (file) => manager.addFiles([file]),
      maxWidth: config.maxWidth,
      maxHeight: config.maxHeight,
      quality: config.quality,
    },
  }
}
