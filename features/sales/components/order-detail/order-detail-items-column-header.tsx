'use client';

import { useTranslations } from 'next-intl';

import { IndustrialTableHeader } from '@/features/global/components/industrial-table';
import { ORDER_ITEM_ROW_GRID_CLASSNAME } from '@/features/sales/constants';

export function OrderDetailItemsColumnHeader() {
  const t = useTranslations('orders.detail');

  return (
    <IndustrialTableHeader
      gridClassName={ORDER_ITEM_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'product', label: t('columnProduct') },
        { key: 'sku', label: t('columnSku') },
        { key: 'qty', label: t('columnQty') },
        { key: 'total', label: t('columnTotal') },
      ]}
    />
  );
}
