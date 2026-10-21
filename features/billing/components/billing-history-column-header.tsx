'use client';

import { useTranslations } from 'next-intl';

import { BILLING_HISTORY_ROW_GRID_CLASSNAME } from '@/features/billing/constants';
import { IndustrialTableHeader } from '@/features/global/components/industrial-table';

export function BillingHistoryColumnHeader() {
  const t = useTranslations('billing.table');

  return (
    <IndustrialTableHeader
      gridClassName={BILLING_HISTORY_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'date', label: t('dateHeader') },
        { key: 'status', label: t('statusHeader') },
        { key: 'actions', label: t('actionsHeader') },
      ]}
    />
  );
}
