'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import type { ProductNotSellableBadgeProps } from '@/features/product-expiry/types';
import { PRODUCT_STATUS_MESSAGES } from '@/features/products/constants/messages';
import { PRODUCT_STATUS_TONE } from '@/features/products/constants/product-status-tone.constants';

/**
 * "Archivado" / "Borrador": the product isn't sold at the POS or in the store, but its lots are
 * still listed (and still expire), so the tag says why they don't sell and the tooltip what to do
 * (agent-os/audits/sales-bajo-archived-product-lots.md). Nothing for an active product. The tone is
 * the one the products list gives the status (muted).
 */
export function ProductNotSellableBadge({ status }: ProductNotSellableBadgeProps) {
  const t = useTranslations();
  const tExpiry = useTranslations('store.productExpiry.productNotSellable');
  if (status === 'ACTIVE') return null;
  return (
    <StatusBadge tone={PRODUCT_STATUS_TONE[status]} tooltip={tExpiry(status)}>
      {t(PRODUCT_STATUS_MESSAGES[status])}
    </StatusBadge>
  );
}
