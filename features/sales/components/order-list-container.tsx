'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useListLayout } from '@/features/global/hooks/use-list-layout';
import { OrderCardDefault } from '@/features/sales/components/order-card-default';
import { OrderCardRow } from '@/features/sales/components/order-card-row';
import { OrderFilters } from '@/features/sales/components/order-filters';
import {
  ORDER_DEFAULT_PAGE_SIZE,
  ORDER_DEFAULT_SORT,
} from '@/features/sales/constants';
import type { OrderListContainerProps } from '@/features/sales/types/components';
import { cn } from '@/features/shadcn/utils/cn';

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
  const [isPending, startTransition] = useTransition();
  const { layout, setLayout } = useListLayout();

  const [searchParams, setSearchParams] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      lifecycleStatus: parseAsString.withDefault(''),
      channel: parseAsString.withDefault(''),
      sort: parseAsString.withDefault(ORDER_DEFAULT_SORT),
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(ORDER_DEFAULT_PAGE_SIZE),
    },
    { shallow: false }
  );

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

  const handleSearchChange = (search: string) => {
    startTransition(() => {
      setSearchParams({ search, page: 1 });
    });
  };

  const handleLifecycleStatusChange = (lifecycleStatus: string) => {
    startTransition(() => {
      setSearchParams({ lifecycleStatus, page: 1 });
    });
  };

  const handleClearFilters = () => {
    startTransition(() => {
      setSearchParams({ search: '', lifecycleStatus: '', channel: '', page: 1 });
    });
  };

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <OrderFilters
        search={searchParams.search}
        lifecycleStatus={searchParams.lifecycleStatus}
        layout={layout}
        onSearchChange={handleSearchChange}
        onLifecycleStatusChange={handleLifecycleStatusChange}
        onLayoutChange={setLayout}
        onClearFilters={handleClearFilters}
        isPending={isPending}
      />
      <div className="flex flex-1 flex-col gap-4">
        <div
          className={cn(
            'flex w-full flex-col gap-1.5 transition-opacity duration-200',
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
              <p className="max-w-[400px] text-center text-sm text-muted-foreground leading-relaxed">
                {searchParams.search || searchParams.lifecycleStatus || searchParams.channel
                  ? t('list.noResultsFiltered')
                  : t('list.noOrdersDescription')}
              </p>
            </div>
          ) : (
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
              {/* Desktop column header */}
              {layout === 'row' && (
                <BaseSurface
                  grainy
                  rounded="md"
                  variant="muted"
                  padding="sm"
                  className="hidden md:grid grid-cols-[1.5fr_1fr_1.5fr_1fr_1fr_1fr_1fr_80px] items-center"
                >
                  <Typography variant="muted" className="text-center">{t('list.columnOrder')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnChannel')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnCustomer')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnStatus')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnPayment')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnTotal')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnDate')}</Typography>
                  <Typography variant="muted" className="text-center border-l border-border">{t('list.columnActions')}</Typography>
                </BaseSurface>
              )}

              <AnimatePresence mode="popLayout" initial={false}>
                {orders.map((order) => (
                  <motion.div
                    key={order.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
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
          )}
        </div>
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
