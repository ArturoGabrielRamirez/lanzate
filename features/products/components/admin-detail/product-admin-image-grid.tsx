'use client';

import { Package, X } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { ProductImage } from '@/features/products/types';

interface ProductAdminImageGridProps {
  images: ProductImage[];
  productName: string;
}

/**
 * ProductAdminImageGrid
 *
 * Mobile-only compact image grid. Shows up to 4 images in a 4-column grid.
 * If there are more than 4, the 4th cell shows a "+N" overlay.
 * Clicking any cell opens a simple zoom modal.
 */
export function ProductAdminImageGrid({ images, productName }: ProductAdminImageGridProps) {
  const t = useTranslations('products.ui.imageGallery');
  const [zoomedIndex, setZoomedIndex] = useState<number | null>(null);

  if (!images || images.length === 0) {
    return (
      <div className="flex h-16 w-full items-center justify-center rounded-lg bg-muted">
        <Package className="h-6 w-6 text-muted-foreground/50" />
      </div>
    );
  }

  const displayImages = images.slice(0, 4);
  const remaining = images.length - 4;
  const zoomedImage = zoomedIndex !== null ? images[zoomedIndex] : null;

  return (
    <>
      <div className="grid grid-cols-4 gap-2">
        {displayImages.map((image, index) => {
          const isLastAndHasMore = index === 3 && remaining > 0;

          return (
            <button
              key={image.id}
              className="relative aspect-square overflow-hidden rounded-md bg-muted"
              onClick={() => setZoomedIndex(index)}
              aria-label={t('thumbnailAria', { index: index + 1, name: productName })}
            >
              <Image
                src={image.url}
                alt={image.altText || productName}
                fill
                className="object-cover"
                sizes="25vw"
              />
              {isLastAndHasMore && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                  <span className="text-sm font-semibold text-white">+{remaining}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setZoomedIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t('expandedAria')}
        >
          <div className="relative max-h-[90vh] max-w-[90vw]">
            <Image
              src={zoomedImage.url}
              alt={zoomedImage.altText || productName}
              width={1200}
              height={1200}
              className="max-h-[90vh] max-w-[90vw] object-contain"
              priority
            />
            <button
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
              onClick={() => setZoomedIndex(null)}
              aria-label={t('closeExpandedAria')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
