import { getTranslations } from 'next-intl/server';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { MpAccountBalanceCard } from '@/features/marketplace/components/mp-account-balance-card';
import { getMpAccountSummaryService } from '@/features/marketplace/services/get-mp-account-summary.service';
import type { MpAccountBalanceFetcherProps } from '@/features/marketplace/types/components';

export async function MpAccountBalanceFetcher({ storeId }: MpAccountBalanceFetcherProps) {
  const t = await getTranslations('store.marketplace.accountDashboard.balanceCard');
  try {
    const result = await getMpAccountSummaryService(storeId);
    return <MpAccountBalanceCard balance={result.balance} lastUpdated={new Date()} />;
  } catch {
    return (
      <BaseCard variant="default" rounded="md">
        <BaseCardHeader title={t('title')} />
        <BaseCardContent>
          <p className="text-sm text-muted-foreground text-center py-4">{t('unavailable')}</p>
        </BaseCardContent>
      </BaseCard>
    );
  }
}
