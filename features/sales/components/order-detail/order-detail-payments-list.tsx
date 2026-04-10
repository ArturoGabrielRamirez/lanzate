'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { PaymentCardRow } from '@/features/sales/components/order-detail/payment-card-row';
import type { OrderDetailPaymentsListProps } from '@/features/sales/types/order-detail.types';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';
import { paymentStatusVariant } from '@/features/sales/utils/payment-display';

export function OrderDetailPaymentsList({ payments, currency }: OrderDetailPaymentsListProps) {
  const t = useTranslations('orders');

  const mainPayment = payments[0];
  const statusVariant = mainPayment ? paymentStatusVariant(mainPayment.status) : null;

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Receipt className="h-4 w-4" />}
        title={t('detail.paymentsSection')}
        action={
          mainPayment && statusVariant && (
            <Badge variant={statusVariant} size="sm">
              {t(`paymentTxnStatus.${mainPayment.status}`)}
            </Badge>
          )
        }
      />
      <BaseCardContent className="flex flex-col gap-2">
        {payments.length === 0 ? (
          <OrderDetailEmptyState
            icon={<Receipt className="h-6 w-6 text-muted-foreground" />}
            text={t('detail.noPayments')}
          />
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-2"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {payments.map((payment) => (
                <motion.div key={payment.id} variants={itemVariants} initial="hidden" animate="visible" layout>
                  <PaymentCardRow payment={payment} currency={currency} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </BaseCardContent>
    </BaseCard>
  );
}
