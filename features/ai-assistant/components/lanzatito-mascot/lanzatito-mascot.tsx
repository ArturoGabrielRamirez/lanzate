"use client";

/**
 * LanzatitoMascot — Top-level Composed Mascot Component
 *
 * Client component. Composes all mascot sub-components inside a single
 * `<svg viewBox="0 0 120 140">` to keep all elements in the same SVG
 * coordinate space. The eye, expression, and overlays align precisely
 * with the body because they share the same coordinate grid.
 *
 * Composition order (painters model, bottom to top):
 *   1. LanzatitoOverlays   — dots, magnifying glass, sparkles (behind body for dots)
 *   2. LanzatitoBodyMotion — static rocket paths inside a floating motion.g
 *   3. LanzatitoEye        — iris + pupil + highlight circle on top of body
 *   4. LanzatitoExpression — brow arc + mouth curve on top of body
 *
 * flameColor derivation:
 *   error  → #FF4444 (red flame)
 *   others → #FF9500 (standard orange)
 *
 * Default size: 80px. Width and height are equal (square bounding box).
 * SVG overflows visible so overlay elements outside the viewBox clip region
 * (e.g. magnifying glass at x~95) remain visible.
 */

import { LanzatitoBodyMotion } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-body-motion';
import { LanzatitoExpression } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-expression';
import { LanzatitoEye } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-eye';
import { LanzatitoOverlays } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-overlays';
import type { LanzatitoMascotProps } from '@/features/ai-assistant/types/ai-assistant.types';

const FLAME_COLORS = {
  error: '#FF4444',
  default: '#FF9500',
} as const;

/** Expanded viewBox accommodates overlays placed outside the body boundary (e.g. magnifying glass). */
const VIEW_BOX = '0 0 120 140';

export function LanzatitoMascot({ state, size = 80 }: LanzatitoMascotProps) {
  const flameColor = state === 'error' ? FLAME_COLORS.error : FLAME_COLORS.default;

  return (
    <div
      style={{ width: size, height: size }}
      data-testid="lanzatito-mascot"
      data-state={state}
    >
      <svg
        viewBox={VIEW_BOX}
        width={size}
        height={size}
        overflow="visible"
        aria-label={`Lanzatito — estado: ${state}`}
        role="img"
      >
        {/* Overlays render first so they appear behind the body (e.g. pensando dots) */}
        <LanzatitoOverlays state={state} />

        {/* Body group — floats, tilts, and pulses via Framer Motion motion.g */}
        <LanzatitoBodyMotion state={state} flameColor={flameColor} />

        {/* Eye and expression layers overlay the body at their fixed SVG coordinates */}
        <LanzatitoEye state={state} />
        <LanzatitoExpression state={state} />
      </svg>
    </div>
  );
}
