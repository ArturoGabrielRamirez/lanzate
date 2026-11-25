'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';

import { voidCashMovementAction } from '@/features/cash-registers/actions/void-cash-movement.action';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { voidCashMovementFormSchema } from '@/features/cash-registers/schemas/void-cash-movement.schema';
import type {
  VoidCashMovementDialogProps,
  VoidCashMovementFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form, InputField } from '@/features/global/components/form';
import { formatCurrency } from '@/features/global/utils/format-currency';

import type { Resolver } from 'react-hook-form';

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
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile" nested={nested}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>
            {tDialog('description', { category: tCategory(movement.category), amount: formatCurrency(movement.amount) })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Form<VoidCashMovementFormValues>
            resolver={yupResolver(voidCashMovementFormSchema) as Resolver<VoidCashMovementFormValues>}
            defaultValues={{ reason: '' }}
            formAction={async (values) => {
              const result = await voidCashMovementAction({ movementId: movement.id, reason: values.reason });
              if (result.hasError && STALE_LIST_ERRORS.includes(result.message)) {
                onDone();
                onOpenChange(false);
              }
              return result;
            }}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            successMessage={tDialog('done')}
            contentButton={tDialog('submit')}
            footer="dialog"
            submitAction="confirm"
            submitButtonVariant="destructive"
          >
            <InputField
              name="reason"
              label={tDialog('reasonLabel')}
              placeholder={tDialog('reasonPlaceholder')}
              as="textarea"
              rows={3}
              maxLength={500}
              isRequired
              autoFocus
            />
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
