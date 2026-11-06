'use client'

import { useCallback, useEffect, useRef } from 'react'

import type {
  UseDiscardUnsavedMediaOnCloseOptions,
  UseDiscardUnsavedMediaOnCloseReturn,
} from '@/features/global/types/unsaved-media.types'
import { deleteMediaFiles } from '@/features/global/utils/media/delete-media-files'

/**
 * useDiscardUnsavedMediaOnClose — deletes what a creation form uploaded if it is closed without
 * creating anything.
 *
 * Images are uploaded as soon as they are chosen, long before the product or the store exists, so
 * closing the dialog (X, Escape, cancel) used to leave them in the storage with nothing pointing to
 * them. When the dialog goes from open to closed the files from `getUnsavedFiles` are deleted and
 * `onDiscarded` lets the form drop its items (the draft is kept when the dialog opens again, and
 * its images would point to files that are gone). Call `markSaved` when the form succeeded, before
 * closing: then nothing is deleted.
 *
 * Going back inside the form (to the method selection, say) does not close the dialog, so it does
 * not discard anything.
 */
export function useDiscardUnsavedMediaOnClose({
  isOpen,
  getUnsavedFiles,
  onDiscarded,
}: UseDiscardUnsavedMediaOnCloseOptions): UseDiscardUnsavedMediaOnCloseReturn {
  const wasOpenRef = useRef(false)
  const savedRef = useRef(false)
  const getUnsavedFilesRef = useRef(getUnsavedFiles)
  const onDiscardedRef = useRef(onDiscarded)

  // The close handler reads the latest values of the form, not the ones of the render that set it up
  useEffect(() => {
    getUnsavedFilesRef.current = getUnsavedFiles
    onDiscardedRef.current = onDiscarded
  })

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true
      savedRef.current = false
      return
    }

    if (!wasOpenRef.current) return
    wasOpenRef.current = false
    if (savedRef.current) return

    const files = getUnsavedFilesRef.current()
    if (files.length === 0) return

    void deleteMediaFiles(files)
    onDiscardedRef.current?.()
  }, [isOpen])

  const markSaved = useCallback(() => {
    savedRef.current = true
  }, [])

  return { markSaved }
}
