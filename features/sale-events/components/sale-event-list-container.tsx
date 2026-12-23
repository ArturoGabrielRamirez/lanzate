'use client';

/**
 * SaleEventListContainer Component
 *
 * Client component that receives one page of campaigns and renders them on the
 * industrial table shared with products, orders and branches, with the
 * footer (paginator) underneath. Shows an empty state when the page has no events.
 *
 * Keyboard: arrows pick a row, Enter opens its detail and E edits it (comma / period change
 * page: they live in the footer).
 */

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useHotkeys } from 'react-hotkeys-hook';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { useListKeyboardNav } from '@/features/global/hooks/use-list-keyboard-nav';
import { modalDepth } from '@/features/global/stores/modal-depth';
import { clickInSelectedRow } from '@/features/global/utils/click-in-selected-row';
import { isTypingInInput } from '@/features/global/utils/is-typing-in-input';
import { SaleEventCardRow } from '@/features/sale-events/components/sale-event-card-row';
import { SaleEventListColumnHeader } from '@/features/sale-events/components/sale-event-list-column-header';
import { SaleEventsFooter } from '@/features/sale-events/components/sale-events-footer';
import type { SaleEventListContainerProps } from '@/features/sale-events/types';
import { cn } from '@/features/shadcn/utils/cn';

import type { RefObject } from 'react';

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

export function SaleEventListContainer({
  events,
  total,
  page,
  pageSize,
  storeId,
  subdomain,
  hasFilters,
  expiredEventIds,
}: SaleEventListContainerProps) {
  const t = useTranslations('store.saleEvents');
  const { selectedIndex, selectedRowRef } = useListKeyboardNav({ items: events });

  // Enter — open the detail of the selected campaign
  useHotkeys('enter', (e) => {
    if (isTypingInInput() || selectedIndex === null || modalDepth.get() > 0) return;
    if (clickInSelectedRow('data-keyboard-view')) e.preventDefault();
  }, { enableOnFormTags: true });

  // E — edit the selected campaign (an archived one has the button disabled: the click does nothing)
  useHotkeys('e', (e) => {
    if (isTypingInInput() || selectedIndex === null || modalDepth.get() > 0) return;
    if (clickInSelectedRow('data-keyboard-edit')) e.preventDefault();
  }, { enableOnFormTags: true });

  return (
    <div className="flex w-full flex-col gap-6 grow">
      <div className="flex flex-1 flex-col gap-1.5">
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

      {/* The footer (paginator) is the last child: this container holds the total the server fetched */}
      <SaleEventsFooter total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
