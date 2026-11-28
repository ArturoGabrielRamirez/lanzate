'use client';

import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { DetailHeroCard } from '@/features/global/components/detail-hero-card';
import { DetailList } from '@/features/global/components/detail-list';
import { DetailsItem } from '@/features/global/components/details-card/details-item';
import { InlineShortcut } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { AddPaymentDialog } from '@/features/sales/components/order-detail/add-payment-dialog';
import { PaymentActions } from '@/features/sales/components/order-detail/payment-actions';
import { PaymentCardRow } from '@/features/sales/components/order-detail/payment-card-row';
import { VerifyMpPaymentButton } from '@/features/sales/components/order-detail/verify-mp-payment-button';
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { OrderDetailPaymentsListProps } from '@/features/sales/types/order-detail.types';
import { getPaymentActionFlags } from '@/features/sales/utils/get-payment-action-flags';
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

  // "Cambiar método" / "Anular pago" go in the footer, not in the rows: one set per payment that has actions
  const actionable = payments
    .map((payment) => ({
      payment,
      flags: getPaymentActionFlags({ payment, orderLifecycleStatus, canUpdateOrders, canProcessRefunds, cashContext }),
    }))
    .filter(({ flags }) => flags.canChange || flags.canVoid);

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
          canAddPayment || canVerifyMpPayment || actionable.length > 0 ? (
            <>
              {canVerifyMpPayment && <VerifyMpPaymentButton orderId={orderId} />}
              {actionable.map(({ payment, flags }) => (
                <PaymentActions
                  key={payment.id}
                  payment={payment}
                  currency={currency}
                  orderId={orderId}
                  branchPaymentMethods={branchPaymentMethods}
                  flags={flags}
                  methodLabel={actionable.length > 1 ? (payment.methodLabel ?? t(`paymentMethod.${payment.method}`)) : undefined}
                />
              ))}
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
          // Same style as the rows of a details card, greyed: nothing registered yet
          <DetailsItem muted label={t('detail.paymentsSection')} value={t('detail.noPayments')} hideEditButton />
        ) : (
          <DetailList as={motion.ul} rootProps={{ variants: containerVariants, initial: 'hidden', animate: 'visible' }}>
            {payments.map((payment) => (
              <PaymentCardRow key={payment.id} payment={payment} currency={currency} cashContext={cashContext} />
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
