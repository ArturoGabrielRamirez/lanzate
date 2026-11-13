'use client';

import { CheckCircle2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { CloseStepDoneProps } from '@/features/cash-registers/types/cash-registers.types';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Close step 5: the shift is closed (spec §6.1), with what the server stored.
 *
 * Without "Imprimir ticket" and "Se mandó por mail a …" for now: the print
 * route of the closing ticket arrives with stage 12 and the mail with
 * stage 15; neither exists yet, so this step does not offer them.
 */
export function CloseStepDone({ result, registerName }: CloseStepDoneProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.done');
  const difference = result.closingDifference;

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <CheckCircle2 className="size-4 text-emerald-500" aria-hidden />
        {t('title', { register: registerName })}
      </p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{t('expected')}</dt>
        <dd className="text-right tabular-nums">{formatCurrency(result.closingExpectedCash)}</dd>
        <dt className="text-muted-foreground">{t('counted')}</dt>
        <dd className="text-right tabular-nums">{formatCurrency(result.closingCountedCash)}</dd>
        <dt className="text-muted-foreground">{t('difference')}</dt>
        <dd className="text-right tabular-nums">{difference > 0 ? `+${formatCurrency(difference)}` : formatCurrency(difference)}</dd>
        <dt className="text-muted-foreground">{t('withdrawal')}</dt>
        <dd className="text-right tabular-nums">{formatCurrency(result.closingWithdrawal)}</dd>
        <dt className="font-semibold">{t('leftInRegister')}</dt>
        <dd className="text-right font-semibold tabular-nums">{formatCurrency(result.leftInRegister)}</dd>
      </dl>
    </div>
  );
}
