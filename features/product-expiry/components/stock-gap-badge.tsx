'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { STOCK_GAP_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { StockGapBadgeProps } from '@/features/product-expiry/types/expiry-list.types';

/** "Desfase": stock and lots of this product don't match somewhere (bloque 2). */
export function StockGapBadge({ product }: StockGapBadgeProps) {
  const t = useTranslations('store.productExpiry.stockGaps');
  if (product.stockGaps.length === 0) return null;
  return (
    <StatusBadge tone={STOCK_GAP_TONE} tooltip={t('badgeTooltip')}>
      {t('badge')}
    </StatusBadge>
  );
}
