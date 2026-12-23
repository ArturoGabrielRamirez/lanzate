'use client';

import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';

import type { CloseCashShiftFormValues, CloseStepResultProps } from '@/features/cash-registers/types/cash-registers.types';
import { InputField } from '@/features/global/components/form/input-field';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Close step 3: expected, counted and the difference (spec §4.5, §6.1). Past
 * the store's tolerance a reason is required (`requiresCloseReason`: an exact
 * register never asks; with tolerance 0 any difference does). For a blind
 * cashier this is the first time the expected shows.
 */
export function CloseStepResult({ expectedCash, difference, reasonRequired, closeTolerance }: CloseStepResultProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.result');
  const { control } = useFormContext<CloseCashShiftFormValues>();
  const countedCash = useWatch({ control, name: 'countedCash' });

  const differenceText =
    difference === null ? '—' : difference > 0 ? `+${formatCurrency(difference)}` : formatCurrency(difference);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{t('expected')}</dt>
        <dd className="text-right tabular-nums">{expectedCash === null ? '—' : formatCurrency(expectedCash)}</dd>
        <dt className="text-muted-foreground">{t('counted')}</dt>
        <dd className="text-right tabular-nums">{countedCash == null ? '—' : formatCurrency(countedCash)}</dd>
        <dt className="font-semibold">{t('difference')}</dt>
        <dd
          className={cn(
            'text-right font-semibold tabular-nums',
            difference !== null && difference < 0 && 'text-destructive',
            difference !== null && difference > 0 && 'text-amber-500',
          )}
        >
          {differenceText}
        </dd>
      </dl>

      {reasonRequired ? (
        <InputField
          name="differenceReason"
          label={t('reasonLabel')}
          placeholder={t('reasonPlaceholder')}
          description={t('reasonNotice', { tolerance: formatCurrency(closeTolerance) })}
          as="textarea"
          rows={3}
          maxLength={500}
          isRequired
          autoFocus
        />
      ) : (
        <Text size="xs">{difference === 0 ? t('exact') : t('withinTolerance')}</Text>
      )}
    </div>
  );
}
