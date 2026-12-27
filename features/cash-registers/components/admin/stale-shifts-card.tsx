'use client';

import { AlertTriangle, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { StaleShiftsCardProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Button } from '@/features/global/components/button/button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';
import { useOfflineWriteGuard } from '@/features/offline/hooks/use-offline-write-guard';

/**
 * Stale Shifts Card (stage 13, spec §4.13, §6.3, S11)
 *
 * The store's shifts open for more than 24 h, on the cash-registers screen,
 * for the owner and supervisors (the ones who can close them). Each one links
 * to its detail and can be closed from here. Renders nothing when there are
 * none. The owner's home card is `StaleShiftsHomeCard` (stage 15), which wraps this one.
 */
export function StaleShiftsCard({ shifts, subdomain, onCloseShift }: StaleShiftsCardProps) {
  const t = useTranslations('store.cashRegisters.staleShifts');
  // Closing a shift writes on the server: disabled without a connection (saved home page, offline stage 6).
  const writeGuard = useOfflineWriteGuard();

  if (shifts.length === 0) return null;

  return (
    <IndustrialCard
      tone="warning"
      tag={
        <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
          <AlertTriangle className="size-3" />
          {t('title')}
        </span>
      }
      rev={t('count', { count: shifts.length })}
      contentClassName="p-0"
    >
      <Text size="caption" className="px-3 pt-3">{t('description')}</Text>
      <ul className="flex flex-col divide-y divide-border">
        {shifts.map((shift) => (
          <li key={shift.id} className="flex items-center gap-3 px-3 py-2">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">
                {t('shiftLine', { register: shift.registerName, branch: shift.branchName })}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {t('shiftMeta', { cashier: shift.cashierName ?? t('unknownCashier'), date: formatShiftOpenedAt(shift.openedAt) })}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <ViewDetailsButton href={cashShiftDetailHref(subdomain, shift.id)} size="icon-xs" variant="ghost" />
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={() => onCloseShift(shift.id)}
                aria-label={t('closeAria', { register: shift.registerName })}
                disabled={writeGuard.isOffline}
                tooltip={writeGuard.tooltip ?? t('close')}
              >
                <Lock className="size-3.5" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </IndustrialCard>
  );
}
