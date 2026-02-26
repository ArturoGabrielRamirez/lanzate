'use client'

import { Sparkles, AlertCircle, Loader2 } from 'lucide-react'
import Image from 'next/image'
import { useState, useEffect, useCallback } from 'react'

import { Button } from '@/features/global/components/button/button'
import { CanvasEditorView } from '@/features/global/components/media/editor/canvas-editor-view'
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
 * 1. Initial  — shows original thumbnail + "Quitar fondo" button
 * 2. Processing — animated progress bar (0→100%)
 * 3. Editor   — tabs: Compare (original vs. processed) | Edit (canvas tools)
 *
 * Uses useBackgroundRemover for the AI processing and useCanvasEditor for
 * the fine-tuning tools (erase/restore/undo/redo/reset).
 *
 * On "Aceptar": exports the edited canvas as a File and calls onComplete.
 */
export function BackgroundRemoverView({ file, onComplete, onCancel }: BackgroundRemoverViewProps) {
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)

  const remover = useBackgroundRemover()
  const editor = useCanvasEditor({
    previewUrl: remover.previewUrl,
    processedBlob: remover.processedBlob,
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
    if (!editor.canvasRef.current) return
    setIsExporting(true)
    try {
      const blob = await optimizeCanvas(editor.canvasRef.current, 0.85)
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
  }, [editor.canvasRef, onComplete])

  const isProcessed = !remover.isProcessing && !!remover.processedBlob

  return (
    <div className="flex flex-col gap-4">
      {/* ── State 1: Initial ────────────────────────────────────────── */}
      {!remover.isProcessing && !remover.processedBlob && (
        <>
          {originalUrl && (
            <div className="relative w-full h-64 rounded-lg overflow-hidden bg-muted">
              <Image src={originalUrl} alt="Original" fill className="object-contain" />
            </div>
          )}
          {remover.error && (
            <div className="flex items-center gap-2 text-destructive text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{remover.error}</span>
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
            <Button onClick={handleRemoveBackground}>
              <Sparkles className="w-4 h-4 mr-1.5" />
              Quitar fondo con IA
            </Button>
          </div>
        </>
      )}

      {/* ── State 2: Processing ─────────────────────────────────────── */}
      {remover.isProcessing && (
        <div className="flex flex-col items-center gap-4 py-8">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <p className="text-sm font-medium">Procesando con IA...</p>
          {/* Progress bar */}
          <div className="w-full max-w-xs">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Progreso</span>
              <span>{remover.progress}%</span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-200"
                style={{ width: `${remover.progress}%` }}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground text-center max-w-xs">
            La primera vez puede demorar mientras se carga el modelo de IA
          </p>
        </div>
      )}

      {/* ── State 3: Editor ─────────────────────────────────────────── */}
      {isProcessed && (
        <>
          <Tabs defaultValue="compare" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="compare">Comparar</TabsTrigger>
              <TabsTrigger value="edit">Editar detalles</TabsTrigger>
            </TabsList>

            {/* Compare tab */}
            <TabsContent value="compare" className="mt-4">
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-center">Original</p>
                    <div className="relative h-48 rounded-lg overflow-hidden bg-muted border">
                      {originalUrl && (
                        <Image
                          src={originalUrl}
                          alt="Original"
                          fill
                          className="object-contain"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium text-center">Sin fondo</p>
                    <div
                      className="relative h-48 rounded-lg overflow-hidden border-2 border-primary"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                        backgroundSize: '20px 20px',
                        backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                      }}
                    >
                      {editor.canvasInitialized && editor.compareCanvasRef.current ? (
                        <canvas
                          width={editor.compareCanvasRef.current.width}
                          height={editor.compareCanvasRef.current.height}
                          ref={(el) => {
                            if (el && editor.compareCanvasRef.current) {
                              const ctx = el.getContext('2d')
                              const srcCtx = editor.compareCanvasRef.current.getContext('2d')
                              if (ctx && srcCtx) {
                                el.width = editor.compareCanvasRef.current.width
                                el.height = editor.compareCanvasRef.current.height
                                ctx.drawImage(editor.compareCanvasRef.current, 0, 0)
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
                            alt="Sin fondo"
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
                    Opacidad: {editor.opacity}%
                  </Label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={editor.opacity}
                    onChange={(e) => editor.setOpacity(Number(e.target.value))}
                    className="accent-primary cursor-pointer"
                    aria-label={`Opacidad: ${editor.opacity}%`}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Edit tab */}
            <TabsContent value="edit" className="mt-4">
              <CanvasEditorView editor={editor} />
            </TabsContent>
          </Tabs>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={onCancel} disabled={isExporting}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm} disabled={isExporting || !editor.canvasInitialized}>
              {isExporting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Exportando...
                </>
              ) : (
                'Usar imagen'
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
