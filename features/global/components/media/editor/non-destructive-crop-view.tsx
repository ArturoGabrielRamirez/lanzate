'use client'

import { ArrowLeft, Check, Maximize2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState, useRef, useCallback } from 'react'
import ReactCrop, { type Crop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

import { Button } from '@/features/global/components/button/button'
import { Spinner } from '@/features/global/components/spinner/spinner'
import type { CropCoords, NonDestructiveCropViewProps } from '@/features/global/types/media.types'
import { getLargestCenteredCrop } from '@/features/global/utils/media/get-largest-centered-crop'

/**
 * Convert stored CropCoords → react-image-crop PercentCrop for display.
 */
function coordsToPercentCrop(coords: CropCoords): PercentCrop {
  return {
    unit: '%',
    x: coords.x * 100,
    y: coords.y * 100,
    width: coords.width * 100,
    height: coords.height * 100,
  }
}

/**
 * Convert react-image-crop PercentCrop → CropCoords for storage.
 * scale = 1 / width (how much the image is zoomed relative to the crop window).
 */
function percentCropToCoords(crop: PercentCrop): CropCoords {
  const width = crop.width / 100
  const height = crop.height / 100
  return {
    x: crop.x / 100,
    y: crop.y / 100,
    width,
    height,
    scale: width > 0 ? 1 / width : 1,
  }
}

/**
 * The crop the dialog starts with: with a locked aspect ratio, the biggest one that fits in the
 * image (a locked crop of a logo that is not square can never cover it all, so it starts as close
 * as it can get); without one, 90% of the image.
 */
function buildDefaultCrop(
  aspectRatio: number | undefined,
  imgW: number,
  imgH: number,
): PercentCrop {
  if (aspectRatio) return getLargestCenteredCrop(aspectRatio, imgW, imgH)
  return { unit: '%', x: 5, y: 5, width: 90, height: 90 }
}

/**
 * NonDestructiveCropView — coordinate-based crop editor.
 *
 * Uses react-image-crop to show the familiar crop rectangle UI.
 * On confirm, calls `onComplete` with `CropCoords` (0.0–1.0 fractions).
 * No canvas, no blob, no file output — only coordinates are emitted.
 *
 * If `initialCoords` is provided, the crop rectangle is pre-positioned
 * to reflect the previously saved crop.
 */
export function NonDestructiveCropView({
  src,
  aspectRatio,
  initialCoords,
  onComplete,
  onCancel,
}: NonDestructiveCropViewProps) {
  const t = useTranslations('media.cropView')
  const tGlobal = useTranslations('global.actions')
  const imgRef = useRef<HTMLImageElement>(null)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [crop, setCrop] = useState<Crop | undefined>(
    initialCoords ? coordsToPercentCrop(initialCoords) : undefined,
  )
  const [completedCrop, setCompletedCrop] = useState<PercentCrop | undefined>(
    initialCoords ? coordsToPercentCrop(initialCoords) : undefined,
  )

  const handleImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { naturalWidth, naturalHeight } = e.currentTarget
      setImageLoaded(true)
      // Only set a default crop if we don't already have one from initialCoords
      if (!initialCoords) {
        const defaultCrop = buildDefaultCrop(aspectRatio, naturalWidth, naturalHeight)
        setCrop(defaultCrop)
        setCompletedCrop(defaultCrop)
      }
    },
    [aspectRatio, initialCoords],
  )

  // The biggest selection the image allows (with a locked aspect ratio, the biggest that fits in it)
  const handleMaximize = useCallback(() => {
    const img = imgRef.current
    if (!img) return

    const maximum: PercentCrop = aspectRatio
      ? getLargestCenteredCrop(aspectRatio, img.naturalWidth, img.naturalHeight)
      : { unit: '%', x: 0, y: 0, width: 100, height: 100 }
    setCrop(maximum)
    setCompletedCrop(maximum)
  }, [aspectRatio])

  const handleConfirm = useCallback(() => {
    if (!completedCrop || completedCrop.width === 0 || completedCrop.height === 0) return
    onComplete(percentCropToCoords(completedCrop))
  }, [completedCrop, onComplete])

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      {/* Crop area. The padding gives room to the drag handles, which stick out of the image by a few
          pixels when the selection touches its edges (without it they made the area scroll) */}
      <div className="relative flex items-center justify-center flex-1 min-h-[16rem] overflow-auto p-2">
        {/* The image of a file that was just uploaded takes a moment: without this the dialog opens
            collapsed and empty, and then jumps to its size when the image arrives */}
        {!imageLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Spinner size="lg" className="text-muted-foreground" />
          </div>
        )}
        <ReactCrop
          crop={crop}
          onChange={(_, pct) => setCrop(pct)}
          onComplete={(_, pct) => setCompletedCrop(pct)}
          aspect={aspectRatio}
          minWidth={20}
          minHeight={20}
          keepSelection
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={src}
            alt="Crop preview"
            onLoad={handleImageLoad}
            style={{ maxHeight: '60vh', maxWidth: '100%', display: 'block' }}
            draggable={false}
          />
        </ReactCrop>
      </div>

      {/* Confirm / Cancel */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t shrink-0">
        <Button variant="outline" onClick={handleMaximize} type="button" className="mr-auto">
          <Maximize2 className="w-4 h-4 mr-1" />
          {t('maximize')}
        </Button>
        <Button variant="destructive" onClick={onCancel} type="button">
          <ArrowLeft className="w-4 h-4 mr-1" />
          {t('cancel')}
        </Button>
        <Button
          onClick={handleConfirm}
          type="button"
          disabled={!completedCrop || completedCrop.width === 0}
        >
          <Check className="w-4 h-4 mr-1" />
          {tGlobal('confirm')}
        </Button>
      </div>
    </div>
  )
}
