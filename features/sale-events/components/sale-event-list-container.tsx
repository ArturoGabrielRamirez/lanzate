'use client';

/**
 * SaleEventListContainer Component
 *
 * Client component that receives one page of campaigns and renders them on the
 * industrial table shared with products, orders and branches, with the
 * pagination underneath. Shows an empty state when the page has no events.
 *
 * Keyboard: arrows pick a row, Enter opens its detail, E edits it, and
 * comma / period change page.
 */

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, useQueryStates } from 'nuqs';
import { useEffect, useTransition, type RefObject } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { useListKeyboardNav } from '@/features/global/hooks/use-list-keyboard-nav';
import { modalDepth } from '@/features/global/stores/modal-depth';
import { isTypingInInput } from '@/features/global/utils/is-typing-in-input';
import { SaleEventCardRow } from '@/features/sale-events/components/sale-event-card-row';
import { SaleEventListColumnHeader } from '@/features/sale-events/components/sale-event-list-column-header';
import { SALE_EVENT_DEFAULT_PAGE, SALE_EVENT_DEFAULT_PAGE_SIZE } from '@/features/sale-events/constants';
import type { SaleEventListContainerProps } from '@/features/sale-events/types';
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

/** Clicks the button marked with `attribute` inside the row picked with the arrow keys. */
function clickInSelectedRow(attribute: string): boolean {
  const row = document.querySelector('[data-kb-selected="true"]');
  const button = row?.querySelector<HTMLElement>(`[${attribute}]`);
  button?.click();
  return Boolean(button);
}

export function SaleEventListContainer({
  events,
  total,
  storeId,
  subdomain,
  hasFilters,
  expiredEventIds,
}: SaleEventListContainerProps) {
  const t = useTranslations('store.saleEvents');
  const [isPending, startTransition] = useTransition();
  const { selectedIndex, selectedRowRef } = useListKeyboardNav({ items: events });

  const [searchParams, setSearchParams] = useQueryStates(
    {
      page: parseAsInteger.withDefault(SALE_EVENT_DEFAULT_PAGE),
      pageSize: parseAsInteger.withDefault(SALE_EVENT_DEFAULT_PAGE_SIZE),
    },
    { shallow: false },
  );

  const totalPages = Math.ceil(total / searchParams.pageSize);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    startTransition(() => {
      void setSearchParams({ page: newPage });
    });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => {
      void setSearchParams({ pageSize: parseInt(newSize, 10), page: SALE_EVENT_DEFAULT_PAGE });
    });
  };

  // A page past the end (its last campaign was archived away by a filter, or an old link): go to the last page
  const isPastLastPage = events.length === 0 && total > 0 && searchParams.page > totalPages;
  useEffect(() => {
    if (!isPastLastPage) return;
    startTransition(() => {
      void setSearchParams({ page: totalPages });
    });
  }, [isPastLastPage, totalPages, setSearchParams]);

  // Enter — open the detail of the selected campaign
  useHotkeys('enter', (e) => {
    if (isTypingInInput() || selectedIndex === null || modalDepth.get() > 0) return;
    if (clickInSelectedRow('data-keyboard-view')) e.preventDefault();
  }, { enableOnFormTags: true });

  // E — edit the selected campaign (archived ones have no edit button)
  useHotkeys('e', (e) => {
    if (isTypingInInput() || selectedIndex === null || modalDepth.get() > 0) return;
    if (clickInSelectedRow('data-keyboard-edit')) e.preventDefault();
  }, { enableOnFormTags: true });

  // Pagination — code names ('comma'/'period') so the library matches event.code
  useHotkeys('comma', (e) => {
    if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
    e.preventDefault();
    handlePageChange(searchParams.page - 1);
  }, { enableOnFormTags: true });

  useHotkeys('period', (e) => {
    if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
    e.preventDefault();
    handlePageChange(searchParams.page + 1);
  }, { enableOnFormTags: true });

  return (
    <div className="flex w-full flex-col gap-6 grow">
      <div
        className={cn(
          'flex flex-1 flex-col gap-1.5 transition-opacity duration-200',
          isPending && 'opacity-60 pointer-events-none',
        )}
      >
        {events.length === 0 ? (
          <EmptyState
            icon={<Tag className="h-4 w-4" />}
            title={hasFilters ? t('emptyStateWithFilters') : t('emptyState')}
          />
        ) : (
          <IndustrialTableShell>
            <SaleEventListColumnHeader />
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col divide-y divide-border"
            >
              <AnimatePresence mode="sync" initial={false}>
                {events.map((event, index) => (
                  <motion.div
                    key={event.id}
                    ref={selectedIndex === index ? (selectedRowRef as RefObject<HTMLDivElement>) : undefined}
                    data-kb-selected={selectedIndex === index ? 'true' : undefined}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className={cn(selectedIndex === index ? 'relative z-10 ring-2 ring-inset ring-primary' : undefined)}
                  >
                    <SaleEventCardRow
                      event={event}
                      storeId={storeId}
                      subdomain={subdomain}
                      hasExpiredProducts={expiredEventIds.has(event.id)}
                      isSelected={selectedIndex === index}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </IndustrialTableShell>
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
