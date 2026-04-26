import { formatCurrency } from '@/features/global/utils/format-currency';

/** Formats a monetary amount using the es-AR locale and the order's currency. */
export function fmtReceiptAmount(amount: number, currency: string): string {
  return formatCurrency(amount, 'es-AR', currency);
}
