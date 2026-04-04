'use client';

import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTranslations } from 'next-intl';

import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

const ORDER_DEFAULT_PAGE_SIZE = 20;
const ORDER_DEFAULT_SORT = 'createdAt-desc';
const SKELETON_ROWS = 5;

const noop = () => {};

export function OrderListSkeleton() {
  const t = useTranslations('orders');
  const [searchParams] = useQueryStates({
    search: parseAsString.withDefault(''),
    lifecycleStatus: parseAsString.withDefault(''),
    channel: parseAsString.withDefault(''),
    sort: parseAsString.withDefault(ORDER_DEFAULT_SORT),
    page: parseAsInteger.withDefault(1),
    pageSize: parseAsInteger.withDefault(ORDER_DEFAULT_PAGE_SIZE),
  });

  return (
    <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex w-full flex-col gap-1.5">
          {/* Column header */}
          <div className="hidden md:flex items-center rounded-lg border bg-muted/40 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ring-1 ring-border/50">
            <div className="w-28 shrink-0">{t('list.columnOrder')}</div>
            <div className="flex flex-1 items-center justify-center">{t('list.columnChannel')}</div>
            <div className="flex flex-1 items-center">{t('list.columnCustomer')}</div>
            <div className="flex flex-1 items-center justify-center">{t('list.columnStatus')}</div>
            <div className="flex flex-1 items-center justify-center">{t('list.columnPayment')}</div>
            <div className="flex flex-1 items-center">{t('list.columnTotal')}</div>
            <div className="flex flex-1 items-center">{t('list.columnDate')}</div>
            <div className="flex w-[80px] items-center justify-end pr-2 text-right">{t('list.columnActions')}</div>
          </div>

          {/* Skeleton rows */}
          <div className="flex flex-col gap-2">
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-auto pt-4 border-t border-border/40">
        <ListPagination
          currentPage={searchParams.page}
          pageSize={searchParams.pageSize}
          totalItems={0}
          isLoading={true}
          onPageChange={noop}
          onPageSizeChange={noop}
        />
      </div>
    </div>
  );
}
