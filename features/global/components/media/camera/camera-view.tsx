'use client'

import { Camera, RotateCcw, Check, AlertCircle } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useEffect } from 'react'

import { Button } from '@/features/global/components/button/button'
import { Text } from '@/features/global/components/typography/text/text'
import { useCameraCapture } from '@/features/global/hooks/media/use-camera-capture'
import type { CameraViewProps } from '@/features/global/types/media.types'

/**
 * CameraView — pure camera UI. No dialog wrapper, no upload logic.
 * Composes useCameraCapture internally.
 *
 * Mount this inside any container (CameraDialog, a fullscreen view, etc.).
 */
export function CameraView({ onCapture, onClose, maxWidth: _maxWidth, maxHeight: _maxHeight, quality = 0.85 }: CameraViewProps) {
  const t = useTranslations('media.cameraView')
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
      <div className="relative bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center">
        {camera.error ? (
          <div className="flex flex-col items-center gap-3 text-white p-8 text-center">
            <AlertCircle className="w-12 h-12 text-destructive" />
            <Text size="xs">{camera.error}</Text>
            <Button variant="secondary" size="sm" onClick={camera.startCamera}>
              {t('retry')}
            </Button>
          </div>
        ) : camera.capturedImageUrl ? (
          <Image
            src={camera.capturedImageUrl}
            alt={t('capturedAlt')}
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
                <Text size="xs" tone="inherit">{t('starting')}</Text>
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
            <span className="sr-only">{t('switchCamera')}</span>
          </Button>
        )}

        {/* Take photo button — overlaid on the video, bottom-right corner */}
        {!camera.capturedImageUrl && (
          <Button
            size="lg"
            disabled={!camera.isStreaming}
            onClick={camera.capturePhoto}
            className="absolute bottom-3 right-3"
          >
            <Camera className="w-5 h-5 mr-2" />
            {t('takePhoto')}
          </Button>
        )}
      </div>

      {/* Hidden canvas for processing */}
      <canvas ref={camera.canvasRef} className="hidden" />

      {/* Controls */}
      {camera.capturedImageUrl && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" onClick={camera.retakePhoto}>
            <RotateCcw className="w-4 h-4 mr-2" />
            {t('retake')}
          </Button>
          <Button onClick={() => camera.confirmPhoto(quality)}>
            <Check className="w-4 h-4 mr-2" />
            {t('usePhoto')}
          </Button>
        </div>
      )}

{/*       <p className="text-center text-xs text-muted-foreground">
        {camera.capturedImageUrl ? t('reviewHint') : t('captureHint')}
      </p> */}
    </div>
  )
}
