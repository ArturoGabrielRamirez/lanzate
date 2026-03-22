import { notFound } from 'next/navigation';

import { getProductAdminImagesAction } from '@/features/products/actions/get-product-admin-images.action';
import { ProductAdminImageGrid } from '@/features/products/components/admin-detail/product-admin-image-grid';
import { ProductImageGallery } from '@/features/products/components/product-image-gallery';
import type { ProductAdminImagesFetcherProps } from '@/features/products/types/components';

/**
 * Async server component — fetches product images and renders the gallery.
 * Wrapped in a Suspense boundary by the parent with ProductAdminImagesSkeleton.
 *
 * Desktop: full carousel gallery.
 * Mobile: compact 4-column image grid (rendered at the bottom of the info column via DOM order).
 */
export async function ProductAdminImagesFetcher({ productId, subdomain }: ProductAdminImagesFetcherProps) {
  const result = await getProductAdminImagesAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  const { images, name } = result.payload;

  return (
    <>
      {/* Desktop: full carousel gallery */}
      <div className="hidden md:block max-h-90 overflow-hidden rounded-lg">
        <ProductImageGallery images={images} productName={name} />
      </div>

      {/* Mobile: compact 4-col grid */}
      <div className="md:hidden">
        <ProductAdminImageGrid images={images} productName={name} />
      </div>
    </>
  );
}
