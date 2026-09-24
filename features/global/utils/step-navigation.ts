/**
 * Resolves the next step number in a given direction, skipping over any
 * hidden steps. Returns a number that may be out of [1, totalSteps] bounds
 * (0 or totalSteps + 1) when there is no visible step left in that direction —
 * callers decide what that means (exit flow, no-op, etc).
 */
export function getNextVisibleStep(
  current: number,
  direction: 1 | -1,
  totalSteps: number,
  hiddenSteps: number[] = []
): number {
  const hidden = new Set(hiddenSteps);
  let next = current + direction;
  while (next >= 1 && next <= totalSteps && hidden.has(next)) {
    next += direction;
  }
  return next;
}
