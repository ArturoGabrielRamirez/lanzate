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
import { Item } from '@/features/global/components/item/item';

export function BillingHistoryTable({
  payments,
  emptyMessage,
}: BillingHistoryTableProps) {
  const tHistory = useTranslations('billing.history');

  if (payments.length === 0) {
    return (
      <Item
        className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
        variant="default"
        layout="vertical"
        icon={<Receipt className="h-4 w-4" />}
        iconVariant="primary"
        label={emptyMessage ?? tHistory('noPayments')}
        description={tHistory('noPaymentsDescription')}
        size="lg"
      />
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
