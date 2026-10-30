import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data';
import { OperationsOnboardingAutoStart } from '@/features/onboarding/components/operations-onboarding-auto-start';
import { getStoreDetailAction } from '@/features/stores/actions/get-store-detail.action';
import { AdminPanelSection } from '@/features/stores/components/admin-panel-section';
import { BranchSetupChecklist } from '@/features/stores/components/branch-setup-checklist';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.storePageHeader');
  const tDesc = await getTranslations('store.meta.dashboard');

  return {
    title: tTitle('myStore'),
    description: tDesc('description'),
  };
}

/**
 * Mi Tienda — Inicio
 *
 * Owner-only overview (store stats + branch setup checklist), the former
 * store root page. Employees who navigate here directly are sent to
 * Sucursales instead, preserving Operaciones' pre-merge behavior for them.
 */
export default async function OperationsPage({ params }: StorefrontPageProps) {
  const { subdomain, locale } = await params;

  // Auth is handled by the parent layout

  const result = await getStoreDetailAction(subdomain);

  // Layout already guards against no-access users (calls notFound).
  // If we reach here with an error it means the user is an employee (not owner).
  if (result.hasError || !result.payload) {
    redirect(`/${locale}/stores/${subdomain}/operations/branches`);
  }

  const { store, productCount, branchCount, runningEventsCount, expiryAlertCount } = result.payload;

  const mpConnection = await getStoreMpConnectionData(store.id);
  const mpHref = mpConnection?.status === 'CONNECTED'
    ? `/stores/${subdomain}/settings/payments/mp-account`
    : `/stores/${subdomain}/settings/payments`;

  return (
    <div className="@container w-full">
      <div className="flex flex-col-reverse gap-4 @6xl:flex-row">
        <OperationsOnboardingAutoStart />
        <AdminPanelSection
          subdomain={subdomain}
          productCount={productCount}
          branchCount={branchCount}
          runningEventsCount={runningEventsCount}
          expiryAlertCount={expiryAlertCount}
          mpHref={mpHref}
        />
        <BranchSetupChecklist storeId={store.id} />
      </div>
    </div>
  );
}
