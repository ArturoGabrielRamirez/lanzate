'use client';

import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { CashMovementList } from '@/features/cash-registers/components/cash-movement-list';
import { CashMovementDialog } from '@/features/cash-registers/components/pos/cash-movement-dialog';
import { useCloseCashShiftSource } from '@/features/cash-registers/hooks/use-close-cash-shift-source';
import type { CloseStepChecklistProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { formatCurrency } from '@/features/global/utils/format-currency';

import type { CashMovementType } from '@prisma/client';

/**
 * Close step 1: "¿Registraste todos los pagos y gastos de este turno?"
 * (spec §6.1). Lists the shift's movements and the register's pending
 * supplier payments, with a shortcut to record what is missing: the movement
 * dialog opens nested over the close dialog, which keeps its place.
 */
export function CloseStepChecklist({ storeId, shift, canRecordMovements }: CloseStepChecklistProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.checklist');
  const { refresh } = useCloseCashShiftSource();
  const [movementType, setMovementType] = useState<CashMovementType | null>(null);

  return (
    <div className="space-y-4">
      <p className="text-sm">{t('question')}</p>

      <section className="space-y-2" aria-label={t('movementsTitle')}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('movementsTitle')}</span>
          {canRecordMovements && (
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" size="xs" startIcon={<Plus className="size-3.5" />} onClick={() => setMovementType('INCOME')}>
                {t('income')}
              </Button>
              <Button type="button" variant="outline" size="xs" startIcon={<Minus className="size-3.5" />} onClick={() => setMovementType('EXPENSE')}>
                {t('expense')}
              </Button>
            </div>
          )}
        </div>
        <CashMovementList
          movements={shift.movements}
          canVoid={canRecordMovements}
          nested
          onVoided={() => void refresh()}
          className="max-h-60 overflow-y-auto"
        />
      </section>

      {shift.pendingSupplierPayments.length > 0 && (
        <section className="space-y-1" aria-label={t('pendingSupplierPaymentsTitle')}>
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('pendingSupplierPaymentsTitle')}</span>
          <ul className="space-y-0.5 text-sm">
            {shift.pendingSupplierPayments.map((payment) => (
              <li key={payment.id} className="flex justify-between gap-2">
                <span className="truncate">{payment.supplierName}</span>
                <span className="tabular-nums">{formatCurrency(payment.assignedAmount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {movementType && (
        <CashMovementDialog
          storeId={storeId}
          shiftId={shift.shiftId}
          initialType={movementType}
          nested
          onOpenChange={(open) => { if (!open) setMovementType(null); }}
          onDone={() => void refresh()}
        />
      )}
    </div>
  );
}
