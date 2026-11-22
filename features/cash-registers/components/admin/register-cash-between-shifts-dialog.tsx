'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { contributeRegisterCashAction } from '@/features/cash-registers/actions/contribute-register-cash.action';
import { withdrawRegisterCashAction } from '@/features/cash-registers/actions/withdraw-register-cash.action';
import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { registerCashBetweenShiftsSchema } from '@/features/cash-registers/schemas/register-cash-between-shifts.schema';
import type {
  RegisterCashBetweenShiftsDialogProps,
  RegisterCashBetweenShiftsFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

/**
 * "Retirar efectivo" / "Aportar efectivo" on a register without a shift
 * (spec §4.17, §6.3): one dialog, the `mode` picks the action and the texts.
 *
 * Mounted only while open (the parent keys it by register and mode). The
 * amount a withdrawal can't exceed is what the screen read; the server checks
 * it again under the register's lock, so a stale screen gets the server's
 * message instead.
 */
export function RegisterCashBetweenShiftsDialog({ mode, register, onOpenChange, onDone }: RegisterCashBetweenShiftsDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations(`store.cashRegisters.cashDialog.${mode}`);
  const tShared = useTranslations('store.cashRegisters.cashDialog');
  const [isPending, startTransition] = useTransition();

  const isWithdraw = mode === 'withdraw';
  const cashInRegister = register.lastClosedCash ?? 0;

  const methods = useForm<RegisterCashBetweenShiftsFormValues>({
    // The schema's output has `amount: number`; the field holds null while empty.
    resolver: yupResolver(registerCashBetweenShiftsSchema) as unknown as Resolver<RegisterCashBetweenShiftsFormValues>,
    defaultValues: { registerId: register.id, amount: null, reason: '' },
  });

  function onSubmit(values: RegisterCashBetweenShiftsFormValues) {
    if (isWithdraw && (values.amount ?? 0) > cashInRegister) {
      methods.setError('amount', { message: CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_AVAILABLE_CASH });
      return;
    }

    startTransition(async () => {
      const input = { registerId: register.id, amount: values.amount, reason: values.reason };
      const result = isWithdraw ? await withdrawRegisterCashAction(input) : await contributeRegisterCashAction(input);

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, t, tDialog('done')));
      onDone();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description', { name: register.name })}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                {tShared('cashInRegister', { amount: formatCurrency(cashInRegister) })}
              </p>
              <NumberField
                name="amount"
                label={tDialog('amountLabel')}
                prefix="$"
                min={0}
                max={isWithdraw ? cashInRegister : CASH_AMOUNT_MAX}
                step={0.01}
                isRequired
                autoFocus
              />
              <InputField
                name="reason"
                label={tShared('reasonLabel')}
                placeholder={tDialog('reasonPlaceholder')}
                as="textarea"
                rows={3}
                maxLength={500}
                isRequired
              />

              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
                <Button type="submit" disabled={isPending} isLoading={isPending}>
                  {tDialog('submit')}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
