'use client';

import { PencilLine, Printer } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { CorrectCountDialog } from '@/features/cash-registers/components/admin/correct-count-dialog';
import { CashMovementList } from '@/features/cash-registers/components/cash-movement-list';
import type {
  CashShiftDetailProps,
  CashShiftReceiptMethodLine,
} from '@/features/cash-registers/types/cash-registers.types';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import { isCashShiftClosed } from '@/features/cash-registers/utils/is-cash-shift-still-open';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { DetailList, DetailListItem } from '@/features/global/components/detail-list';
import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailsItem } from '@/features/global/components/details-card/details-item';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { IndustrialDataTable } from '@/features/global/components/industrial-table';
import { StatTile } from '@/features/global/components/stat-tile/stat-tile';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { safeTranslate } from '@/features/global/utils/translate-message-key';
import { ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods';
import { useRouter } from '@/i18n/navigation';

import type { OrderPaymentMethod } from '@prisma/client';

/**
 * Cash Shift Detail (stage 13, spec §6.3)
 *
 * Everything about one shift: who, where and when; the opening; the close with
 * its three numbers (difference at the close, later adjustments, explained
 * difference); the per-method totals the close froze (verified Mercado Pago
 * apart); the shift's movements (voided ones struck through, "registrado al
 * cierre" marked); the between-shifts movements that explain the opening
 * (§4.17); the later adjustments; the count corrections; and the shift's
 * payments, each linking to its order.
 *
 * On a blind close where the first count (`revealedCountedCash`) differs from
 * the final one, "Primer conteo: $X" shows next to the counted (hallazgo 15).
 * "Corregir conteo" (supervisor, closed shift) and "Imprimir" (closed shift).
 * An open shift has nothing frozen yet: no totals, no differences.
 *
 * Built with the same global pieces as the other detail pages (raised IndustrialCard, StatTile,
 * DetailsItem, DetailList, IndustrialDataTable): it was the reference for that style.
 */
export function CashShiftDetail({ detail, subdomain, canSupervise }: CashShiftDetailProps) {
  const t = useTranslations('store.cashRegisters.shiftDetail');
  const tReceipt = useTranslations('store.cashRegisters.receipt');
  const tMethod = useTranslations('orders.paymentMethod');
  const tTxn = useTranslations('orders.paymentTxnStatus');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const locale = useLocale();
  const router = useRouter();
  const [isCorrecting, setCorrecting] = useState(false);

  // Stage 19: a closed `CONFLICT` keeps its status; `closedAt` tells it is closed
  const isClosed = isCashShiftClosed(detail);
  const { closingDifference, adjustmentsTotal, explainedDifference, effectiveCountedCash } = detail.difference;
  const latestCorrection = detail.corrections.at(-1) ?? null;
  const showFirstCount =
    detail.revealedCountedCash !== null && detail.closingCountedCash !== null && detail.revealedCountedCash !== detail.closingCountedCash;
  const openingDifference = Math.round((detail.openingCountedCash - detail.openingExpectedCash) * 100) / 100;
  const notCounted = tReceipt('notCounted');
  const unknownPerson = tReceipt('unknownPerson');

  const methodName = (method: OrderPaymentMethod, methodLabel: string | null) => {
    const known = (ALL_PAYMENT_METHODS as readonly string[]).includes(method);
    return methodLabel ?? (known ? tMethod(method as Parameters<typeof tMethod>[0]) : method);
  };
  const methodLineLabel = (line: CashShiftReceiptMethodLine) => {
    const base = methodName(line.method, line.methodLabel);
    return line.mpVerified ? tReceipt('mpVerified', { method: base }) : base;
  };

  const leftColumn = (
    <div className="flex min-w-0 flex-col gap-4">
      {isClosed && (
        <IndustrialCard
          tone="raised"
          grainy
          tag={t('closeTitle')}
          rev={detail.closedAt ? formatShiftOpenedAt(detail.closedAt) : null}
          contentClassName="gap-3 p-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <StatTile
              label={t('closingDifference')}
              value={closingDifference === null ? notCounted : formatSignedCash(closingDifference)}
            />
            <StatTile label={t('adjustmentsTotal')} value={formatSignedCash(adjustmentsTotal)} />
            <StatTile
              highlight
              label={t('explainedDifference')}
              value={explainedDifference === null ? notCounted : formatSignedCash(explainedDifference)}
            />
          </div>

          <div className="flex flex-col">
            <DetailsItem
              label={tReceipt('expectedCash')}
              value={detail.closingExpectedCash === null ? '—' : formatCurrency(detail.closingExpectedCash)}
              hideEditButton
            />
            <DetailsItem
              label={tReceipt('countedCash')}
              value={
                <span className="flex flex-col items-end">
                  <span>{detail.closingCountedCash === null ? notCounted : formatCurrency(detail.closingCountedCash)}</span>
                  {showFirstCount && detail.revealedCountedCash !== null && (
                    <Text as="span" size="caption">
                      {t('firstCount', { amount: formatCurrency(detail.revealedCountedCash) })}
                    </Text>
                  )}
                </span>
              }
              hideEditButton
            />
            {latestCorrection && effectiveCountedCash !== null && (
              <DetailsItem
                label={t('correctedCount')}
                value={<Text as="span" size="inherit" tone="inherit" weight="bold">{formatCurrency(effectiveCountedCash)}</Text>}
                hideEditButton
              />
            )}
            {detail.closingDifferenceReason && (
              <DetailsItem label={tReceipt('differenceReason')} value={detail.closingDifferenceReason} hideEditButton />
            )}
            {detail.closingWithdrawal !== null && (
              <DetailsItem label={tReceipt('withdrawal')} value={formatCurrency(detail.closingWithdrawal)} hideEditButton />
            )}
            {detail.leftInRegister !== null && (
              <DetailsItem label={tReceipt('leftInRegister')} value={formatCurrency(detail.leftInRegister)} hideEditButton />
            )}
          </div>
          {detail.closeKind && detail.closeKind !== 'COUNTED' && (
            <Text size="caption">{tReceipt(`closeKind.${detail.closeKind}`)}</Text>
          )}
        </IndustrialCard>
      )}

      {isClosed && (
        <IndustrialCard tone="raised" grainy tag={tReceipt('methodsTitle')} contentClassName="p-3">
          <IndustrialDataTable
            rows={detail.methodTotals}
            getRowKey={(line) => `${line.method}:${line.customKey ?? ''}:${line.mpVerified}`}
            emptyMessage={tReceipt('noMethods')}
            columns={[
              { id: 'method', header: tReceipt('method'), accessor: methodLineLabel },
              { id: 'collected', header: tReceipt('collected'), accessor: (line) => formatCurrency(line.collected) },
              { id: 'refunded', header: tReceipt('refunded'), accessor: (line) => (line.refunded ? formatCurrency(line.refunded) : '—') },
              { id: 'expected', header: tReceipt('expected'), accessor: (line) => formatCurrency(line.expected) },
              { id: 'declared', header: tReceipt('declared'), accessor: (line) => (line.declared === null ? '—' : formatCurrency(line.declared)) },
            ]}
          />
        </IndustrialCard>
      )}

      <IndustrialCard tone="raised" grainy tag={t('movementsTitle')} rev={String(detail.movements.length)} contentClassName="p-3">
        <CashMovementList movements={detail.movements} canVoid={false} onVoided={() => router.refresh()} />
      </IndustrialCard>

      <IndustrialCard tone="raised" grainy tag={t('paymentsTitle')} rev={String(detail.payments.length)} contentClassName="p-3">
        {detail.payments.length === 0 ? (
          <Text size="xs">{t('noPayments')}</Text>
        ) : (
          <DetailList>
            {detail.payments.map((payment) => (
              <DetailListItem
                key={payment.id}
                title={t('paymentLine', { number: payment.orderSaleNumber, method: methodName(payment.method, payment.methodLabel) })}
                description={payment.paidAt ? formatShiftOpenedAt(payment.paidAt) : '—'}
                badge={
                  payment.status !== 'CAPTURED' ? (
                    <Badge size="sm" variant="muted">
                      {safeTranslate(tTxn, payment.status, payment.status)}
                    </Badge>
                  ) : undefined
                }
                value={formatCurrency(payment.amount)}
                struck={payment.status !== 'CAPTURED'}
                action={
                  <ViewDetailsButton
                    href={`/stores/${subdomain}/orders/${payment.orderId}`}
                    size="icon-xs"
                    variant="ghost"
                    label={t('viewOrder', { number: payment.orderSaleNumber })}
                  />
                }
              />
            ))}
          </DetailList>
        )}
      </IndustrialCard>
    </div>
  );

  const rightColumn = (
    <>
      <IndustrialCard
        tone="raised"
        grainy
        tag={t('shiftTitle')}
        rev={<Badge size="sm" variant={detail.status === 'OPEN' ? 'info' : 'muted'}>{t(`status.${detail.status}`)}</Badge>}
        contentClassName="p-3"
      >
        <div className="flex flex-col">
          <DetailsItem label={tReceipt('cashier')} value={detail.cashierName ?? unknownPerson} hideEditButton />
          <DetailsItem label={tReceipt('openedAt')} value={formatShiftOpenedAt(detail.openedAt)} hideEditButton />
          {detail.closedAt && <DetailsItem label={tReceipt('closedAt')} value={formatShiftOpenedAt(detail.closedAt)} hideEditButton />}
          {detail.closedByUserId && detail.closedByUserId !== detail.openedByUserId && (
            <DetailsItem label={tReceipt('closedBy')} value={detail.closedByName ?? unknownPerson} hideEditButton />
          )}
        </div>
      </IndustrialCard>

      <IndustrialCard tone="raised" grainy tag={t('openingTitle')} contentClassName="p-3">
        <div className="flex flex-col">
          <DetailsItem label={t('openingExpected')} value={formatCurrency(detail.openingExpectedCash)} hideEditButton />
          <DetailsItem label={t('openingCounted')} value={formatCurrency(detail.openingCountedCash)} hideEditButton />
          {openingDifference !== 0 && (
            <DetailsItem
              label={t('openingDifference')}
              value={<Text as="span" size="inherit" tone="inherit" weight="bold">{formatSignedCash(openingDifference)}</Text>}
              hideEditButton
            />
          )}
          {detail.openingDifferenceReason && (
            <DetailsItem label={tReceipt('differenceReason')} value={detail.openingDifferenceReason} hideEditButton />
          )}
        </div>
      </IndustrialCard>

      <IndustrialCard tone="raised" grainy tag={t('betweenShiftsTitle')} contentClassName="gap-2 p-3">
        <Text size="caption">{t('betweenShiftsDescription')}</Text>
        {detail.betweenShiftMovements.length === 0 ? (
          <Text size="xs">{t('noBetweenShifts')}</Text>
        ) : (
          <DetailList>
            {detail.betweenShiftMovements.map((movement) => (
              <DetailListItem
                key={movement.id}
                title={tCategory(movement.category)}
                description={
                  <>
                    <Text as="span" size="caption" truncate>{movement.reason}</Text>
                    <Text as="span" size="2xs">
                      {formatShiftOpenedAt(movement.createdAt)} · {movement.createdByName ?? unknownPerson}
                    </Text>
                  </>
                }
                value={
                  <Text as="span" size="inherit" tone={movement.type === 'INCOME' ? 'success' : 'destructive'}>
                    {movement.type === 'INCOME' ? '+' : '−'} {formatCurrency(movement.amount)}
                  </Text>
                }
              />
            ))}
          </DetailList>
        )}
      </IndustrialCard>

      {isClosed && (
        <IndustrialCard tone="raised" grainy tag={t('adjustmentsTitle')} rev={String(detail.adjustments.length)} contentClassName="p-3">
          {detail.adjustments.length === 0 ? (
            <Text size="xs">{t('noAdjustments')}</Text>
          ) : (
            <DetailList>
              {detail.adjustments.map((adjustment) => (
                <DetailListItem
                  key={adjustment.id}
                  // Stage 19: a late offline movement shares the kind of a late sale; it points at its movement
                  title={
                    adjustment.kind === 'LATE_OFFLINE_SALE' && adjustment.cashMovementId
                      ? t('adjustmentKinds.LATE_OFFLINE_MOVEMENT')
                      : t(`adjustmentKinds.${adjustment.kind}`)
                  }
                  description={
                    <>
                      <Text as="span" size="caption">
                        {methodName(adjustment.method, adjustment.methodLabel)}
                        {adjustment.orderSaleNumber !== null && ` · ${t('orderNumber', { number: adjustment.orderSaleNumber })}`}
                        {adjustment.method !== 'CASH' && ` · ${t('adjustmentInformational')}`}
                      </Text>
                      {adjustment.reason && <Text as="span" size="caption">{adjustment.reason}</Text>}
                      <Text as="span" size="2xs">
                        {formatShiftOpenedAt(adjustment.createdAt)} · {adjustment.actorName ?? t('system')}
                      </Text>
                    </>
                  }
                  value={<Text as="span" size="inherit" tone="inherit" mono>{formatSignedCash(adjustment.amount)}</Text>}
                />
              ))}
            </DetailList>
          )}
        </IndustrialCard>
      )}

      {isClosed && (
        <IndustrialCard tone="raised" grainy tag={t('correctionsTitle')} rev={String(detail.corrections.length)} contentClassName="p-3">
          {detail.corrections.length === 0 ? (
            <Text size="xs">{t('noCorrections')}</Text>
          ) : (
            <DetailList>
              {detail.corrections.map((correction) => (
                <DetailListItem
                  key={correction.id}
                  title={
                    <Text as="span" size="inherit" tone="inherit" tabular>
                      {t('correctionLine', {
                        previous: correction.previousCountedCash === null ? notCounted : formatCurrency(correction.previousCountedCash),
                        corrected: formatCurrency(correction.correctedCountedCash),
                      })}
                    </Text>
                  }
                  description={
                    <>
                      <Text as="span" size="caption">{correction.reason}</Text>
                      <Text as="span" size="2xs">
                        {formatShiftOpenedAt(correction.createdAt)} · {correction.correctedByName ?? unknownPerson}
                      </Text>
                    </>
                  }
                />
              ))}
            </DetailList>
          )}
        </IndustrialCard>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <Text as="span" size="sm" tone="inherit" weight="medium" truncate>
            {t('heading', { register: detail.registerName, branch: detail.branchName })}
          </Text>
          <Text as="span" size="caption">{detail.cashierName ?? unknownPerson}</Text>
        </div>
        {isClosed && (
          <div className="flex items-center gap-2">
            {/* Stage 19: a closed `CONFLICT` shift is corrected like a `CLOSED` one */}
            {canSupervise && (
              <Button size="sm" variant="outline" startIcon={<PencilLine className="size-3.5" />} onClick={() => setCorrecting(true)}>
                {t('correctCount')}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              startIcon={<Printer className="size-3.5" />}
              // Same as the close's step 5: the ticket opens in another tab
              onClick={() => window.open(`/${locale}/stores/${subdomain}/cash-shifts/${detail.shiftId}/print`, '_blank', 'noopener,noreferrer')}
            >
              {t('print')}
            </Button>
          </div>
        )}
      </div>

      <DetailPageLayout leftColumn={leftColumn} rightColumn={rightColumn} />

      {isCorrecting && (
        <CorrectCountDialog
          shiftId={detail.shiftId}
          currentCountedCash={effectiveCountedCash}
          onOpenChange={setCorrecting}
          onDone={() => router.refresh()}
        />
      )}
    </div>
  );
}
