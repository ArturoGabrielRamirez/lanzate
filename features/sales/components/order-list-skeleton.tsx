'use client';

import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { OrderListColumnHeader } from '@/features/sales/components/order-list-column-header';
import { ORDER_DEFAULT_PAGE_SIZE, ORDER_LIST_SKELETON_ROWS } from '@/features/sales/constants';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function OrderListSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
      <div className="flex flex-1 flex-col gap-1.5">
        <OrderListColumnHeader />
        <div className="flex flex-col gap-2">
          {Array.from({ length: ORDER_LIST_SKELETON_ROWS }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>

      <div className="mt-auto pt-4 border-t border-border/40">
        <ListPagination
          currentPage={1}
          pageSize={ORDER_DEFAULT_PAGE_SIZE}
          totalItems={0}
          isLoading={true}
        />
      </div>
    </div>
  );
}
