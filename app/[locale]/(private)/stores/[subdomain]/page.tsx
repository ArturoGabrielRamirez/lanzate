import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { getStoreDetailAction } from '@/features/stores/actions/get-store-detail.action';
import { BranchSetupChecklist } from '@/features/stores/components/branch-setup-checklist';
import { StoreDetail } from '@/features/stores/components/store-detail';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.storePageHeader');
  const tDesc = await getTranslations('store.meta.dashboard');

  return {
    title: tTitle('dashboard'),
    description: tDesc('description'),
  };
}

/**
 * Store Detail Page
 *
 * Displays detailed information about a store owned by the user.
 * Verifies ownership before showing store data.
 */
export default async function StoreDetailPage({ params }: StorefrontPageProps) {
  const { subdomain } = await params;

  // Auth is handled by the parent layout

  // Fetch all store detail page data
  const result = await getStoreDetailAction(subdomain);

  // Handle not found
  if (result.hasError || !result.payload) {
    notFound();
  }

  const { store, products, productCount, branchCount } = result.payload;

  return (
    <div className="dark:bg-background flex flex-col gap-4">
      <BranchSetupChecklist storeId={store.id} />
      <StoreDetail
        store={store}
        products={products}
        productCount={productCount}
        branchCount={branchCount}
      />
    </div>
  );
}
