'use client';

import { ArrowLeftRight, Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { safeTranslate, translateMessageKey } from '@/features/global/utils/translate-message-key';
import { voidOrderPaymentAction } from '@/features/sales/actions/void-order-payment.action';
import { ChangePaymentMethodDialog } from '@/features/sales/components/order-detail/change-payment-method-dialog';
import type { PaymentCardRowProps } from '@/features/sales/types/order-detail.types';
import { paymentMethodIcon, paymentStatusVariant } from '@/features/sales/utils/payment-display';

/**
 * Safely extracts a string value from OrderPayment.metadata (Json? field).
 * Returns undefined if the key is absent or not a string.
 */
function getMetaString(metadata: unknown, key: string): string | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined;
  const val = (metadata as Record<string, unknown>)[key];
  return typeof val === 'string' && val.trim() ? val.trim() : undefined;
}

export function PaymentCardRow({
  payment,
  currency,
  orderId,
  orderLifecycleStatus,
  branchPaymentMethods,
}: Omit<PaymentCardRowProps, 'isMobile'>) {
  const t = useTranslations('orders');
  const tGlobal = useTranslations();
  const [changeOpen, setChangeOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const paidDate = payment.paidAt
    ? new Date(payment.paidAt).toLocaleDateString('es-AR')
    : null;

  const canChange =
    payment.status === 'CAPTURED' &&
    payment.method !== 'MERCADOPAGO' &&
    orderLifecycleStatus !== 'CANCELLED';

  const canVoid =
    payment.status === 'CAPTURED' &&
    payment.method !== 'MERCADOPAGO' &&
    !['CANCELLED', 'COMPLETED'].includes(orderLifecycleStatus);

  // Metadata snapshot fields stored at order creation or payment time
  const aliasSnapshot = getMetaString(payment.metadata, 'aliasSnapshot');
  const aliasMpSnapshot = getMetaString(payment.metadata, 'aliasMpSnapshot');
  const paymentLinkSnapshot = getMetaString(payment.metadata, 'paymentLinkSnapshot');
  const reference = getMetaString(payment.metadata, 'reference');

  const handleVoidConfirm = () => {
    const unexpectedError = safeTranslate(tGlobal, 'global.errors.unexpected', 'Ocurrió un error inesperado');
    const toastId = toast.loading(safeTranslate(tGlobal, 'global.loading', 'Cargando...'));

    startTransition(async () => {
      try {
        const result = await voidOrderPaymentAction({ orderId, paymentId: payment.id });
        if (result.hasError) {
          toast.error(translateMessageKey(result.message, tGlobal, unexpectedError), { id: toastId });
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
          title={t(`paymentMethod.${payment.method}`)}
          description={
            <div className="flex flex-col gap-0.5">
              {paidDate && (
                <span className="text-xs font-mono text-muted-foreground">
                  {paidDate}
                </span>
              )}
              {payment.provider && (
                <span className="text-xs text-muted-foreground">
                  {t('detail.paymentVia', { provider: payment.provider })}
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

      {canVoid && (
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
        />
      )}
    </>
  );
}
