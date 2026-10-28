'use client'

import { ArrowLeft, Check, ZoomIn, ZoomOut, Minimize2, Maximize2, Lock, Unlock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, useRef, useCallback, useEffect } from 'react'
import ReactCrop, { type Crop, type PixelCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

import { Button } from '@/features/global/components/button/button'
import { Spinner } from '@/features/global/components/spinner/spinner';
import { GLOBAL_MEDIA_PROCESSING_MESSAGES } from '@/features/global/constants'
import {
  CANVAS_ZOOM_DEFAULT,
  CANVAS_ZOOM_MAX,
  CANVAS_ZOOM_MIN,
  CANVAS_ZOOM_STEP,
  CROP_MIN_HEIGHT,
  CROP_MIN_WIDTH,
  CROP_SIZE_OTHER,
  CROP_SIZE_SQUARE,
  CROP_SIZE_WIDE,
} from '@/features/global/constants/media.constants'
import type { CropViewProps } from '@/features/global/types/media.types'

/**
 * CropView — image crop UI using react-image-crop v11.
 *
 * Features:
 * - Zoom 50–200% via slider
 * - Aspect ratio lock/unlock (only shown when aspectRatio is provided)
 * - Normal/Maximize crop modes
 * - Exports as WebP (with JPEG fallback)
 *
 * Does NOT render a dialog — use inside ImageEditorDialog.
 */
export function CropView({
  file,
  aspectRatio,
  maxWidth = 1920,
  maxHeight = 1080,
  quality = 0.85,
  onComplete,
  onCancel,
}: CropViewProps) {
  const t = useTranslations('media.cropView')
  const [crop, setCrop] = useState<Crop>()
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [zoom, setZoom] = useState(CANVAS_ZOOM_DEFAULT)
  const [aspectLocked, setAspectLocked] = useState(true)
  const [cropMode, setCropMode] = useState<'normal' | 'maximized'>('normal')

  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Load file into a data URL
  useEffect(() => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      if (typeof e.target?.result === 'string') {
        setPreviewUrl(e.target.result)
      }
    }
    reader.readAsDataURL(file)

    return () => {
      setPreviewUrl(null)
      setCrop(undefined)
      setCompletedCrop(undefined)
      setZoom(CANVAS_ZOOM_DEFAULT)
      setCropMode('normal')
    }
  }, [file])

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget
    const ratio = aspectRatio ?? naturalWidth / naturalHeight

    // Initial crop: CROP_SIZE_SQUARE for 1:1, CROP_SIZE_WIDE for wide, CROP_SIZE_OTHER for others
    const cropSize = ratio === 1 ? CROP_SIZE_SQUARE : ratio >= 16 / 9 ? CROP_SIZE_WIDE : CROP_SIZE_OTHER
    const cropW = ratio >= 1 ? cropSize : cropSize * ratio
    const cropH = ratio <= 1 ? cropSize : cropSize / ratio

    setCrop({
      unit: '%',
      x: (100 - cropW) / 2,
      y: (100 - cropH) / 2,
      width: cropW,
      height: cropH,
    })
  }

  const handleNormalCrop = useCallback(() => {
    if (!imgRef.current) return
    setCropMode('normal')
    const ratio = aspectRatio ?? 1
    const cropSize = ratio === 1 ? CROP_SIZE_SQUARE : ratio >= 16 / 9 ? CROP_SIZE_WIDE : CROP_SIZE_OTHER
    const cropW = ratio >= 1 ? cropSize : cropSize * ratio
    const cropH = ratio <= 1 ? cropSize : cropSize / ratio
    setCrop({
      unit: '%',
      x: (100 - cropW) / 2,
      y: (100 - cropH) / 2,
      width: cropW,
      height: cropH,
    })
    setZoom(CANVAS_ZOOM_DEFAULT)
  }, [aspectRatio])

  const handleMaximizeCrop = useCallback(() => {
    if (cropMode === 'maximized') {
      handleNormalCrop()
    } else {
      setCropMode('maximized')
      setCrop({ unit: '%', x: 0, y: 0, width: 100, height: 100 })
    }
  }, [cropMode, handleNormalCrop])

  const cropImage = useCallback(async () => {
    if (!imgRef.current || !canvasRef.current || !completedCrop) return

    setIsProcessing(true)
    try {
      const image = imgRef.current
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error(GLOBAL_MEDIA_PROCESSING_MESSAGES.CANVAS_CONTEXT_FAILED)

      const scaleX = image.naturalWidth / image.width
      const scaleY = image.naturalHeight / image.height

      const sourceW = completedCrop.width * scaleX
      const sourceH = completedCrop.height * scaleY
      const sourceX = completedCrop.x * scaleX
      const sourceY = completedCrop.y * scaleY

      let finalW = sourceW
      let finalH = sourceH

      if (finalW > maxWidth) {
        const scale = maxWidth / finalW
        finalW = maxWidth
        finalH *= scale
      }
      if (finalH > maxHeight) {
        const scale = maxHeight / finalH
        finalH = maxHeight
        finalW *= scale
      }

      canvas.width = finalW
      canvas.height = finalH
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, sourceX, sourceY, sourceW, sourceH, 0, 0, finalW, finalH)

      const supportsWebP = canvas.toDataURL('image/webp').startsWith('data:image/webp')
      const format = supportsWebP ? 'image/webp' : 'image/jpeg'
      const ext = supportsWebP ? 'webp' : 'jpeg'

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setIsProcessing(false)
            return
          }
          const croppedFile = new File([blob], `cropped_${Date.now()}.${ext}`, {
            type: format,
            lastModified: Date.now(),
          })
          onComplete(croppedFile)
        },
        format,
        quality
      )
    } catch (err) {
      console.error('CropView: error cropping image', err)
      setIsProcessing(false)
    }
  }, [completedCrop, maxWidth, maxHeight, quality, onComplete])

  if (!file) return null

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b">
        {/* Zoom */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.max(CANVAS_ZOOM_MIN, z - CANVAS_ZOOM_STEP))}
            disabled={zoom <= CANVAS_ZOOM_MIN}
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <input
            type="range"
            min={CANVAS_ZOOM_MIN}
            max={CANVAS_ZOOM_MAX}
            step={CANVAS_ZOOM_STEP}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-24 accent-primary cursor-pointer"
            aria-label={t('zoomAriaLabel', { zoom })}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.min(CANVAS_ZOOM_MAX, z + CANVAS_ZOOM_STEP))}
            disabled={zoom >= CANVAS_ZOOM_MAX}
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground w-12">{zoom}%</span>
        </div>

        <div className="h-5 w-px bg-border" />

        {/* Crop modes */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleNormalCrop}
          className={cropMode === 'normal' ? 'border-primary bg-primary/10 text-primary' : ''}
        >
          <Minimize2 className="w-4 h-4 mr-1" />
          {t('normal')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleMaximizeCrop}
          className={cropMode === 'maximized' ? 'border-primary bg-primary/10 text-primary' : ''}
        >
          <Maximize2 className="w-4 h-4 mr-1" />
          {t('maximize')}
        </Button>

        {/* Aspect ratio lock (only when aspectRatio is provided) */}
        {aspectRatio !== undefined && (
          <>
            <div className="h-5 w-px bg-border" />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAspectLocked((v) => !v)}
              className={!aspectLocked ? 'border-primary bg-primary/10 text-primary' : ''}
            >
              {aspectLocked ? (
                <>
                  <Lock className="w-4 h-4 mr-1" />
                  {t('locked')}
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4 mr-1" />
                  {t('unlocked')}
                </>
              )}
            </Button>
          </>
        )}
      </div>

      {/* Crop area */}
      <div className="flex items-center justify-center overflow-auto bg-muted/20 rounded-lg p-4 flex-1 min-h-[300px]">
        {previewUrl ? (
          <div
            style={{
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'center',
              transition: 'transform 0.15s ease',
              maxWidth: '100%',
            }}
          >
            <ReactCrop
              crop={crop}
              onChange={(c) => setCrop(c)}
              onComplete={(c) => setCompletedCrop(c)}
              aspect={aspectLocked && aspectRatio !== undefined ? aspectRatio : undefined}
              minWidth={CROP_MIN_WIDTH}
              minHeight={CROP_MIN_HEIGHT}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={previewUrl}
                alt={t('previewAlt')}
                onLoad={onImageLoad}
                style={{ maxWidth: '100%', maxHeight: '500px', width: 'auto', height: 'auto' }}
              />
            </ReactCrop>
          </div>
        ) : (
          <div className="flex items-center justify-center p-8">
            <Spinner size="lg" className="text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Hidden canvas for processing */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t">
        <Button variant="destructive" onClick={onCancel} disabled={isProcessing}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          {t('cancel')}
        </Button>
        <Button onClick={cropImage} disabled={isProcessing || !completedCrop}>
          {isProcessing ? (
            <>
              <Spinner size="sm" className="mr-1" />
              {t('processing')}
            </>
          ) : (
            <>
              <Check className="w-4 h-4 mr-1" />
              {t('cropAndUse')}
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
