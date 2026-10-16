import { formatCurrency } from '@/features/global/utils/format-currency';

/** Formats a monetary amount using the es-AR locale and the order's currency. */
export function fmtReceiptAmount(amount: number, currency: string): string {
  return formatCurrency(amount, 'es-AR', currency);
}

/** Formats a date/time for print receipts: DD/MM/YYYY, HH:MM (es-AR numeric). */
export function fmtReceiptDate(date: Date | string): string {
  return new Date(date).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
