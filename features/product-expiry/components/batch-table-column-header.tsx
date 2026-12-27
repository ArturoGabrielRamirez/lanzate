'use client';

import { useTranslations } from 'next-intl';

import { IndustrialTableHeader } from '@/features/global/components/industrial-table';
import { BATCH_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';

export function BatchTableColumnHeader() {
  const t = useTranslations('store.productExpiry.table');

  return (
    <IndustrialTableHeader
      gridClassName={BATCH_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'batch', label: t('batchCode') },
        { key: 'branch', label: t('branch') },
        { key: 'quantity', label: t('quantity') },
        { key: 'status', label: t('status') },
        { key: 'expiry', label: t('expiryDate') },
        { key: 'actions', label: t('actions') },
      ]}
    />
  );
}
