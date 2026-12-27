import { formatMoney } from '@/features/global/utils/format-money';

/** A cash difference or adjustment with its sign: "+$ 500,00", "-$ 200,00", "$ 0,00" (`formatMoney` format). */
export function formatSignedMoney(amount: number): string {
  return amount > 0 ? `+${formatMoney(amount)}` : formatMoney(amount);
}
