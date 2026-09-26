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

import { useTranslations } from 'next-intl';
import { useQueryState } from 'nuqs';

import { BILLING_PAYMENT_STATUS_FILTER_VALUES } from '@/features/billing/constants/billing-filters.constants';
import { FilterButtons } from '@/features/global/components/filter-buttons';

export function BillingFilters() {
  const t = useTranslations('billing.filters');
  const [status, setStatus] = useQueryState('status', {
    defaultValue: '',
    shallow: false,
  });

  const filterOptions = [
    { label: t('all'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[0] },
    { label: t('approved'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[1] },
    { label: t('pending'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[2] },
    { label: t('refunded'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[3] },
  ];

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        {/* <span className="text-sm font-medium text-muted-foreground">
          {t('filterByStatus')}
        </span> */}
        <FilterButtons
          options={filterOptions}
          paramName="status"
          value={status}
          onChange={(value) => setStatus(value as string)}
        />
      </div>
    </div>
  );
}
