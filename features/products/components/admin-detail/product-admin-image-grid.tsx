"use client";

import { Package, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Typography } from "@/features/global/components/typography/typography/typography";
import type { CropCoords } from "@/features/global/types/media.types";
import { getCropStyle } from "@/features/global/utils/media/crop-css";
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
    return (
      <div className="flex flex-col gap-2 h-36 w-full items-center justify-center rounded-lg bg-muted opacity-50 border border-dashed border-primary">
        <Package className="h-6 w-6 text-muted-foreground/50" />
        <Typography variant="muted">No image set yet</Typography>
      </div>
    );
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
        <button
          className="relative w-full aspect-video overflow-hidden rounded-xl bg-muted"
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
                <button
                  key={image.id}
                  className={`relative aspect-square overflow-hidden rounded-md bg-muted transition-all ${
                    isSelected
                      ? "ring-2 ring-primary ring-offset-1"
                      : "opacity-30 hover:opacity-100"
                  }`}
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

      {/* Zoom modal — shows uncropped full image for inspection */}
      {isZoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setIsZoomed(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t("expandedAria")}
        >
          <div className="relative max-h-[90vh] max-w-[90vw]">
            <Image
              src={selectedImage.url}
              alt={selectedImage.altText || productName}
              width={1200}
              height={1200}
              className="max-h-[90vh] max-w-[90vw] object-contain"
              priority
            />
            <button
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
              onClick={() => setIsZoomed(false)}
              aria-label={t("closeExpandedAria")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
