'use client';

import { useTranslations } from 'next-intl';

import { IndustrialTableHeader } from '@/features/global/components/industrial-table';
import { EXPIRY_TRACKED_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';

export function ExpiryTrackedColumnHeader() {
  const t = useTranslations('store.productExpiry.trackedSection.columns');

  return (
    <IndustrialTableHeader
      gridClassName={EXPIRY_TRACKED_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'product', label: t('product') },
        { key: 'batches', label: t('batches') },
        { key: 'status', label: t('status') },
        { key: 'notice', label: t('notice'), className: 'hidden xl:block' },
        { key: 'actions', label: t('actions') },
      ]}
    />
  );
}
