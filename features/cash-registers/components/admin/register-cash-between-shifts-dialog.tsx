'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';

import { contributeRegisterCashAction } from '@/features/cash-registers/actions/contribute-register-cash.action';
import { withdrawRegisterCashAction } from '@/features/cash-registers/actions/withdraw-register-cash.action';
import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { registerCashBetweenShiftsSchema } from '@/features/cash-registers/schemas/register-cash-between-shifts.schema';
import type {
  RegisterCashBetweenShiftsDialogProps,
  RegisterCashBetweenShiftsFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form } from '@/features/global/components/form/Form';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatError } from '@/features/global/utils/format-response';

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
  const tDialog = useTranslations(`store.cashRegisters.cashDialog.${mode}`);
  const tShared = useTranslations('store.cashRegisters.cashDialog');

  const isWithdraw = mode === 'withdraw';
  const cashInRegister = register.lastClosedCash ?? 0;

  const methods = useForm<RegisterCashBetweenShiftsFormValues>({
    // The schema's output has `amount: number`; the field holds null while empty.
    resolver: yupResolver(registerCashBetweenShiftsSchema) as unknown as Resolver<RegisterCashBetweenShiftsFormValues>,
    defaultValues: { registerId: register.id, amount: null, reason: '' },
  });

  function submit(values: RegisterCashBetweenShiftsFormValues) {
    // The amount field already caps a withdrawal at the cash in the register; this is the safety net
    if (isWithdraw && (values.amount ?? 0) > cashInRegister) {
      return Promise.resolve(formatError(CASH_REGISTERS_ERROR_MESSAGES.WITHDRAWAL_EXCEEDS_AVAILABLE_CASH));
    }
    const input = { registerId: register.id, amount: values.amount, reason: values.reason };
    return isWithdraw ? withdrawRegisterCashAction(input) : contributeRegisterCashAction(input);
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description', { name: register.name })}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<RegisterCashBetweenShiftsFormValues>
            methods={methods}
            className="py-2"
            formAction={submit}
            successMessage={tDialog('done')}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            footer="dialog"
            submitAction="confirm"
            contentButton={tDialog('submit')}
            onCancel={() => onOpenChange(false)}
          >
              <Text size="xs">
                {tShared('cashInRegister', { amount: formatCurrency(cashInRegister) })}
              </Text>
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
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
