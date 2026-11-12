'use client';

import { CashRegisterListColumnHeader } from '@/features/cash-registers/components/admin/cash-register-list-column-header';
import {
  CASH_REGISTER_LIST_SKELETON_ROWS,
  CASH_REGISTER_ROW_GRID_CLASSNAME,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Loading state of the cash-registers screen: a block where the settings panel
 * (or the mode line) goes, a branch heading and its registers table. The list
 * isn't paginated, so the skeleton has no pagination either.
 */
export function CashRegistersListSkeleton() {
  return (
    <div aria-hidden="true" className="flex grow flex-col gap-6">
      <Skeleton className="h-24 w-full rounded-none" />
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-5 w-40 rounded-[4px]" />
          <Skeleton className="h-8 w-28 rounded-[4px]" />
        </div>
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
