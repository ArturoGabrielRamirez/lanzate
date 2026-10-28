'use client';

import { useTranslations } from 'next-intl';

import { IndustrialTableHeader } from '@/features/global/components/industrial-table';
import { EXPIRY_REPORT_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';

/** Desktop-only column header for /products/expiry/reports — same grid as ExpiryReportCardRow. */
export function ExpiryReportsColumnHeader() {
  const t = useTranslations('store.productExpiry.reportsPage');

  return (
    <IndustrialTableHeader
      gridClassName={EXPIRY_REPORT_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'product', label: t('colProduct') },
        { key: 'type', label: t('colType') },
        { key: 'status', label: t('colStatus') },
        { key: 'reportedBy', label: t('colReportedBy') },
        { key: 'actions', label: t('colActions') },
      ]}
    />
  );
}
