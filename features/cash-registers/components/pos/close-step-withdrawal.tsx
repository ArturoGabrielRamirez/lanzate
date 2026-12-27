'use client';

import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';

import type { CloseCashShiftFormValues, CloseStepWithdrawalProps } from '@/features/cash-registers/types/cash-registers.types';
import { NumberField } from '@/features/global/components/form/number-field';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Close step 4: how much cash leaves with the close and what stays in the
 * register (spec §4.5, §6.1). The withdrawal can't go above what was
 * counted: the form schema blocks it and the server checks it again. The
 * field has no `max` on purpose, so a value above the count stays as typed
 * (with the error showing) instead of being clamped on blur. What stays is
 * what the next shift finds ("En el cierre anterior quedaron $X").
 */
export function CloseStepWithdrawal({ countedCash }: CloseStepWithdrawalProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.withdrawal');
  const { control } = useFormContext<CloseCashShiftFormValues>();
  const withdrawal = useWatch({ control, name: 'withdrawal' }) ?? 0;
  const leftInRegister = round2(countedCash - (Number.isNaN(withdrawal) ? 0 : withdrawal));

  return (
    <div className="space-y-4">
      <Text size="xs">{t('counted', { amount: formatCurrency(countedCash) })}</Text>
      <NumberField
        name="withdrawal"
        label={t('withdrawalLabel')}
        prefix="$"
        min={0}
        step={0.01}
        autoFocus
        description={t('withdrawalHint')}
      />
      <Text size="xs" tone="inherit" weight="semibold">
        {leftInRegister < 0 ? t('exceedsCount') : t('leftInRegister', { amount: formatCurrency(leftInRegister) })}
      </Text>
    </div>
  );
}
