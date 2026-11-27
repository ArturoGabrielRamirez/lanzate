'use client';

import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { CashMovementList } from '@/features/cash-registers/components/cash-movement-list';
import { CashMovementDialog } from '@/features/cash-registers/components/pos/cash-movement-dialog';
import { PaySupplierPaymentDialog } from '@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog';
import { PendingSupplierPaymentsList } from '@/features/cash-registers/components/supplier-payments/pending-supplier-payments-list';
import { useCloseCashShiftSource } from '@/features/cash-registers/hooks/use-close-cash-shift-source';
import type { CashShiftPendingSupplierPaymentRow, CloseStepChecklistProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';

import type { CashMovementType } from '@prisma/client';

/**
 * Close step 1: "¿Registraste todos los pagos y gastos de este turno?"
 * (spec §6.1). Lists the shift's movements and the register's pending
 * supplier payments, with a shortcut to record what is missing: the movement
 * dialog opens nested over the close dialog, which keeps its place. "Pagar"
 * (stage 16) opens the pay dialog the same way, only in the POS and on a
 * server shift: closing someone else's shift or a `CONFLICT` one from the
 * cash-registers screen must not pay into another cashier's shift.
 */
export function CloseStepChecklist({ storeId, shift, canRecordMovements }: CloseStepChecklistProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.checklist');
  const { refresh, isPos } = useCloseCashShiftSource();
  const [movementType, setMovementType] = useState<CashMovementType | null>(null);
  const [paymentToPay, setPaymentToPay] = useState<CashShiftPendingSupplierPaymentRow | null>(null);

  return (
    <div className="space-y-4">
      <Text size="xs" tone="inherit">{t('question')}</Text>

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
          <PendingSupplierPaymentsList
            payments={shift.pendingSupplierPayments}
            canPay={canRecordMovements && !!isPos && !shift.clientReferenceId}
            onPay={setPaymentToPay}
          />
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

      {paymentToPay && (
        <PaySupplierPaymentDialog
          payment={paymentToPay}
          nested
          onOpenChange={(open) => { if (!open) setPaymentToPay(null); }}
          onDone={() => void refresh()}
        />
      )}
    </div>
  );
}
