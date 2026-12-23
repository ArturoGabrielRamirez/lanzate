/**
 * Product Image Gallery Component
 *
 * Interactive gallery for displaying product images with zoom functionality.
 * Uses React 19 hooks for state management and image handling.
 *
 * Features:
 * - Main image display with click-to-zoom (global ImageLightbox, uncropped)
 * - Thumbnail strip for multiple images
 * - Touch/swipe support for mobile
 * - Keyboard navigation
 * - Non-destructive crop rendering via getCropStyle
 */

"use client";

import { ChevronLeft, ChevronRight, Package, ZoomIn } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, useCallback } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { ImageLightbox } from "@/features/global/components/media/image-lightbox/image-lightbox";
import { Text } from "@/features/global/components/typography/text/text";
import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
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

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        handlePrevious();
      }
      if (e.key === "ArrowRight") {
        handleNext();
      }
    },
    [handlePrevious, handleNext],
  );

  if (!images || images.length === 0) {
    return (
      <BaseSurface
        variant={"muted"}
        rounded={"control"}
        className={`flex flex-col gap-2 justify-center items-center h-full opacity-50 border-dashed! border! border-primary! ${aspectClassName}`}
      >
        <Package className="h-6 w-6 text-muted-foreground/50" />
        <Text size="xs" >
          No image set yet
        </Text>
      </BaseSurface>
    );
  }

  return (
    <div className={className} onKeyDown={handleKeyDown}>
      {/* Main Image Display — the arrows sit next to the clickable area, not inside it */}
      <div className="relative">
        {/* Exception: the whole image is the click target (it opens the zoom), not a labelled button */}
        <button
          type="button"
          className={`relative block ${aspectClassName} w-full overflow-hidden ${FIELD_RADIUS_CLASSNAME} bg-muted cursor-zoom-in`}
          onClick={handleMainImageClick}
          aria-label={t("expandedImageAria", { name: productName })}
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
              <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <ZoomIn className="h-8 w-8 text-white" />
              </span>
            </>
          ) : null}
        </button>
        {/* Navigation Arrows */}
        {images.length > 1 && (
          <>
            <Button
              type="button"
              size="icon-sm"
              rounded
              className="absolute left-2 top-1/2 -translate-y-1/2"
              onClick={handlePrevious}
              aria-label={t("prevImageAria")}
            >
              <ChevronLeft />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              rounded
              className="absolute right-2 top-1/2 -translate-y-1/2"
              onClick={handleNext}
              aria-label={t("nextImageAria")}
            >
              <ChevronRight />
            </Button>
          </>
        )}
      </div>

      {/* Thumbnail Strip */}
      {images.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {images.map((image, index) => (
            // Exception: the thumbnail is an image that selects itself, not a labelled button
            <button
              key={image.id}
              type="button"
              className={`relative h-16 w-16 flex-shrink-0 overflow-hidden ${FIELD_RADIUS_CLASSNAME} border-2 transition-all duration-200 ${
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

      {/* Zoom viewer — shows the uncropped full image for inspection */}
      {selectedImage && (
        <ImageLightbox
          open={isZoomed}
          onOpenChange={setIsZoomed}
          src={selectedImage.url}
          alt={selectedImage.altText || productName}
          title={t("expandedAria")}
        />
      )}
    </div>
  );
}
