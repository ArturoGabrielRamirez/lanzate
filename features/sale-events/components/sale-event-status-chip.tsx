'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { SALE_EVENT_DISPLAY_STATUS_TONE } from '@/features/sale-events/constants/sale-event-status-tone.constants';
import type { SaleEventStatusChipProps } from '@/features/sale-events/types';

/** The status of a campaign as a StatusBadge: its tone comes from the feature map, its short label from i18n. */
export function SaleEventStatusChip({ displayStatus }: SaleEventStatusChipProps) {
  const t = useTranslations('store.saleEvents.displayStatuses');

  return (
    <StatusBadge tone={SALE_EVENT_DISPLAY_STATUS_TONE[displayStatus]} size="sm">
      {t(displayStatus)}
    </StatusBadge>
  );
}
