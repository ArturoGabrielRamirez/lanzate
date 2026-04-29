'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryState, useQueryStates } from 'nuqs';
import React, { useTransition } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { useListKeyboardNav } from '@/features/global/hooks/use-list-keyboard-nav';
import { modalDepth } from '@/features/global/stores/modal-depth';
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { OrderCardDefault } from '@/features/sales/components/order-card-default';
import { OrderCardRow } from '@/features/sales/components/order-card-row';
import { OrderListColumnHeader } from '@/features/sales/components/order-list-column-header';
import {
  ORDER_DEFAULT_PAGE_SIZE,
  ORDER_DEFAULT_SORT,
} from '@/features/sales/constants';
import type { OrderListContainerProps } from '@/features/sales/types/components';
import { cn } from '@/features/shadcn/utils/cn';
import { useRouter } from '@/i18n/navigation';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.2, ease: 'easeIn' },
  },
};

export function OrderListContainer({ orders, total, storeId: _storeId, subdomain }: OrderListContainerProps) {
  const t = useTranslations('orders');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { hintMode } = useKeyboardShortcutsStore();
  const disabled = hintMode === 'disabled';

  const { selectedIndex, selectedRowRef } = useListKeyboardNav({ items: orders, disabled });

  const [searchParams, setSearchParams] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      lifecycleStatus: parseAsString.withDefault(''),
      channel: parseAsString.withDefault(''),
      sort: parseAsString.withDefault(ORDER_DEFAULT_SORT),
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(ORDER_DEFAULT_PAGE_SIZE),
    },
    { shallow: false },
  );

  // Layout is written by OrderFilters (shallow), we only read here
  const [layout] = useQueryState('layout', parseAsString.withDefault('row'));

  const totalPages = Math.ceil(total / searchParams.pageSize);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    startTransition(() => {
      setSearchParams({ page: newPage });
    });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => {
      setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
    });
  };

  // Navigate to order detail on Enter
  useHotkeys('enter', () => {
    if (disabled || selectedIndex === null || modalDepth.get() > 0) return;
    const order = orders[selectedIndex];
    if (order) router.push(`/stores/${subdomain}/orders/${order.id}`);
  }, { enableOnFormTags: false });

  // Pagination shortcuts
  useHotkeys(',', () => {
    if (disabled || modalDepth.get() > 0 || totalPages <= 1) return;
    handlePageChange(searchParams.page - 1);
  }, { enableOnFormTags: false });

  useHotkeys('.', () => {
    if (disabled || modalDepth.get() > 0 || totalPages <= 1) return;
    handlePageChange(searchParams.page + 1);
  }, { enableOnFormTags: false });

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <div
        className={cn(
          'flex flex-1 flex-col gap-1.5 transition-opacity duration-200',
          isPending && 'opacity-60 pointer-events-none',
        )}
      >
        {orders.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-24">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
              <ShoppingBag className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mb-2 text-xl font-semibold tracking-tight">
              {t('list.noOrders')}
            </h3>
            <p className="max-w-100 text-center text-sm text-muted-foreground leading-relaxed">
              {searchParams.search || searchParams.lifecycleStatus || searchParams.channel
                ? t('list.noResultsFiltered')
                : t('list.noOrdersDescription')}
            </p>
          </div>
        ) : (
          <>
            {layout === 'row' && <OrderListColumnHeader />}
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className={cn(
                layout === 'row'
                  ? 'flex flex-col gap-2'
                  : 'grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3',
              )}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {orders.map((order, index) => (
                  <motion.div
                    key={order.id}
                    ref={selectedIndex === index ? (selectedRowRef as React.RefObject<HTMLDivElement>) : undefined}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                    className={cn(selectedIndex === index ? 'ring-2 ring-primary rounded-lg' : undefined)}
                  >
                    {layout === 'row' ? (
                      <OrderCardRow order={order} subdomain={subdomain} />
                    ) : (
                      <OrderCardDefault order={order} subdomain={subdomain} />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </>
        )}
      </div>

      <ListPagination
        currentPage={searchParams.page}
        pageSize={searchParams.pageSize}
        totalItems={total}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  );
}
