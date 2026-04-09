'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { OrderItemCardRow } from '@/features/sales/components/order-detail/order-item-card-row';
import type { OrderDetailItemsListProps } from '@/features/sales/types/order-detail.types';


const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: [0.4, 0, 0.2, 1] },
  },
};

export function OrderDetailItemsList({ items, currency, subdomain }: OrderDetailItemsListProps) {
  const t = useTranslations('orders');

  return (
    <div className="flex flex-col gap-2">
      <Title size="sm">{t('detail.itemsSection')}</Title>

      {items.length > 0 && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          padding="sm"
          className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr] items-center"
        >
          <Typography variant="muted">{t('detail.columnProduct')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('detail.columnQty')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('detail.columnUnitPrice')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('detail.columnTotal')}</Typography>
        </BaseSurface>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border shadow-sm">
            <ShoppingCart className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">{t('detail.noItems')}</p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-2"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {items.map((item) => (
              <motion.div
                key={item.id}
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                layout
              >
                <OrderItemCardRow item={item} currency={currency} subdomain={subdomain} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
