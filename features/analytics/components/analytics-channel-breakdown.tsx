'use client';

import { ChevronDown, ChevronUp, MonitorSmartphone, Store } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { AnalyticsChannelBreakdownProps } from '@/features/analytics/types';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Analytics Channel Breakdown
 *
 * Receives the pre-fetched channel data as props and shows two stat tiles (POS and Storefront)
 * with the order count and revenue of each. It sits next to the sales chart, and the header has a
 * button to fold it down to its title when the space is needed.
 */
export function AnalyticsChannelBreakdown({ channels }: AnalyticsChannelBreakdownProps) {
  const t = useTranslations('store.analytics');
  const [isOpen, setIsOpen] = useState(true);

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

  const toggleLabel = isOpen ? t('channels.collapse') : t('channels.expand');

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided={isOpen}>
      <BaseCardHeader
        icon={<MonitorSmartphone className="size-4" />}
        title={t('channels.title')}
        action={
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={() => setIsOpen((current) => !current)}
            aria-expanded={isOpen}
            aria-label={toggleLabel}
            title={toggleLabel}
          >
            {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </Button>
        }
      />
      {isOpen && (
        <BaseCardContent>
          <section className="grid grid-cols-1 gap-3 p-3">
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
      )}
    </BaseCard>
  );
}
