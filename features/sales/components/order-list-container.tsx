'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLocale } from 'next-intl';
import React from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { useListKeyboardNav } from '@/features/global/hooks/use-list-keyboard-nav';
import { modalDepth } from '@/features/global/stores/modal-depth';
import { clickInSelectedRow } from '@/features/global/utils/click-in-selected-row';
import { isTypingInInput } from '@/features/global/utils/is-typing-in-input';
import { OrderCardRow } from '@/features/sales/components/order-card-row';
import { OrderListColumnHeader } from '@/features/sales/components/order-list-column-header';
import { OrdersFooter } from '@/features/sales/components/orders-footer';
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

export function OrderListContainer({ orders, total, page, pageSize, subdomain, hasFilters }: OrderListContainerProps) {
  const t = useTranslations('orders');
  const locale = useLocale();
  const { selectedIndex, selectedRowRef } = useListKeyboardNav({ items: orders });

  // Enter — open the detail of the selected order (the view button of its row)
  useHotkeys('enter', (e) => {
    if (isTypingInInput() || selectedIndex === null || modalDepth.get() > 0) return;
    if (clickInSelectedRow('data-keyboard-view')) e.preventDefault();
  }, { enableOnFormTags: true });

  // I — print receipt for selected row (Imprimir). Global I (idioma) is suppressed on /orders routes.
  useHotkeys('i', (e) => {
    if (isTypingInInput() || selectedIndex === null || modalDepth.get() > 0) return;
    e.preventDefault();
    const order = orders[selectedIndex];
    if (order) window.open(`/${locale}/stores/${subdomain}/orders/${order.id}/print`, '_blank', 'noopener,noreferrer');
  }, { enableOnFormTags: true });

  // B — focus search input (buscar)
  useHotkeys('b', (e) => {
    if (isTypingInInput() || modalDepth.get() > 0) return;
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('orders:focusSearch'));
  }, { enableOnFormTags: true });

  // F (open the filters) is FiltersDialog's own shortcut, in OrderFilters; comma / period (page) live in the footer

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <div className="flex flex-1 flex-col gap-1.5">
        {orders.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-4 w-4" />}
            title={t('list.noOrders')}
            description={
              hasFilters ? (
                t('list.noResultsFiltered')
              ) : (
                <>
                  <span className="block">{t('list.noOrdersDescriptionLine1')}</span>
                  <span className="block">{t('list.noOrdersDescriptionLine2')}</span>
                </>
              )
            }
          />
        ) : (
          <IndustrialTableShell>
            <OrderListColumnHeader />
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col divide-y divide-border"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {orders.map((order, index) => (
                  <motion.div
                    key={order.id}
                    ref={selectedIndex === index ? (selectedRowRef as React.RefObject<HTMLDivElement>) : undefined}
                    data-kb-selected={selectedIndex === index ? 'true' : undefined}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                    className={cn(selectedIndex === index ? 'relative z-10 ring-2 ring-inset ring-primary' : undefined)}
                  >
                    <OrderCardRow order={order} subdomain={subdomain} isSelected={selectedIndex === index} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </IndustrialTableShell>
        )}
      </div>

      {/* The footer (paginator) is the last child: this container holds the total the server fetched */}
      <OrdersFooter total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
