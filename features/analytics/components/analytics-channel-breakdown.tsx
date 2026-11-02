import { MonitorSmartphone, Store } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import type { AnalyticsChannelBreakdownProps } from '@/features/analytics/types';
import { BaseCard } from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Analytics Channel Breakdown
 *
 * Server component — receives pre-fetched channel data as props. A slim strip with one cell per
 * channel (POS and Storefront): the revenue and the order count of each. It sits under the sales
 * chart and is a single line, so it takes little of the page.
 */
export async function AnalyticsChannelBreakdown({ channels }: AnalyticsChannelBreakdownProps) {
  const t = await getTranslations('store.analytics');

  const posData = channels.find((c) => c.channel === 'POS') ?? {
    channel: 'POS',
    orderCount: 0,
    revenue: 0,
  };

  const storefrontData = channels.find((c) => c.channel === 'STOREFRONT') ?? {
    channel: 'STOREFRONT',
    orderCount: 0,
    revenue: 0,
  };

  const cells = [
    {
      key: 'POS',
      icon: <MonitorSmartphone className="size-4" />,
      label: t('channels.POS'),
      data: posData,
    },
    {
      key: 'STOREFRONT',
      icon: <Store className="size-4" />,
      label: t('channels.STOREFRONT'),
      data: storefrontData,
    },
  ] as const;

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy>
      <section aria-label={t('channels.title')} className="grid grid-cols-2 divide-x divide-border">
        {cells.map((cell) => (
          <div key={cell.key} className="flex items-center gap-3 px-3 py-2.5">
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-md ${
                cell.data.orderCount > 0 ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
              }`}
            >
              {cell.icon}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <Text size="xs" className="truncate">{cell.label}</Text>
              <span className="truncate">
                <span className="text-base font-semibold tabular-nums">{formatCurrency(cell.data.revenue)}</span>
                <span className="ml-2 text-[10px] text-muted-foreground">
                  {cell.data.orderCount} {t('channels.orderCount')}
                </span>
              </span>
            </div>
          </div>
        ))}
      </section>
    </BaseCard>
  );
}
