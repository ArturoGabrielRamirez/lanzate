import { Suspense } from 'react';

import { ContainerInner } from '@/features/global/components/container';
import { getProductAdminInfoAction } from '@/features/products/actions/get-product-admin-info.action';
import { ProductAdminDetailContent } from '@/features/products/components/admin-detail/product-admin-detail-content';
import type { ProductAdminDetailPageProps } from '@/features/products/types/components';

import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: ProductAdminDetailPageProps): Promise<Metadata> {
  const { productId, subdomain } = await params;

  const result = await getProductAdminInfoAction(productId, subdomain);
  return { title: result.payload?.name ?? 'Producto' };
}

/**
 * Admin Product Detail Page
 *
 * Displays the full product detail view for store owners:
 * - Header: image gallery (left) + basic product info (right)
 * - Tabs: Variantes, Envío/Digital, Sucursales, Actividad
 *
 * Data fetching is delegated to ProductAdminDetailContent, where each
 * section (images, info, variants) fetches independently behind its own Suspense.
 *
 * Security: auth + store ownership verification are handled inside each action/service.
 */
export default async function ProductAdminDetailPage({ params }: ProductAdminDetailPageProps) {
  const { subdomain, productId } = await params;

  return (
    <ContainerInner className="grow py-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <ProductAdminDetailContent productId={productId} subdomain={subdomain} />
      </Suspense>
    </ContainerInner>
  );
}
