'use client';

/**
 * Store Stats Component
 *
 * Displays the user's store cards in a compact layout.
 * Shows real store data and a "New store" card for creating more.
 *
 * Features:
 * - Compact card design using shadcn Card subcomponents
 * - Real store data (name, description, date)
 * - Animated card entrance with framer-motion
 * - "New store" card with dashed border
 * - Link to see all stores
 */

import { useTranslations } from 'next-intl';

import { DashboardModeToggle } from '@/features/dashboard/components/dashboard-mode-toggle';
import { SectionHeader } from '@/features/dashboard/components/section-header';
import { DASHBOARD_STORES_ROUTE } from '@/features/dashboard/constants/routes';
import type { StoreStatsProps } from '@/features/dashboard/types';
import { StoresGrid } from '@/features/stores/components';

export function StoreStats({ stores, accountType, totalCount, userId }: StoreStatsProps) {
  const t = useTranslations('dashboard.sectionHeader');
  const hasStores = stores.length > 0;
  const lanzatitoStore = stores.find((s) => s.role === 'OWNER') ?? stores[0];
  const lanzatitoStoreId = lanzatitoStore?.id ?? '';
  const lanzatitoStoreSubdomain = lanzatitoStore?.subdomain ?? '';

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SectionHeader
        title={t('storesTitle')}
        count={totalCount}
        href={hasStores ? DASHBOARD_STORES_ROUTE : undefined}
        mobileAction={<DashboardModeToggle />}
      />
      <StoresGrid
        stores={stores}
        accountType={accountType}
        totalCount={totalCount}
        mobileLimit={2}
        showNaviCard
        lanzatitoStoreId={lanzatitoStoreId}
        lanzatitoStoreSubdomain={lanzatitoStoreSubdomain}
        lanzatitoUserId={userId}
      />
    </div>
  );
}
