'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { OrderItemCardRow } from '@/features/sales/components/order-detail/order-item-card-row';
import type { OrderDetailItemsListProps } from '@/features/sales/types/order-detail.types';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';

const GRID_COLS = 'grid-cols-[3fr_1fr_1fr_1fr]';

export function OrderDetailItemsList({ items, currency, subdomain, campaignNames }: OrderDetailItemsListProps) {
  const t = useTranslations('orders');

  const totalQty = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <ShoppingCart className="size-4 text-muted-foreground" />
        <Title size="sm">{t('detail.itemsSection')} ({items.length})</Title>
        <Badge variant="outline" size="sm">
          {t('detail.qty', { count: totalQty })}
        </Badge>
      </div>

      {items.length > 0 && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          padding="sm"
          className={`hidden md:grid ${GRID_COLS} items-center`}
        >
          <Typography variant="muted" className="text-center">{t('detail.columnProduct')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('detail.columnSku')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('detail.columnQty')}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t('detail.columnTotal')}</Typography>
        </BaseSurface>
      )}

      {items.length === 0 ? (
        <OrderDetailEmptyState
          icon={<ShoppingCart className="h-6 w-6 text-muted-foreground" />}
          text={t('detail.noItems')}
          className="py-16"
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
                <OrderItemCardRow item={item} currency={currency} subdomain={subdomain} gridCols={GRID_COLS} campaignName={campaignNames[item.id] ?? null} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
