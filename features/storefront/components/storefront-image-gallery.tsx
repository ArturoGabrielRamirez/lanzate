/**
 * Storefront Image Gallery
 *
 * The public product page's own copy of the admin's `ProductImageGallery`
 * (`features/products/components/product-image-gallery.tsx`), which keeps serving the admin's
 * product detail. This one is painted with the store's theme (`--sf-*`) and uses the store's
 * own button, so the page does not borrow the app's palette.
 *
 * Features: main image with click to zoom, thumbnail strip, arrow and keyboard navigation, and
 * the non-destructive crop of each image (getCropStyle).
 */

'use client'

import { ChevronLeft, ChevronRight, Package, X, ZoomIn } from 'lucide-react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useCallback, useState } from 'react'

import type { CropCoords } from '@/features/global/types/media.types'
import { getCropStyle } from '@/features/global/utils/media/crop-css'
import { cn } from '@/features/shadcn/utils/cn'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import {
  StorefrontDialog,
  StorefrontDialogClose,
  StorefrontDialogContent,
  StorefrontDialogTitle,
} from '@/features/storefront/components/ui/storefront-dialog'
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text'
import {
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_HOVER_HAIRLINE_BORDER_CLASSNAME,
  STOREFRONT_PRIMARY_COLOR,
  STOREFRONT_RADIUS_CLASSNAME,
  STOREFRONT_SELECTED_RING_COLOR,
  STOREFRONT_SOFT_FILL_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontImageGalleryProps } from '@/features/storefront/types/product-detail.types'

import type { ProductImage } from '@prisma/client'

const OVERLAY_BUTTON_CLASSNAME =
  'flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70'

/**
 * Derives CropCoords from a ProductImage's five nullable crop columns.
 * Returns null when any column is null (legacy image → display as-is).
 */
function resolveCropCoords(image: ProductImage): CropCoords | null {
  const { cropX, cropY, cropWidth, cropHeight, cropScale } = image
  if (cropX == null || cropY == null || cropWidth == null || cropHeight == null || cropScale == null) {
    return null
  }
  return { x: cropX, y: cropY, width: cropWidth, height: cropHeight, scale: cropScale }
}

export function StorefrontImageGallery({
  images,
  productName,
  className = '',
  aspectRatio = 'square',
}: StorefrontImageGalleryProps) {
  const t = useTranslations('products.ui.imageGallery')
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [isZoomed, setIsZoomed] = useState(false)

  const selectedImage = images[selectedImageIndex]
  const aspectClassName = aspectRatio === 'video' ? 'aspect-video' : 'aspect-square'

  const handlePrevious = useCallback(() => {
    setSelectedImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
  }, [images.length])

  const handleNext = useCallback(() => {
    setSelectedImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
  }, [images.length])

  const handleMainImageClick = useCallback(() => setIsZoomed(true), [])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrevious()
      if (e.key === 'ArrowRight') handleNext()
    },
    [handlePrevious, handleNext],
  )

  if (!images || images.length === 0) {
    return (
      <div
        className={cn(
          'flex h-full flex-col items-center justify-center gap-2 border border-dashed opacity-60',
          STOREFRONT_RADIUS_CLASSNAME,
          aspectClassName,
        )}
        style={{ borderColor: STOREFRONT_FIELD_BORDER_COLOR }}
      >
        <Package className="h-6 w-6 opacity-50" aria-hidden="true" />
        <StorefrontText size="xs" muted>
          {t('noImages')}
        </StorefrontText>
      </div>
    )
  }

  return (
    <div className={className} onKeyDown={handleKeyDown}>
      {/* Main image */}
      <div
        className={cn(
          'relative w-full cursor-zoom-in overflow-hidden',
          STOREFRONT_RADIUS_CLASSNAME,
          aspectClassName,
        )}
        style={{ backgroundColor: STOREFRONT_SOFT_FILL_COLOR }}
        onClick={handleMainImageClick}
        role="button"
        tabIndex={0}
        aria-label={t('expandedImageAria', { name: productName })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleMainImageClick()
        }}
      >
        {selectedImage ? (
          <>
            <Image
              src={selectedImage.url}
              alt={selectedImage.altText || productName}
              fill
              className={
                resolveCropCoords(selectedImage)
                  ? 'transition-transform duration-200 group-hover:scale-105'
                  : 'object-cover transition-transform duration-200 group-hover:scale-105'
              }
              style={getCropStyle(resolveCropCoords(selectedImage))}
              priority={selectedImageIndex === 0}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <ZoomIn className="h-8 w-8 text-white" />
            </div>
            {images.length > 1 && (
              <>
                <StorefrontButton
                  variant="bare"
                  type="button"
                  className={cn('absolute left-2 top-1/2 -translate-y-1/2', OVERLAY_BUTTON_CLASSNAME)}
                  onClick={(e) => {
                    e.stopPropagation()
                    handlePrevious()
                  }}
                  aria-label={t('prevImageAria')}
                >
                  <ChevronLeft className="h-4 w-4" />
                </StorefrontButton>
                <StorefrontButton
                  variant="bare"
                  type="button"
                  className={cn('absolute right-2 top-1/2 -translate-y-1/2', OVERLAY_BUTTON_CLASSNAME)}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleNext()
                  }}
                  aria-label={t('nextImageAria')}
                >
                  <ChevronRight className="h-4 w-4" />
                </StorefrontButton>
              </>
            )}
          </>
        ) : null}
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {images.map((image, index) => {
            const isSelected = selectedImageIndex === index
            return (
              <StorefrontButton
                key={image.id}
                variant="bare"
                type="button"
                className={cn(
                  'relative h-16 w-16 shrink-0 overflow-hidden rounded border-2 transition-all duration-200',
                  isSelected ? '' : cn('border-transparent', STOREFRONT_HOVER_HAIRLINE_BORDER_CLASSNAME),
                )}
                style={
                  isSelected
                    ? { borderColor: STOREFRONT_PRIMARY_COLOR, boxShadow: `0 0 0 2px ${STOREFRONT_SELECTED_RING_COLOR}` }
                    : undefined
                }
                onClick={() => setSelectedImageIndex(index)}
                aria-label={t('thumbnailAria', { index: index + 1, name: productName })}
                aria-current={isSelected}
              >
                <Image
                  src={image.url}
                  alt={image.altText || t('imageAlt', { name: productName, index: index + 1 })}
                  fill
                  className={resolveCropCoords(image) ? undefined : 'object-cover'}
                  style={getCropStyle(resolveCropCoords(image))}
                  sizes="64px"
                />
              </StorefrontButton>
            )
          })}
        </div>
      )}

      {/* Zoom: shows the uncropped image for inspection. A real dialog: focus stays inside, the page behind cannot scroll and Escape closes it */}
      <StorefrontDialog open={isZoomed} onOpenChange={setIsZoomed}>
        <StorefrontDialogContent size="full" showClose={false} className="w-auto max-w-[90vw] gap-0 border-0 bg-transparent p-0 shadow-none">
          <StorefrontDialogTitle className="sr-only">{t('expandedAria')}</StorefrontDialogTitle>
          {selectedImage && (
            <div className="relative">
              <Image
                src={selectedImage.url}
                alt={selectedImage.altText || productName}
                width={1200}
                height={1200}
                className="max-h-[85vh] max-w-full object-contain"
                priority
              />
              <StorefrontDialogClose asChild>
                <StorefrontButton
                  variant="bare"
                  type="button"
                  className={cn('absolute right-2 top-2', OVERLAY_BUTTON_CLASSNAME)}
                  aria-label={t('closeExpandedAria')}
                >
                  <X className="h-4 w-4" />
                </StorefrontButton>
              </StorefrontDialogClose>
            </div>
          )}
        </StorefrontDialogContent>
      </StorefrontDialog>
    </div>
  )
}
