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
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';

export function BillingHistoryTable({
  payments,
  emptyMessage,
}: BillingHistoryTableProps) {
  const tHistory = useTranslations('billing.history');

  if (payments.length === 0) {
    return (
      <EmptyState
        icon={<Receipt className="h-4 w-4" />}
        title={emptyMessage ?? tHistory('noPayments')}
        description={tHistory('noPaymentsDescription')}
      />
    );
  }

  return (
    <IndustrialTableShell>
      <BillingHistoryColumnHeader />
      <div className="flex flex-col divide-y divide-border">
        {payments.map((payment) => (
          <PaymentCardRow key={payment.id} payment={payment} />
        ))}
      </div>
    </IndustrialTableShell>
  );
}
