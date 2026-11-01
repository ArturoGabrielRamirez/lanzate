'use client'

import { GlobalBuyerOrdersColumnHeader } from '@/features/auth/components/global-buyer-orders-column-header'
import {
  MY_ORDERS_DEFAULT_PAGE_SIZE,
  MY_ORDERS_ROW_GRID_CLASSNAME,
  MY_ORDERS_SKELETON_ROWS,
} from '@/features/auth/constants'
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton'
import { ListPagination } from '@/features/global/components/pagination/list-pagination'

/** Loading state of the buyer orders page: the table and its pagination. */
export function MyOrdersSkeleton() {
  return (
    <div className="flex grow min-h-0 flex-col gap-6">
      <ListSkeleton
        header={<GlobalBuyerOrdersColumnHeader />}
        rows={MY_ORDERS_SKELETON_ROWS}
        gridClassName={MY_ORDERS_ROW_GRID_CLASSNAME}
        columns={3}
        actionButtons={0}
        showAmount
        pagination={
          <ListPagination
            currentPage={1}
            pageSize={MY_ORDERS_DEFAULT_PAGE_SIZE}
            totalItems={0}
            isLoading={true}
          />
        }
      />
    </div>
  )
}
