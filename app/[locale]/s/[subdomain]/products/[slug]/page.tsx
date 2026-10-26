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

import { Container } from '@/features/global/components/container';
import { Title } from '@/features/global/components/typography/title/title';
import { getProductBySlugAction } from '@/features/products/actions';
import { ProductImageGallery } from '@/features/products/components/product-image-gallery';
import { ProductReviews } from '@/features/products/components/product-reviews';
import { getProductReviewsData } from '@/features/products/data/get-product-reviews.data';
import type { ProductDetailPageProps } from '@/features/products/types/components';
import type { VariantWithRelations } from '@/features/products/types/product-detail.types';
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service';
import { ProductAddToCartSection } from '@/features/storefront/components/product-add-to-cart-section';
import { getStoreMainBranchData } from '@/features/storefront/orders/data/get-store-main-branch.data';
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

  // Fetch product data and main branch in parallel
  const [productResult] = await Promise.all([
    getProductBySlugAction(slug, subdomain),
  ]);

  if (productResult.hasError || !productResult.payload) {
    notFound();
  }

  const product = productResult.payload;

  // Fetch main branch now that we have storeId
  const branchId = await getStoreMainBranchData(product.storeId);

  // Serialize Prisma Decimals and flatten attributeValues before passing
  // variants to client components. Also resolve event prices in parallel.
  const baseVariants: VariantWithRelations[] = (product.variants ?? []).map((v) => ({
    ...v,
    price: Number(v.price),
    promotionalPrice: v.promotionalPrice != null ? Number(v.promotionalPrice) : null,
    cost: v.cost != null ? Number(v.cost) : null,
    attributeValues: v.attributeValues.map((av) => ({
      value: av.attributeValue.value,
      attribute: {
        name: av.attributeValue.attribute.name,
        type: av.attributeValue.attribute.type,
      },
    })),
  }));

  // Resolve campaign prices for all variants in one batch (single price rule)
  const eventPrices = await resolveEffectivePricesBatch(
    baseVariants.map((v) => ({ variantId: v.id, productId: product.id })),
    product.storeId,
  ).catch(() => null);

  const serializedVariants: VariantWithRelations[] = baseVariants.map((v) => {
    const resolved = eventPrices?.get(v.id);
    return {
      ...v,
      activeEventPrice: resolved?.saleEventId ? resolved.effectivePrice : null,
      activeEventName: resolved?.saleEventId ? resolved.eventName : null,
    };
  });

  const reviewsPage = await getProductReviewsData(product.id);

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
          {/* Product Name and Variant + Cart section */}
          <div>
            <Title as="h1" size="lg" className="border-none pb-0" style={{ color: 'var(--sf-text)' }}>
              {product.name}
            </Title>

            {/* Variant selector + Add to Cart as a composed client section */}
            <ProductAddToCartSection
              variants={serializedVariants}
              productName={product.name}
              storeId={product.storeId}
              branchId={branchId}
              initialVariantId={initialVariantId}
            />
          </div>

          {/* Description */}
          {product.description && (
            <div>
              <h2
                className="text-lg font-semibold mb-2"
                style={{ color: 'var(--sf-text)' }}
              >
                {t('product.descriptionHeading')}
              </h2>
              <div
                className="prose prose-sm"
                style={{ color: 'color-mix(in srgb, var(--sf-text) 70%, transparent)' }}
              >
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
    </Container>
  );
}

/**
 * Enable ISR for product pages
 * Revalidate every hour to keep prices and inventory fresh
 */
export const revalidate = 3600; // 1 hour in seconds
