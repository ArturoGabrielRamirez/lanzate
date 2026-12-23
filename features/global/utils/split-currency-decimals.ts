/**
 * Splits a formatted amount ("$ 4.100,00") into the part that stays large ("$ 4.100") and the
 * decimals that are drawn small (",00"). An amount without decimals comes back whole.
 */
export function splitCurrencyDecimals(formatted: string): { main: string; decimals: string } {
  const match = formatted.match(/^(.*?)(,\d{1,2})$/);
  if (!match) return { main: formatted, decimals: "" };
  return { main: match[1], decimals: match[2] };
}
