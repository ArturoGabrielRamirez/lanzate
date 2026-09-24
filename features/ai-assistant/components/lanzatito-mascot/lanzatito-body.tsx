/**
 * LanzatitoBody — Static SVG Rocket Body
 *
 * Pure SVG component, Server-compatible (no hooks, no "use client").
 * Renders the static silhouette: orange/red outline, white fill, fins, nose cone,
 * and an orange flame thruster. The flame element accepts a flameColor prop so
 * the parent can recolor it for the error state without any animation overhead.
 *
 * ViewBox: 0 0 100 140
 * The eye socket (a white-filled circle) sits at cx=50 cy=62 r=18 so the
 * animated eye layer can overlay it precisely.
 */

import type { LanzatitoBodyProps } from '@/features/ai-assistant/types/ai-assistant.types';

/** Stroke and outline color shared by every structural path. */
const OUTLINE = '#E86A2E';
/** Default flame color — standard orange. Error state passes #FF4444. */
const DEFAULT_FLAME = '#FF9500';

export function LanzatitoBody({ flameColor = DEFAULT_FLAME }: LanzatitoBodyProps) {
  return (
    <>
      {/* ── Nose cone ─────────────────────────────────────────────────────── */}
      {/* Pointed triangle from tip at (50,4) spreading to body-top at y=36 */}
      <path
        d="M 50,4 L 28,36 L 72,36 Z"
        fill="white"
        stroke={OUTLINE}
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* ── Body (rounded rectangle) ──────────────────────────────────────── */}
      {/* Runs from y=32 (overlapping nose) to y=102 */}
      <rect
        x="27"
        y="32"
        width="46"
        height="72"
        rx="6"
        ry="6"
        fill="white"
        stroke={OUTLINE}
        strokeWidth="3"
      />

      {/* ── Left fin ──────────────────────────────────────────────────────── */}
      <path
        d="M 28,78 L 8,108 L 28,102 Z"
        fill={OUTLINE}
        stroke={OUTLINE}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* ── Right fin ─────────────────────────────────────────────────────── */}
      <path
        d="M 72,78 L 92,108 L 72,102 Z"
        fill={OUTLINE}
        stroke={OUTLINE}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* ── Eye socket ────────────────────────────────────────────────────── */}
      {/* White-filled circle that acts as the background for the animated eye layer */}
      <circle
        cx="50"
        cy="62"
        r="18"
        fill="white"
        stroke={OUTLINE}
        strokeWidth="2.5"
        data-testid="lanzatito-eye-socket"
      />

      {/* ── Flame thruster ────────────────────────────────────────────────── */}
      {/* Centered teardrop flame below the body; fill is driven by flameColor prop */}
      <path
        d="M 42,104 Q 38,118 50,128 Q 62,118 58,104 Z"
        fill={flameColor}
        stroke="none"
        data-testid="lanzatito-flame"
      />
    </>
  );
}
