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
import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { safeTranslate } from '@/features/global/utils/translate-message-key';
import { ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods';
import { cn } from '@/features/shadcn/utils/cn';
import { useRouter } from '@/i18n/navigation';

import type { OrderPaymentMethod } from '@prisma/client';

/** One label/value line of a detail card. */
function DetailRow({ label, value, strong = false }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('text-right tabular-nums', strong && 'font-semibold')}>{value}</dd>
    </div>
  );
}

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
        <IndustrialCard tag={t('closeTitle')} rev={detail.closedAt ? formatShiftOpenedAt(detail.closedAt) : null} contentClassName="p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="border border-border p-3">
              <p className="text-xs text-muted-foreground">{t('closingDifference')}</p>
              <p className="font-mono text-lg font-semibold tabular-nums">
                {closingDifference === null ? notCounted : formatSignedCash(closingDifference)}
              </p>
            </div>
            <div className="border border-border p-3">
              <p className="text-xs text-muted-foreground">{t('adjustmentsTotal')}</p>
              <p className="font-mono text-lg font-semibold tabular-nums">{formatSignedCash(adjustmentsTotal)}</p>
            </div>
            <div className="border border-primary/40 p-3">
              <p className="text-xs text-muted-foreground">{t('explainedDifference')}</p>
              <p className="font-mono text-lg font-semibold tabular-nums">
                {explainedDifference === null ? notCounted : formatSignedCash(explainedDifference)}
              </p>
            </div>
          </div>

          <dl className="mt-3 divide-y divide-border/40">
            <DetailRow
              label={tReceipt('expectedCash')}
              value={detail.closingExpectedCash === null ? '—' : formatCurrency(detail.closingExpectedCash)}
            />
            <DetailRow
              label={tReceipt('countedCash')}
              value={
                <span className="flex flex-col items-end">
                  <span>{detail.closingCountedCash === null ? notCounted : formatCurrency(detail.closingCountedCash)}</span>
                  {showFirstCount && detail.revealedCountedCash !== null && (
                    <span className="text-xs text-muted-foreground">
                      {t('firstCount', { amount: formatCurrency(detail.revealedCountedCash) })}
                    </span>
                  )}
                </span>
              }
            />
            {latestCorrection && effectiveCountedCash !== null && (
              <DetailRow label={t('correctedCount')} value={formatCurrency(effectiveCountedCash)} strong />
            )}
            {detail.closingDifferenceReason && <DetailRow label={tReceipt('differenceReason')} value={detail.closingDifferenceReason} />}
            {detail.closingWithdrawal !== null && <DetailRow label={tReceipt('withdrawal')} value={formatCurrency(detail.closingWithdrawal)} />}
            {detail.leftInRegister !== null && <DetailRow label={tReceipt('leftInRegister')} value={formatCurrency(detail.leftInRegister)} />}
          </dl>
          {detail.closeKind && detail.closeKind !== 'COUNTED' && (
            <p className="mt-2 text-xs text-muted-foreground">{tReceipt(`closeKind.${detail.closeKind}`)}</p>
          )}
        </IndustrialCard>
      )}

      {isClosed && (
        <IndustrialCard tag={tReceipt('methodsTitle')} contentClassName="p-3">
          {detail.methodTotals.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tReceipt('noMethods')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-1.5 font-medium">{tReceipt('method')}</th>
                    <th className="py-1.5 text-right font-medium">{tReceipt('collected')}</th>
                    <th className="py-1.5 text-right font-medium">{tReceipt('refunded')}</th>
                    <th className="py-1.5 text-right font-medium">{tReceipt('expected')}</th>
                    <th className="py-1.5 text-right font-medium">{tReceipt('declared')}</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.methodTotals.map((line) => (
                    <tr key={`${line.method}:${line.customKey ?? ''}:${line.mpVerified}`} className="border-b border-border/40 last:border-0">
                      <td className="py-1.5">{methodLineLabel(line)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatCurrency(line.collected)}</td>
                      <td className="py-1.5 text-right tabular-nums">{line.refunded ? formatCurrency(line.refunded) : '—'}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatCurrency(line.expected)}</td>
                      <td className="py-1.5 text-right tabular-nums">{line.declared === null ? '—' : formatCurrency(line.declared)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </IndustrialCard>
      )}

      <IndustrialCard tag={t('movementsTitle')} rev={String(detail.movements.length)} contentClassName="p-3">
        <CashMovementList movements={detail.movements} canVoid={false} onVoided={() => router.refresh()} />
      </IndustrialCard>

      <IndustrialCard tag={t('paymentsTitle')} rev={String(detail.payments.length)} contentClassName="p-3">
        {detail.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noPayments')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/40">
            {detail.payments.map((payment) => (
              <li key={payment.id} className="flex items-center gap-3 py-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">
                    {t('paymentLine', { number: payment.orderSaleNumber, method: methodName(payment.method, payment.methodLabel) })}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {payment.paidAt ? formatShiftOpenedAt(payment.paidAt) : '—'}
                  </span>
                </div>
                {payment.status !== 'CAPTURED' && (
                  <Badge size="sm" variant="muted">
                    {safeTranslate(tTxn, payment.status, payment.status)}
                  </Badge>
                )}
                <span className={cn('text-sm font-semibold tabular-nums', payment.status !== 'CAPTURED' && 'text-muted-foreground line-through')}>
                  {formatCurrency(payment.amount)}
                </span>
                <ViewDetailsButton
                  href={`/stores/${subdomain}/orders/${payment.orderId}`}
                  size="icon-xs"
                  variant="ghost"
                  label={t('viewOrder', { number: payment.orderSaleNumber })}
                />
              </li>
            ))}
          </ul>
        )}
      </IndustrialCard>
    </div>
  );

  const rightColumn = (
    <>
      <IndustrialCard tag={t('shiftTitle')} rev={<Badge size="sm" variant={detail.status === 'OPEN' ? 'info' : 'muted'}>{t(`status.${detail.status}`)}</Badge>} contentClassName="p-3">
        <dl className="divide-y divide-border/40">
          <DetailRow label={tReceipt('cashier')} value={detail.cashierName ?? unknownPerson} />
          <DetailRow label={tReceipt('openedAt')} value={formatShiftOpenedAt(detail.openedAt)} />
          {detail.closedAt && <DetailRow label={tReceipt('closedAt')} value={formatShiftOpenedAt(detail.closedAt)} />}
          {detail.closedByUserId && detail.closedByUserId !== detail.openedByUserId && (
            <DetailRow label={tReceipt('closedBy')} value={detail.closedByName ?? unknownPerson} />
          )}
        </dl>
      </IndustrialCard>

      <IndustrialCard tag={t('openingTitle')} contentClassName="p-3">
        <dl className="divide-y divide-border/40">
          <DetailRow label={t('openingExpected')} value={formatCurrency(detail.openingExpectedCash)} />
          <DetailRow label={t('openingCounted')} value={formatCurrency(detail.openingCountedCash)} />
          {openingDifference !== 0 && <DetailRow label={t('openingDifference')} value={formatSignedCash(openingDifference)} strong />}
          {detail.openingDifferenceReason && <DetailRow label={tReceipt('differenceReason')} value={detail.openingDifferenceReason} />}
        </dl>
      </IndustrialCard>

      <IndustrialCard tag={t('betweenShiftsTitle')} contentClassName="p-3">
        <p className="mb-2 text-xs text-muted-foreground">{t('betweenShiftsDescription')}</p>
        {detail.betweenShiftMovements.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noBetweenShifts')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/40">
            {detail.betweenShiftMovements.map((movement) => (
              <li key={movement.id} className="flex items-start justify-between gap-3 py-2">
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium">{tCategory(movement.category)}</span>
                  <span className="truncate text-xs text-muted-foreground">{movement.reason}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatShiftOpenedAt(movement.createdAt)} · {movement.createdByName ?? unknownPerson}
                  </span>
                </div>
                <span className={cn('shrink-0 text-sm font-semibold tabular-nums', movement.type === 'INCOME' ? 'text-emerald-500' : 'text-destructive')}>
                  {movement.type === 'INCOME' ? '+' : '−'} {formatCurrency(movement.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </IndustrialCard>

      {isClosed && (
        <IndustrialCard tag={t('adjustmentsTitle')} rev={String(detail.adjustments.length)} contentClassName="p-3">
          {detail.adjustments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noAdjustments')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/40">
              {detail.adjustments.map((adjustment) => (
                <li key={adjustment.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium">
                      {/* Stage 19: a late offline movement shares the kind of a late sale; it points at its movement */}
                      {adjustment.kind === 'LATE_OFFLINE_SALE' && adjustment.cashMovementId
                        ? t('adjustmentKinds.LATE_OFFLINE_MOVEMENT')
                        : t(`adjustmentKinds.${adjustment.kind}`)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {methodName(adjustment.method, adjustment.methodLabel)}
                      {adjustment.orderSaleNumber !== null && ` · ${t('orderNumber', { number: adjustment.orderSaleNumber })}`}
                      {adjustment.method !== 'CASH' && ` · ${t('adjustmentInformational')}`}
                    </span>
                    {adjustment.reason && <span className="text-xs text-muted-foreground">{adjustment.reason}</span>}
                    <span className="text-[10px] text-muted-foreground">
                      {formatShiftOpenedAt(adjustment.createdAt)} · {adjustment.actorName ?? t('system')}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{formatSignedCash(adjustment.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </IndustrialCard>
      )}

      {isClosed && (
        <IndustrialCard tag={t('correctionsTitle')} rev={String(detail.corrections.length)} contentClassName="p-3">
          {detail.corrections.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noCorrections')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/40">
              {detail.corrections.map((correction) => (
                <li key={correction.id} className="flex flex-col gap-0.5 py-2">
                  <span className="text-sm font-medium tabular-nums">
                    {t('correctionLine', {
                      previous: correction.previousCountedCash === null ? notCounted : formatCurrency(correction.previousCountedCash),
                      corrected: formatCurrency(correction.correctedCountedCash),
                    })}
                  </span>
                  <span className="text-xs text-muted-foreground">{correction.reason}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatShiftOpenedAt(correction.createdAt)} · {correction.correctedByName ?? unknownPerson}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </IndustrialCard>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{t('heading', { register: detail.registerName, branch: detail.branchName })}</span>
          <span className="text-xs text-muted-foreground">{detail.cashierName ?? unknownPerson}</span>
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
