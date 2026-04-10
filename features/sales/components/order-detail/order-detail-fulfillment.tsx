'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { FulfillmentCard } from '@/features/sales/components/order-detail/fulfillment-card';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import type { OrderDetailFulfillmentProps } from '@/features/sales/types/order-detail.types';
import { fulfillmentStatusVariant } from '@/features/sales/utils/fulfillment-display';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';

export function OrderDetailFulfillment({ fulfillments, subdomain }: OrderDetailFulfillmentProps) {
  const t = useTranslations('orders');

  const mainFulfillment = fulfillments[0];
  const statusVariant = mainFulfillment ? fulfillmentStatusVariant(mainFulfillment.status) : null;

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Package className="h-4 w-4" />}
        title={t('detail.fulfillmentSection')}
        action={
          mainFulfillment && statusVariant && (
            <Badge variant={statusVariant} size="sm">
              {t(`fulfillmentStatus.${mainFulfillment.status}`)}
            </Badge>
          )
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        {fulfillments.length === 0 ? (
          <OrderDetailEmptyState
            icon={<Package className="h-6 w-6 text-muted-foreground" />}
            text={t('detail.noFulfillment')}
          />
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-2"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {fulfillments.map((fulfillment) => (
                <motion.div key={fulfillment.id} variants={itemVariants} initial="hidden" animate="visible" layout>
                  <FulfillmentCard fulfillment={fulfillment} subdomain={subdomain} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </BaseCardContent>
    </BaseCard>
  );
}
