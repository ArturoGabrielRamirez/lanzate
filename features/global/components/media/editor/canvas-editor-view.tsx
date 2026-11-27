'use client'

/* eslint-disable react-hooks/refs -- False positive: React Compiler flags all editor.* accesses because the prop object type contains RefObject fields. The state values (editMode, brushSize, zoom, etc.) and callbacks are render-safe. Known issue: github.com/facebook/react/issues/31330 */

import { Eraser, Sparkles, Undo2, Redo2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'

import { Button } from '@/features/global/components/button/button'
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text'
import {
  CANVAS_BRUSH_SIZE_MAX,
  CANVAS_BRUSH_SIZE_MIN,
  CANVAS_BRUSH_SIZE_STEP,
  CANVAS_ZOOM_MAX,
  CANVAS_ZOOM_MIN,
  CANVAS_ZOOM_STEP,
  CHECKERBOARD_BG_STYLE,
} from '@/features/global/constants/media.constants'
import type { CanvasEditorViewProps } from '@/features/global/types/media.types'
import { Label } from '@/features/shadcn/components/ui/label'
import { cn } from '@/features/shadcn/utils/cn'

/**
 * CanvasEditorView — canvas editing tools for fine-tuning a background-removed image.
 *
 * Receives the useCanvasEditor return value as the `editor` prop.
 * Does NOT manage state — all state lives in the hook.
 *
 * Features:
 * - Erase mode: removes pixels with destination-out composite
 * - Restore mode: gives back pixels of the original photo (background included) under the brush
 * - Undo/Redo (up to 20 history states)
 * - Reset: reverts to history[0] (the original processed image)
 * - Brush size slider
 * - Zoom slider (CSS transform, not affecting canvas resolution)
 * - Checkerboard background to visualize transparency
 */
export function CanvasEditorView({ editor }: CanvasEditorViewProps) {
  const t = useTranslations('media.canvasEditor')
  const canUndo = editor.historyIndex > 0
  const canRedo = editor.historyIndex < editor.historyStack.length - 1
  const areaRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const isPainting = editor.editMode !== 'none'

  // The ring that shows the area the brush reaches. It follows the pointer through the DOM instead
  // of state, so moving the mouse does not render the editor again.
  const moveBrushCursor = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const area = areaRef.current
    const cursor = cursorRef.current
    if (!area || !cursor || !isPainting) return

    const canvasBox = e.currentTarget.getBoundingClientRect()
    const areaBox = area.getBoundingClientRect()
    // The canvas is shown scaled (fit to the area and zoom), so the radius in canvas pixels is scaled too
    const diameter = 2 * editor.brushSize * (canvasBox.width / e.currentTarget.width)

    cursor.style.width = `${diameter}px`
    cursor.style.height = `${diameter}px`
    cursor.style.transform = `translate(${e.clientX - areaBox.left - diameter / 2}px, ${e.clientY - areaBox.top - diameter / 2}px)`
    cursor.style.opacity = '1'
  }

  const hideBrushCursor = () => {
    if (cursorRef.current) cursorRef.current.style.opacity = '0'
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      {/* Hidden work canvases — managed by useCanvasEditor */}
      <div className="hidden" aria-hidden>
        <canvas ref={editor.refs.canvasRef} />
        <canvas ref={editor.refs.compareCanvasRef} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => editor.setEditMode(editor.editMode === 'erase' ? 'none' : 'erase')}
          className={
            editor.editMode === 'erase' ? 'border-primary bg-primary/10 text-primary' : ''
          }
        >
          <Eraser className="w-4 h-4 mr-1.5" />
          {t('erase')}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => editor.setEditMode(editor.editMode === 'restore' ? 'none' : 'restore')}
          className={
            editor.editMode === 'restore' ? 'border-primary bg-primary/10 text-primary' : ''
          }
        >
          <Sparkles className="w-4 h-4 mr-1.5" />
          {t('restore')}
        </Button>

        <div className="h-6 w-px bg-border self-center" />

        <Button
          variant="outline"
          size="sm"
          onClick={editor.undo}
          disabled={!canUndo}
          aria-label={t('undo')}
        >
          <Undo2 className="w-4 h-4" />
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={editor.redo}
          disabled={!canRedo}
          aria-label={t('redo')}
        >
          <Redo2 className="w-4 h-4" />
        </Button>

        <Button variant="outline" size="sm" onClick={editor.resetCanvas}>
          <RotateCcw className="w-4 h-4 mr-1.5" />
          {t('reset')}
        </Button>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-muted-foreground">
            {t('brush')}: {editor.brushSize}px
          </Label>
          <input
            type="range"
            min={CANVAS_BRUSH_SIZE_MIN}
            max={CANVAS_BRUSH_SIZE_MAX}
            step={CANVAS_BRUSH_SIZE_STEP}
            value={editor.brushSize}
            onChange={(e) => editor.setBrushSize(Number(e.target.value))}
            className="accent-primary cursor-pointer"
            aria-label={t('brushAriaLabel', { size: editor.brushSize })}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs text-muted-foreground">{t('zoom')}: {editor.zoom}%</Label>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 h-7 w-7 p-0"
              onClick={() => editor.setZoom(Math.max(CANVAS_ZOOM_MIN, editor.zoom - CANVAS_ZOOM_STEP))}
              aria-label={t('zoomOut')}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </Button>
            <input
              type="range"
              min={CANVAS_ZOOM_MIN}
              max={CANVAS_ZOOM_MAX}
              step={CANVAS_ZOOM_STEP}
              value={editor.zoom}
              onChange={(e) => editor.setZoom(Number(e.target.value))}
              className="flex-1 accent-primary cursor-pointer"
              aria-label={t('zoomAriaLabel', { zoom: editor.zoom })}
            />
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 h-7 w-7 p-0"
              onClick={() => editor.setZoom(Math.min(CANVAS_ZOOM_MAX, editor.zoom + CANVAS_ZOOM_STEP))}
              aria-label={t('zoomIn')}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Canvas display area */}
      <div
        ref={areaRef}
        className="relative flex-1 min-h-[200px] rounded-lg overflow-hidden border-2 flex items-center justify-center"
        style={CHECKERBOARD_BG_STYLE}
      >
        {editor.canvasInitialized && editor.canvasDimensions ? (
          <canvas
            width={editor.canvasDimensions.width}
            height={editor.canvasDimensions.height}
            ref={(el) => {
              const src = editor.refs.canvasRef.current
              if (el && src) {
                const ctx = el.getContext('2d')
                const srcCtx = src.getContext('2d')
                if (ctx && srcCtx) {
                  el.width = src.width
                  el.height = src.height
                  ctx.drawImage(src, 0, 0)
                }
              }
            }}
            className={cn(
              'relative touch-none max-w-full max-h-full',
              isPainting ? 'cursor-none' : 'cursor-crosshair',
            )}
            style={{
              transform: `scale(${editor.zoom / 100})`,
              imageRendering: 'crisp-edges',
            }}
            onPointerDown={editor.handleDrawStart}
            onPointerMove={(e) => {
              moveBrushCursor(e)
              editor.handleDrawMove(e)
            }}
            onPointerLeave={hideBrushCursor}
            onPointerUp={(e) => {
              if (e.pointerType !== 'mouse') hideBrushCursor()
              editor.handleDrawEnd()
            }}
            onPointerCancel={() => {
              hideBrushCursor()
              editor.handleDrawEnd()
            }}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Spinner size="lg" />
            <Text size="xs" tone="inherit">{t('loadingEditor')}</Text>
          </div>
        )}

        {/* Brush size: double outline (white and dark) so it reads over any background */}
        <div
          ref={cursorRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 rounded-full border border-white opacity-0 shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
        />
      </div>

      {/* Mode hint */}
      {editor.editMode !== 'none' && editor.canvasInitialized && (
        <Text size="caption" align="center">
          {editor.editMode === 'erase' ? t('eraseHint') : t('restoreHint')}
        </Text>
      )}
    </div>
  )
}
