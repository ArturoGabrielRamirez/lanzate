'use client';

import { CloudOff, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { ConflictShiftsCardProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Button } from '@/features/global/components/button/button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';

/**
 * Conflict Shifts Card (stage 19, spec §4.16, Horacio's decision (a))
 *
 * The store's "choque sin conexión" shifts (`CONFLICT`, P2 (a)) not closed
 * yet, on the cash-registers screen, for the owner and supervisors: one whose
 * own close never arrived from its device is closed from here, with the same
 * close dialog as any shift of someone else. Same shape as `StaleShiftsCard`.
 * Renders nothing when there are none.
 */
export function ConflictShiftsCard({ shifts, subdomain, onCloseShift }: ConflictShiftsCardProps) {
  const t = useTranslations('store.cashRegisters.conflictShifts');

  if (shifts.length === 0) return null;

  return (
    <IndustrialCard
      tag={
        <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
          <CloudOff className="size-3" />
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
                tooltip={t('close')}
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
