import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { StaleShiftsHomeCard } from '@/features/cash-registers/components/admin/stale-shifts-home-card';
import { STALE_CASH_SHIFT_AFTER_MS } from '@/features/cash-registers/constants/cash-registers.constants';
import { listStaleCashShiftsData } from '@/features/cash-registers/data/list-stale-cash-shifts.data';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data';
import { SavedCopyBanner } from '@/features/offline/components/saved-copy-banner';
import { OperationsOnboardingAutoStart } from '@/features/onboarding/components/operations-onboarding-auto-start';
import { getBranchesSetupStatusAction } from '@/features/stores/actions/get-branches-setup-status.action';
import { getStoreDetailAction } from '@/features/stores/actions/get-store-detail.action';
import { AdminPanelSection } from '@/features/stores/components/admin-panel-section';
import { BranchSetupChecklist } from '@/features/stores/components/branch-setup-checklist';
import { FirstProductCallout } from '@/features/stores/components/first-product-callout';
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
 *
 * Stage 15 (cash registers, spec §4.13): the card of shifts open for more
 * than 24 h, only inside the release flag.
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

  const staleShifts = isCashRegistersAvailable(store.id)
    ? await listStaleCashShiftsData(store.id, STALE_CASH_SHIFT_AFTER_MS)
    : [];

  const mpConnection = await getStoreMpConnectionData(store.id);
  const mpHref = mpConnection?.status === 'CONNECTED'
    ? `/stores/${subdomain}/settings/payments/mp-account`
    : `/stores/${subdomain}/settings/payments`;

  // One read for both parts of the checklist (an error draws neither, as before)
  const setupResult = await getBranchesSetupStatusAction(store.id);
  const setupStatuses = setupResult.hasError ? [] : (setupResult.payload ?? []);

  return (
    <div className="@container w-full">
      {/* Only when this page is the copy saved on the device (offline stage 6) */}
      <div className="mb-4 empty:hidden">
        <SavedCopyBanner />
      </div>
      <StaleShiftsHomeCard shifts={staleShifts} storeId={store.id} subdomain={subdomain} />
      <FirstProductCallout storeId={store.id} productCount={productCount} />
      {/* Payment methods warnings: full width, right under the first product card */}
      <BranchSetupChecklist storeId={store.id} part="payment" statuses={setupStatuses} />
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
        <BranchSetupChecklist storeId={store.id} part="setup" statuses={setupStatuses} />
      </div>
    </div>
  );
}
