import {
  CASH_EMAIL_CLOSE_KIND_LABELS,
  CASH_EMAIL_MOVEMENT_CATEGORY_LABELS,
  CASH_EMAIL_MOVEMENT_TYPE_LABELS,
  CASH_EMAIL_PAYMENT_METHOD_LABELS,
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

const UNKNOWN_PERSON = 'Sin nombre';

function methodLabel(line: CashShiftReceiptMethodLine): string {
  const base = line.methodLabel ?? CASH_EMAIL_PAYMENT_METHOD_LABELS[line.method] ?? line.method;
  return line.mpVerified ? `${base} (verificado por MP)` : base;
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
    { label: 'Cajero', value: receipt.cashierName ?? UNKNOWN_PERSON },
    { label: 'Apertura', value: formatReceiptDateTime(receipt.openedAt) },
    ...(receipt.closedAt ? [{ label: 'Cierre', value: formatReceiptDateTime(receipt.closedAt) }] : []),
    ...(closedBySomeoneElse ? [{ label: 'Cerrado por', value: receipt.closedByName ?? UNKNOWN_PERSON }] : []),
    ...(receipt.closeKind && receipt.closeKind !== 'COUNTED'
      ? [{ label: 'Tipo de cierre', value: CASH_EMAIL_CLOSE_KIND_LABELS[receipt.closeKind] ?? receipt.closeKind }]
      : []),
    { label: 'Efectivo inicial', value: formatCurrency(receipt.openingCountedCash) },
  ];

  const methodRows: CashShiftClosedEmailSection['rows'] =
    receipt.methods.length === 0
      ? [{ label: 'Cobros', value: 'No hubo cobros en este turno.' }]
      : receipt.methods.map((line) => ({
          label: methodLabel(line),
          value:
            line.refunded > 0
              ? `${formatCurrency(line.collected)} (devuelto ${formatCurrency(line.refunded)})`
              : formatCurrency(line.collected),
        }));

  const movementRows: CashShiftClosedEmailSection['rows'] =
    receipt.movements.length === 0
      ? [{ label: 'Movimientos', value: 'No hubo movimientos en este turno.' }]
      : receipt.movements.map((line) => ({
          label: `${CASH_EMAIL_MOVEMENT_TYPE_LABELS[line.type]} · ${CASH_EMAIL_MOVEMENT_CATEGORY_LABELS[line.category]} (${line.count})`,
          value: formatCurrency(line.type === 'EXPENSE' ? -line.total : line.total),
        }));

  const cashRows: CashShiftClosedEmailSection['rows'] = [
    { label: 'Efectivo esperado', value: receipt.closingExpectedCash !== null ? formatCurrency(receipt.closingExpectedCash) : '—' },
    { label: 'Efectivo contado', value: counted ? formatCurrency(receipt.closingCountedCash as number) : 'Sin conteo' },
    ...(receipt.closingDifference !== null
      ? [{ label: 'Diferencia', value: formatSignedCash(receipt.closingDifference), highlight: receipt.closingDifference !== 0 }]
      : []),
    ...(receipt.closingDifferenceReason ? [{ label: 'Motivo de la diferencia', value: receipt.closingDifferenceReason }] : []),
    { label: 'Retiro', value: formatCurrency(receipt.closingWithdrawal ?? 0) },
    { label: 'Quedó en la caja', value: receipt.leftInRegister !== null ? formatCurrency(receipt.leftInRegister) : '—' },
  ];

  const sections: CashShiftClosedEmailSection[] = [
    { title: 'Turno', rows: shiftRows },
    { title: 'Ventas y cobros por método', rows: methodRows },
    ...(receipt.cashRefunded > 0 ? [{ title: 'Devoluciones en efectivo', rows: [{ label: 'Total', value: formatCurrency(receipt.cashRefunded) }] }] : []),
    { title: 'Movimientos', rows: movementRows },
    { title: 'Efectivo', rows: cashRows },
    ...(receipt.pendingSupplierPayments.length > 0
      ? [
          {
            title: 'Pagos a proveedores pendientes',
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
