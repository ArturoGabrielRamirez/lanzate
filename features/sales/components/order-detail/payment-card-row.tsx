'use client';

import { motion } from 'framer-motion';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { CopyButton } from '@/features/global/components/button/copy-button';
import { DetailListItem } from '@/features/global/components/detail-list';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { PaymentCardRowProps } from '@/features/sales/types/order-detail.types';
import { showsCashRegisters } from '@/features/sales/utils/order-detail-cash';
import { itemVariants } from '@/features/sales/utils/order-detail-list-animations';
import { paymentMethodIcon, paymentStatusVariant } from '@/features/sales/utils/payment-display';
import { getCashTendered, getMetaNumber, getMetaString } from '@/features/sales/utils/payment-metadata.utils';
import { fmtReceiptAmount } from '@/features/sales/utils/receipt-format';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/features/shadcn/components/ui/collapsible';

interface MetaLine {
  label: string;
  value: string;
  mono: boolean;
}

export function PaymentCardRow({ payment, currency, cashContext = ORDER_DETAIL_NO_CASH_CONTEXT }: PaymentCardRowProps) {
  const t = useTranslations('orders');

  const paidDate = payment.paidAt
    ? new Date(payment.paidAt).toLocaleDateString('es-AR')
    : null;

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

  // A cancelled payment is already told by its struck, red figure (with the tooltip): no badge for it
  const showStatusBadge = payment.status !== 'CAPTURED' && payment.status !== 'CANCELLED';

  const metaLines: MetaLine[] = [];
  if (aliasSnapshot) metaLines.push({ label: t('detail.aliasUsed'), value: aliasSnapshot, mono: true });
  if (aliasMpSnapshot) metaLines.push({ label: t('detail.aliasMpUsed'), value: aliasMpSnapshot, mono: true });
  if (paymentLinkSnapshot) metaLines.push({ label: t('detail.linkUsed'), value: paymentLinkSnapshot, mono: false });
  if (reference) metaLines.push({ label: t('detail.referenceUsed'), value: reference, mono: true });

  return (
    <DetailListItem
      as={motion.li}
      rootProps={{ variants: itemVariants, initial: 'hidden', animate: 'visible', layout: true }}
      // A custom "Otro" method shows its own name (sales-bajo-custom-method-surcharge.md)
      icon={paymentMethodIcon(payment.method)}
      title={payment.methodLabel ?? t(`paymentMethod.${payment.method}`)}
      struck={payment.status === 'CANCELLED'}
      struckVariant="destructive"
      valueTooltip={payment.status === 'CANCELLED' ? t('paymentTxnStatus.CANCELLED') : undefined}
      value={formatCurrency(payment.amount, 'es-AR', currency)}
      description={
        <>
          {paidDate && (
            <Text as="span" size="caption" mono>
              {paidDate}
            </Text>
          )}
          {cashLine && <Text as="span" size="caption">{cashLine}</Text>}
          {payment.provider && (
            <Text as="span" size="caption">
              {t('detail.paymentVia', { provider: payment.provider })}
              {payment.provider === 'MERCADOPAGO' && !payment.mpStatus && <> · {t('detail.mpUnverified')}</>}
            </Text>
          )}
          {/* Metadata snapshot rows — rendered below the date/provider */}
          {metaLines.map((line) => (
            <span key={line.label} className="flex items-center gap-1">
              <Text as="span" size="caption" weight="medium">{line.label}:</Text>
              {line.mono ? (
                <Text as="span" size="caption" mono>{line.value}</Text>
              ) : (
                <a
                  href={line.value}
                  target="_blank"
                  rel="noreferrer"
                  className="max-w-[180px] truncate underline underline-offset-2"
                >
                  <Text as="span" size="caption">{line.value}</Text>
                </a>
              )}
              <CopyButton value={line.value} size="icon-xs" variant="ghost" />
            </span>
          ))}
        </>
      }
      valueNote={
        <>
          {cashTendered !== undefined && cashChange !== undefined && (
            <Text as="span" size="2xs" mono tabular>
              {t('detail.cashTendered', {
                tendered: formatCurrency(cashTendered, 'es-AR', currency),
                change: formatCurrency(cashChange, 'es-AR', currency),
              })}
            </Text>
          )}
          {/* Payment-method surcharge included in this payment (point 14) */}
          {payment.surchargeAmount > 0 && (
            <Text as="span" size="2xs" mono tabular>
              {t('detail.paymentSurcharge', { amount: formatCurrency(payment.surchargeAmount, 'es-AR', currency) })}
            </Text>
          )}
        </>
      }
    >
      {showStatusBadge && (
        <div className="flex justify-end">
          <Badge variant={paymentStatusVariant(payment.status)} size="sm">
            {t(`paymentTxnStatus.${payment.status}`)}
          </Badge>
        </div>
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
              <BaseSurface variant="muted" padding="sm" rounded="control" className="flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <RotateCcw className="size-3 shrink-0 text-muted-foreground" />
                    <Text as="span" size="caption" weight="medium">{t('detail.refundRow.label')}</Text>
                  </span>
                  <div className="flex items-center gap-2">
                    <Text as="span" size="caption" tone="inherit" mono tabular weight="semibold">
                      -{fmtReceiptAmount(refund.amount, currency)}
                    </Text>
                    {hasDetail && (
                      <CollapsibleTrigger asChild>
                        <Button
                          variant="ghost"
                          size="xs"
                          endIcon={<ChevronDown className="size-3 transition-transform [[data-state=open]_&]:rotate-180" />}
                        >
                          <span className="hidden sm:inline">{t('detail.refundRow.viewDetail')}</span>
                        </Button>
                      </CollapsibleTrigger>
                    )}
                  </div>
                </div>
                <CollapsibleContent className="mt-1.5 flex flex-col gap-0.5 border-t border-dashed border-border pt-1.5">
                  {refundDate && <Text size="caption" mono>{refundDate}</Text>}
                  {refund.reason && <Text size="caption" className="italic">{refund.reason}</Text>}
                  {mpRefundId && (
                    <span className="flex items-center gap-1">
                      <Text as="span" size="caption">{t('detail.refundRow.mpId')}:</Text>
                      <Text as="span" size="caption" mono>{mpRefundId}</Text>
                      <CopyButton value={mpRefundId} size="icon-xs" variant="ghost" />
                    </span>
                  )}
                </CollapsibleContent>
              </BaseSurface>
            </Collapsible>
          );
        })}
    </DetailListItem>
  );
}
