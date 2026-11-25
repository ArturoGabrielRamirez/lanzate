'use client';

import { CashRegisterListColumnHeader } from '@/features/cash-registers/components/admin/cash-register-list-column-header';
import {
  CASH_REGISTER_LIST_SKELETON_ROWS,
  CASH_REGISTER_ROW_GRID_CLASSNAME,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';

/**
 * Loading state of the cash-registers screen: the filter row (search, the
 * Filters button, and the mode badge and "Nueva caja" at the right end) and
 * the registers table. The list isn't paginated, so the skeleton has no
 * pagination either.
 */
export function CashRegistersListSkeleton() {
  return (
    <div aria-hidden="true" className="flex grow flex-col gap-6">
      <ListToolbarSkeleton trailingActions={1} />
      <div className="flex flex-col gap-3">
        <ListSkeleton
          header={<CashRegisterListColumnHeader />}
          rows={CASH_REGISTER_LIST_SKELETON_ROWS}
          gridClassName={CASH_REGISTER_ROW_GRID_CLASSNAME}
          columns={5}
          actionButtons={2}
          middleCells={['md:flex', 'md:flex', 'xl:flex']}
          pagination={null}
        />
      </div>
    </div>
  );
}
