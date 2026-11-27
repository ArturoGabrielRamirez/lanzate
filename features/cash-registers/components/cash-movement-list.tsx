'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { VoidCashMovementDialog } from '@/features/cash-registers/components/void-cash-movement-dialog';
import { LOCAL_CASH_MOVEMENT_ID_PREFIX } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashMovementListProps, CashShiftMovementRow } from '@/features/cash-registers/types/cash-registers.types';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * The closing withdrawal is corrected with a count correction, never voided
 * (spec §4.7). A movement still waiting in the offline queue (stage 19) has
 * no server row to void yet.
 */
function isVoidable(movement: CashShiftMovementRow): boolean {
  return !movement.voidedAt && movement.category !== 'CLOSING_WITHDRAWAL' && !movement.id.startsWith(LOCAL_CASH_MOVEMENT_ID_PREFIX);
}

/**
 * Cash Movement List
 *
 * A shift's movements, newest first (spec §6.1; stage 13's shift detail
 * reuses it): category, reason, supplier, signed amount. A voided one is
 * struck through with why; one recorded after the blind close's reveal is
 * marked "registrado al cierre". "Anular" asks for a reason in its own dialog.
 * Each movement shows its own amount — never a sum (blind close, §4.4).
 */
export function CashMovementList({ movements, canVoid, nested = false, onVoided, className }: CashMovementListProps) {
  const t = useTranslations('store.cashRegisters.movementList');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const [voiding, setVoiding] = useState<CashShiftMovementRow | null>(null);

  if (movements.length === 0) {
    return <Text size="xs" className={className}>{t('empty')}</Text>;
  }

  return (
    <>
      <ul className={cn('flex flex-col', className)} aria-label={t('aria')}>
        {movements.map((movement) => {
          const voided = !!movement.voidedAt;
          const sign = movement.type === 'INCOME' ? '+' : '−';
          return (
            <li key={movement.id} className="flex items-start gap-2 border-b border-border/40 py-2 last:border-0">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={cn('text-sm font-medium', voided && 'line-through text-muted-foreground')}>
                    {tCategory(movement.category)}
                  </span>
                  {voided && <Badge size="sm" variant="muted">{t('voided')}</Badge>}
                  {movement.recordedAfterReveal && (
                    <Badge size="sm" variant="warning" tooltip={t('recordedAfterRevealTooltip')}>
                      {t('recordedAfterReveal')}
                    </Badge>
                  )}
                </div>
                <span className={cn('truncate text-xs text-muted-foreground', voided && 'line-through')}>
                  {movement.supplierName ? `${movement.supplierName} · ${movement.reason}` : movement.reason}
                </span>
                {voided && movement.voidReason && (
                  <span className="text-xs text-muted-foreground">{t('voidReason', { reason: movement.voidReason })}</span>
                )}
                <span className="text-[10px] text-muted-foreground">{formatShiftOpenedAt(movement.createdAt)}</span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cn(
                    'text-sm font-semibold tabular-nums',
                    voided ? 'line-through text-muted-foreground' : movement.type === 'INCOME' ? 'text-emerald-500' : 'text-destructive',
                  )}
                >
                  {sign} {formatCurrency(movement.amount)}
                </span>
                {canVoid && isVoidable(movement) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={t('voidAria', { category: tCategory(movement.category) })}
                    onClick={() => setVoiding(movement)}
                  >
                    {t('void')}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {voiding && (
        <VoidCashMovementDialog
          movement={voiding}
          nested={nested}
          onOpenChange={(open) => { if (!open) setVoiding(null); }}
          onDone={onVoided}
        />
      )}
    </>
  );
}
