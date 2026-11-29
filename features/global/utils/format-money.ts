import { MONEY_EMPTY_PLACEHOLDER, MONEY_LOCALE } from '@/features/global/constants/money.constants'

/**
 * Format Money Utility
 *
 * Formats an amount as `$ 1.234,56` (es-AR, always two decimals). The space
 * after the symbol is a narrow no-break space (U+202F) so the figure never
 * wraps away from it; negatives put the minus before the symbol (`-$ 5,00`).
 * `null` / `undefined` give an em dash.
 */
export function formatMoney(amount: number | null | undefined, currency: string = 'ARS'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return MONEY_EMPTY_PLACEHOLDER

  return new Intl.NumberFormat(MONEY_LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(amount)
    .map((part) => (part.type === 'literal' ? part.value.replace(/[  ]/g, ' ') : part.value))
    .join('')
}
