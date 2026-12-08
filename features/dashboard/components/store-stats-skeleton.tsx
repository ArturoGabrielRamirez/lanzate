/**
 * Store Stats Skeleton Component
 *
 * Loading skeleton for the StoreStats component: the real section header (title,
 * "see more" link and, on mobile, the mode toggle; only the count is a gray bar)
 * and the grid of store cards (with the "new store" and Navi cards), in the same
 * frame as the loaded section so nothing shifts when the data arrives.
 */

import { useTranslations } from 'next-intl';

import { DashboardModeToggle } from '@/features/dashboard/components/dashboard-mode-toggle';
import { SectionHeader } from '@/features/dashboard/components/section-header';
import { DASHBOARD_STORES_ROUTE } from '@/features/dashboard/constants/routes';
import type { StoreStatsSkeletonProps } from '@/features/dashboard/types';
import { StoreCardsSkeleton } from '@/features/stores/components/store-cards-skeleton';

export function StoreStatsSkeleton({ storeCards, firstStore }: StoreStatsSkeletonProps) {
  const t = useTranslations('dashboard.sectionHeader');

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SectionHeader
        title={t('storesTitle')}
        loading
        href={firstStore ? undefined : DASHBOARD_STORES_ROUTE}
        mobileAction={<DashboardModeToggle />}
      />
      <StoreCardsSkeleton storeCards={storeCards} firstStore={firstStore} showNaviCard />
    </div>
  );
}
