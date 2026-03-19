import { notFound } from 'next/navigation';

import { getProductAdminImagesAction } from '@/features/products/actions/get-product-admin-images.action';
import { ProductImageGallery } from '@/features/products/components/product-image-gallery';
import type { ProductAdminImagesFetcherProps } from '@/features/products/types/components';

/**
 * Async server component — fetches product images and renders the gallery.
 * Wrapped in a Suspense boundary by the parent with ProductAdminImagesSkeleton.
 */
export async function ProductAdminImagesFetcher({ productId, subdomain }: ProductAdminImagesFetcherProps) {
  const result = await getProductAdminImagesAction(productId, subdomain);

  if (result.hasError || !result.payload) notFound();

  return (
    <div className="max-h-90 overflow-hidden rounded-lg">
      <ProductImageGallery
        images={result.payload.images}
        productName={result.payload.name}
      />
    </div>
  );
}
