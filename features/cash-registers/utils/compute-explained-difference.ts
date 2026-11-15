import type { ExplainedDifference, ExplainedDifferenceInput } from '@/features/cash-registers/types/cash-registers.types';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Compute Explained Difference
 *
 * The three numbers of a closed shift (requirements §7, P7; spec T6, §6.3):
 * - difference at the close: counted − expected, both as the close froze them;
 * - later adjustments: Σ of the CASH adjustment rows only. A Mercado Pago
 *   reversal or any other non-cash row is informational: it never touched the
 *   drawer, so it explains nothing about the cash count;
 * - explained difference: counted − (expected + adjustments), using the
 *   latest count correction instead of the close's count when there is one
 *   (spec §4.6).
 *
 * Example (P7): at the close there were $20.000 too many; a $20.000 cash
 * offline sale of that shift arrives the next day (+20.000 adjustment). The
 * explained difference is 0 and the original +20.000 stays visible.
 *
 * Without any count (a shift closed without one and never corrected, or one
 * not closed yet) both differences are null.
 */
export function computeExplainedDifference(input: ExplainedDifferenceInput): ExplainedDifference {
  const adjustmentsTotal = round2(
    input.adjustments.reduce((sum, adjustment) => (adjustment.method === 'CASH' ? sum + adjustment.amount : sum), 0),
  );

  const expected = input.closingExpectedCash;
  const effectiveCountedCash = input.correctedCountedCash ?? input.closingCountedCash;

  const closingDifference = expected === null || input.closingCountedCash === null ? null : round2(input.closingCountedCash - expected);
  const explainedDifference =
    expected === null || effectiveCountedCash === null ? null : round2(effectiveCountedCash - (expected + adjustmentsTotal));

  return { closingDifference, adjustmentsTotal, explainedDifference, effectiveCountedCash };
}
