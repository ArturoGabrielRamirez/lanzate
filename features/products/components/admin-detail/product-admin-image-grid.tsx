"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ImageLightbox } from "@/features/global/components/media/image-lightbox/image-lightbox";
import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
import type { CropCoords } from "@/features/global/types/media.types";
import { getCropStyle } from "@/features/global/utils/media/crop-css";
import { ProductImagesEmptyState } from "@/features/products/components/admin-detail/product-images-empty-state";
import type { ProductAdminImageGridProps } from "@/features/products/types/components";
import { cn } from "@/features/shadcn/utils/cn";

import type { ProductImage } from "@prisma/client";

/**
 * Derives CropCoords from a ProductImage's five nullable float columns.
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
 * ProductAdminImageGrid
 *
 * Mobile-only image display. Shows the primary image (or first) as a large hero.
 * If there are multiple images, shows a 4-column thumbnail strip below.
 * Clicking the hero image or any thumbnail opens a zoom modal.
 * Non-destructive crop coordinates are applied via getCropStyle.
 */
export function ProductAdminImageGrid({
  images,
  productName,
}: ProductAdminImageGridProps) {
  const t = useTranslations("products.ui.imageGallery");

  const primaryIndex = images.findIndex((img) => img.isPrimary);
  const [selectedIndex, setSelectedIndex] = useState(
    primaryIndex >= 0 ? primaryIndex : 0,
  );
  const [isZoomed, setIsZoomed] = useState(false);

  if (!images || images.length === 0) {
    return <ProductImagesEmptyState />;
  }

  const selectedImage = images[selectedIndex];
  const showThumbnails = images.length > 1;
  const thumbnails = images.slice(0, 4);
  const remaining = images.length - 4;

  return (
    <>
      <div
        className={cn("grid", showThumbnails && "grid-cols-[5fr_1fr] gap-3")}
      >
        {/* Hero image — overflow-hidden already present on button */}
        {/* Exception: the whole image is the click target (it opens the zoom) */}
        <button
          className={cn("relative w-full aspect-video overflow-hidden bg-muted", FIELD_RADIUS_CLASSNAME)}
          onClick={() => setIsZoomed(true)}
          aria-label={t("expandedImageAria", { name: productName })}
        >
          <Image
            src={selectedImage.url}
            alt={selectedImage.altText || productName}
            fill
            className={resolveCropCoords(selectedImage) ? undefined : "object-cover"}
            style={getCropStyle(resolveCropCoords(selectedImage))}
            sizes="100vw"
            priority
          />
        </button>

        {/* Thumbnail strip — only when there are multiple images */}
        {showThumbnails && (
          <div className="flex flex-col gap-2">
            {thumbnails.map((image, index) => {
              const isLastAndHasMore = index === 3 && remaining > 0;
              const isSelected = index === selectedIndex;

              return (
                // Exception: a thumbnail is an image that selects itself, not a labelled button
                <button
                  key={image.id}
                  className={cn(
                    "relative aspect-square overflow-hidden bg-muted transition-all",
                    FIELD_RADIUS_CLASSNAME,
                    !isSelected && "opacity-30 hover:opacity-100",
                  )}
                  onClick={() => setSelectedIndex(index)}
                  aria-label={t("thumbnailAria", {
                    index: index + 1,
                    name: productName,
                  })}
                >
                  {/* overflow-hidden is on the button itself above */}
                  <Image
                    src={image.url}
                    alt={image.altText || productName}
                    fill
                    className={resolveCropCoords(image) ? undefined : "object-cover"}
                    style={getCropStyle(resolveCropCoords(image))}
                    sizes="25vw"
                  />
                  {isSelected && (
                    <span className={cn("pointer-events-none absolute inset-0 ring-2 ring-inset ring-primary", FIELD_RADIUS_CLASSNAME)} />
                  )}
                  {isLastAndHasMore && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <span className="text-sm font-semibold text-white">
                        +{remaining}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Zoom viewer — shows the uncropped full image for inspection */}
      <ImageLightbox
        open={isZoomed}
        onOpenChange={setIsZoomed}
        src={selectedImage.url}
        alt={selectedImage.altText || productName}
        title={t("expandedAria")}
      />
    </>
  );
}
