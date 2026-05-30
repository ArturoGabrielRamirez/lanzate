'use client'

import { Check, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useRef, useState, useCallback } from 'react'

import { Button } from '@/features/global/components/button/button'
import type { CropCoords, NonDestructiveCropViewProps } from '@/features/global/types/media.types'

/**
 * NonDestructiveCropView — coordinate-based crop editor.
 *
 * The user drags the image behind a fixed-aspect-ratio frame to reposition it,
 * and adjusts zoom with a slider. On confirm, `onComplete` is called with
 * `CropCoords` (0.0–1.0 fractions). No canvas, no blob, no file output.
 *
 * This component is a sibling of `CropView` and handles the non-destructive path
 * where the original URL is preserved and only coordinates are stored.
 */
export function NonDestructiveCropView({
  src,
  aspectRatio = 1,
  initialCoords,
  onComplete,
  onCancel,
}: NonDestructiveCropViewProps) {
  // Pan offsets as 0.0–1.0 fractions of the original image dimensions.
  // x=0, y=0 means the top-left of the image aligns with the frame top-left.
  const [x, setX] = useState<number>(initialCoords?.x ?? 0)
  const [y, setY] = useState<number>(initialCoords?.y ?? 0)
  // Scale: 1.0 = image fills frame exactly; higher values zoom in.
  const [scale, setScale] = useState<number>(initialCoords?.scale ?? 1)

  // Drag tracking — stored in refs to avoid triggering re-renders on every pixel
  const isDragging = useRef(false)
  const dragStart = useRef<{ clientX: number; clientY: number; startX: number; startY: number } | null>(null)
  const frameRef = useRef<HTMLDivElement>(null)

  // ── Drag handlers ──────────────────────────────────────────────────────────

  const startDrag = useCallback((clientX: number, clientY: number) => {
    isDragging.current = true
    dragStart.current = { clientX, clientY, startX: x, startY: y }
  }, [x, y])

  const moveDrag = useCallback((clientX: number, clientY: number) => {
    if (!isDragging.current || !dragStart.current || !frameRef.current) return

    const frameRect = frameRef.current.getBoundingClientRect()

    // How far has the pointer moved relative to the frame dimensions?
    // Dividing by (frameRect.width * scale) converts pixel delta to image-fraction delta,
    // accounting for the fact that 1 image-fraction = frameRect.width * scale pixels at current zoom.
    const deltaX = (clientX - dragStart.current.clientX) / (frameRect.width * scale)
    const deltaY = (clientY - dragStart.current.clientY) / (frameRect.height * scale)

    // Moving right shifts the view left (negative delta moves origin right → pan left)
    const newX = Math.max(0, Math.min(1 - 1 / scale, dragStart.current.startX - deltaX))
    const newY = Math.max(0, Math.min(1 - 1 / scale, dragStart.current.startY - deltaY))

    setX(newX)
    setY(newY)
  }, [scale])

  const endDrag = useCallback(() => {
    isDragging.current = false
    dragStart.current = null
  }, [])

  // Mouse events
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault()
    startDrag(e.clientX, e.clientY)
  }, [startDrag])

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    moveDrag(e.clientX, e.clientY)
  }, [moveDrag])

  const handleMouseUp = useCallback(() => {
    endDrag()
  }, [endDrag])

  // Touch events
  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0]
    if (!touch) return
    startDrag(touch.clientX, touch.clientY)
  }, [startDrag])

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault()
    const touch = e.touches[0]
    if (!touch) return
    moveDrag(touch.clientX, touch.clientY)
  }, [moveDrag])

  const handleTouchEnd = useCallback(() => {
    endDrag()
  }, [endDrag])

  // ── Zoom ──────────────────────────────────────────────────────────────────

  const SCALE_MIN = 1
  const SCALE_MAX = 3
  const SCALE_STEP = 0.01

  const handleScaleChange = useCallback((newScale: number) => {
    const clamped = Math.max(SCALE_MIN, Math.min(SCALE_MAX, newScale))
    setScale(clamped)
    // Clamp pan offsets so the image cannot expose empty space at the new scale
    setX((prev) => Math.max(0, Math.min(1 - 1 / clamped, prev)))
    setY((prev) => Math.max(0, Math.min(1 - 1 / clamped, prev)))
  }, [])

  // ── Confirm ───────────────────────────────────────────────────────────────

  const handleConfirm = useCallback(() => {
    const coords: CropCoords = {
      x,
      y,
      width: 1 / scale,
      height: 1 / scale,
      scale,
    }
    onComplete(coords)
  }, [x, y, scale, onComplete])

  // ── Image transform ───────────────────────────────────────────────────────
  // Translate shifts the image so the crop origin aligns with the frame top-left,
  // corrected for the scale factor (mirrors getCropStyle logic exactly).
  const translateX = -(x * 100) / scale
  const translateY = -(y * 100) / scale
  const imageStyle: React.CSSProperties = {
    transform: `translate(${translateX}%, ${translateY}%) scale(${scale})`,
    transformOrigin: '0 0',
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    // Pointer cursor and drag interaction
    cursor: isDragging.current ? 'grabbing' : 'grab',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    display: 'block',
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      {/* Zoom toolbar */}
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b">
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleScaleChange(scale - SCALE_STEP * 10)}
            disabled={scale <= SCALE_MIN}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <input
            type="range"
            min={SCALE_MIN}
            max={SCALE_MAX}
            step={SCALE_STEP}
            value={scale}
            onChange={(e) => handleScaleChange(Number(e.target.value))}
            className="w-24 accent-primary cursor-pointer"
            aria-label={`Zoom: ${Math.round(scale * 100)}%`}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleScaleChange(scale + SCALE_STEP * 10)}
            disabled={scale >= SCALE_MAX}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground w-12">{Math.round(scale * 100)}%</span>
        </div>
      </div>

      {/* Fixed-aspect-ratio crop frame */}
      <div className="flex items-center justify-center flex-1 min-h-0">
        <div
          ref={frameRef}
          className="overflow-hidden rounded-lg bg-muted/20 w-full max-h-full"
          style={{ aspectRatio: String(aspectRatio) }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="Crop preview"
            draggable={false}
            style={imageStyle}
          />
        </div>
      </div>

      {/* Confirm / Cancel */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t">
        <Button variant="outline" onClick={onCancel}>
          <X className="w-4 h-4 mr-1" />
          Cancelar
        </Button>
        <Button onClick={handleConfirm}>
          <Check className="w-4 h-4 mr-1" />
          Confirmar
        </Button>
      </div>
    </div>
  )
}
