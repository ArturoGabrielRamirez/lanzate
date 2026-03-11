'use client'

import { useTranslations } from 'next-intl'
import { useState, useCallback, useRef } from 'react'

import {
  BG_REMOVAL_COMPLETION_DELAY_MS,
  BG_REMOVAL_PROGRESS_INCREMENT,
  BG_REMOVAL_PROGRESS_TARGET,
  BG_REMOVAL_PROGRESS_TICK_MS,
} from '@/features/global/constants/media.constants'
import type { UseBackgroundRemoverReturn } from '@/features/global/types/media.types'

/**
 * useBackgroundRemover — AI-powered background removal hook.
 *
 * Uses @imgly/background-removal with a dynamic import so the heavy WASM
 * model is not included in the initial bundle.
 *
 * Progress strategy:
 * 1. Simulated 0→90%: 100ms ticks that animate the progress bar during model load,
 *    giving users visual feedback even before the AI starts working.
 * 2. setTimeout(0) to yield the event loop and let React paint the 90% state.
 * 3. Real AI processing from 90% → done.
 * 4. 100% shown for 300ms before transitioning to editor.
 *
 * @example
 * const { isProcessing, progress, previewUrl, removeBackground, cleanup } = useBackgroundRemover()
 * await removeBackground(file)
 */
export function useBackgroundRemover(): UseBackgroundRemoverReturn {
  const t = useTranslations('media.backgroundRemover')
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null)

  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const removeBackground = useCallback(async (imageFile: File) => {
    setIsProcessing(true)
    setError(null)
    setProgress(0)

    if (progressTimerRef.current) {
      clearTimeout(progressTimerRef.current)
      progressTimerRef.current = null
    }

    try {
      // Phase 1: Animated 0→90% to give visual feedback during model loading
      await new Promise<void>((resolve) => {
        let currentProgress = 0

        const animateProgress = () => {
          if (currentProgress >= BG_REMOVAL_PROGRESS_TARGET) {
            setProgress(BG_REMOVAL_PROGRESS_TARGET)
            if (progressTimerRef.current) {
              clearTimeout(progressTimerRef.current)
              progressTimerRef.current = null
            }
            resolve()
            return
          }

          currentProgress += BG_REMOVAL_PROGRESS_INCREMENT
          setProgress(currentProgress)
          progressTimerRef.current = setTimeout(animateProgress, BG_REMOVAL_PROGRESS_TICK_MS)
        }

        animateProgress()
      })

      // Phase 2: Yield event loop so React paints the 90% state + spinner
      await new Promise((resolve) => setTimeout(resolve, 0))

      // Phase 3: Run the AI model (may briefly block the thread)
      const { removeBackground: removeBackgroundFn } = await import('@imgly/background-removal')
      const blob = await removeBackgroundFn(imageFile)

      // Phase 4: Show 100% briefly, then expose result
      setProgress(100)
      await new Promise((resolve) => setTimeout(resolve, BG_REMOVAL_COMPLETION_DELAY_MS))

      const url = URL.createObjectURL(blob)
      setPreviewUrl(url)
      setProcessedBlob(blob)
    } catch (err) {
      console.error('useBackgroundRemover: error removing background', err)

      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current)
        progressTimerRef.current = null
      }

      const message =
        err instanceof Error
          ? err.message
          : t('processingError')
      setError(message)
    } finally {
      setIsProcessing(false)
    }
  }, [t])

  const cleanup = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)

    if (progressTimerRef.current) {
      clearTimeout(progressTimerRef.current)
      progressTimerRef.current = null
    }

    setPreviewUrl(null)
    setProcessedBlob(null)
    setProgress(0)
    setError(null)
  }, [previewUrl])

  return {
    isProcessing,
    progress,
    error,
    previewUrl,
    processedBlob,
    removeBackground,
    cleanup,
  }
}
