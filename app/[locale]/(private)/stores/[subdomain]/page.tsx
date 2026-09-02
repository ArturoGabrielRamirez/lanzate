import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { getStoreDetailAction } from '@/features/stores/actions/get-store-detail.action';
import { AdminPanelSection } from '@/features/stores/components/admin-panel-section';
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
  const { subdomain, locale } = await params;

  // Auth is handled by the parent layout

  // Fetch all store detail page data
  const result = await getStoreDetailAction(subdomain);

  // Layout already guards against no-access users (calls notFound).
  // If we reach here with an error it means the user is an employee (not owner).
  if (result.hasError || !result.payload) {
    redirect(`/${locale}/stores/${subdomain}/orders`);
  }

  const { store, products, productCount, branchCount, runningEventsCount } = result.payload;

  return (
    <div className="flex flex-col gap-4">
      <BranchSetupChecklist storeId={store.id} />
      <AdminPanelSection
        subdomain={subdomain}
        productCount={productCount}
        branchCount={branchCount}
        runningEventsCount={runningEventsCount}
      />
      <StoreDetail
        store={store}
        products={products}
        productCount={productCount}
        branchCount={branchCount}
      />
    </div>
  );
}
