'use client'

import { useTranslations } from 'next-intl'
import { useState, useCallback, useRef, useEffect } from 'react'
import { toast } from 'sonner'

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
import { canEditMediaItem } from '@/features/global/utils/media/can-edit-media-item'
import { fetchAsFile } from '@/features/global/utils/media/fetch-as-file'
import { getSavedUrlsOfItem } from '@/features/global/utils/media/get-saved-urls-of-item'
import { validateFile } from '@/features/global/utils/media/media-validators'
import { removeMediaItem } from '@/features/global/utils/media/remove-media-item'
import { replaceMediaItem, revertMediaReplacement } from '@/features/global/utils/media/replace-media-item'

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
 * Editing an item (replaceItem) uploads the edited file first and only then deletes the old
 * one, so a failed upload leaves the image as it was. With `deferDeletion` the saved files are
 * not deleted here but by the form, once it is saved (see MediaManagerConfig).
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
  const t = useTranslations('media.mediaField')
  const [items, setItems] = useState<MediaItem[]>(config.initialItems ?? [])
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({})
  const [cameraOpen, setCameraOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorTarget, setEditorTarget] = useState<MediaItem | null>(null)

  // Track objectURLs for cleanup
  const objectUrlsRef = useRef<Set<string>>(new Set())

  // The latest items, for the event handlers that must read them without waiting for a render
  const itemsRef = useRef<MediaItem[]>(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])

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

  // ─── Internal: delete a file that was already saved ─────────────────────────
  const deleteSavedFile = useCallback(
    (url: string) => {
      deleteMediaAction({ url, uploadType: config.mediaConfig.uploadType }).catch((err) =>
        console.error('useMediaManager: delete error', err)
      )
    },
    [config.mediaConfig.uploadType]
  )

  // ─── Internal: the upload of an item failed ─────────────────────────────────
  // A replacement that fails goes back to the image it replaced; any other item shows the error
  const failUpload = useCallback(
    (item: MediaItem, errorMessage: string, errorMessageValues?: MediaItem['errorMessageValues']) => {
      setItems((prev) =>
        item.replaced
          ? revertMediaReplacement(prev, item.id)
          : prev.map((i) =>
              i.id === item.id ? { ...i, status: 'error', errorMessage, errorMessageValues } : i
            )
      )
      if (item.replaced) toast.error(t('replaceFailed'))
      if (item.url.startsWith('blob:') && item.replaced) {
        URL.revokeObjectURL(item.url)
        objectUrlsRef.current.delete(item.url)
      }
    },
    [t]
  )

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
          failUpload(item, result.message || 'global.errors.unexpected', result.messageValues)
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
              ? { ...i, url: result.payload!.url, status: 'uploaded', replaced: undefined }
              : i
          )
        )

        // The edited file is safe in the storage: now the one it replaced is no longer needed
        if (item.replaced && !config.deferDeletion) {
          for (const url of getSavedUrlsOfItem(item.replaced)) deleteSavedFile(url)
        }

        setUploadProgress((prev) => {
          const next = { ...prev }
          delete next[itemId]
          return next
        })
      } catch (err) {
        console.error('useMediaManager: upload error', err)
        failUpload(item, 'global.errors.unexpected')
        setUploadProgress((prev) => {
          const next = { ...prev }
          delete next[itemId]
          return next
        })
      }
    },
    [config, failUpload, deleteSavedFile]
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
  // What is removed is read from the latest items, outside of any state updater: a server action
  // cannot be called from inside one (it triggers router updates while React is rendering)
  const removeItem = useCallback(
    (itemId: string) => {
      const { removed } = removeMediaItem(itemsRef.current, itemId)
      if (!removed) return

      setItems((prev) => removeMediaItem(prev, itemId).items)

      for (const url of [removed.url, removed.replaced?.url]) {
        if (url?.startsWith('blob:')) {
          URL.revokeObjectURL(url)
          objectUrlsRef.current.delete(url)
        }
      }

      if (!config.deferDeletion) {
        for (const url of getSavedUrlsOfItem(removed)) deleteSavedFile(url)
      }
    },
    [config.deferDeletion, deleteSavedFile]
  )

  // ─── discardItem ────────────────────────────────────────────────────────────
  // For an item whose file was saved somewhere else (a store logo): out of the list, file untouched
  const discardItem = useCallback((itemId: string) => {
    setItems((prev) => removeMediaItem(prev, itemId).items)
  }, [])

  // ─── replaceItem ────────────────────────────────────────────────────────────
  const replaceItem = useCallback(
    (itemId: string, file: File) => {
      if (!itemsRef.current.some((i) => i.id === itemId)) return

      const url = URL.createObjectURL(file)
      objectUrlsRef.current.add(url)

      const next = replaceMediaItem(itemsRef.current, itemId, file, url)
      setItems((prev) => replaceMediaItem(prev, itemId, file, url))

      if (config.entityId) void uploadItemById(itemId, next)
    },
    [config.entityId, uploadItemById]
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

  // An item that was uploaded has no File any more: it is downloaded so it can go through the editor
  const openEditor = useCallback(
    async (itemId: string) => {
      const target = itemsRef.current.find((i) => i.id === itemId)
      if (!target || !canEditMediaItem(target)) return

      let file = target.file
      if (!file) {
        try {
          file = await fetchAsFile(target.url)
        } catch (err) {
          console.error('useMediaManager: could not download the image to edit it', err)
          toast.error(t('editLoadFailed'))
          return
        }
      }

      setEditorTarget({ ...target, file })
      setEditorOpen(true)
    },
    [t]
  )

  const handleSetEditorOpen = useCallback((open: boolean) => {
    setEditorOpen(open)
    if (!open) setEditorTarget(null)
  }, [])

  return {
    items,
    addFiles,
    openCamera,
    openEditor,
    replaceItem,
    reorder,
    setPrimary,
    removeItem,
    discardItem,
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
