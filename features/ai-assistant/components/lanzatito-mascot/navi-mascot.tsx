"use client";

/**
 * NaviMascot — Top-level Composed Mascot Component
 *
 * Composes all mascot layers inside a single SVG (viewBox 0 0 120 140).
 * Render order (painters model, bottom to top):
 *   1. NaviOverlays   — bubbles, magnifying glass, sparkles
 *   2. NaviBodyMotion — floating/tilting rocket body
 *   3. NaviEye        — iris glow + ring + pupil + highlight
 *   4. NaviExpression — brow + mouth
 */

import { NaviBodyMotion } from '@/features/ai-assistant/components/lanzatito-mascot/navi-body-motion';
import { NaviExpression } from '@/features/ai-assistant/components/lanzatito-mascot/navi-expression';
import { NaviEye } from '@/features/ai-assistant/components/lanzatito-mascot/navi-eye';
import { NaviOverlays } from '@/features/ai-assistant/components/lanzatito-mascot/navi-overlays';
import { MASCOT_NAME } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { NaviMascotProps } from '@/features/ai-assistant/types/ai-assistant.types';

export function NaviMascot({ state, size = 80 }: NaviMascotProps) {
  return (
    <div
      style={{ width: size, height: size }}
      data-testid="lanzatito-mascot"
      data-state={state}
    >
      <svg
        viewBox="0 0 100 140"
        width={size}
        height={size}
        // `size-` in the class keeps a parent Button's `[&_svg:not([class*='size-'])]:size-4` from shrinking the mascot
        className="size-full"
        overflow="visible"
        aria-label={`${MASCOT_NAME} — estado: ${state}`}
        role="img"
      >
        <NaviOverlays state={state} />
        <NaviBodyMotion state={state} />
        <NaviEye state={state} />
        <NaviExpression state={state} />
      </svg>
    </div>
  );
}
