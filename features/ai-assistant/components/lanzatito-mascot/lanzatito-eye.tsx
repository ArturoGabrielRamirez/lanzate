"use client";

/**
 * LanzatitoEye — Animated Eye Element
 *
 * Client component. Renders three concentric SVG elements inside the eye socket:
 *   1. Iris ring  — color interpolated via Framer Motion `animate` (stroke + fill)
 *   2. Pupil dot  — color shifts for error; cy shifts down for buscando
 *   3. Highlight  — static small white circle in upper-right quadrant
 *
 * All animations use the Framer Motion `animate` prop on SVG attributes only.
 * No CSS transitions, no keyframes.
 *
 * Iris color map:
 *   pensando → #60BFFF (light blue)
 *   buscando → #3A9FE0 (deeper blue)
 *   error    → #FF6B7A (red/pink)
 *   listo    → #4ADE80 (green)
 */

import { motion } from 'framer-motion';

import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoEyeProps {
  state: MascotState;
}

/** Maps each mascot state to its iris ring color. */
const IRIS_COLORS: Record<MascotState, string> = {
  pensando: '#60BFFF',
  buscando: '#3A9FE0',
  error: '#FF6B7A',
  listo: '#4ADE80',
};

/** Pupil color: red in error state, near-black otherwise. */
const PUPIL_COLORS: Record<MascotState, string> = {
  pensando: '#1A1A2E',
  buscando: '#1A1A2E',
  error: '#CC2233',
  listo: '#1A1A2E',
};

/**
 * Pupil vertical center: shifted down for buscando (looking downward gaze).
 * Values are absolute SVG coordinates within the viewBox.
 */
const PUPIL_CY: Record<MascotState, number> = {
  pensando: 62,
  buscando: 66,
  error: 62,
  listo: 62,
};

const TRANSITION = { duration: 0.35, ease: 'easeOut' } as const;

export function LanzatitoEye({ state }: LanzatitoEyeProps) {
  const irisColor = IRIS_COLORS[state];
  const pupilColor = PUPIL_COLORS[state];
  const pupilCy = PUPIL_CY[state];

  return (
    <>
      {/* Iris ring — primary expressive element, color interpolated by Framer Motion */}
      <motion.circle
        cx="50"
        cy="62"
        r="14"
        animate={{ stroke: irisColor, fill: irisColor }}
        transition={TRANSITION}
        data-testid="lanzatito-iris"
      />

      {/* Pupil dot */}
      <motion.circle
        cx="50"
        animate={{ cy: pupilCy, fill: pupilColor }}
        r="5.5"
        transition={TRANSITION}
      />

      {/* Static white highlight spot — upper-right quadrant of iris */}
      <circle
        cx="57"
        cy="55"
        r="2.5"
        fill="white"
        opacity="0.9"
      />
    </>
  );
}
