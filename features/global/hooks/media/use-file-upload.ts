'use client'

import { useState, useCallback, useRef } from 'react'

import { uploadMediaAction } from '@/features/global/actions/media/upload-media.action'
import type { UploadMediaInput, UseFileUploadReturn } from '@/features/global/types/media.types'

/**
 * useFileUpload — primitive hook for uploading a single file to Supabase Storage.
 *
 * Used internally by useMediaManager to upload individual MediaItems.
 *
 * Progress strategy (simulated):
 * 1. 10% immediately when upload starts (shows feedback right away)
 * 2. Stays at 50% during the server action (no real progress available)
 * 3. 100% when the action resolves
 *
 * cancel() sets a cancelled flag — if the action resolves after cancellation,
 * the result is silently ignored.
 */
export function useFileUpload(): UseFileUploadReturn {
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const cancelledRef = useRef(false)

  const upload = useCallback(async (input: UploadMediaInput): Promise<string | null> => {
    cancelledRef.current = false
    setIsUploading(true)
    setProgress(10)

    try {
      const formData = new FormData()
      formData.append('file', input.file)
      formData.append('uploadType', input.uploadType)
      formData.append('entityId', input.entityId)

      setProgress(50)
      const result = await uploadMediaAction(formData)

      if (cancelledRef.current) return null

      if (result.hasError || !result.payload) {
        console.error('useFileUpload: upload failed', result.message)
        setProgress(0)
        return null
      }

      setProgress(100)
      return result.payload.url
    } catch (err) {
      console.error('useFileUpload: upload error', err)
      setProgress(0)
      return null
    } finally {
      if (!cancelledRef.current) {
        setIsUploading(false)
      }
    }
  }, [])

  const cancel = useCallback(() => {
    cancelledRef.current = true
    setIsUploading(false)
    setProgress(0)
  }, [])

  return {
    isUploading,
    progress,
    upload,
    cancel,
  }
}
