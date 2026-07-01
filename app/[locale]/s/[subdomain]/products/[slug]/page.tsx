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
 * - Variant selection
 * - Reviews display
 * - Structured data (JSON-LD)
 */

import { notFound } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Container } from '@/features/global/components/container';
import { getProductBySlugAction } from '@/features/products/actions';
import { ProductImageGallery } from '@/features/products/components/product-image-gallery';
import { ProductReviews } from '@/features/products/components/product-reviews';
import { ProductVariantSection } from '@/features/products/components/product-variant-section';
import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains';
import type { ProductDetailPageProps, ProductDetailContentProps } from '@/features/products/types/components';
import type { VariantWithRelations } from '@/features/products/types/product-detail.types';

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
      description: ogDescription,
      type: 'product',
      siteName: product.store?.name,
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
 * Main product detail content component
 */
function ProductDetailContent({ product, storeSubdomain: _storeSubdomain }: ProductDetailContentProps) {
  const t = useTranslations('storefront');
  const averageRating = 4.5; // TODO: Calculate from reviews
  const totalReviews = 23; // TODO: Get from reviews count

  return (
    <Container innerClassName="py-8">
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left Column - Images and Gallery */}
        <div className="space-y-4">
          <Suspense
            fallback={<div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />}
          >
            <ProductImageGallery
              images={product.images || []}
              productName={product.name}
            />
          </Suspense>
        </div>

        {/* Right Column - Product Info */}
        <div className="space-y-6">
          {/* Product Name, Price, and Variant Selectors */}
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {product.name}
            </h1>
            <ProductVariantSection
              variants={(product.variants || []) as VariantWithRelations[]}
            />
          </div>

          {/* Description */}
          {product.description && (
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                {t('product.descriptionHeading')}
              </h2>
              <div className="prose prose-sm text-muted-foreground">
                <p>{product.description}</p>
              </div>
            </div>
          )}

          {/* Reviews */}
          <div>
            <Suspense
              fallback={<div className="space-y-2 animate-pulse"><div className="h-4 w-full rounded bg-muted" /></div>}
            >
              <ProductReviews
                productId={product.id}
                initialReviews={[]} // TODO: Load reviews
                averageRating={averageRating}
                totalReviews={totalReviews}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </Container>
  );
}

/**
 * Product detail page with ISR
 */
export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { subdomain, slug } = await params;

  // Fetch product data
  const productResult = await getProductBySlugAction(slug, subdomain);

  if (productResult.hasError || !productResult.payload) {
    notFound();
  }

  return (
    <ProductDetailContent
      product={productResult.payload}
      storeSubdomain={subdomain}
    />
  );
}

/**
 * Enable ISR for product pages
 * Revalidate every hour to keep prices and inventory fresh
 */
export const revalidate = 3600; // 1 hour in seconds
