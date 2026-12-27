'use client';

/**
 * BillingFilters Component
 *
 * Toolbar slot of the billing history (ListToolbar): a ToggleGroup of the payment status
 * (All, Approved, Pending, Refunded). The status lives in the URL (nuqs) and the server re-reads on
 * each change; a change goes back to the first page, so it cannot strand the user on a page past
 * the end of the filtered list.
 */

import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

import {
  BILLING_FILTER_ALL_VALUE,
  BILLING_PAYMENT_STATUS_FILTER_VALUES,
} from '@/features/billing/constants/billing-filters.constants';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';

export function BillingFilters() {
  const t = useTranslations('billing.filters');
  const [{ status }, setParams] = useQueryStates(
    {
      status: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false },
  );

  // The URL stores an empty status for "all"; the group needs a non-empty value to show it as selected.
  const options = [
    { label: t('all'), value: BILLING_FILTER_ALL_VALUE },
    { label: t('approved'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[1] },
    { label: t('pending'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[2] },
    { label: t('refunded'), value: BILLING_PAYMENT_STATUS_FILTER_VALUES[3] },
  ];

  return (
    <ListToolbar
      filters={
        <ToggleGroup
          size="field"
          fullWidth="mobile"
          aria-label={t('filterByStatus')}
          options={options}
          value={status || BILLING_FILTER_ALL_VALUE}
          onValueChange={(value) =>
            setParams({ status: value === BILLING_FILTER_ALL_VALUE ? '' : value, page: 1 })
          }
        />
      }
    />
  );
}
