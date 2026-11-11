const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Requires Close Reason
 *
 * Pure (spec §4.5): whether a shift's count difference needs a written
 * reason before the shift can close. A difference exactly at the tolerance
 * never needs one ("una caja exacta nunca pide nada; con tolerancia 0
 * cualquier diferencia pide motivo" — §4.5).
 */
export function requiresCloseReason(difference: number, tolerance: number): boolean {
  return Math.abs(round2(difference)) > tolerance;
}
