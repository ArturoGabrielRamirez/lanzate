'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';

import { correctCashShiftCountAction } from '@/features/cash-registers/actions/correct-cash-shift-count.action';
import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { correctCashShiftCountFormSchema } from '@/features/cash-registers/schemas/correct-cash-shift-count.schema';
import type { CorrectCountDialogProps, CorrectCountFormValues } from '@/features/cash-registers/types/cash-registers.types';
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

/**
 * Correct Count Dialog (stage 13, spec §4.6, §6.3)
 *
 * A supervisor corrects a closed shift's cash count: the new count and why.
 * The original count stays (on the shift) and every correction is listed in
 * the detail with the count it replaced; the latest one is the one in force.
 * Mounted only while open.
 */
export function CorrectCountDialog({ shiftId, currentCountedCash, onOpenChange, onDone }: CorrectCountDialogProps) {
  const tDialog = useTranslations('store.cashRegisters.correctCountDialog');

  const methods = useForm<CorrectCountFormValues>({
    // The schema's output has `correctedCountedCash: number`; the field holds null while empty.
    resolver: yupResolver(correctCashShiftCountFormSchema) as unknown as Resolver<CorrectCountFormValues>,
    defaultValues: { correctedCountedCash: null, reason: '' },
  });

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<CorrectCountFormValues>
            methods={methods}
            className="py-2"
            formAction={(values) =>
              correctCashShiftCountAction({
                shiftId,
                correctedCountedCash: values.correctedCountedCash,
                reason: values.reason,
              })
            }
            successMessage={tDialog('done')}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            footer="dialog"
            submitAction="save"
            contentButton={tDialog('submit')}
            onCancel={() => onOpenChange(false)}
          >
              <Text size="xs">
                {currentCountedCash === null
                  ? tDialog('currentNotCounted')
                  : tDialog('current', { amount: formatCurrency(currentCountedCash) })}
              </Text>
              <NumberField
                name="correctedCountedCash"
                label={tDialog('amountLabel')}
                prefix="$"
                min={0}
                max={CASH_AMOUNT_MAX}
                step={0.01}
                isRequired
                autoFocus
              />
              <InputField
                name="reason"
                label={tDialog('reasonLabel')}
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
