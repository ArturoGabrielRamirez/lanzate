import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { BatchFilters } from '@/features/product-expiry/components/batch-filters';
import { BatchListFetcher } from '@/features/product-expiry/components/batch-list-fetcher';
import { BatchListSkeleton } from '@/features/product-expiry/components/batch-list-skeleton';

import type { Metadata } from 'next';

interface ExpiryPageProps {
  params: Promise<{ subdomain: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar');
  return {
    title: t('expiry'),
  };
}

/**
 * Expiry Operations Page
 *
 * Lists all product batches with expiry tracking for the store.
 * Accessible to store owners and employees with can_manage_stock permission.
 * Uses RSC streaming: BatchListFetcher is wrapped in Suspense for immediate shell render.
 */
export default async function ExpiryPage({ params, searchParams }: ExpiryPageProps) {
  const { subdomain } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

  if (!accessContext) {
    notFound();
  }

  // Accessible to owners and employees with stock management permission
  const canAccess =
    accessContext.isOwner || Boolean(accessContext.permissions?.can_manage_stock);

  if (!canAccess) {
    notFound();
  }

  const isOwnerOrAdmin = accessContext.isOwner;

  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <div className="flex flex-col gap-6">
        {/* Filters */}
        <BatchFilters />

        {/* RSC list subtree */}
        <Suspense fallback={<BatchListSkeleton />}>
          <BatchListFetcher
            storeId={accessContext.store.id}
            subdomain={subdomain}
            searchParams={resolvedSearchParams}
            isOwnerOrAdmin={isOwnerOrAdmin}
          />
        </Suspense>
      </div>
    </ContainerInner>
  );
}
