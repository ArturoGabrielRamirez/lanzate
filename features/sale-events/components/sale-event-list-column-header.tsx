'use client';

import { useTranslations } from 'next-intl';

import { IndustrialTableHeader } from '@/features/global/components/industrial-table';
import { SALE_EVENT_ROW_GRID_CLASSNAME } from '@/features/sale-events/constants';

/** Column header of the campaigns table; shares its grid with SaleEventCardRow. */
export function SaleEventListColumnHeader() {
  const t = useTranslations('store.saleEvents.table');

  return (
    <IndustrialTableHeader
      gridClassName={SALE_EVENT_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'campaign', label: t('campaign') },
        { key: 'discountType', label: t('discountType') },
        { key: 'scope', label: t('scope') },
        { key: 'status', label: t('status') },
        { key: 'dates', label: t('dates') },
        { key: 'actions', label: t('actions') },
      ]}
    />
  );
}
