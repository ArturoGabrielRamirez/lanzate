'use client';

import { Badge } from '@/features/global/components/badge/badge';
import { DISPLAY_STATUS_BADGE_CLASSES, DISPLAY_STATUS_LABELS } from '@/features/sale-events/constants';
import type { SaleEventStatusChipProps } from '@/features/sale-events/types';

export function SaleEventStatusChip({ displayStatus }: SaleEventStatusChipProps) {
  return (
    <Badge size="sm" className={DISPLAY_STATUS_BADGE_CLASSES[displayStatus]}>
      {DISPLAY_STATUS_LABELS[displayStatus]}
    </Badge>
  );
}
