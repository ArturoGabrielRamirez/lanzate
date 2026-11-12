'use client';

import { useTranslations } from 'next-intl';

import { CASH_REGISTER_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import { IndustrialTableHeader } from '@/features/global/components/industrial-table';

/** Column header of a branch's cash-registers table; the rows and the skeleton share its grid. */
export function CashRegisterListColumnHeader() {
  const t = useTranslations('store.cashRegisters.columns');

  return (
    <IndustrialTableHeader
      gridClassName={CASH_REGISTER_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'register', label: t('register') },
        { key: 'status', label: t('status') },
        { key: 'cash', label: t('cash') },
        { key: 'cashier', label: t('cashier'), className: 'hidden xl:block' },
        { key: 'actions', label: t('actions') },
      ]}
    />
  );
}
