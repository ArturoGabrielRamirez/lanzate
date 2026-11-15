import {
  CASH_EMAIL_CLOSE_KIND_LABELS,
  CASH_EMAIL_EMPTY_TEXTS,
  CASH_EMAIL_MOVEMENT_CATEGORY_LABELS,
  CASH_EMAIL_MOVEMENT_TYPE_LABELS,
  CASH_EMAIL_MP_VERIFIED_SUFFIX,
  CASH_EMAIL_NO_VALUE,
  CASH_EMAIL_NOT_COUNTED,
  CASH_EMAIL_PAYMENT_METHOD_LABELS,
  CASH_EMAIL_ROW_LABELS,
  CASH_EMAIL_SECTION_TITLES,
  CASH_EMAIL_UNKNOWN_PERSON,
} from '@/features/cash-registers/constants/cash-shift-email.constants';
import type {
  CashAlertContext,
  CashShiftReceipt,
  CashShiftReceiptMethodLine,
} from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { formatReceiptDateTime } from '@/features/cash-registers/utils/format-receipt-date-time';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import { APP_URL } from '@/features/global/components/email-templates/constants';
import type { CashShiftClosedEmailProps, CashShiftClosedEmailSection } from '@/features/global/types/email.types';
import { formatCurrency } from '@/features/global/utils/format-currency';

function methodLabel(line: CashShiftReceiptMethodLine): string {
  const base = line.methodLabel ?? CASH_EMAIL_PAYMENT_METHOD_LABELS[line.method] ?? line.method;
  return line.mpVerified ? `${base}${CASH_EMAIL_MP_VERIFIED_SUFFIX}` : base;
}

/**
 * Build Cash Shift Closed Email Props (requirements S12, spec §4.13)
 *
 * The content of the closing receipt mail, from what the close froze
 * (`CashShiftReceipt`): shift, collections per method, movements by category,
 * the cash count (expected, counted, difference, reason, withdrawal, what was
 * left) and the supplier payments still pending. Pure: the service reads the
 * data and sends.
 *
 * `differenceNotice` is set when the difference is past the store's
 * tolerance, so the mail opens with it.
 */
export function buildCashShiftClosedEmailProps(
  receipt: CashShiftReceipt,
  context: Pick<CashAlertContext, 'storeName' | 'subdomain' | 'settings'>,
  recipientName: string,
): CashShiftClosedEmailProps {
  const counted = receipt.closingCountedCash !== null;
  const closedBySomeoneElse = receipt.closedByUserId !== null && receipt.closedByUserId !== receipt.openedByUserId;

  const shiftRows: CashShiftClosedEmailSection['rows'] = [
    { label: CASH_EMAIL_ROW_LABELS.cashier, value: receipt.cashierName ?? CASH_EMAIL_UNKNOWN_PERSON },
    { label: CASH_EMAIL_ROW_LABELS.openedAt, value: formatReceiptDateTime(receipt.openedAt) },
    ...(receipt.closedAt ? [{ label: CASH_EMAIL_ROW_LABELS.closedAt, value: formatReceiptDateTime(receipt.closedAt) }] : []),
    ...(closedBySomeoneElse ? [{ label: CASH_EMAIL_ROW_LABELS.closedBy, value: receipt.closedByName ?? CASH_EMAIL_UNKNOWN_PERSON }] : []),
    ...(receipt.closeKind && receipt.closeKind !== 'COUNTED'
      ? [{ label: CASH_EMAIL_ROW_LABELS.closeKind, value: CASH_EMAIL_CLOSE_KIND_LABELS[receipt.closeKind] ?? receipt.closeKind }]
      : []),
    { label: CASH_EMAIL_ROW_LABELS.openingCash, value: formatCurrency(receipt.openingCountedCash) },
  ];

  const methodRows: CashShiftClosedEmailSection['rows'] =
    receipt.methods.length === 0
      ? [{ label: CASH_EMAIL_ROW_LABELS.collections, value: CASH_EMAIL_EMPTY_TEXTS.collections }]
      : receipt.methods.map((line) => ({
          label: methodLabel(line),
          value:
            line.refunded > 0
              ? `${formatCurrency(line.collected)} (devuelto ${formatCurrency(line.refunded)})`
              : formatCurrency(line.collected),
        }));

  const movementRows: CashShiftClosedEmailSection['rows'] =
    receipt.movements.length === 0
      ? [{ label: CASH_EMAIL_ROW_LABELS.movements, value: CASH_EMAIL_EMPTY_TEXTS.movements }]
      : receipt.movements.map((line) => ({
          label: `${CASH_EMAIL_MOVEMENT_TYPE_LABELS[line.type]} · ${CASH_EMAIL_MOVEMENT_CATEGORY_LABELS[line.category]} (${line.count})`,
          value: formatCurrency(line.type === 'EXPENSE' ? -line.total : line.total),
        }));

  const cashRows: CashShiftClosedEmailSection['rows'] = [
    { label: CASH_EMAIL_ROW_LABELS.expectedCash, value: receipt.closingExpectedCash !== null ? formatCurrency(receipt.closingExpectedCash) : CASH_EMAIL_NO_VALUE },
    { label: CASH_EMAIL_ROW_LABELS.countedCash, value: counted ? formatCurrency(receipt.closingCountedCash as number) : CASH_EMAIL_NOT_COUNTED },
    ...(receipt.closingDifference !== null
      ? [{ label: CASH_EMAIL_ROW_LABELS.difference, value: formatSignedCash(receipt.closingDifference), highlight: receipt.closingDifference !== 0 }]
      : []),
    ...(receipt.closingDifferenceReason ? [{ label: CASH_EMAIL_ROW_LABELS.differenceReason, value: receipt.closingDifferenceReason }] : []),
    { label: CASH_EMAIL_ROW_LABELS.withdrawal, value: formatCurrency(receipt.closingWithdrawal ?? 0) },
    { label: CASH_EMAIL_ROW_LABELS.leftInRegister, value: receipt.leftInRegister !== null ? formatCurrency(receipt.leftInRegister) : CASH_EMAIL_NO_VALUE },
  ];

  const sections: CashShiftClosedEmailSection[] = [
    { title: CASH_EMAIL_SECTION_TITLES.shift, rows: shiftRows },
    { title: CASH_EMAIL_SECTION_TITLES.methods, rows: methodRows },
    ...(receipt.cashRefunded > 0 ? [{ title: CASH_EMAIL_SECTION_TITLES.cashRefunds, rows: [{ label: CASH_EMAIL_ROW_LABELS.cashRefundsTotal, value: formatCurrency(receipt.cashRefunded) }] }] : []),
    { title: CASH_EMAIL_SECTION_TITLES.movements, rows: movementRows },
    { title: CASH_EMAIL_SECTION_TITLES.cash, rows: cashRows },
    ...(receipt.pendingSupplierPayments.length > 0
      ? [
          {
            title: CASH_EMAIL_SECTION_TITLES.pendingSupplierPayments,
            rows: receipt.pendingSupplierPayments.map((payment) => ({
              label: payment.supplierName,
              value: formatCurrency(payment.assignedAmount),
            })),
          },
        ]
      : []),
  ];

  const pastTolerance =
    receipt.closingDifference !== null && Math.abs(receipt.closingDifference) > context.settings.closeTolerance;

  return {
    recipientName,
    storeName: context.storeName,
    registerName: receipt.registerName,
    branchName: receipt.branchName,
    sections,
    differenceNotice: pastTolerance
      ? `El cierre tuvo una diferencia de ${formatSignedCash(receipt.closingDifference as number)}, mayor a la tolerancia de la tienda.`
      : null,
    detailUrl: `${APP_URL}${cashShiftDetailHref(context.subdomain, receipt.shiftId)}`,
  };
}
