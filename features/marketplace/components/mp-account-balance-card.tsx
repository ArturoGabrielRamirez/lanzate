import { useTranslations } from 'next-intl';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Badge } from '@/features/shadcn/components/ui/badge';
import type { MpAccountBalance } from '@/features/marketplace/types/marketplace.types';

interface MpAccountBalanceCardProps {
  balance: MpAccountBalance;
  lastUpdated: Date;
}

function formatCurrency(amount: number, currencyId: string): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: currencyId }).format(amount);
}

export function MpAccountBalanceCard({ balance, lastUpdated }: MpAccountBalanceCardProps) {
  const t = useTranslations('store.marketplace.accountDashboard.balanceCard');

  return (
    <BaseCard variant="default" rounded="md">
      <BaseCardHeader
        title={t('title')}
        action={<Badge variant="outline">{balance.currency_id}</Badge>}
      />
      <BaseCardContent className="flex flex-col gap-3">
        <div className="flex justify-between gap-2 items-baseline">
          <span className="text-sm text-muted-foreground">{t('available')}</span>
          <span className="text-base font-semibold">{formatCurrency(balance.available_balance, balance.currency_id)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-sm text-muted-foreground">{t('pending')}</span>
          <span className="text-sm font-medium">{formatCurrency(balance.unavailable_balance, balance.currency_id)}</span>
        </div>
        <div className="flex justify-between gap-2 border-t border-border pt-3">
          <span className="text-sm text-muted-foreground">{t('total')}</span>
          <span className="text-sm font-medium">{formatCurrency(balance.total_amount, balance.currency_id)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {t('lastUpdated', { time: lastUpdated.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) })}
        </p>
      </BaseCardContent>
    </BaseCard>
  );
}
