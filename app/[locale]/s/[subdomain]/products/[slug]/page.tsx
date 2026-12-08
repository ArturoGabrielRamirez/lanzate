/**
 * Product Detail Page
 *
 * Server component for displaying individual product details.
 * Uses Next.js 16 generateMetadata for SEO optimization.
 * Implements ISR for performance with 1-hour revalidation.
 *
 * Features:
 * - SEO metadata generation
 * - Product image gallery
 * - Variant selection with Add to Cart integration
 * - Reviews display
 * - Structured data (JSON-LD)
 * - Sale event price resolution (Best Deal Wins)
 */

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { getProductLikeCountData } from '@/features/likes/data';
import { getProductBySlugAction } from '@/features/products/actions';
import { getProductReviewsData } from '@/features/products/data/get-product-reviews.data';
import type { ProductDetailPageProps } from '@/features/products/types/components';
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service';
import { ProductAddToCartSection } from '@/features/storefront/components/product-add-to-cart-section';
import { ProductReviews } from '@/features/storefront/components/product-reviews';
import { StorefrontImageGallery } from '@/features/storefront/components/storefront-image-gallery';
import { StorefrontLikeButton } from '@/features/storefront/components/storefront-like-button';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title';
import { STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants';
import { getStorefrontAvailabilityData } from '@/features/storefront/orders/data/get-storefront-availability.data';
import type { StorefrontVariant } from '@/features/storefront/types/storefront.types';
import { toStorefrontVariant } from '@/features/storefront/utils/to-storefront-variant';
import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains';

import type { Metadata } from 'next';

/**
 * Generate SEO metadata for product detail page
 *
 * Uses product SEO fields or falls back to product data.
 * Generates OpenGraph tags, canonical URLs, and structured data.
 */
export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { subdomain, slug } = await params;
  const t = await getTranslations('storefront.meta');

  // Get product data for metadata generation
  const productResult = await getProductBySlugAction(slug, subdomain);

  if (productResult.hasError || !productResult.payload) {
    return {
      title: t('productNotFound'),
      description: t('productNotFoundDesc'),
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const product = productResult.payload;

  // Derive OG fields — prefer SEO-specific fields, fall back to product data
  const ogTitle = product.seoTitle || product.name;
  const ogDescription = product.seoDescription || product.description;

  // Use first product image as OG image; omit the images key entirely when absent
  const ogImageUrl = product.images?.[0]?.url ?? null;

  return {
    title: product.seoTitle || product.name,
    description: product.seoDescription || product.description,
    openGraph: {
      title: ogTitle,
      description: ogDescription ?? undefined,
      type: 'website',
      url: `https://${subdomain}.${ROOT_DOMAIN}/s/${subdomain}/products/${slug}`,
      ...(ogImageUrl !== null && {
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: product.name }],
      }),
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
      ...(ogImageUrl !== null && {
        images: [ogImageUrl],
      }),
    },
    alternates: {
      canonical: `/s/${subdomain}/products/${slug}`,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
      },
    },
  };
}

/**
 * Product detail page with ISR
 */
export default async function ProductDetailPage({
  params,
  searchParams,
}: ProductDetailPageProps) {
  const { subdomain, slug } = await params;
  const { variant: initialVariantId } = await searchParams;
  const t = await getTranslations('storefront');

  const productResult = await getProductBySlugAction(slug, subdomain);

  if (productResult.hasError || !productResult.payload) {
    notFound();
  }

  const product = productResult.payload;

  const productVariants = product.variants ?? [];

  // Campaign prices (single price rule) and online availability (M25), each in
  // one batch. Availability is refreshed live in the browser; this is the
  // first paint.
  const [eventPrices, availability, likeCount] = await Promise.all([
    resolveEffectivePricesBatch(
      productVariants.map((v) => ({ variantId: v.id, productId: product.id })),
      product.storeId,
    ).catch(() => null),
    getStorefrontAvailabilityData(productVariants.map((v) => v.id), product.storeId),
    // First paint of the heart's total; the cached page can show it a little old until the person toggles
    getProductLikeCountData(product.id),
  ]);

  // Only what the selector and "Add to cart" use reaches the browser (A6):
  // no cost, barcode or per-branch stock — just the online availability.
  const serializedVariants: StorefrontVariant[] = productVariants.map((v) =>
    toStorefrontVariant(
      {
        id: v.id,
        productId: v.productId,
        sku: v.sku,
        price: Number(v.price),
        attributeValues: v.attributeValues.map((av) => ({
          value: av.attributeValue.value,
          attribute: {
            name: av.attributeValue.attribute.name,
            type: av.attributeValue.attribute.type,
          },
        })),
      },
      availability[v.id],
      eventPrices?.get(v.id),
    ),
  );

  const reviewsPage = await getProductReviewsData(product.id);

  return (
    <StorefrontContainer innerClassName="py-8">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left Column - Images and Gallery */}
        <div className="space-y-4">
          <Suspense
            fallback={<div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />}
          >
            <StorefrontImageGallery
              images={product.images || []}
              productName={product.name}
            />
          </Suspense>
        </div>

        {/* Right Column - Product Info */}
        <div className="space-y-6">
          {/* Product Name and Variant + Cart section */}
          <div>
            <div className="flex items-start justify-between gap-3">
              <StorefrontTitle as="h1" size="lg">
                {product.name}
              </StorefrontTitle>
              <StorefrontLikeButton kind="product" productId={product.id} initialCount={likeCount} className="shrink-0" />
            </div>

            {/* Variant selector + Add to Cart as a composed client section */}
            <ProductAddToCartSection
              variants={serializedVariants}
              productName={product.name}
              subdomain={subdomain}
              initialVariantId={initialVariantId}
            />
          </div>

          {/* Description */}
          {product.description && (
            <div>
              <StorefrontTitle as="h2" size="xs" className="mb-2">
                {t('product.descriptionHeading')}
              </StorefrontTitle>
              <div className="prose prose-sm" style={STOREFRONT_MUTED_TEXT_STYLE}>
                <p>{product.description}</p>
              </div>
            </div>
          )}

          {/* Reviews */}
          <div>
            <Suspense
              fallback={
                <div className="space-y-2 animate-pulse">
                  <div className="h-4 w-full rounded bg-muted" />
                </div>
              }
            >
              <ProductReviews
                productId={product.id}
                initialReviews={reviewsPage.reviews}
                averageRating={reviewsPage.averageRating}
                totalReviews={reviewsPage.total}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </StorefrontContainer>
  );
}

/**
 * ISR backstop. Stock is read live in the browser (M25) and campaign/product
 * changes regenerate the store's pages on demand (M28); this only bounds how
 * stale a page can get if a campaign starts or ends by date and the scheduled
 * revalidation isn't running.
 */
export const revalidate = 600; // 10 minutes in seconds
