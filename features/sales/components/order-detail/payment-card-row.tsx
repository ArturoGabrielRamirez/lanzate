'use client';

import { ArrowLeftRight, Ban, ChevronDown, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { safeTranslate, translateMessageKey } from '@/features/global/utils/translate-message-key';
import { voidOrderPaymentAction } from '@/features/sales/actions/void-order-payment.action';
import { ChangePaymentMethodDialog } from '@/features/sales/components/order-detail/change-payment-method-dialog';
import { VoidPaymentReasonDialog } from '@/features/sales/components/order-detail/void-payment-reason-dialog';
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { PaymentCardRowProps } from '@/features/sales/types/order-detail.types';
import { isProviderBackedMpPayment } from '@/features/sales/utils/mp-payment-kind';
import { getPaymentShiftAccess, showsCashRegisters } from '@/features/sales/utils/order-detail-cash';
import { paymentMethodIcon, paymentStatusVariant } from '@/features/sales/utils/payment-display';
import { getCashTendered, getMetaNumber, getMetaString } from '@/features/sales/utils/payment-metadata.utils';
import { fmtReceiptAmount } from '@/features/sales/utils/receipt-format';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/features/shadcn/components/ui/collapsible';

export function PaymentCardRow({
  payment,
  currency,
  orderId,
  orderLifecycleStatus,
  branchPaymentMethods,
  canUpdateOrders,
  canProcessRefunds,
  cashContext = ORDER_DETAIL_NO_CASH_CONTEXT,
}: Omit<PaymentCardRowProps, 'isMobile'>) {
  const t = useTranslations('orders');
  const tGlobal = useTranslations();
  const [changeOpen, setChangeOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const paidDate = payment.paidAt
    ? new Date(payment.paidAt).toLocaleDateString('es-AR')
    : null;

  // Cash registers R6 (§4.9, §6.2): a payment of someone else's open shift, or
  // of a closed one, only for whoever the server lets change it; a closed
  // shift also asks for a reason. A payment without a shift goes on as before
  const shiftAccess = getPaymentShiftAccess(payment.cashShiftId, cashContext);

  // Each action shows only with its permission (point 13): the server checks it too.
  // A real Mercado Pago payment goes back through a refund; one typed in by hand
  // can be changed or voided like a transfer (sales-bajo-mp-payment-change.md)
  const canChange =
    canUpdateOrders &&
    shiftAccess.allowed &&
    payment.status === 'CAPTURED' &&
    !isProviderBackedMpPayment(payment) &&
    orderLifecycleStatus !== 'CANCELLED';

  const canVoid =
    canProcessRefunds &&
    shiftAccess.allowed &&
    payment.status === 'CAPTURED' &&
    !isProviderBackedMpPayment(payment) &&
    !['CANCELLED', 'COMPLETED'].includes(orderLifecycleStatus);

  // The payment's register line ("Caja principal · turno de Ana" / "Sin caja"),
  // only with cash registers on and only on a captured payment (§6.2)
  const paymentShift = payment.cashShiftId ? cashContext.paymentShifts[payment.cashShiftId] : undefined;
  const cashLine = !showsCashRegisters(cashContext) || payment.status !== 'CAPTURED'
    ? null
    : !payment.cashShiftId
      ? t('detail.cash.noShift')
      : paymentShift
        ? paymentShift.cashierName
          ? t('detail.cash.paymentShift', { register: paymentShift.registerName, cashier: paymentShift.cashierName })
          : t('detail.cash.paymentShiftNoCashier', { register: paymentShift.registerName })
        : null;

  // Metadata snapshot fields stored at order creation or payment time
  const aliasSnapshot = getMetaString(payment.metadata, 'aliasSnapshot');
  const aliasMpSnapshot = getMetaString(payment.metadata, 'aliasMpSnapshot');
  const paymentLinkSnapshot = getMetaString(payment.metadata, 'paymentLinkSnapshot');
  const reference = getMetaString(payment.metadata, 'reference');
  // Cash change kept apart (POS): what the customer handed over and got back
  const cashTendered = payment.method === 'CASH' ? getCashTendered(payment.metadata) : undefined;
  const cashChange = payment.method === 'CASH' ? getMetaNumber(payment.metadata, 'change') : undefined;

  const handleVoidConfirm = () => {
    const unexpectedError = safeTranslate(tGlobal, 'global.errors.unexpected', 'Ocurrió un error inesperado');
    const toastId = toast.loading(safeTranslate(tGlobal, 'global.loading', 'Cargando...'));

    startTransition(async () => {
      try {
        const result = await voidOrderPaymentAction({ orderId, paymentId: payment.id });
        if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError, result.messageValues), { id: toastId });
        } else {
          toast.success(t('detail.actions.voidPaymentSuccess'), { id: toastId });
          setVoidOpen(false);
        }
      } catch {
        toast.error(unexpectedError, { id: toastId });
      }
    });
  };

  const hasActions = canVoid || canChange;
  const showStatusBadge = payment.status !== 'CAPTURED';

  const hasMetadata = aliasSnapshot || aliasMpSnapshot || paymentLinkSnapshot || reference;

  return (
    <>
      <BaseCard
        variant={payment.status === 'CANCELLED' ? 'destructive' : 'ghost'}
        padding="none"
        rounded="md"
        grainy
        className={payment.status === 'CANCELLED' ? 'opacity-50' : 'border-none!'}
      >
        <BaseCardHeader
          icon={paymentMethodIcon(payment.method)}
          // A custom "Otro" method shows its own name (sales-bajo-custom-method-surcharge.md)
          title={payment.methodLabel ?? t(`paymentMethod.${payment.method}`)}
          description={
            <div className="flex flex-col gap-0.5">
              {paidDate && (
                <span className="text-xs font-mono text-muted-foreground">
                  {paidDate}
                </span>
              )}
              {cashLine && (
                <span className="text-xs text-muted-foreground">{cashLine}</span>
              )}
              {payment.provider && (
                <span className="text-xs text-muted-foreground">
                  {t('detail.paymentVia', { provider: payment.provider })}
                  {payment.provider === 'MERCADOPAGO' && !payment.mpStatus && (
                    <> · {t('detail.mpUnverified')}</>
                  )}
                </span>
              )}
              {/* Metadata snapshot rows — rendered below the date/provider */}
              {hasMetadata && (
                <div className="mt-1 flex flex-col gap-0.5">
                  {aliasSnapshot && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="font-medium">{t('detail.aliasUsed')}:</span>
                      <span className="font-mono">{aliasSnapshot}</span>
                      <CopyButton value={aliasSnapshot} size="icon-xs" variant="ghost" />
                    </span>
                  )}
                  {aliasMpSnapshot && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="font-medium">{t('detail.aliasMpUsed')}:</span>
                      <span className="font-mono">{aliasMpSnapshot}</span>
                      <CopyButton value={aliasMpSnapshot} size="icon-xs" variant="ghost" />
                    </span>
                  )}
                  {paymentLinkSnapshot && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="font-medium">{t('detail.linkUsed')}:</span>
                      <a
                        href={paymentLinkSnapshot}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate max-w-[180px] underline underline-offset-2"
                      >
                        {paymentLinkSnapshot}
                      </a>
                      <CopyButton value={paymentLinkSnapshot} size="icon-xs" variant="ghost" />
                    </span>
                  )}
                  {reference && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <span className="font-medium">{t('detail.referenceUsed')}:</span>
                      <span className="font-mono">{reference}</span>
                      <CopyButton value={reference} size="icon-xs" variant="ghost" />
                    </span>
                  )}
                </div>
              )}
            </div>
          }
          action={
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-xs font-bold font-mono tabular-nums text-primary">
                {formatCurrency(payment.amount, 'es-AR', currency)}
              </span>
              {cashTendered !== undefined && cashChange !== undefined && (
                <span className="text-2xs text-muted-foreground font-mono tabular-nums">
                  {t('detail.cashTendered', {
                    tendered: formatCurrency(cashTendered, 'es-AR', currency),
                    change: formatCurrency(cashChange, 'es-AR', currency),
                  })}
                </span>
              )}
              {/* Payment-method surcharge included in this payment (point 14) */}
              {payment.surchargeAmount > 0 && (
                <span className="text-2xs text-muted-foreground font-mono tabular-nums">
                  {t('detail.paymentSurcharge', { amount: formatCurrency(payment.surchargeAmount, 'es-AR', currency) })}
                </span>
              )}
              {(showStatusBadge || hasActions) && (
                <div className="flex items-center gap-1">
                  {showStatusBadge && (
                    <Badge variant={paymentStatusVariant(payment.status)} size="sm">
                      {t(`paymentTxnStatus.${payment.status}`)}
                    </Badge>
                  )}
                  {canVoid && (
                    <Button
                      variant="destructive"
                      size="xs"
                      onClick={() => setVoidOpen(true)}
                      disabled={isPending}
                      startIcon={<Ban className="h-3 w-3" />}
                    >
                      {t('detail.actions.voidPayment')}
                    </Button>
                  )}
                  {canChange && (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setChangeOpen(true)}
                      disabled={isPending}
                      startIcon={<ArrowLeftRight className="h-3 w-3" />}
                    >
                      {t('detail.actions.changePaymentMethod')}
                    </Button>
                  )}
                </div>
              )}
            </div>
          }
        />
      </BaseCard>

      {canVoid && shiftAccess.closedShift && (
        <VoidPaymentReasonDialog
          orderId={orderId}
          paymentId={payment.id}
          closedShift={shiftAccess.closedShift}
          open={voidOpen}
          onOpenChange={setVoidOpen}
        />
      )}

      {canVoid && !shiftAccess.closedShift && (
        <ConfirmDialog
          open={voidOpen}
          onOpenChange={setVoidOpen}
          title={t('detail.actions.voidPayment')}
          description={t('detail.actions.voidPaymentConfirmation')}
          confirmLabel={t('detail.actions.voidPayment')}
          variant="destructive"
          isPending={isPending}
          onConfirm={handleVoidConfirm}
        />
      )}

      {canChange && (
        <ChangePaymentMethodDialog
          orderId={orderId}
          payment={payment}
          currency={currency}
          open={changeOpen}
          onOpenChange={setChangeOpen}
          branchPaymentMethods={branchPaymentMethods}
          closedShift={shiftAccess.closedShift}
        />
      )}

      {payment.refunds
        .filter((r) => r.status === 'SUCCEEDED')
        .map((refund) => {
          const refundDate = refund.processedAt
            ? new Date(refund.processedAt).toLocaleDateString('es-AR')
            : null;
          const mpRefundId = getMetaString(refund.metadata, 'mpRefundId');
          const hasDetail = !!(refundDate || refund.reason || mpRefundId);
          return (
            <Collapsible key={refund.id}>
              <div className="mt-1 rounded-md border border-dashed border-muted-foreground/20 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium text-foreground/70">
                    <RotateCcw className="size-3 shrink-0" />
                    {t('detail.refundRow.label')}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold tabular-nums text-foreground/80">
                      -{fmtReceiptAmount(refund.amount, currency)}
                    </span>
                    {hasDetail && (
                      <CollapsibleTrigger asChild>
                        <Button
                          variant="link"
                          size="xs"
                          className="h-auto gap-1 p-0 font-normal text-muted-foreground/60 no-underline hover:text-foreground/70 hover:no-underline"
                        >
                          <span className="hidden sm:inline">{t('detail.refundRow.viewDetail')}</span>
                          <ChevronDown className="size-3 transition-transform [[data-state=open]_&]:rotate-180" />
                        </Button>
                      </CollapsibleTrigger>
                    )}
                  </div>
                </div>
                <CollapsibleContent className="mt-1.5 flex flex-col gap-0.5 border-t border-dashed border-muted-foreground/15 pt-1.5">
                  {refundDate && (
                    <Text size="inherit" tone="inherit" mono>{refundDate}</Text>
                  )}
                  {refund.reason && (
                    <Text size="inherit" tone="inherit" className="italic">{refund.reason}</Text>
                  )}
                  {mpRefundId && (
                    <span className="flex items-center gap-1">
                      <span>{t('detail.refundRow.mpId')}:</span>
                      <span className="font-mono">{mpRefundId}</span>
                      <CopyButton value={mpRefundId} size="icon-xs" variant="ghost" />
                    </span>
                  )}
                </CollapsibleContent>
              </div>
            </Collapsible>
          );
        })}
    </>
  );
}
