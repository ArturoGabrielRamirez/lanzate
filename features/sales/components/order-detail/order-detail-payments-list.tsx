'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { AddPaymentDialog } from '@/features/sales/components/order-detail/add-payment-dialog';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { PaymentCardRow } from '@/features/sales/components/order-detail/payment-card-row';
import { VerifyMpPaymentButton } from '@/features/sales/components/order-detail/verify-mp-payment-button';
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { OrderDetailPaymentsListProps } from '@/features/sales/types/order-detail.types';
import { isCounterCashBlocked } from '@/features/sales/utils/order-detail-cash';
import { containerVariants, itemVariants } from '@/features/sales/utils/order-detail-list-animations';
import { paymentBadgeVariant } from '@/features/sales/utils/order-status-display';

export function OrderDetailPaymentsList({ payments, currency, orderId, orderLifecycleStatus, orderPaymentStatus, total, paidTotal, checkoutSettings, branchPaymentMethods, canUpdateOrders, canProcessRefunds, cashContext = ORDER_DETAIL_NO_CASH_CONTEXT }: OrderDetailPaymentsListProps) {
  const t = useTranslations('orders');
  const [paymentOpen, setPaymentOpen] = useState(false);

  const isTerminal = orderLifecycleStatus === 'COMPLETED' || orderLifecycleStatus === 'CANCELLED';
  const isPaid = orderPaymentStatus === 'PAID';
  const capturedCount = payments.filter((p) => p.status === 'CAPTURED').length;
  const multiplePaymentsEnabled = checkoutSettings?.multiplePaymentsEnabled === true;
  const isPartiallyPaid = orderPaymentStatus === 'PARTIALLY_PAID';
  const isRecoveryMode = !multiplePaymentsEnabled && capturedCount > 0 && isPartiallyPaid;
  const canAddPayment = canUpdateOrders && !isTerminal && !isPaid && (multiplePaymentsEnabled || capturedCount === 0 || isRecoveryMode);
  // A MercadoPago payment still waiting for its notification (block 1)
  const canVerifyMpPayment = canUpdateOrders && orderLifecycleStatus !== 'CANCELLED' && payments.some((p) => p.method === 'MERCADOPAGO' && p.status === 'PENDING' && p.mpExternalReference);

  useEffect(() => {
    if (!canAddPayment) return
    const handler = () => setPaymentOpen(true)
    document.addEventListener('order-detail:addPayment', handler)
    return () => document.removeEventListener('order-detail:addPayment', handler)
  }, [canAddPayment])

  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="none"
      grainy
      divided
      className={canAddPayment ? 'group bg-linear-to-br from-blue-200/60 via-blue-100/30 to-transparent dark:from-blue-950/40 dark:via-blue-950/10' : 'group'}
    >
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <Receipt className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {t('detail.paymentsSection')}
          </span>
        }
        action={
          orderPaymentStatus ? (
            <Badge variant={paymentBadgeVariant(orderPaymentStatus)} size="sm">
              {t(`paymentStatus.${orderPaymentStatus}`)}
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
        branchPaymentMethods={branchPaymentMethods}
        lockAmount={isRecoveryMode}
        cashBlocked={isCounterCashBlocked(cashContext)}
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
                    branchPaymentMethods={branchPaymentMethods}
                    canUpdateOrders={canUpdateOrders}
                    canProcessRefunds={canProcessRefunds}
                    cashContext={cashContext}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </BaseCardContent>
      {(canAddPayment || canVerifyMpPayment) && (
        <BaseCardFooter align='end'>
          {canVerifyMpPayment && <VerifyMpPaymentButton orderId={orderId} />}
          {canAddPayment && (
            <Button size="sm" variant="default" onClick={() => setPaymentOpen(true)} className="gap-1.5" startIcon={<Plus />}>
              {t('detail.actions.addPayment')}
              <InlineShortcut keys={['P']} />
            </Button>
          )}
        </BaseCardFooter>
      )}
    </BaseCard>
  );
}
