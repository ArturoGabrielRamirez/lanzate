'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { VoidCashMovementDialog } from '@/features/cash-registers/components/void-cash-movement-dialog';
import { LOCAL_CASH_MOVEMENT_ID_PREFIX } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashMovementListProps, CashShiftMovementRow } from '@/features/cash-registers/types/cash-registers.types';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { DetailList, DetailListItem } from '@/features/global/components/detail-list';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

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
      <DetailList className={className} rootProps={{ 'aria-label': t('aria') }}>
        {movements.map((movement) => {
          const voided = !!movement.voidedAt;
          const sign = movement.type === 'INCOME' ? '+' : '−';
          return (
            <DetailListItem
              key={movement.id}
              title={
                <Text as="span" size="inherit" tone={voided ? 'muted' : 'inherit'} className={voided ? 'line-through' : undefined}>
                  {tCategory(movement.category)}
                </Text>
              }
              badge={
                <>
                  {voided && <Badge size="sm" variant="muted">{t('voided')}</Badge>}
                  {movement.recordedAfterReveal && (
                    <Badge size="sm" variant="warning" tooltip={t('recordedAfterRevealTooltip')}>
                      {t('recordedAfterReveal')}
                    </Badge>
                  )}
                </>
              }
              description={
                <>
                  <Text as="span" size="caption" truncate className={voided ? 'line-through' : undefined}>
                    {movement.supplierName ? `${movement.supplierName} · ${movement.reason}` : movement.reason}
                  </Text>
                  {voided && movement.voidReason && (
                    <Text as="span" size="caption">{t('voidReason', { reason: movement.voidReason })}</Text>
                  )}
                  <Text as="span" size="2xs">{formatShiftOpenedAt(movement.createdAt)}</Text>
                </>
              }
              struck={voided}
              value={
                <Text
                  as="span"
                  size="inherit"
                  tone={voided ? 'muted' : movement.type === 'INCOME' ? 'success' : 'destructive'}
                  className={voided ? 'line-through' : undefined}
                >
                  {sign} {formatCurrency(movement.amount)}
                </Text>
              }
              valueNote={
                canVoid && isVoidable(movement) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={t('voidAria', { category: tCategory(movement.category) })}
                    onClick={() => setVoiding(movement)}
                  >
                    {t('void')}
                  </Button>
                ) : undefined
              }
            />
          );
        })}
      </DetailList>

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
