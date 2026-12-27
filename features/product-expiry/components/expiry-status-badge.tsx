'use client';

import { AlertTriangle, CheckCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { EXPIRY_STATUS_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { ExpiryStatusBadgeProps } from '@/features/product-expiry/types';

/** The expiry status of a lot (or of a product, by its worst lot): Vigente, Por vencer or Vencido. */
export function ExpiryStatusBadge({ status }: ExpiryStatusBadgeProps) {
  const t = useTranslations('store.productExpiry.trackedSection.statusLabels');
  return (
    <StatusBadge tone={EXPIRY_STATUS_TONE[status]}>
      {status === 'OK' ? <CheckCircle className="size-3 shrink-0" /> : <AlertTriangle className="size-3 shrink-0" />}
      {t(status)}
    </StatusBadge>
  );
}
