'use client';

/**
 * BillingHistoryTable Component
 *
 * Client component that displays payment history as a row-card list,
 * matching the BaseCard grid-row UI used by ProductListContainer /
 * BranchListContainer (column header + PaymentCardRow list).
 *
 * @example
 * ```tsx
 * <BillingHistoryTable payments={payments} emptyMessage={...} />
 * ```
 */

import { Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BillingHistoryColumnHeader } from '@/features/billing/components/billing-history-column-header';
import { PaymentCardRow } from '@/features/billing/components/payment-card-row';
import type { BillingHistoryTableProps } from '@/features/billing/types/components';

export function BillingHistoryTable({
  payments,
  emptyMessage,
}: BillingHistoryTableProps) {
  const t = useTranslations('billing.table');

  if (payments.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
          <Receipt className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">
          {emptyMessage ?? t('noPayments')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <BillingHistoryColumnHeader />
      <div className="flex flex-col gap-2">
        {payments.map((payment) => (
          <PaymentCardRow key={payment.id} payment={payment} />
        ))}
      </div>
    </div>
  );
}
