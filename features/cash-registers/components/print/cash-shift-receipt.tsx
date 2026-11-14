import Image from 'next/image';
import { useTranslations } from 'next-intl';

import type {
  CashShiftReceiptMethodLine,
  CashShiftReceiptProps,
} from '@/features/cash-registers/types/cash-registers.types';
import { formatReceiptDateTime } from '@/features/cash-registers/utils/format-receipt-date-time';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { TotalRow } from '@/features/sales/components/print/total-row';
import { ALL_PAYMENT_METHODS } from '@/features/sales/constants/payment-methods';

function formatSigned(amount: number): string {
  return amount > 0 ? `+${formatCurrency(amount)}` : formatCurrency(amount);
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] uppercase tracking-wider text-black/40 font-semibold mb-1.5">{children}</p>
  );
}

/**
 * Cash Shift Receipt
 *
 * The closing ticket (requirements S12, spec §6.3): store, branch and
 * register; cashier; opening and closing time; opening cash; sales and
 * collections per method; cash refunds; movements by category; expected,
 * counted, difference and reason; withdrawal and what was left; pending
 * supplier payments. Same print styling as the order receipts
 * (`features/sales/components/print/`), wrapped in `PrintPageShell` by the
 * page. Only for a closed shift: by then its cashier already saw the
 * expected and the difference in the close (steps 3 and 5), so the ticket
 * hides nothing from them.
 */
export function CashShiftReceipt({ receipt, store }: CashShiftReceiptProps) {
  const t = useTranslations('store.cashRegisters.receipt');
  const tMethod = useTranslations('orders.paymentMethod');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const tType = useTranslations('store.cashRegisters.movementTypes');

  const methodLabel = (line: CashShiftReceiptMethodLine) => {
    const known = (ALL_PAYMENT_METHODS as readonly string[]).includes(line.method);
    const base = line.methodLabel ?? (known ? tMethod(line.method as Parameters<typeof tMethod>[0]) : line.method);
    return line.mpVerified ? t('mpVerified', { method: base }) : base;
  };

  const counted = receipt.closingCountedCash !== null;
  const closedBySomeoneElse = receipt.closedByUserId !== null && receipt.closedByUserId !== receipt.openedByUserId;

  return (
    <div className="receipt-root relative font-sans text-[13px] text-black bg-white max-w-200 mx-auto p-8 print:p-0 print:max-w-none overflow-hidden">
      {/* ── HEADER ─────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-black/20">
        <div className="flex items-center gap-3">
          {store.logoUrl && (
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded">
              <Image src={store.logoUrl} alt={store.name} fill className="object-contain" sizes="48px" />
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold leading-tight">{store.name}</h1>
            <p className="text-[11px] text-black/50">
              {t('branchAndRegister', { branch: receipt.branchName, register: receipt.registerName })}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-black/40 font-medium">{t('title')}</p>
          {receipt.closedAt && (
            <p className="text-[11px] text-black/50 mt-1">{formatReceiptDateTime(receipt.closedAt)}</p>
          )}
        </div>
      </div>

      {/* ── SHIFT ──────────────────────────────────────────── */}
      <div className="py-4 border-b border-black/10 space-y-1">
        <TotalRow label={t('cashier')} value={receipt.cashierName ?? t('unknownPerson')} />
        <TotalRow label={t('openedAt')} value={formatReceiptDateTime(receipt.openedAt)} />
        {receipt.closedAt && <TotalRow label={t('closedAt')} value={formatReceiptDateTime(receipt.closedAt)} />}
        {closedBySomeoneElse && (
          <TotalRow label={t('closedBy')} value={receipt.closedByName ?? t('unknownPerson')} />
        )}
        {receipt.closeKind && receipt.closeKind !== 'COUNTED' && (
          <p className="text-[12px] text-black/60">{t(`closeKind.${receipt.closeKind}`)}</p>
        )}
        <TotalRow label={t('openingCash')} value={formatCurrency(receipt.openingCountedCash)} className="pt-1" />
      </div>

      {/* ── METHODS ────────────────────────────────────────── */}
      <div className="py-4 border-b border-black/10">
        <SectionTitle>{t('methodsTitle')}</SectionTitle>
        {receipt.methods.length === 0 ? (
          <p className="text-[12px] text-black/60">{t('noMethods')}</p>
        ) : (
          <table className="w-full text-left border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-black/20">
                <th className="pb-1.5 font-semibold text-[11px] uppercase tracking-wider text-black/40">{t('method')}</th>
                <th className="pb-1.5 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right">{t('collected')}</th>
                <th className="pb-1.5 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right">{t('refunded')}</th>
                <th className="pb-1.5 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right">{t('expected')}</th>
                <th className="pb-1.5 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right">{t('declared')}</th>
              </tr>
            </thead>
            <tbody>
              {receipt.methods.map((line) => (
                <tr key={`${line.method}:${line.customKey ?? ''}:${line.mpVerified}`} className="border-b border-black/5">
                  <td className="py-1.5">{methodLabel(line)}</td>
                  <td className="py-1.5 text-right font-mono">{formatCurrency(line.collected)}</td>
                  <td className="py-1.5 text-right font-mono">{formatCurrency(line.refunded)}</td>
                  <td className="py-1.5 text-right font-mono">{formatCurrency(line.expected)}</td>
                  <td className="py-1.5 text-right font-mono">
                    {line.declared !== null ? formatCurrency(line.declared) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <TotalRow label={t('cashRefunds')} value={formatCurrency(receipt.cashRefunded)} className="pt-2" />
      </div>

      {/* ── MOVEMENTS ──────────────────────────────────────── */}
      <div className="py-4 border-b border-black/10">
        <SectionTitle>{t('movementsTitle')}</SectionTitle>
        {receipt.movements.length === 0 ? (
          <p className="text-[12px] text-black/60">{t('noMovements')}</p>
        ) : (
          <div className="space-y-1">
            {receipt.movements.map((line) => (
              <TotalRow
                key={`${line.type}:${line.category}`}
                label={t('movementLine', { type: tType(line.type), category: tCategory(line.category), count: line.count })}
                value={line.type === 'EXPENSE' ? formatCurrency(-line.total) : formatCurrency(line.total)}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── CASH ───────────────────────────────────────────── */}
      <div className="py-4 border-b border-black/10 space-y-1">
        <SectionTitle>{t('cashTitle')}</SectionTitle>
        <TotalRow
          label={t('expectedCash')}
          value={receipt.closingExpectedCash !== null ? formatCurrency(receipt.closingExpectedCash) : '—'}
        />
        <TotalRow
          label={t('countedCash')}
          value={counted ? formatCurrency(receipt.closingCountedCash as number) : t('notCounted')}
        />
        {receipt.closingDifference !== null && (
          <TotalRow label={t('difference')} value={formatSigned(receipt.closingDifference)} />
        )}
        {receipt.closingDifferenceReason && (
          <p className="text-[12px] text-black/70">
            {t('differenceReason')}: <span className="italic">{receipt.closingDifferenceReason}</span>
          </p>
        )}
        <TotalRow
          label={t('withdrawal')}
          value={formatCurrency(receipt.closingWithdrawal ?? 0)}
          className="pt-1"
        />
        <TotalRow
          label={t('leftInRegister')}
          value={receipt.leftInRegister !== null ? formatCurrency(receipt.leftInRegister) : '—'}
          className="font-semibold"
        />
      </div>

      {/* ── PENDING SUPPLIER PAYMENTS ──────────────────────── */}
      <div className="py-4">
        <SectionTitle>{t('pendingSupplierPaymentsTitle')}</SectionTitle>
        {receipt.pendingSupplierPayments.length === 0 ? (
          <p className="text-[12px] text-black/60">{t('noPendingSupplierPayments')}</p>
        ) : (
          <div className="space-y-1">
            {receipt.pendingSupplierPayments.map((payment) => (
              <TotalRow key={payment.id} label={payment.supplierName} value={formatCurrency(payment.assignedAmount)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
