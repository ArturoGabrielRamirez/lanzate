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

import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoEyeProps {
  state: MascotState;
}

const EYE_COLOR: Record<MascotState, string> = {
  thinking: '#38bdf8',
  searching: '#38bdf8',
  error: '#ef4444',
  ready: '#22c55e',
  sleeping: '#94a3b8',
};

const DARK_COLOR: Record<MascotState, string> = {
  thinking: '#0c4a6e',
  searching: '#0c4a6e',
  error: '#7f1d1d',
  ready: '#14532d',
  sleeping: '#475569',
};

const PUPIL_CX: Record<MascotState, number> = { thinking: 50, searching: 54, error: 50, ready: 50, sleeping: 50 };
const PUPIL_CY: Record<MascotState, number> = { thinking: 59, searching: 61, error: 63, ready: 62, sleeping: 62 };
const PUPIL_R:  Record<MascotState, number> = { thinking: 4.5, searching: 4.5, error: 3.2, ready: 5, sleeping: 4 };
const DARK_R:   Record<MascotState, number> = { thinking: 1.8, searching: 1.8, error: 1.3, ready: 2, sleeping: 1.5 };

const T = { duration: 0.35, ease: 'easeOut' } as const;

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

  const color = EYE_COLOR[state];
  const dark  = DARK_COLOR[state];
  const cx = PUPIL_CX[state];
  const cy = PUPIL_CY[state];
  const r  = PUPIL_R[state];
  const dr = DARK_R[state];

  return (
    <>
      <motion.circle cx="50" cy="62" r="15" animate={{ fill: color }} transition={T} opacity="0.25" data-testid="lanzatito-glow" />
      <motion.circle cx="50" cy="62" r="12" fill="none" animate={{ stroke: color }} strokeWidth="2" transition={T} data-testid="lanzatito-iris" />
      <motion.circle initial={{ cx, cy, r, fill: color }} animate={{ cx, cy, r, fill: color }} transition={T} />
      <motion.circle initial={{ cx, cy, r: dr, fill: dark }} animate={{ cx, cy, r: dr, fill: dark }} transition={T} />
      {state !== 'error' && (
        <motion.circle
          initial={{ cx: cx - 1.3, cy: cy - 1.3, r: state === 'ready' ? 1 : 0.9 }}
          animate={{ cx: cx - 1.3, cy: cy - 1.3, r: state === 'ready' ? 1 : 0.9 }}
          fill="white"
          transition={T}
        />
      )}
    </>
  );
}
