'use client';

import { motion } from 'framer-motion';
import { Plus, Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { DetailHeroCard } from '@/features/global/components/detail-hero-card';
import { DetailList } from '@/features/global/components/detail-list';
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { AddPaymentDialog } from '@/features/sales/components/order-detail/add-payment-dialog';
import { OrderDetailEmptyState } from '@/features/sales/components/order-detail/order-detail-empty-state';
import { PaymentCardRow } from '@/features/sales/components/order-detail/payment-card-row';
import { VerifyMpPaymentButton } from '@/features/sales/components/order-detail/verify-mp-payment-button';
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { OrderDetailPaymentsListProps } from '@/features/sales/types/order-detail.types';
import { isCounterCashBlocked } from '@/features/sales/utils/order-detail-cash';
import { containerVariants } from '@/features/sales/utils/order-detail-list-animations';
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
    <>
      <DetailHeroCard
        title={t('detail.paymentsSection')}
        className={canAddPayment ? 'bg-linear-to-br from-blue-200/60 via-blue-100/30 to-transparent dark:from-blue-950/40 dark:via-blue-950/10' : undefined}
        action={
          orderPaymentStatus ? (
            <Badge variant={paymentBadgeVariant(orderPaymentStatus)} size="sm">
              {t(`paymentStatus.${orderPaymentStatus}`)}
            </Badge>
          ) : null
        }
        footer={
          canAddPayment || canVerifyMpPayment ? (
            <>
              {canVerifyMpPayment && <VerifyMpPaymentButton orderId={orderId} />}
              {canAddPayment && (
                <Button size="sm" variant="default" onClick={() => setPaymentOpen(true)} className="gap-1.5" startIcon={<Plus />}>
                  {t('detail.actions.addPayment')}
                  <InlineShortcut keys={['P']} />
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {payments.length === 0 ? (
          <OrderDetailEmptyState
            icon={<Receipt />}
            text={t('detail.noPayments')}
          />
        ) : (
          <DetailList as={motion.ul} rootProps={{ variants: containerVariants, initial: 'hidden', animate: 'visible' }}>
            {payments.map((payment) => (
              <PaymentCardRow
                key={payment.id}
                payment={payment}
                currency={currency}
                orderId={orderId}
                orderLifecycleStatus={orderLifecycleStatus}
                branchPaymentMethods={branchPaymentMethods}
                canUpdateOrders={canUpdateOrders}
                canProcessRefunds={canProcessRefunds}
                cashContext={cashContext}
              />
            ))}
          </DetailList>
        )}
      </DetailHeroCard>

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
    </>
  );
}
