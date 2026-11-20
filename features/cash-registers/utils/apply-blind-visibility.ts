import type { CashShiftSummary, VisibleCashShiftSummary } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Apply Blind Visibility
 *
 * Blind close (spec §4.4, S1/S2/Q1): a cashier who isn't the owner and
 * doesn't supervise never sees running sums while the shift is open — not
 * the expected, not what was collected by method, not the movements total.
 * They still see the sale count and every movement with its own amount: it's
 * the SUMS that reveal the register's cash position, not an individual
 * movement they themselves recorded.
 *
 * They do get `paidMethods`: which non-cash methods were collected in the
 * shift, with no amount at all (method, `customKey`, label, `mpVerified`),
 * so the close's step 2 can offer each one to declare (stage 10, Horacio's
 * decision (b)). Only those four fields are copied, never the line itself.
 *
 * The owner and any supervisor always see everything, including in their OWN
 * shift (Q1) — `viewerIsOwnerOrSupervisor` decides this, not whose shift it
 * is.
 */
export function applyBlindVisibility(
  summary: CashShiftSummary,
  { blindClose, viewerIsOwnerOrSupervisor }: { blindClose: boolean; viewerIsOwnerOrSupervisor: boolean },
): VisibleCashShiftSummary {
  if (!blindClose || viewerIsOwnerOrSupervisor) return summary;

  const { expected, collectedByMethod, movementsTotal, ...visible } = summary;
  void collectedByMethod;
  void movementsTotal;
  const paidMethods = expected.otherMethods.map(({ method, customKey, methodLabel, mpVerified }) => ({
    method,
    customKey,
    methodLabel,
    mpVerified,
  }));
  return { ...visible, paidMethods };
}
