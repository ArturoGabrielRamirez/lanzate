'use client';

/**
 * ExpiryWarningChip Component
 *
 * Non-blocking inline chip shown below/beside a POS cart item when
 * the product has EXPIRED or NEAR_EXPIRY batches. It is a warning
 * sentence, not a status badge: it wraps inside the narrow cart line.
 *
 * Dismissible per-item via local state (no page reload required).
 * Cashier can proceed with the sale without interacting with this chip.
 */

import { AlertTriangle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import type { ExpiryWarningChipProps } from '@/features/product-expiry/types';
import { cn } from '@/features/shadcn/utils/cn';

export function ExpiryWarningChip({ expiryStatus }: ExpiryWarningChipProps) {
  const t = useTranslations('store.pos.expiryWarning');
  const [dismissed, setDismissed] = useState(false);

  // Only show for EXPIRED or NEAR_EXPIRY
  if (expiryStatus !== 'EXPIRED' && expiryStatus !== 'NEAR_EXPIRY') return null;
  if (dismissed) return null;

  const isExpired = expiryStatus === 'EXPIRED';

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium',
        isExpired
          ? 'bg-destructive/10 text-destructive border border-destructive/20'
          : 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/20',
      )}
      role="alert"
      aria-live="polite"
    >
      <AlertTriangle className="size-3 shrink-0" />
      <span className="flex-1">
        {isExpired ? t('expired') : t('nearExpiry')}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={() => setDismissed(true)}
        aria-label={t('dismiss')}
        className="ml-1 size-4 rounded-sm opacity-70 hover:opacity-100"
      >
        <X className="size-3" />
      </Button>
    </div>
  );
}
