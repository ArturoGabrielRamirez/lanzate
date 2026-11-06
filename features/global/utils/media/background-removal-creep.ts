/**
 * Percentage to show while the library reports nothing (the inference, several seconds).
 *
 * It starts from the last reported value and approaches `ceiling` without ever reaching it: it
 * covers half of the remaining distance every `halfLifeMs`. That way the bar keeps moving, slower
 * and slower, and the next real report (always at or above the ceiling) never sends it back.
 */
export function getCreepingPercent(
  reported: number,
  ceiling: number,
  elapsedMs: number,
  halfLifeMs: number,
): number {
  if (ceiling <= reported || halfLifeMs <= 0) return reported

  const remaining = (ceiling - reported) * Math.pow(0.5, Math.max(elapsedMs, 0) / halfLifeMs)
  return ceiling - remaining
}
