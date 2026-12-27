'use client';

import { CreditCard } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { OrderMpPaymentIssuesAlertProps } from '@/features/sales/types/order-detail.types';

/**
 * Order MercadoPago Payment Issues Alert
 *
 * Shown on the order detail when applying a MercadoPago payment left a note
 * for the owner (block 1): paid twice (both recorded — refund one), charged a
 * different amount (what came in was recorded) or another currency (not recorded).
 */
export function OrderMpPaymentIssuesAlert({ issues, currency }: OrderMpPaymentIssuesAlertProps) {
  const t = useTranslations('orders.detail.mpPaymentIssues');
  const locale = useLocale();
  const money = (amount: number | undefined, issueCurrency?: string) =>
    amount == null ? '?' : formatCurrency(amount, locale, issueCurrency ?? currency);

  return (
    <BaseSurface variant="warning" padding="md" rounded="control" role="status" className="flex items-start gap-3">
      <CreditCard className="size-5 mt-0.5 shrink-0 text-warning-text" />
      <div className="flex flex-col gap-1 min-w-0">
        <Text size="xs" tone="inherit" weight="semibold">{t('alertTitle')}</Text>
        <ul className="list-disc pl-4 flex flex-col gap-0.5">
          {issues.map((issue) => (
            <li key={`${issue.code}-${issue.mpPaymentId}`}>
              <Text as="span" size="sm" tone="warning">
                {t(issue.code, {
                  received: money(issue.received, issue.currency),
                  expected: money(issue.expected),
                  currency: issue.currency ?? '?',
                })}
              </Text>{' '}
              <Text as="span" size="caption">{t('paymentId', { id: issue.mpPaymentId })}</Text>
            </li>
          ))}
        </ul>
      </div>
    </BaseSurface>
  );
}
