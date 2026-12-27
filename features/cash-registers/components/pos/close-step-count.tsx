'use client';

import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';

import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import type {
  CloseCashShiftDeclaredFormLine,
  CloseCashShiftFormValues,
  CloseStepCountProps,
} from '@/features/cash-registers/types/cash-registers.types';
import { NumberField } from '@/features/global/components/form/number-field';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods';

/**
 * Close step 2: count the cash and, optionally, declare each other method
 * (spec §4.5, §6.1). Whoever sees the expected (no blind close, or the owner
 * or a supervisor, Q1) sees it here, live, with the difference as they type;
 * a blind cashier counts without it. Verified Mercado Pago is never declared:
 * it shows "verificado por MP", with its amount only for whoever sees the
 * expected. A blind cashier declares the same methods, without any expected
 * (`paidMethods` carries no amounts, `expected` is null).
 */
export function CloseStepCount({ seesExpectedLive, expectedCash, difference }: CloseStepCountProps) {
  const t = useTranslations('store.cashRegisters.closeShiftDialog.count');
  const tMethod = useTranslations('orders.paymentMethod');
  const { control } = useFormContext<CloseCashShiftFormValues>();
  const declared = useWatch({ control, name: 'declared' }) ?? [];

  const methodLabel = (line: CloseCashShiftDeclaredFormLine) => {
    if (line.methodLabel) return line.methodLabel;
    const known = (ALL_PAYMENT_METHODS as readonly string[]).includes(line.method);
    return known ? tMethod(line.method as Parameters<typeof tMethod>[0]) : line.method;
  };

  return (
    <div className="space-y-4">
      {seesExpectedLive ? (
        <Text size="xs">
          {expectedCash === null ? t('expectedUnknown') : t('expectedLive', { amount: formatCurrency(expectedCash) })}
        </Text>
      ) : (
        <Text size="xs">{t('blindHint')}</Text>
      )}

      <NumberField
        name="countedCash"
        label={t('countedLabel')}
        prefix="$"
        min={0}
        max={CASH_AMOUNT_MAX}
        step={0.01}
        isRequired
        autoFocus
        description={
          seesExpectedLive && difference !== null
            ? difference === 0
              ? t('differenceNone')
              : t('differenceLive', { amount: formatCurrency(difference) })
            : undefined
        }
      />

      {declared.length > 0 && (
        <section className="space-y-3" aria-label={t('declaredTitle')}>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('declaredTitle')}</span>
            <Text size="caption">{t('declaredHint')}</Text>
          </div>
          {declared.map((line, index) =>
            line.mpVerified ? (
              <div key={`${line.method}:${line.customKey ?? ''}:mp`} className="flex items-center justify-between gap-2 text-sm">
                <span>{methodLabel(line)}</span>
                <span className="text-muted-foreground">
                  {line.expected === null ? t('mpVerifiedBlind') : t('mpVerified', { amount: formatCurrency(line.expected) })}
                </span>
              </div>
            ) : (
              <NumberField
                key={`${line.method}:${line.customKey ?? ''}`}
                name={`declared.${index}.amount`}
                label={line.method === 'MERCADOPAGO' ? t('mpUnverifiedLabel', { method: methodLabel(line) }) : methodLabel(line)}
                prefix="$"
                min={0}
                max={CASH_AMOUNT_MAX}
                step={0.01}
                description={line.expected === null ? undefined : t('declaredExpected', { amount: formatCurrency(line.expected) })}
              />
            ),
          )}
        </section>
      )}
    </div>
  );
}
