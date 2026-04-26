'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import type { ChannelBadgeProps } from '@/features/sales/types/components';

export function ChannelBadge({ channel }: ChannelBadgeProps) {
  const t = useTranslations('orders.channel');

  return (
    <Badge variant="outline" size="sm">
      {t(channel as Parameters<typeof t>[0], { defaultValue: channel })}
    </Badge>
  );
}
