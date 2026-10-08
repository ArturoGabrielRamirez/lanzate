'use client'

import { useState, useCallback, useRef } from 'react'

import { uploadMediaAction } from '@/features/global/actions/media/upload-media.action'
import {
  UPLOAD_PROGRESS_COMPLETE,
  UPLOAD_PROGRESS_PROCESSING,
  UPLOAD_PROGRESS_START,
} from '@/features/global/constants/media.constants'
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
    setProgress(UPLOAD_PROGRESS_START)

    try {
      const formData = new FormData()
      formData.append('file', input.file)
      formData.append('uploadType', input.uploadType)
      formData.append('entityId', input.entityId)

      setProgress(UPLOAD_PROGRESS_PROCESSING)
      const result = await uploadMediaAction(formData)

      if (cancelledRef.current) return null

      if (result.hasError || !result.payload) {
        console.error('useFileUpload: upload failed', result.message)
        setProgress(0)
        return null
      }

      setProgress(UPLOAD_PROGRESS_COMPLETE)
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
