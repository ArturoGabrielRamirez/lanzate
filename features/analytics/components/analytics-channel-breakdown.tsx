import { MonitorSmartphone, Store } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import type { AnalyticsChannelBreakdownProps } from '@/features/analytics/types';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Analytics Channel Breakdown
 *
 * Server component — receives pre-fetched channel data as props.
 * Renders two stat tiles (POS and Storefront) showing order count and revenue per channel.
 * Follows the BranchStockSummary grid pattern.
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

  const tiles = [
    {
      key: 'POS',
      icon: <MonitorSmartphone className="size-5" />,
      label: t('channels.POS'),
      data: posData,
    },
    {
      key: 'STOREFRONT',
      icon: <Store className="size-5" />,
      label: t('channels.STOREFRONT'),
      data: storefrontData,
    },
  ] as const;

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<MonitorSmartphone className="size-4" />}
        title={t('channels.title')}
      />
      <BaseCardContent>
        <section className="grid grid-cols-2 gap-3 p-3">
          {tiles.map((tile) => (
            <Item
              key={tile.key}
              padding="md"
              grainy
              layout="vertical"
              size="md"
              rounded="md"
              icon={tile.icon}
              iconVariant={tile.data.orderCount > 0 ? 'primary' : 'muted'}
              label={formatCurrency(tile.data.revenue)}
              description={
                `${tile.label} · ${tile.data.orderCount} ${t('channels.orderCount')}`
              }
              className="w-full"
            />
          ))}
        </section>
      </BaseCardContent>
    </BaseCard>
  );
}
