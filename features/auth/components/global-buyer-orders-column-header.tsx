'use client';

import { useTranslations } from 'next-intl';

import { MY_ORDERS_ROW_GRID_CLASSNAME } from '@/features/auth/constants';
import { IndustrialTableHeader } from '@/features/global/components/industrial-table';

export function GlobalBuyerOrdersColumnHeader() {
  const t = useTranslations('storefront.myOrders');

  return (
    <IndustrialTableHeader
      gridClassName={MY_ORDERS_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'order', label: t('columnOrder') },
        { key: 'status', label: t('columnStatus') },
        { key: 'date', label: t('columnDate') },
      ]}
    />
  );
}
