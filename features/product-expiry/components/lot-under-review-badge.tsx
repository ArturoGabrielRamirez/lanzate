'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import type { LotUnderReviewBadgeProps } from '@/features/product-expiry/types';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';

/** "En revisión": the lot has a pending report that stops its sales (bloque 4, M13). */
export function LotUnderReviewBadge({ adjustments }: LotUnderReviewBadgeProps) {
  const t = useTranslations('store.productExpiry.underReview');
  const underReview = adjustments?.some((a) => a.status === 'PENDING' && blocksSales(a.type)) ?? false;
  if (!underReview) return null;
  return (
    <Badge variant="warning" size="sm" tooltip={t('tooltip')}>
      {t('badge')}
    </Badge>
  );
}
