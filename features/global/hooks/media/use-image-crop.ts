'use client'

import { useState, useCallback } from 'react'

import type { UseImageCropReturn } from '@/features/global/types/media.types'

/**
 * useImageCrop — facade hook that manages crop dialog state.
 *
 * Holds the file to be cropped and whether the crop dialog is open.
 * The onCropComplete callback is called when the user confirms the crop,
 * and the caller is responsible for handling the resulting file.
 *
 * @param onCropComplete - Called with the cropped File when crop is confirmed
 */
export function useImageCrop(
  onCropComplete?: (file: File) => void
): UseImageCropReturn & { handleCropComplete: (file: File) => void } {
  const [file, setFile] = useState<File | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  const startCropping = useCallback((fileToCrop: File) => {
    setFile(fileToCrop)
    setIsOpen(true)
  }, [])

  const cancelCropping = useCallback(() => {
    setFile(null)
    setIsOpen(false)
  }, [])

  const handleCropComplete = useCallback(
    (croppedFile: File) => {
      setFile(null)
      setIsOpen(false)
      onCropComplete?.(croppedFile)
    },
    [onCropComplete]
  )

  return {
    file,
    isOpen,
    startCropping,
    cancelCropping,
    handleCropComplete,
  }
}
