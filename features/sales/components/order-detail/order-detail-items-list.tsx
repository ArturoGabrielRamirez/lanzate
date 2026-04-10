'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { OrderItemCardRow } from '@/features/sales/components/order-detail/order-item-card-row';
import type { OrderDetailItemsListProps } from '@/features/sales/types/order-detail.types';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';

export function OrderDetailItemsList({ items, currency, subdomain }: OrderDetailItemsListProps) {
  const t = useTranslations('orders');

  const totalQty = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<ShoppingCart className="h-4 w-4" />}
        title={t('detail.itemsSection')}
        action={
          <Badge variant="default" size="sm">
            {t('detail.qty', { count: totalQty })}
          </Badge>
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        {items.length === 0 ? (
          <OrderDetailEmptyState
            icon={<ShoppingCart className="h-6 w-6 text-muted-foreground" />}
            text={t('detail.noItems')}
            paddingClassName="py-16"
          />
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
      </BaseCardContent>
    </BaseCard>
  );
}
