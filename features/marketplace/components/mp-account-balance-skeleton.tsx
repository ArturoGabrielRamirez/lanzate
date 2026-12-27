import { useTranslations } from 'next-intl';

import { SettingsSection } from '@/features/global/components/settings-section';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function MpAccountBalanceSkeleton() {
  const t = useTranslations('store.marketplace.accountDashboard.balanceCard');

  return (
    <SettingsSection tag={t('tag')} title={t('title')}>
      <div className="flex justify-between gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-5 w-28" />
      </div>
      <div className="flex justify-between gap-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="border-t border-border pt-3 flex justify-between gap-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-28" />
      </div>
      <Skeleton className="h-3 w-40" />
    </SettingsSection>
  );
}
