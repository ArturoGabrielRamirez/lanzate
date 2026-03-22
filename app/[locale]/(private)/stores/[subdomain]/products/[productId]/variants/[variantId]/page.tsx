import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { ContainerInner } from '@/features/global/components/container';
import { PageHeader } from '@/features/global/components/page-header/page-header';
import type { BreadcrumbEntry } from '@/features/global/types/page-header.types';
import { getVariantAdminDetailAction } from '@/features/products/actions/get-variant-admin-detail.action';
import { VariantAdminDetailFetcher } from '@/features/products/components/admin-detail/variant-admin-detail-fetcher';
import { PRODUCT_METADATA_MESSAGES } from '@/features/products/constants';
import type { ProductVariantAdminDetailPageProps } from '@/features/products/types/components';

import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: ProductVariantAdminDetailPageProps): Promise<Metadata> {
  const { variantId, subdomain } = await params;
  const t = await getTranslations();

  const result = await getVariantAdminDetailAction(variantId, subdomain);
  return { title: result.payload?.sku ?? t(PRODUCT_METADATA_MESSAGES.VARIANT_TITLE_FALLBACK) };
}

/**
 * Admin Variant Detail Page
 *
 * Minimal view for a single product variant:
 * - Back link to parent product
 * - Variant label + SKU + barcode
 * - Total stock with status
 * - Per-branch stock breakdown
 * - Parent product reference with link
 *
 * Security: auth + store ownership verified inside the action/service.
 */
export default async function ProductVariantAdminDetailPage({ params }: ProductVariantAdminDetailPageProps) {
  const { subdomain, productId, variantId, locale } = await params;

  // Get translations
  const t = await getTranslations('layout.bottomNav');
  const tStore = await getTranslations('store.storePageHeader');

  // Fetch variant info for PageHeader
  const variantResult = await getVariantAdminDetailAction(variantId, subdomain);
  const variant = variantResult.payload;
  const variantSku = variant?.sku ?? tStore('variantDetail');

  // Build title with format "Variant: SKU"
  const title = tStore('variantTitle', { sku: variantSku });

  // Build breadcrumbs
  const storeBase = `/${locale}/stores/${subdomain}`;
  const breadcrumbs: BreadcrumbEntry[] = [
    { label: t('stores'), href: `/${locale}/stores` },
    { label: subdomain, href: storeBase },
    { label: tStore('products'), href: `${storeBase}/products` },
    { label: tStore('productDetail'), href: `${storeBase}/products/${productId}` },
    { label: tStore('variantDetail') },
  ];

  return (
    <ContainerInner className="grow">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <div className="flex flex-col">
          <PageHeader title={title} breadcrumbs={breadcrumbs} />
          <VariantAdminDetailFetcher
            variantId={variantId}
            productId={productId}
            subdomain={subdomain}
          />
        </div>
      </Suspense>
    </ContainerInner>
  );
}
