'use client';

import { useTranslations } from 'next-intl';

import { CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import { IndustrialTableHeader } from '@/features/global/components/industrial-table';

/** Column header of the shift history (stage 13); the rows and the skeleton share its grid. */
export function CashShiftHistoryColumnHeader() {
  const t = useTranslations('store.cashRegisters.history.columns');

  return (
    <IndustrialTableHeader
      gridClassName={CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'shift', label: t('shift') },
        { key: 'closedAt', label: t('closedAt') },
        { key: 'closingDifference', label: t('closingDifference'), className: 'hidden xl:block' },
        { key: 'adjustments', label: t('adjustments'), className: 'hidden xl:block' },
        { key: 'explainedDifference', label: t('explainedDifference') },
        { key: 'actions', label: t('actions') },
      ]}
    />
  );
}
