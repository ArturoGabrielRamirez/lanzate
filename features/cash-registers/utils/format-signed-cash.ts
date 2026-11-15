import { formatCurrency } from '@/features/global/utils/format-currency';

/** A cash difference or adjustment with its sign: "+$ 500", "-$ 200", "$ 0". Same rule as the close's step 5 and the ticket. */
export function formatSignedCash(amount: number): string {
  return amount > 0 ? `+${formatCurrency(amount)}` : formatCurrency(amount);
}
