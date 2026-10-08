export function calculateRoundedTotal(amount: number, roundTotals: boolean): number {
  if (!roundTotals) return amount
  return Math.round(amount)
}