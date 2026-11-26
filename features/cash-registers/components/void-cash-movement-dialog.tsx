'use client';

import { useTranslations } from 'next-intl';

import { voidCashMovementAction } from '@/features/cash-registers/actions/void-cash-movement.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { voidCashMovementFormSchema } from '@/features/cash-registers/schemas/void-cash-movement.schema';
import type { VoidCashMovementDialogProps } from '@/features/cash-registers/types/cash-registers.types';
import { ReasonDialog } from '@/features/global/components/dialog/reason-dialog';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Answers that mean the list is stale (voided in another tab, permission taken
 * away, shift gone): reload it and close, there is nothing left to retry.
 */
const STALE_LIST_ERRORS: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_ALREADY_VOIDED,
  CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND,
];

/**
 * Void Cash Movement Dialog
 *
 * "Anular" a movement with a reason (spec §4.7, S3). Mounted only while open.
 * The server decides who may void it (the shift's cashier with "Registrar
 * movimientos", the owner or a supervisor; a closed shift, only a supervisor).
 */
export function VoidCashMovementDialog({ movement, nested = false, onOpenChange, onDone }: VoidCashMovementDialogProps) {
  const tDialog = useTranslations('store.cashRegisters.voidMovementDialog');
  const tCategory = useTranslations('store.cashRegisters.categories');

  return (
    <ReasonDialog
      open
      onOpenChange={onOpenChange}
      nested={nested}
      title={tDialog('title')}
      description={tDialog('description', { category: tCategory(movement.category), amount: formatCurrency(movement.amount) })}
      reasonLabel={tDialog('reasonLabel')}
      reasonPlaceholder={tDialog('reasonPlaceholder')}
      maxLength={500}
      schema={voidCashMovementFormSchema}
      submitLabel={tDialog('submit')}
      destructive
      successMessage={tDialog('done')}
      onSubmit={async (reason) => {
        const result = await voidCashMovementAction({ movementId: movement.id, reason });
        if (result.hasError && STALE_LIST_ERRORS.includes(result.message)) {
          onDone();
          onOpenChange(false);
        }
        return result;
      }}
      onSuccess={onDone}
    />
  );
}
