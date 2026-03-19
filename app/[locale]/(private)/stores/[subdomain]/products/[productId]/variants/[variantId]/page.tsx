import { Suspense } from 'react';

import { ContainerInner } from '@/features/global/components/container';
import { getVariantAdminDetailAction } from '@/features/products/actions/get-variant-admin-detail.action';
import { VariantAdminDetailFetcher } from '@/features/products/components/admin-detail/variant-admin-detail-fetcher';
import type { ProductVariantAdminDetailPageProps } from '@/features/products/types/components';

import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: ProductVariantAdminDetailPageProps): Promise<Metadata> {
  const { variantId, subdomain } = await params;

  const result = await getVariantAdminDetailAction(variantId, subdomain);
  return { title: result.payload?.sku ?? 'Variante' };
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
  const { subdomain, productId, variantId } = await params;

  return (
    <ContainerInner className="grow">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>
        <VariantAdminDetailFetcher
          variantId={variantId}
          productId={productId}
          subdomain={subdomain}
        />
      </Suspense>
    </ContainerInner>
  );
}
