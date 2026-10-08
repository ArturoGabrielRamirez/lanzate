'use client'

import { useState, useCallback, useRef, useEffect } from 'react'

import { deleteMediaAction } from '@/features/global/actions/media/delete-media.action'
import { uploadMediaAction } from '@/features/global/actions/media/upload-media.action'
import {
  UPLOAD_PROGRESS_PROCESSING,
  UPLOAD_PROGRESS_START,
} from '@/features/global/constants/media.constants'
import type {
  MediaItem,
  MediaManagerConfig,
  UseMediaManagerReturn,
} from '@/features/global/types/media.types'
import { validateFile } from '@/features/global/utils/media/media-validators'

function nanoidClient(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

/**
 * useMediaManager — composition hook that manages a list of MediaItems.
 *
 * Handles: adding files, uploading to Supabase, deleting, reordering,
 * setting primary image, and dialog state for camera/editor.
 *
 * Files are auto-uploaded individually as soon as they are added
 * (if entityId is defined in config.mediaConfig).
 *
 * The caller is responsible for syncing manager.items to a form field value.
 *
 * @example
 * const manager = useMediaManager({
 *   mediaConfig: MEDIA_CONFIGS['product-image'],
 *   entityId: storeId,
 *   maxItems: 8,
 *   enableCamera: true,
 *   enableEditor: true,
 * })
 */
export function useMediaManager(config: MediaManagerConfig): UseMediaManagerReturn {
  const [items, setItems] = useState<MediaItem[]>(config.initialItems ?? [])
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({})
  const [cameraOpen, setCameraOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorTarget, setEditorTarget] = useState<MediaItem | null>(null)

  // Track objectURLs for cleanup
  const objectUrlsRef = useRef<Set<string>>(new Set())

  // Derived state
  const isUploading = items.some((i) => i.status === 'uploading')

  // ─── Cleanup objectURLs on unmount ──────────────────────────────────────────
  useEffect(() => {
    const urlsRef = objectUrlsRef.current
    return () => {
      urlsRef.forEach((url) => URL.revokeObjectURL(url))
      urlsRef.clear()
    }
  }, [])

  // ─── Internal: upload a single item by id ───────────────────────────────────
  const uploadItemById = useCallback(
    async (itemId: string, currentItems: MediaItem[]) => {
      const item = currentItems.find((i) => i.id === itemId)
      if (!item?.file || item.status !== 'local') return

      const { uploadType } = config.mediaConfig
      const { entityId } = config

      // Set status to uploading
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, status: 'uploading' } : i))
      )
      setUploadProgress((prev) => ({ ...prev, [itemId]: UPLOAD_PROGRESS_START }))

      console.log('[useMediaManager] Starting upload:', { itemId, uploadType, entityId, fileName: item.file.name, fileSize: item.file.size })
      const formData = new FormData()
      formData.append('file', item.file)
      formData.append('uploadType', uploadType)
      formData.append('entityId', entityId)

      setUploadProgress((prev) => ({ ...prev, [itemId]: UPLOAD_PROGRESS_PROCESSING }))

      try {
        const result = await uploadMediaAction(formData)
        console.log('[useMediaManager] uploadMediaAction result:', result)

        if (result.hasError || !result.payload) {
          console.error('[useMediaManager] Upload failed:', { message: result.message })
          setItems((prev) =>
            prev.map((i) =>
              i.id === itemId
                ? {
                    ...i,
                    status: 'error',
                    errorMessage: result.message || 'global.errors.unexpected',
                    errorMessageValues: result.messageValues,
                  }
                : i
            )
          )
          setUploadProgress((prev) => {
            const next = { ...prev }
            delete next[itemId]
            return next
          })
          return
        }

        // Revoke old objectURL and update with public URL
        if (item.url.startsWith('blob:')) {
          URL.revokeObjectURL(item.url)
          objectUrlsRef.current.delete(item.url)
        }

        setItems((prev) =>
          prev.map((i) =>
            i.id === itemId
              ? { ...i, url: result.payload!.url, status: 'uploaded' }
              : i
          )
        )
        setUploadProgress((prev) => {
          const next = { ...prev }
          delete next[itemId]
          return next
        })
      } catch (err) {
        console.error('useMediaManager: upload error', err)
        setItems((prev) =>
          prev.map((i) =>
            i.id === itemId
              ? { ...i, status: 'error', errorMessage: 'global.errors.unexpected' }
              : i
          )
        )
        setUploadProgress((prev) => {
          const next = { ...prev }
          delete next[itemId]
          return next
        })
      }
    },
    [config]
  )

  // ─── addFiles ────────────────────────────────────────────────────────────────
  const addFiles = useCallback(
    async (files: File[]) => {
      const { maxItems, entityId } = config
      const { maxFileSizeMB, accept } = config.mediaConfig

      // Validate all files before touching state (validateFile is async)
      const validFiles: File[] = []
      for (const file of files) {
        try {
          await validateFile(file, { maxFileSizeMB, accept })
          validFiles.push(file)
        } catch (err) {
          console.warn(
            'useMediaManager: file validation failed',
            err instanceof Error ? err.message : err
          )
        }
      }

      if (validFiles.length === 0) return

      setItems((prev) => {
        const remaining = maxItems !== undefined ? maxItems - prev.length : Infinity
        const filesToAdd = validFiles.slice(0, remaining)

        const newItems: MediaItem[] = []

        for (const file of filesToAdd) {
          const id = nanoidClient()
          const url = URL.createObjectURL(file)
          objectUrlsRef.current.add(url)

          newItems.push({
            id,
            url,
            file,
            altText: '',
            position: prev.length + newItems.length,
            isPrimary: prev.length === 0 && newItems.length === 0,
            status: 'local',
          })
        }

        const next = [...prev, ...newItems]

        // Auto-upload each new item
        if (entityId) {
          // Defer uploads to after state update (next microtask)
          Promise.resolve().then(() => {
            for (const newItem of newItems) {
              uploadItemById(newItem.id, next)
            }
          })
        }

        return next
      })
    },
    [config, uploadItemById]
  )

  // ─── uploadItem (public) ────────────────────────────────────────────────────
  const uploadItem = useCallback(
    async (itemId: string) => {
      setItems((current) => {
        uploadItemById(itemId, current)
        return current
      })
    },
    [uploadItemById]
  )

  // ─── uploadAll ──────────────────────────────────────────────────────────────
  const uploadAll = useCallback(async () => {
    setItems((current) => {
      const localItems = current.filter((i) => i.status === 'local')
      for (const item of localItems) {
        uploadItemById(item.id, current)
      }
      return current
    })
  }, [uploadItemById])

  // ─── removeItem ─────────────────────────────────────────────────────────────
  const removeItem = useCallback(
    async (itemId: string) => {
      let urlToDelete: string | null = null

      setItems((prev) => {
        const item = prev.find((i) => i.id === itemId)
        if (!item) return prev

        // Revoke objectURL if local
        if (item.url.startsWith('blob:')) {
          URL.revokeObjectURL(item.url)
          objectUrlsRef.current.delete(item.url)
        }

        // Capture URL for deletion — cannot call server actions inside state updaters
        // as they trigger router state updates which causes "update during render" error
        if (item.status === 'uploaded') {
          urlToDelete = item.url
        }

        const remaining = prev.filter((i) => i.id !== itemId)
        // Reassign positions and fix primary
        const withPositions = remaining.map((item, idx) => ({ ...item, position: idx }))

        // If removed item was primary, make first item primary
        const removedWasPrimary = item.isPrimary
        if (removedWasPrimary && withPositions.length > 0) {
          withPositions[0] = { ...withPositions[0], isPrimary: true }
        }

        return withPositions
      })

      // Fire-and-forget delete from storage — deferred outside the state updater
      if (urlToDelete) {
        const url = urlToDelete
        const { uploadType } = config.mediaConfig
        Promise.resolve().then(() => {
          deleteMediaAction({ url, uploadType }).catch(
            (err) => console.error('useMediaManager: delete error', err)
          )
        })
      }
    },
    [config.mediaConfig]
  )

  // ─── reorder ────────────────────────────────────────────────────────────────
  const reorder = useCallback((fromIndex: number, toIndex: number) => {
    setItems((prev) => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length) {
        return prev
      }
      const next = [...prev]
      const [moved] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return next.map((item, idx) => ({ ...item, position: idx }))
    })
  }, [])

  // ─── setPrimary ──────────────────────────────────────────────────────────────
  const setPrimary = useCallback((itemId: string) => {
    setItems((prev) =>
      prev.map((item) => ({ ...item, isPrimary: item.id === itemId }))
    )
  }, [])

  // ─── Camera / Editor dialogs ─────────────────────────────────────────────────
  const openCamera = useCallback(() => setCameraOpen(true), [])

  const openEditor = useCallback((itemId: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === itemId && i.file != null) ?? null
      if (target) {
        setEditorTarget(target)
        setEditorOpen(true)
      }
      return prev
    })
  }, [])

  const handleSetEditorOpen = useCallback((open: boolean) => {
    setEditorOpen(open)
    if (!open) setEditorTarget(null)
  }, [])

  return {
    items,
    addFiles,
    openCamera,
    openEditor,
    reorder,
    setPrimary,
    removeItem,
    uploadAll,
    uploadItem,
    isUploading,
    uploadProgress,
    cameraOpen,
    setCameraOpen,
    editorOpen,
    setEditorOpen: handleSetEditorOpen,
    editorTarget,
  }
}
