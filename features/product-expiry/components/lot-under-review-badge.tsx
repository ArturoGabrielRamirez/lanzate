'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { LOT_UNDER_REVIEW_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { LotUnderReviewBadgeProps } from '@/features/product-expiry/types';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';

/** "En revisión": the lot has a pending report that stops its sales (bloque 4, M13). */
export function LotUnderReviewBadge({ adjustments }: LotUnderReviewBadgeProps) {
  const t = useTranslations('store.productExpiry.underReview');
  const underReview = adjustments?.some((a) => a.status === 'PENDING' && blocksSales(a.type)) ?? false;
  if (!underReview) return null;
  return (
    <StatusBadge tone={LOT_UNDER_REVIEW_TONE} tooltip={t('tooltip')}>
      {t('badge')}
    </StatusBadge>
  );
}
