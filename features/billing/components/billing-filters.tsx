'use client';

/**
 * BillingFilters Component
 *
 * Client component for filtering billing history by payment status.
 * Uses FilterButtons component and integrates with nuqs for URL state.
 *
 * Features:
 * - Status filter: All, Approved, Pending, Refunded
 * - URL state synchronization via nuqs
 * - Responsive layout
 */

import { useQueryState } from 'nuqs';

import { BILLING_PAYMENT_STATUS_FILTER_OPTIONS } from '@/features/billing/constants/billing-filters.constants';
import { FilterButtons } from '@/features/global/components/filter-buttons';

export function BillingFilters() {
  const [status, setStatus] = useQueryState('status', {
    defaultValue: '',
    shallow: false,
  });

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-muted-foreground">
          Filtrar por estado:
        </span>
        <FilterButtons
          options={BILLING_PAYMENT_STATUS_FILTER_OPTIONS}
          paramName="status"
          value={status}
          onChange={(value) => setStatus(value as string)}
        />
      </div>
    </div>
  );
}
