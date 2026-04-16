'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { AddPaymentDialog } from '@/features/sales/components/order-detail/add-payment-dialog';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { PaymentCardRow } from '@/features/sales/components/order-detail/payment-card-row';
import type { OrderDetailPaymentsListProps } from '@/features/sales/types/order-detail.types';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';
import { paymentStatusVariant } from '@/features/sales/utils/payment-display';

export function OrderDetailPaymentsList({ payments, currency, orderId, orderLifecycleStatus, orderPaymentStatus, total, paidTotal }: OrderDetailPaymentsListProps) {
  const t = useTranslations('orders');
  const [paymentOpen, setPaymentOpen] = useState(false);

  const mainPayment = payments[0];
  const statusVariant = mainPayment ? paymentStatusVariant(mainPayment.status) : null;

  const isTerminal = orderLifecycleStatus === 'COMPLETED' || orderLifecycleStatus === 'CANCELLED';
  const isPaid = orderPaymentStatus === 'PAID';
  const canAddPayment = !isTerminal && !isPaid;

  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="none"
      grainy
      divided
      className={canAddPayment ? 'bg-linear-to-br from-blue-950/40 via-blue-950/10 to-transparent' : undefined}
    >
      <BaseCardHeader
        icon={<Receipt className="h-4 w-4" />}
        title={t('detail.paymentsSection')}
        action={
          mainPayment && statusVariant ? (
            <Badge variant={statusVariant} size="sm">
              {t(`paymentTxnStatus.${mainPayment.status}`)}
            </Badge>
          ) : null
        }
      />

      <AddPaymentDialog
        orderId={orderId}
        total={total}
        paidTotal={paidTotal}
        currency={currency}
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
      />
      <BaseCardContent className="flex flex-col gap-2">
        {payments.length === 0 ? (
          <OrderDetailEmptyState
            icon={<Receipt />}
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
                  <PaymentCardRow
                    payment={payment}
                    currency={currency}
                    orderId={orderId}
                    orderLifecycleStatus={orderLifecycleStatus}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </BaseCardContent>
      {canAddPayment && (
        <BaseCardFooter align='end'>
          <Button size="sm" variant="default" onClick={() => setPaymentOpen(true)} className="gap-1.5" startIcon={<Plus />}>
            
            {t('detail.actions.addPayment')}
          </Button>
        </BaseCardFooter>
      )}
    </BaseCard>
  );
}
