'use client';

import { CheckCircle2, Printer } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { CloseStepDoneProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Close step 5: the shift is closed (spec §6.1), with what the server stored,
 * and "Imprimir ticket" (stage 12), which opens the closing ticket in a new
 * tab. Without "Se mandó por mail a …" for now: the mail arrives with stage 15.
 */
export function CloseStepDone({ result, registerName, receiptHref = null }: CloseStepDoneProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.done');
  const difference = result.closingDifference;

  return (
    <div className="space-y-4">
      <Text size="xs" tone="inherit" weight="semibold" className="flex items-center gap-2">
        <CheckCircle2 className="size-4 text-emerald-500" aria-hidden />
        {t('title', { register: registerName })}
      </Text>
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
      {receiptHref && (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => window.open(receiptHref, '_blank', 'noopener,noreferrer')}
        >
          <Printer className="size-4" aria-hidden />
          {t('printReceipt')}
        </Button>
      )}
    </div>
  );
}
