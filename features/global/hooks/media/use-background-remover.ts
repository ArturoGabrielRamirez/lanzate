'use client'

import { useTranslations } from 'next-intl'
import { useState, useCallback, useEffect, useRef } from 'react'

import {
  BG_REMOVAL_COMPLETION_DELAY_MS,
  BG_REMOVAL_CREEP_CEILING,
  BG_REMOVAL_CREEP_HALF_LIFE_MS,
  BG_REMOVAL_CREEP_TICK_MS,
} from '@/features/global/constants/media.constants'
import type {
  BackgroundRemovalProgressState,
  BackgroundRemovalStage,
} from '@/features/global/types/background-removal-progress.types'
import type {
  BackgroundRemovalWorkerMessage,
  BackgroundRemovalWorkerRequest,
} from '@/features/global/types/background-removal-worker.types'
import type { UseBackgroundRemoverReturn } from '@/features/global/types/media.types'
import { getCreepingPercent } from '@/features/global/utils/media/background-removal-creep'
import {
  advanceBackgroundRemovalProgress,
  INITIAL_BACKGROUND_REMOVAL_PROGRESS,
} from '@/features/global/utils/media/background-removal-progress'

/** Removes the background in a Web Worker, so the page (spinner, bar) keeps running meanwhile. */
function removeBackgroundInWorker(
  file: File,
  onProgress: (key: string, current: number, total: number) => void,
  workerRef: { current: Worker | null },
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('../../workers/background-removal.worker.ts', import.meta.url),
      { type: 'module' },
    )
    workerRef.current = worker

    worker.onmessage = (event: MessageEvent<BackgroundRemovalWorkerMessage>) => {
      const message = event.data
      if (message.type === 'progress') onProgress(message.key, message.current, message.total)
      else if (message.type === 'done') resolve(message.blob)
      else reject(new Error(message.message))
    }
    worker.onerror = (event) => reject(new Error(event.message || 'Background removal worker failed'))

    const request: BackgroundRemovalWorkerRequest = { file }
    worker.postMessage(request)
  })
}

/** Same removal in the page itself: the fallback when the worker cannot run. */
async function removeBackgroundInPage(
  file: File,
  onProgress: (key: string, current: number, total: number) => void,
): Promise<Blob> {
  // The library is loaded on demand: its WASM runtime is not part of the initial bundle
  const { removeBackground } = await import('@imgly/background-removal')
  return removeBackground(file, { progress: onProgress })
}

/**
 * useBackgroundRemover — AI-powered background removal hook.
 *
 * Uses @imgly/background-removal with a dynamic import so the heavy WASM
 * model is not included in the initial bundle.
 *
 * Progress is the real one: the library reports `progress(key, current, total)` while it
 * downloads its model (first time only) and while it processes, and
 * advanceBackgroundRemovalProgress turns those reports into one percentage and a stage
 * ("downloading" or "processing"). The inference reports nothing for several seconds, so in that
 * stretch the bar creeps forward on its own (getCreepingPercent) instead of looking stuck.
 * The work runs in a Web Worker so the page stays responsive; if the worker cannot start, it runs in
 * the page. 100% is shown for 300ms before transitioning to the editor.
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

  const workerRef = useRef<Worker | null>(null)
  const progressRef = useRef<BackgroundRemovalProgressState>(INITIAL_BACKGROUND_REMOVAL_PROGRESS)
  const lastReportAtRef = useRef(0)

  // Stops the worker if the view goes away in the middle of a run
  useEffect(() => () => workerRef.current?.terminate(), [])

  // While the library reports nothing, keep the bar moving
  useEffect(() => {
    if (!isProcessing || stage !== 'processing') return

    const timer = setInterval(() => {
      const reported = progressRef.current
      const ceiling = Object.keys(reported.downloads).length > 0
        ? BG_REMOVAL_CREEP_CEILING.downloaded
        : BG_REMOVAL_CREEP_CEILING.cached
      const creeping = getCreepingPercent(
        reported.percent,
        ceiling,
        Date.now() - lastReportAtRef.current,
        BG_REMOVAL_CREEP_HALF_LIFE_MS,
      )
      setProgress((current) => Math.max(current, Math.round(creeping)))
    }, BG_REMOVAL_CREEP_TICK_MS)

    return () => clearInterval(timer)
  }, [isProcessing, stage])

  const removeBackground = useCallback(async (imageFile: File) => {
    setIsProcessing(true)
    setError(null)
    setProgress(0)
    setStage('idle')

    progressRef.current = INITIAL_BACKGROUND_REMOVAL_PROGRESS
    lastReportAtRef.current = Date.now()

    const onProgress = (key: string, current: number, total: number) => {
      progressRef.current = advanceBackgroundRemovalProgress(progressRef.current, key, current, total)
      lastReportAtRef.current = Date.now()
      setProgress((shown) => Math.max(shown, progressRef.current.percent))
      setStage(progressRef.current.stage)
    }

    try {
      let blob: Blob
      try {
        blob = await removeBackgroundInWorker(imageFile, onProgress, workerRef)
      } catch (workerError) {
        console.warn('useBackgroundRemover: the worker failed, running in the page', workerError)
        workerRef.current?.terminate()
        blob = await removeBackgroundInPage(imageFile, onProgress)
      } finally {
        workerRef.current?.terminate()
        workerRef.current = null
      }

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
