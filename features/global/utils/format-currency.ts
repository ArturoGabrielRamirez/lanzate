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
