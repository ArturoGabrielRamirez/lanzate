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

interface UseCanvasEditorProps {
  previewUrl: string | null
  processedBlob: Blob | null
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
 * - restore: pixel-by-pixel copy from history[0] (the original processed image)
 */
export function useCanvasEditor({
  previewUrl,
  processedBlob,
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
      } catch (err) {
        console.error('useCanvasEditor: error loading image to canvas', err)
      }
    }

    img.src = previewUrl
  }, [previewUrl])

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
      visibleCanvas: HTMLCanvasElement
    ) => {
      if (editMode === 'none') return

      const hiddenCtx = hiddenCanvas.getContext('2d', { willReadFrequently: true })
      const visibleCtx = visibleCanvas.getContext('2d', { willReadFrequently: true })
      if (!hiddenCtx || !visibleCtx) return

      const rect = visibleCanvas.getBoundingClientRect()
      const scaleX = hiddenCanvas.width / rect.width
      const scaleY = hiddenCanvas.height / rect.height
      const x = (e.clientX - rect.left) * scaleX
      const y = (e.clientY - rect.top) * scaleY

      if (editMode === 'erase') {
        hiddenCtx.globalCompositeOperation = 'destination-out'
        hiddenCtx.beginPath()
        hiddenCtx.arc(x, y, brushSize, 0, Math.PI * 2)
        hiddenCtx.fill()

        visibleCtx.clearRect(0, 0, visibleCanvas.width, visibleCanvas.height)
        visibleCtx.drawImage(hiddenCanvas, 0, 0)
      } else if (editMode === 'restore') {
        if (historyStack.length > 0) {
          const originalData = historyStack[0]
          const currentData = hiddenCtx.getImageData(0, 0, hiddenCanvas.width, hiddenCanvas.height)
          const radius = brushSize

          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              if (dx * dx + dy * dy <= radius * radius) {
                const px = Math.floor(x + dx)
                const py = Math.floor(y + dy)
                if (px >= 0 && px < hiddenCanvas.width && py >= 0 && py < hiddenCanvas.height) {
                  const i = (py * hiddenCanvas.width + px) * 4
                  currentData.data[i] = originalData.data[i]
                  currentData.data[i + 1] = originalData.data[i + 1]
                  currentData.data[i + 2] = originalData.data[i + 2]
                  currentData.data[i + 3] = originalData.data[i + 3]
                }
              }
            }
          }

          hiddenCtx.putImageData(currentData, 0, 0)
          visibleCtx.clearRect(0, 0, visibleCanvas.width, visibleCanvas.height)
          visibleCtx.drawImage(hiddenCanvas, 0, 0)
        }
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
  const handleDrawStart = useCallback(() => {
    setIsDrawing(true)
  }, [])

  const handleDrawMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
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
