"use client";

/**
 * LanzatitoExpression — Animated Brow and Mouth
 *
 * Client component. Renders:
 *   - Brow: short arc above the eye, rotated via Framer Motion `animate`
 *   - Mouth: short curve below the eye, flipped via `scaleY` to avoid
 *     complex path morphing (smile vs frown by reflecting the Y axis)
 *
 * Rotation anchor for brow: center of the SVG (50, 62).
 * scaleY trick: the base path curves upward; scaleY(-1) flips it to a frown.
 *
 * State mappings:
 *   pensando  → brow 0°  | mouth neutral (scaleY 0.4, slight curve)
 *   buscando  → brow 0°  | mouth neutral
 *   error     → brow -12° (angled inward-down, frustrated) | mouth frown (scaleY -1)
 *   listo     → brow +10° (arched up, happy) | mouth smile (scaleY 1)
 */

import { motion } from 'framer-motion';

import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoExpressionProps {
  state: MascotState;
}

/** Brow rotation in degrees (positive = arch up, negative = angle inward-down). */
const BROW_ROTATE: Record<MascotState, number> = {
  pensando: 0,
  buscando: 0,
  error: -12,
  listo: 10,
};

/**
 * Mouth scaleY values:
 *   1  → smile (base path curves up)
 *  -1  → frown (mirror flip)
 *  0.3 → neutral flat dash
 */
const MOUTH_SCALE_Y: Record<MascotState, number> = {
  pensando: 0.3,
  buscando: 0.3,
  error: -1,
  listo: 1,
};

const TRANSITION = { duration: 0.35, ease: 'easeOut' } as const;

/**
 * Brow path: a short arc above the eye, roughly centered at x=50, y=46.
 * Drawn as a single quadratic curve opening upward.
 */
const BROW_PATH = 'M 43,46 Q 50,43 57,46';

/**
 * Mouth path: a short arc below the eye, centered at x=50, y=79.
 * Drawn as a curve opening upward — scaleY(-1) flips it to open downward (frown).
 */
const MOUTH_PATH = 'M 44,79 Q 50,83 56,79';

export function LanzatitoExpression({ state }: LanzatitoExpressionProps) {
  const browRotate = BROW_ROTATE[state];
  const mouthScaleY = MOUTH_SCALE_Y[state];

  return (
    <>
      {/* Brow — rotates around the center of the eye (50, 62) */}
      <motion.path
        d={BROW_PATH}
        fill="none"
        stroke="#E86A2E"
        strokeWidth="2.5"
        strokeLinecap="round"
        animate={{ rotate: browRotate }}
        transition={TRANSITION}
        style={{ originX: '50px', originY: '62px' }}
      />

      {/* Mouth — flipped via scaleY to switch between smile and frown */}
      <motion.path
        d={MOUTH_PATH}
        fill="none"
        stroke="#E86A2E"
        strokeWidth="2.5"
        strokeLinecap="round"
        animate={{ scaleY: mouthScaleY }}
        transition={TRANSITION}
        style={{ originX: '50px', originY: '79px' }}
      />
    </>
  );
}
