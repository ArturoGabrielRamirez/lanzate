'use client'

import { Camera, RotateCcw, Check, AlertCircle } from 'lucide-react'
import Image from 'next/image'
import { useEffect } from 'react'

import { Button } from '@/features/global/components/button/button'
import { useCameraCapture } from '@/features/global/hooks/media/use-camera-capture'
import type { CameraViewProps } from '@/features/global/types/media.types'

/**
 * CameraView — pure camera UI. No dialog wrapper, no upload logic.
 * Composes useCameraCapture internally.
 *
 * Mount this inside any container (CameraDialog, a fullscreen view, etc.).
 */
export function CameraView({ onCapture, onClose, maxWidth: _maxWidth, maxHeight: _maxHeight, quality = 0.85 }: CameraViewProps) {
  const camera = useCameraCapture((file) => {
    onCapture(file)
    onClose()
  })

  // Trigger camera stream when this component mounts (isCameraOpen starts false
  // and nothing else sets it to true, so the hook's startCamera effect never fires)
  useEffect(() => {
    camera.openCamera()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="flex flex-col gap-4">
      {/* Stream / preview area */}
      <div className="relative bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center min-h-[240px]">
        {camera.error ? (
          <div className="flex flex-col items-center gap-3 text-white p-8 text-center">
            <AlertCircle className="w-12 h-12 text-destructive" />
            <p className="text-sm text-muted-foreground">{camera.error}</p>
            <Button variant="secondary" size="sm" onClick={camera.startCamera}>
              Reintentar
            </Button>
          </div>
        ) : camera.capturedImageUrl ? (
          <Image
            src={camera.capturedImageUrl}
            alt="Foto capturada"
            fill
            className="object-contain"
          />
        ) : (
          <>
            <video
              ref={camera.videoRef}
              playsInline
              muted
              className="w-full h-full object-contain"
            />
            {!camera.isStreaming && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
                <Camera className="w-12 h-12 animate-pulse" />
                <p className="text-sm">Iniciando cámara...</p>
              </div>
            )}
          </>
        )}

        {/* Switch camera button — only when multiple devices available */}
        {camera.devices.length > 1 && camera.isStreaming && !camera.capturedImageUrl && (
          <Button
            variant="secondary"
            size="icon"
            className="absolute top-3 right-3 rounded-full bg-black/50 hover:bg-black/70 border-0 text-white"
            onClick={camera.switchCamera}
          >
            <RotateCcw className="w-4 h-4" />
            <span className="sr-only">Cambiar cámara</span>
          </Button>
        )}
      </div>

      {/* Hidden canvas for processing */}
      <canvas ref={camera.canvasRef} className="hidden" />

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        {camera.capturedImageUrl ? (
          <>
            <Button variant="outline" onClick={camera.retakePhoto}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Retomar
            </Button>
            <Button onClick={() => camera.confirmPhoto(quality)}>
              <Check className="w-4 h-4 mr-2" />
              Usar foto
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              size="lg"
              disabled={!camera.isStreaming}
              onClick={camera.capturePhoto}
            >
              <Camera className="w-5 h-5 mr-2" />
              Tomar foto
            </Button>
          </>
        )}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        {camera.capturedImageUrl
          ? 'Revisá la foto y confirmá si te gusta'
          : 'Posicioná el objeto y presioná para tomar la foto'}
      </p>
    </div>
  )
}
