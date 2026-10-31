'use client'

import { useTranslations } from 'next-intl'
import { useState, useCallback } from 'react'

import { BG_REMOVAL_COMPLETION_DELAY_MS } from '@/features/global/constants/media.constants'
import type { BackgroundRemovalStage } from '@/features/global/types/background-removal-progress.types'
import type { UseBackgroundRemoverReturn } from '@/features/global/types/media.types'
import {
  advanceBackgroundRemovalProgress,
  INITIAL_BACKGROUND_REMOVAL_PROGRESS,
} from '@/features/global/utils/media/background-removal-progress'

/**
 * useBackgroundRemover — AI-powered background removal hook.
 *
 * Uses @imgly/background-removal with a dynamic import so the heavy WASM
 * model is not included in the initial bundle.
 *
 * Progress is the real one: the library reports `progress(key, current, total)` while it
 * downloads its model (first time only) and while it processes, and
 * advanceBackgroundRemovalProgress turns those reports into one percentage and a stage
 * ("downloading" or "processing"). 100% is shown for 300ms before transitioning to the editor.
 *
 * @example
 * const { isProcessing, progress, previewUrl, removeBackground, cleanup } = useBackgroundRemover()
 * await removeBackground(file)
 */
export function useBackgroundRemover(): UseBackgroundRemoverReturn {
  const t = useTranslations('media.backgroundRemover')
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [stage, setStage] = useState<BackgroundRemovalStage>('idle')
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null)

  const removeBackground = useCallback(async (imageFile: File) => {
    setIsProcessing(true)
    setError(null)
    setProgress(0)
    setStage('idle')

    let progressState = INITIAL_BACKGROUND_REMOVAL_PROGRESS

    try {
      // The library is loaded on demand: its WASM runtime is not part of the initial bundle
      const { removeBackground: removeBackgroundFn } = await import('@imgly/background-removal')

      const blob = await removeBackgroundFn(imageFile, {
        progress: (key, current, total) => {
          progressState = advanceBackgroundRemovalProgress(progressState, key, current, total)
          setProgress(progressState.percent)
          setStage(progressState.stage)
        },
      })

      // Show 100% briefly, then expose the result
      setProgress(100)
      await new Promise((resolve) => setTimeout(resolve, BG_REMOVAL_COMPLETION_DELAY_MS))

      const url = URL.createObjectURL(blob)
      setPreviewUrl(url)
      setProcessedBlob(blob)
    } catch (err) {
      console.error('useBackgroundRemover: error removing background', err)

      setError(t('processingError'))
    } finally {
      setIsProcessing(false)
    }
  }, [t])

  const cleanup = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)

    setPreviewUrl(null)
    setProcessedBlob(null)
    setProgress(0)
    setStage('idle')
    setError(null)
  }, [previewUrl])

  return {
    isProcessing,
    progress,
    stage,
    error,
    previewUrl,
    processedBlob,
    removeBackground,
    cleanup,
  }
}
