'use client'

import { ArrowLeft, Sparkles, AlertCircle } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useState, useEffect, useCallback } from 'react'

import { Button } from '@/features/global/components/button/button'
import { CanvasEditorView } from '@/features/global/components/media/editor/canvas-editor-view'
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text'
import {
  CHECKERBOARD_BG_STYLE,
  IMAGE_EXPORT_QUALITY,
} from '@/features/global/constants/media.constants'
import { useBackgroundRemover } from '@/features/global/hooks/media/use-background-remover'
import { useCanvasEditor } from '@/features/global/hooks/media/use-canvas-editor'
import type { BackgroundRemoverViewProps } from '@/features/global/types/media.types'
import { optimizeCanvas } from '@/features/global/utils/media/image-processing'
import { Label } from '@/features/shadcn/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/shadcn/components/ui/tabs'

/**
 * BackgroundRemoverView — consolidated AI background removal + editing UI.
 *
 * State machine:
 * 1. Initial  — shows original thumbnail + "Quitar fondo" button, or "Usar sin quitar el fondo" to take the image as it is
 * 2. Processing — real progress bar (0→100%): downloading the AI model the first time, then processing
 * 3. Editor   — tabs: Compare (original vs. processed) | Edit (canvas tools)
 *
 * Uses useBackgroundRemover for the AI processing and useCanvasEditor for
 * the fine-tuning tools (erase/restore/undo/redo/reset).
 *
 * On "Aceptar": exports the edited canvas as a File and calls onComplete.
 */
export function BackgroundRemoverView({ file, onComplete, onCancel }: BackgroundRemoverViewProps) {
  const t = useTranslations('media.backgroundRemover')
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)

  const remover = useBackgroundRemover()
  const editor = useCanvasEditor({
    previewUrl: remover.previewUrl,
    processedBlob: remover.processedBlob,
    originalFile: file,
  })

  // Create object URL for the original image (for the compare view)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setOriginalUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      remover.cleanup()
      editor.cleanup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRemoveBackground = useCallback(() => {
    remover.removeBackground(file)
  }, [remover, file])

  const handleConfirm = useCallback(async () => {
    if (!editor.refs.canvasRef.current) return
    setIsExporting(true)
    try {
      const blob = await optimizeCanvas(editor.refs.canvasRef.current, undefined, IMAGE_EXPORT_QUALITY)
      const outputFile = new File([blob], `bg-removed_${Date.now()}.webp`, {
        type: 'image/webp',
        lastModified: Date.now(),
      })
      onComplete(outputFile)
    } catch (err) {
      console.error('BackgroundRemoverView: export error', err)
    } finally {
      setIsExporting(false)
    }
  }, [editor.refs.canvasRef, onComplete])

  const isProcessed = !remover.isProcessing && !!remover.processedBlob

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-y-auto">
      {/* ── State 1: Initial ────────────────────────────────────────── */}
      {!remover.isProcessing && !remover.processedBlob && (
        <div className="flex-1 min-h-0 flex flex-col gap-4">
          {originalUrl && (
            <div className="relative w-full flex-1 min-h-[256px] rounded-lg overflow-hidden bg-muted">
              <Image src={originalUrl} alt={t('labelOriginal')} fill className="object-contain" />
            </div>
          )}
          {remover.error && (
            <div className="flex items-center gap-2 text-destructive text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{remover.error}</span>
            </div>
          )}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <Button variant="destructive" onClick={onCancel} startIcon={<ArrowLeft className="w-4 h-4" />}>
              {t('cancel')}
            </Button>
            {/* The image may already have no background (removed before, or a PNG that never had one) */}
            <Button variant="outline" onClick={() => onComplete(file)}>
              {t('useWithoutRemoving')}
            </Button>
            <Button onClick={handleRemoveBackground}>
              <Sparkles className="w-4 h-4 mr-1.5" />
              {t('removeBackground')}
            </Button>
          </div>
        </div>
      )}

      {/* ── State 2: Processing ─────────────────────────────────────── */}
      {remover.isProcessing && (
        <div className="flex flex-col items-center gap-4 py-8">
          <Spinner size="xl" className="text-primary" />
          <Text size="xs" tone="inherit" weight="medium">
            {remover.stage === 'downloading' ? t('downloadingModel') : t('processing')}
          </Text>
          {/* Progress bar */}
          <div className="w-full max-w-xs">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>{t('progress')}</span>
              <span>{remover.progress}%</span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              {/* The slow transition smooths the jumps between the library's reports */}
              <div
                className="h-full bg-primary rounded-full transition-[width] duration-700 ease-out"
                style={{ width: `${remover.progress}%` }}
              />
            </div>
          </div>
          {remover.stage !== 'processing' && (
            <Text size="caption" align="center" className="max-w-xs">
              {t('firstTimeHint')}
            </Text>
          )}
        </div>
      )}

      {/* ── State 3: Editor ─────────────────────────────────────────── */}
      {isProcessed && (
        <>
          <Tabs defaultValue="compare" className="w-full flex-1 min-h-0 flex flex-col">
            <TabsList className="grid w-full grid-cols-2 shrink-0">
              <TabsTrigger value="compare">{t('tabCompare')}</TabsTrigger>
              <TabsTrigger value="edit">{t('tabEdit')}</TabsTrigger>
            </TabsList>

            {/* Compare tab */}
            <TabsContent value="compare" className="mt-4">
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <Text size="xs" tone="inherit" weight="medium" align="center">{t('labelOriginal')}</Text>
                    <div className="relative h-48 rounded-lg overflow-hidden bg-muted border">
                      {originalUrl && (
                        <Image
                          src={originalUrl}
                          alt={t('labelOriginal')}
                          fill
                          className="object-contain"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Text size="xs" tone="inherit" weight="medium" align="center">{t('labelNoBg')}</Text>
                    <div
                      className="relative h-48 rounded-lg overflow-hidden border-2 border-primary"
                      style={CHECKERBOARD_BG_STYLE}
                    >
                      {editor.canvasInitialized && editor.canvasDimensions ? (
                        <canvas
                          width={editor.canvasDimensions.width}
                          height={editor.canvasDimensions.height}
                          ref={(el) => {
                            const src = editor.refs.compareCanvasRef.current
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
                          className="relative w-full h-full object-contain"
                          style={{ opacity: editor.opacity / 100 }}
                        />
                      ) : (
                        remover.previewUrl && (
                          <Image
                            src={remover.previewUrl}
                            alt={t('labelNoBg')}
                            fill
                            className="object-contain"
                            style={{ opacity: editor.opacity / 100 }}
                          />
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Opacity slider */}
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    {t('opacity')}: {editor.opacity}%
                  </Label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={editor.opacity}
                    onChange={(e) => editor.setOpacity(Number(e.target.value))}
                    className="accent-primary cursor-pointer"
                    aria-label={`${t('opacity')}: ${editor.opacity}%`}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Edit tab — always mounted (hidden while inactive): it owns the canvases that
                "Use image" exports, which would never initialize if it only mounted on click. */}
            <TabsContent
              value="edit"
              forceMount
              className="mt-4 flex-1 min-h-0 flex flex-col data-[state=inactive]:hidden"
            >
              <CanvasEditorView editor={editor} />
            </TabsContent>
          </Tabs>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t shrink-0">
            <Button
              variant="outline"
              onClick={onCancel}
              disabled={isExporting}
              startIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {t('cancel')}
            </Button>
            <Button onClick={handleConfirm} disabled={isExporting || !editor.canvasInitialized}>
              {isExporting ? (
                <>
                  <Spinner size="sm" className="mr-1.5" />
                  {t('exporting')}
                </>
              ) : (
                t('useImage')
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
