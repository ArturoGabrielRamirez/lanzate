/**
 * Format Currency Utility
 *
 * Formats a number as a currency string using Intl.NumberFormat.
 * Defaults to Argentine Peso (ARS) with es-AR locale.
 *
 * @param amount - The numeric amount to format
 * @param locale - BCP 47 locale string (default: 'es-AR')
 * @param currency - ISO 4217 currency code (default: 'ARS')
 */
export function formatCurrency(
  amount: number,
  locale: string = 'es-AR',
  currency: string = 'ARS',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

/**
 * Format Number Utility
 *
 * Formats a number as a plain numeric string using Intl.NumberFormat.
 * Suitable for displaying quantities, percentages, and other non-currency
 * numeric values with the correct locale separators.
 * Defaults to es-AR locale (period as thousands separator, comma as decimal).
 *
 * @param value - The numeric value to format
 * @param options - Optional Intl.NumberFormatOptions to control fraction digits, etc.
 * @param locale - BCP 47 locale string (default: 'es-AR')
 */
export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  locale: string = 'es-AR',
): string {
  return new Intl.NumberFormat(locale, options).format(value)
}
