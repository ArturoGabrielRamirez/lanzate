"use client";

/**
 * LanzatitoMascot — Top-level Composed Mascot Component
 *
 * Composes all mascot layers inside a single SVG (viewBox 0 0 120 140).
 * Render order (painters model, bottom to top):
 *   1. LanzatitoOverlays   — bubbles, magnifying glass, sparkles
 *   2. LanzatitoBodyMotion — floating/tilting rocket body
 *   3. LanzatitoEye        — iris glow + ring + pupil + highlight
 *   4. LanzatitoExpression — brow + mouth
 */

import { MASCOT_NAME } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { LanzatitoBodyMotion } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-body-motion';
import { LanzatitoExpression } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-expression';
import { LanzatitoEye } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-eye';
import { LanzatitoOverlays } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-overlays';
import type { LanzatitoMascotProps } from '@/features/ai-assistant/types/ai-assistant.types';

export function LanzatitoMascot({ state, size = 80 }: LanzatitoMascotProps) {
  return (
    <div
      style={{ width: size, height: size }}
      data-testid="lanzatito-mascot"
      data-state={state}
    >
      <svg
        viewBox="0 0 120 140"
        width={size}
        height={size}
        overflow="visible"
        aria-label={`${MASCOT_NAME} — estado: ${state}`}
        role="img"
      >
        <LanzatitoOverlays state={state} />
        <LanzatitoBodyMotion state={state} />
        <LanzatitoEye state={state} />
        <LanzatitoExpression state={state} />
      </svg>
    </div>
  );
}
