'use client';

/**
 * ExpiryWarningChip Component
 *
 * Non-blocking inline chip shown below/beside a POS cart item when
 * the product has EXPIRED or NEAR_EXPIRY batches: the status as a StatusBadge
 * (tone from EXPIRY_STATUS_TONE) and a button to dismiss it.
 *
 * Dismissible per-item via local state (no page reload required).
 * Cashier can proceed with the sale without interacting with this chip.
 */

import { AlertTriangle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { EXPIRY_STATUS_TONE } from '@/features/product-expiry/constants/expiry-status-tone.constants';
import type { ExpiryWarningChipProps } from '@/features/product-expiry/types';

export function ExpiryWarningChip({ expiryStatus }: ExpiryWarningChipProps) {
  const t = useTranslations('store.pos.expiryWarning');
  const [dismissed, setDismissed] = useState(false);

  // Only show for EXPIRED or NEAR_EXPIRY
  if (expiryStatus !== 'EXPIRED' && expiryStatus !== 'NEAR_EXPIRY') return null;
  if (dismissed) return null;

  return (
    <div className="flex items-center gap-1" role="alert" aria-live="polite">
      <StatusBadge tone={EXPIRY_STATUS_TONE[expiryStatus]}>
        <AlertTriangle className="size-3 shrink-0" />
        {expiryStatus === 'EXPIRED' ? t('expired') : t('nearExpiry')}
      </StatusBadge>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={() => setDismissed(true)}
        aria-label={t('dismiss')}
        className="size-4 rounded-sm opacity-70 hover:opacity-100"
      >
        <X className="size-3" />
      </Button>
    </div>
  );
}
