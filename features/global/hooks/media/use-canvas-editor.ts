'use client'

import { useState, useCallback, useRef, useEffect } from 'react'

import {
  CANVAS_BRUSH_SIZE_DEFAULT,
  CANVAS_HISTORY_MAX_STATES,
  CANVAS_IMAGE_LOAD_DELAY_MS,
  CANVAS_OPACITY_DEFAULT,
  CANVAS_ZOOM_DEFAULT,
} from '@/features/global/constants/media.constants'
import type { EditMode, UseCanvasEditorReturn } from '@/features/global/types/media.types'
import { mapPointerToCanvas } from '@/features/global/utils/media/canvas-pointer'
import { getBrushRect, restoreBrushPatch } from '@/features/global/utils/media/restore-brush'

interface UseCanvasEditorProps {
  previewUrl: string | null
  processedBlob: Blob | null
  /** The photo the background was removed from: what the restore brush gives back. */
  originalFile: File | null
}

/**
 * Reads the original photo into pixels at the size of the work canvas, so the restore brush can
 * copy from it. Resolves null when it cannot be read (the brush then falls back to the processed image).
 */
function readOriginalPixels(file: File, width: number, height: number): Promise<ImageData | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(image, 0, 0, width, height)
        resolve(ctx.getImageData(0, 0, width, height))
      } catch {
        resolve(null)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    image.src = url
  })
}

/**
 * useCanvasEditor — canvas-based erase/restore editor for background-removed images.
 *
 * Architecture: two hidden canvases managed via refs.
 * - `canvasRef` (hidden): the work canvas where pixel modifications happen.
 *   Used for undo/redo history and final output.
 * - `compareCanvasRef` (hidden): mirror of canvasRef, updated in sync during drawing.
 *   Used to render the visible display canvas in the editor and compare views.
 *
 * The two canvases stay in sync: every draw operation updates both.
 * Undo/redo restores `canvasRef` data; the visible display canvas should re-read from it.
 *
 * Modes:
 * - erase: destination-out composite operation removes pixels (makes them transparent)
 * - restore: copies back the pixels of the ORIGINAL photo (background included) under the brush.
 *   That is what lets it bring back what the model removed by mistake; the processed image alone
 *   cannot, because those pixels are already transparent in it. Undo and reset still go back to
 *   the processed image (history[0]).
 */
export function useCanvasEditor({
  previewUrl,
  processedBlob,
  originalFile,
}: UseCanvasEditorProps): UseCanvasEditorReturn {
  const [editMode, setEditMode] = useState<EditMode>('none')
  const [brushSize, setBrushSize] = useState(CANVAS_BRUSH_SIZE_DEFAULT)
  const [opacity, setOpacity] = useState(CANVAS_OPACITY_DEFAULT)
  const [zoom, setZoom] = useState(CANVAS_ZOOM_DEFAULT)
  const [isDrawing, setIsDrawing] = useState(false)
  const [historyStack, setHistoryStack] = useState<ImageData[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [canvasInitialized, setCanvasInitialized] = useState(false)
  const [canvasDimensions, setCanvasDimensions] = useState<{ width: number; height: number } | null>(null)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const compareCanvasRef = useRef<HTMLCanvasElement>(null)
  // Pixels of the original photo at the size of the canvas, for the restore brush
  const originalPixelsRef = useRef<ImageData | null>(null)

  // ─── Load processed image into canvases ─────────────────────────────────────
  const loadImageToCanvas = useCallback(() => {
    if (!previewUrl || !canvasRef.current || !compareCanvasRef.current) return

    const img = new Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      try {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d', { willReadFrequently: true })
        if (!canvas || !ctx) return

        canvas.width = img.width
        canvas.height = img.height
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0)

        const compareCanvas = compareCanvasRef.current
        const compareCtx = compareCanvas?.getContext('2d')
        if (!compareCanvas || !compareCtx) return

        compareCanvas.width = img.width
        compareCanvas.height = img.height
        compareCtx.clearRect(0, 0, compareCanvas.width, compareCanvas.height)
        compareCtx.drawImage(img, 0, 0)

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        setHistoryStack([imageData])
        setHistoryIndex(0)
        setCanvasDimensions({ width: canvas.width, height: canvas.height })
        setCanvasInitialized(true)

        originalPixelsRef.current = null
        if (originalFile) {
          void readOriginalPixels(originalFile, canvas.width, canvas.height).then((pixels) => {
            originalPixelsRef.current = pixels
          })
        }
      } catch (err) {
        console.error('useCanvasEditor: error loading image to canvas', err)
      }
    }

    img.src = previewUrl
  }, [previewUrl, originalFile])

  useEffect(() => {
    if (!previewUrl || !processedBlob || canvasInitialized) return

    const timer = setTimeout(() => {
      if (canvasRef.current && compareCanvasRef.current) {
        loadImageToCanvas()
      }
    }, CANVAS_IMAGE_LOAD_DELAY_MS)

    return () => clearTimeout(timer)
  }, [previewUrl, processedBlob, canvasInitialized, loadImageToCanvas])

  // ─── Drawing ────────────────────────────────────────────────────────────────
  const drawOnCanvas = useCallback(
    (
      e: React.MouseEvent<HTMLCanvasElement>,
      hiddenCanvas: HTMLCanvasElement,
      mirrorCanvas: HTMLCanvasElement
    ) => {
      if (editMode === 'none') return

      const hiddenCtx = hiddenCanvas.getContext('2d', { willReadFrequently: true })
      const mirrorCtx = mirrorCanvas.getContext('2d', { willReadFrequently: true })
      // The canvas the user is drawing on: it is the one on screen, so its box is the one the
      // mouse position is measured against. The work canvas and its mirror live in a hidden
      // container and have no box (0 x 0), so measuring against them drew nothing.
      const displayCanvas = e.currentTarget
      const displayCtx = displayCanvas.getContext('2d')
      if (!hiddenCtx || !mirrorCtx || !displayCtx) return

      const point = mapPointerToCanvas(
        e.clientX,
        e.clientY,
        displayCanvas.getBoundingClientRect(),
        hiddenCanvas.width,
        hiddenCanvas.height
      )
      if (!point) return
      const { x, y } = point

      // After every stroke the work canvas goes to the mirror (the compare view) and to the
      // canvas on screen, so the user sees the brush while dragging, not only when it ends
      const showResult = () => {
        mirrorCtx.clearRect(0, 0, mirrorCanvas.width, mirrorCanvas.height)
        mirrorCtx.drawImage(hiddenCanvas, 0, 0)
        displayCtx.clearRect(0, 0, displayCanvas.width, displayCanvas.height)
        displayCtx.drawImage(hiddenCanvas, 0, 0)
      }

      if (editMode === 'erase') {
        hiddenCtx.globalCompositeOperation = 'destination-out'
        hiddenCtx.beginPath()
        hiddenCtx.arc(x, y, brushSize, 0, Math.PI * 2)
        hiddenCtx.fill()

        showResult()
      } else if (editMode === 'restore') {
        // The original photo; the processed image only when the original could not be read
        const source = originalPixelsRef.current ?? historyStack[0]
        if (!source || source.width !== hiddenCanvas.width || source.height !== hiddenCanvas.height) return

        // Only the square under the brush is read and written, not the whole canvas
        const rect = getBrushRect(x, y, brushSize, hiddenCanvas.width, hiddenCanvas.height)
        if (!rect) return

        const patch = hiddenCtx.getImageData(rect.x, rect.y, rect.width, rect.height)
        restoreBrushPatch(patch, rect, source, x, y, brushSize)
        hiddenCtx.putImageData(patch, rect.x, rect.y)

        showResult()
      }
    },
    [editMode, brushSize, historyStack]
  )

  // ─── History ────────────────────────────────────────────────────────────────
  const saveToHistory = useCallback(() => {
    if (!canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const imageData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height)
    const newStack = historyStack.slice(0, historyIndex + 1)
    newStack.push(imageData)
    if (newStack.length > CANVAS_HISTORY_MAX_STATES) newStack.shift()
    setHistoryStack(newStack)
    setHistoryIndex(newStack.length - 1)
  }, [historyStack, historyIndex])

  const undo = useCallback(() => {
    if (historyIndex <= 0 || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const newIndex = historyIndex - 1
    ctx.putImageData(historyStack[newIndex], 0, 0)
    setHistoryIndex(newIndex)
  }, [historyIndex, historyStack])

  const redo = useCallback(() => {
    if (historyIndex >= historyStack.length - 1 || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const newIndex = historyIndex + 1
    ctx.putImageData(historyStack[newIndex], 0, 0)
    setHistoryIndex(newIndex)
  }, [historyIndex, historyStack])

  const resetCanvas = useCallback(() => {
    if (historyStack.length === 0 || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.putImageData(historyStack[0], 0, 0)
    setHistoryStack([historyStack[0]])
    setHistoryIndex(0)
    setEditMode('none')
  }, [historyStack])

  // ─── Draw event handlers ─────────────────────────────────────────────────────
  // Pointer events cover mouse, touch and pen. The canvas keeps the pointer until it is released,
  // so a stroke is not cut when the finger or the cursor leaves the canvas.
  const handleDrawStart = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // A pointer that is already gone cannot be captured; the stroke simply goes without it
    }
    setIsDrawing(true)
  }, [])

  const handleDrawMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawing || !canvasRef.current || !compareCanvasRef.current) return
      drawOnCanvas(e, canvasRef.current, compareCanvasRef.current)
    },
    [isDrawing, drawOnCanvas]
  )

  const handleDrawEnd = useCallback(() => {
    if (isDrawing) {
      setIsDrawing(false)
      saveToHistory()
    }
  }, [isDrawing, saveToHistory])

  // ─── Cleanup ─────────────────────────────────────────────────────────────────
  const cleanup = useCallback(() => {
    originalPixelsRef.current = null
    setEditMode('none')
    setCanvasInitialized(false)
    setCanvasDimensions(null)
    setHistoryStack([])
    setHistoryIndex(-1)
    setZoom(CANVAS_ZOOM_DEFAULT)
    setBrushSize(CANVAS_BRUSH_SIZE_DEFAULT)
    setOpacity(CANVAS_OPACITY_DEFAULT)
    setIsDrawing(false)
  }, [])

  return {
    // State (render-safe)
    editMode,
    setEditMode,
    brushSize,
    setBrushSize,
    opacity,
    setOpacity,
    zoom,
    setZoom,
    isDrawing,
    historyStack,
    historyIndex,
    canvasInitialized,
    canvasDimensions,
    previewUrl,
    // Callbacks (render-safe)
    handleDrawStart,
    handleDrawMove,
    handleDrawEnd,
    saveToHistory,
    undo,
    redo,
    resetCanvas,
    cleanup,
    // Refs — only use in JSX ref prop or effects, never access .current during render
    refs: { canvasRef, compareCanvasRef },
  }
}
