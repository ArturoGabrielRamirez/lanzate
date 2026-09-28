"use client";

/**
 * LanzatitoEye — Animated Single Eye
 *
 * sleeping: closed eyelid (arch, gray)
 * thinking/searching → #38bdf8 (sky blue)
 * error              → #ef4444 (red)
 * ready              → #22c55e (green)
 */

import { motion } from 'framer-motion';

import {
  MASCOT_DARK_R,
  MASCOT_EYE_COLOR,
  MASCOT_EYE_DARK_COLOR,
  MASCOT_EYE_TRANSITION,
  MASCOT_PUPIL_CX,
  MASCOT_PUPIL_CY,
  MASCOT_PUPIL_R,
} from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { LanzatitoEyeProps } from '@/features/ai-assistant/types/ai-assistant.types';

export function LanzatitoEye({ state }: LanzatitoEyeProps) {
  if (state === 'sleeping') {
    return (
      <motion.path
        d="M38,62 Q50,68 62,62"
        fill="none"
        animate={{ stroke: '#94a3b8' }}
        strokeWidth="2.5"
        strokeLinecap="round"
        transition={{ duration: 0.6, ease: 'easeOut' }}
        data-testid="lanzatito-iris"
      />
    );
  }

  const color = MASCOT_EYE_COLOR[state];
  const dark  = MASCOT_EYE_DARK_COLOR[state];
  const cx = MASCOT_PUPIL_CX[state];
  const cy = MASCOT_PUPIL_CY[state];
  const r  = MASCOT_PUPIL_R[state];
  const dr = MASCOT_DARK_R[state];

  return (
    <>
      <motion.circle cx="50" cy="62" r="15" animate={{ fill: color }} transition={MASCOT_EYE_TRANSITION} opacity="0.25" data-testid="lanzatito-glow" />
      <motion.circle cx="50" cy="62" r="12" fill="none" animate={{ stroke: color }} strokeWidth="2" transition={MASCOT_EYE_TRANSITION} data-testid="lanzatito-iris" />
      <motion.circle initial={{ cx, cy, r, fill: color }} animate={{ cx, cy, r, fill: color }} transition={MASCOT_EYE_TRANSITION} />
      <motion.circle initial={{ cx, cy, r: dr, fill: dark }} animate={{ cx, cy, r: dr, fill: dark }} transition={MASCOT_EYE_TRANSITION} />
      {state !== 'error' && (
        <motion.circle
          initial={{ cx: cx - 1.3, cy: cy - 1.3, r: state === 'ready' ? 1 : 0.9 }}
          animate={{ cx: cx - 1.3, cy: cy - 1.3, r: state === 'ready' ? 1 : 0.9 }}
          fill="white"
          transition={MASCOT_EYE_TRANSITION}
        />
      )}
    </>
  );
}
