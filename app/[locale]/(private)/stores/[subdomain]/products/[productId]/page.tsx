import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { ContainerInner } from '@/features/global/components/container';
import { getProductAdminDetailAction } from '@/features/products/actions';
import { ProductAdminDetailContent } from '@/features/products/components/admin-detail/product-admin-detail-content';
import type { ProductAdminDetailPageProps } from '@/features/products/types/components';

import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: ProductAdminDetailPageProps): Promise<Metadata> {
  const { productId, subdomain } = await params;

  const result = await getProductAdminDetailAction(productId, subdomain);
  return { title: result.payload?.name ?? 'Producto' };
}

/**
 * Admin Product Detail Page
 *
 * Displays the full product detail view for store owners:
 * - Header: image gallery (left) + basic product info (right)
 * - Tabs: Variantes, Envío/Digital, Sucursales, Actividad
 *
 * Security: auth + store ownership verification are handled inside the action/service layer.
 */
export default async function ProductAdminDetailPage({ params }: ProductAdminDetailPageProps) {
  const { subdomain, productId } = await params;

  const result = await getProductAdminDetailAction(productId, subdomain);
  if (result.hasError || !result.payload) notFound();

  return (
    <ContainerInner className="grow py-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
        <ProductAdminDetailContent product={result.payload} />
      </Suspense>
    </ContainerInner>
  );
}
