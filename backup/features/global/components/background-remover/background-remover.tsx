"use client"

import { Sparkles } from 'lucide-react'
import { useState, useEffect, useCallback } from 'react'

import { ActionButtons, EditorView, InitialPreview, ProcessingView } from '@/features/global/components/background-remover'
import { useBackgroundRemover } from '@/features/global/hooks/media/use-background-remover'
import { useCanvasEditor } from '@/features/global/hooks/media/use-canvas-editor'
import { type BackgroundRemoverProps } from '@/features/global/types/media'
import { createFileFromBlob, optimizeImage } from '@/features/global/utils/media/canvas.utils'
import { Alert, AlertDescription } from '@/features/shadcn/components/ui/alert'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/features/shadcn/components/ui/dialog'

export function BackgroundRemover({
    isOpen,
    onClose,
    imageFile,
    onProcessed
}: BackgroundRemoverProps) {
    const [originalUrl, setOriginalUrl] = useState<string | null>(null)
    const [isOptimizing, setIsOptimizing] = useState(false)

    const remover = useBackgroundRemover()
    const editor = useCanvasEditor({
        previewUrl: remover.previewUrl,
        processedBlob: remover.processedBlob,
        isOpen
    })

    const handleClose = useCallback(() => {
        if (originalUrl) URL.revokeObjectURL(originalUrl)
        setOriginalUrl(null)
        setIsOptimizing(false)
        remover.cleanup()
        editor.cleanup()
        onClose()
    }, [originalUrl, remover, editor, onClose])

    useEffect(() => {
        if (imageFile && isOpen) {
            const url = URL.createObjectURL(imageFile)
            setOriginalUrl(url)
            return () => URL.revokeObjectURL(url)
        }
    }, [imageFile, isOpen])

    const handleRemoveBackground = async () => {
        if (!imageFile) return
        await remover.removeBackground(imageFile)
    }

    const handleConfirm = useCallback(async () => {
        if (!editor.canvasRef.current || !imageFile) return

        try {
            setIsOptimizing(true)
            const optimizedBlob = await optimizeImage(editor.canvasRef.current)
            const file = createFileFromBlob(optimizedBlob, imageFile.name)
            onProcessed(file)
            handleClose()
        } catch (err) {
            console.error('Error creating final image:', err)
        } finally {
            setIsOptimizing(false)
        }
    }, [imageFile, onProcessed, editor.canvasRef, handleClose])

    //TODO: RESOLVER TEMA DE aCTIONbUTTON, TIENE UN PARHE, CREO

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-orange-500" />
                        Remover Fondo con IA
                    </DialogTitle>
                    <DialogDescription>
                        Remové automáticamente el fondo y editá los detalles manualmente
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {!remover.isProcessing && !remover.processedBlob && (
                        <InitialPreview originalUrl={originalUrl} />
                    )}

                    {remover.isProcessing && !remover.processedBlob && (
                        <ProcessingView progress={remover.progress} />
                    )}

                    {!remover.isProcessing && remover.processedBlob && (
                        <EditorView
                            originalUrl={originalUrl}
                            editor={editor}
                        />
                    )}

                    {remover.error && (
                        <Alert variant="destructive">
                            <AlertDescription>{remover.error}</AlertDescription>
                        </Alert>
                    )}
                </div>

                <DialogFooter>
                    {/* @ts-expect-error - Type mismatch, will be fixed after type sync */}
                    <ActionButtons
                        hasProcessedBlob={!!remover.processedBlob}
                        isProcessing={remover.isProcessing}
                        isOptimizing={isOptimizing}
                        canvasInitialized={editor.canvasInitialized}
                        imageFile={imageFile}
                        onClose={handleClose}
                        onRemoveBackground={handleRemoveBackground}
                        onConfirm={handleConfirm}
                    />
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}