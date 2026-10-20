'use client';

import { useTranslations } from 'next-intl';

import { IndustrialTableHeader } from '@/features/global/components/industrial-table';
import { ORDER_ROW_GRID_CLASSNAME } from '@/features/sales/constants';

export function OrderListColumnHeader() {
  const t = useTranslations('orders.list');

  return (
    <IndustrialTableHeader
      gridClassName={ORDER_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'order', label: t('columnOrder') },
        { key: 'channel', label: t('columnChannel') },
        { key: 'status', label: t('columnStatus') },
        { key: 'payment', label: t('columnPayment') },
        { key: 'date', label: t('columnDate') },
        { key: 'actions', label: t('columnActions') },
      ]}
    />
  );
}
