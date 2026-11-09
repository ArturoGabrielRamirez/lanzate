'use client';

import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import type { ProductNotSellableBadgeProps } from '@/features/product-expiry/types';
import { PRODUCT_STATUS_MESSAGES } from '@/features/products/constants/messages';
import { PRODUCT_STATUS_BADGE_VARIANTS } from '@/features/products/constants/product-status.constants';

/**
 * "Archivado" / "Borrador": the product isn't sold at the POS or in the store, but its lots are
 * still listed (and still expire), so the tag says why they don't sell and the tooltip what to do
 * (agent-os/audits/sales-bajo-archived-product-lots.md). Nothing for an active product.
 */
export function ProductNotSellableBadge({ status }: ProductNotSellableBadgeProps) {
  const t = useTranslations();
  const tExpiry = useTranslations('store.productExpiry.productNotSellable');
  if (status === 'ACTIVE') return null;
  return (
    <Badge variant={PRODUCT_STATUS_BADGE_VARIANTS[status]} size="sm" className="shrink-0" tooltip={tExpiry(status)}>
      {t(PRODUCT_STATUS_MESSAGES[status])}
    </Badge>
  );
}
