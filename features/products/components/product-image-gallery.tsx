/**
 * Product Image Gallery Component
 *
 * Interactive gallery for displaying product images with zoom functionality.
 * Uses React 19 hooks for state management and image handling.
 *
 * Features:
 * - Main image display with click-to-zoom
 * - Thumbnail strip for multiple images
 * - Touch/swipe support for mobile
 * - Keyboard navigation
 * - Non-destructive crop rendering via getCropStyle
 */

"use client";

import { ChevronLeft, ChevronRight, Package, X, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, useCallback } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Text } from "@/features/global/components/typography/text/text";
import type { CropCoords } from "@/features/global/types/media.types";
import { getCropStyle } from "@/features/global/utils/media/crop-css";
import type { ProductImageGalleryProps } from "@/features/products/types/components";

import type { ProductImage } from "@prisma/client";

/**
 * Derives CropCoords from a ProductImage's five nullable crop columns.
 * Returns null when any column is null (legacy image → display as-is).
 */
function resolveCropCoords(image: ProductImage): CropCoords | null {
  const { cropX, cropY, cropWidth, cropHeight, cropScale } = image;
  if (
    cropX == null ||
    cropY == null ||
    cropWidth == null ||
    cropHeight == null ||
    cropScale == null
  ) {
    return null;
  }
  return { x: cropX, y: cropY, width: cropWidth, height: cropHeight, scale: cropScale };
}

/**
 * Product image gallery with main display and thumbnails
 */
export function ProductImageGallery({
  images,
  productName,
  className = "",
  aspectRatio = "square",
}: ProductImageGalleryProps) {
  const t = useTranslations("products.ui.imageGallery");
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);

  const selectedImage = images[selectedImageIndex];
  const aspectClassName = aspectRatio === "video" ? "aspect-video" : "aspect-square";

  const handlePrevious = useCallback(() => {
    setSelectedImageIndex((prev) =>
      prev === 0 ? images.length - 1 : prev - 1,
    );
  }, [images.length]);

  const handleNext = useCallback(() => {
    setSelectedImageIndex((prev) =>
      prev === images.length - 1 ? 0 : prev + 1,
    );
  }, [images.length]);

  const handleThumbnailClick = useCallback((index: number) => {
    setSelectedImageIndex(index);
  }, []);

  const handleMainImageClick = useCallback(() => {
    setIsZoomed(true);
  }, []);

  const handleZoomClose = useCallback(() => {
    setIsZoomed(false);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape" && isZoomed) {
        setIsZoomed(false);
      }
      if (e.key === "ArrowLeft") {
        handlePrevious();
      }
      if (e.key === "ArrowRight") {
        handleNext();
      }
    },
    [isZoomed, handlePrevious, handleNext],
  );

  if (!images || images.length === 0) {
    return (
      <BaseSurface
        variant={"muted"}
        rounded={"md"}
        className={`flex flex-col gap-2 justify-center items-center h-full opacity-50 border-dashed! border! border-primary! ${aspectClassName}`}
      >
        <Package className="h-6 w-6 text-muted-foreground/50" />
        <Text size="xs" className="text-muted-foreground">
          No image set yet
        </Text>
      </BaseSurface>
    );
  }

  return (
    <div className={className} onKeyDown={handleKeyDown}>
      {/* Main Image Display — overflow-hidden already present on container */}
      <div
        className={`relative ${aspectClassName} w-full overflow-hidden rounded-lg bg-muted cursor-zoom-in`}
        onClick={handleMainImageClick}
        role="button"
        tabIndex={0}
        aria-label={t("expandedImageAria", { name: productName })}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            handleMainImageClick();
          }
        }}
      >
        {selectedImage ? (
          <>
            <Image
              src={selectedImage.url}
              alt={selectedImage.altText || productName}
              fill
              className={resolveCropCoords(selectedImage) ? "transition-transform duration-200 group-hover:scale-105" : "object-cover transition-transform duration-200 group-hover:scale-105"}
              style={getCropStyle(resolveCropCoords(selectedImage))}
              priority={selectedImageIndex === 0}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
            {/* Zoom Icon Overlay */}
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <ZoomIn className="h-8 w-8 text-white" />
            </div>
            {/* Navigation Arrows */}
            {images.length > 1 && (
              <>
                <button
                  className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevious();
                  }}
                  aria-label={t("prevImageAria")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNext();
                  }}
                  aria-label={t("nextImageAria")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </>
        ) : null}
      </div>

      {/* Thumbnail Strip */}
      {images.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {images.map((image, index) => (
            <button
              key={image.id}
              className={`relative h-16 w-16 flex-shrink-0 overflow-hidden rounded border-2 transition-all duration-200 ${
                selectedImageIndex === index
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-transparent hover:border-muted-foreground/20"
              }`}
              onClick={() => handleThumbnailClick(index)}
              aria-label={t("thumbnailAria", {
                index: index + 1,
                name: productName,
              })}
              aria-current={selectedImageIndex === index}
            >
              {/* overflow-hidden is on the button itself above */}
              <Image
                src={image.url}
                alt={
                  image.altText ||
                  t("imageAlt", { name: productName, index: index + 1 })
                }
                fill
                className={resolveCropCoords(image) ? undefined : "object-cover"}
                style={getCropStyle(resolveCropCoords(image))}
                sizes="64px"
              />
            </button>
          ))}
        </div>
      )}

      {/* Zoom Modal — shows uncropped full image for inspection */}
      {isZoomed && selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={handleZoomClose}
          role="dialog"
          aria-modal="true"
          aria-label={t("expandedAria")}
        >
          <div className="relative max-w-90vw max-h-90vh">
            <Image
              src={selectedImage.url}
              alt={selectedImage.altText || productName}
              width={1200}
              height={1200}
              className="max-h-full max-w-full object-contain"
              priority
            />
            <button
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
              onClick={handleZoomClose}
              aria-label={t("closeExpandedAria")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
