"use client";

/**
 * LanzatitoBodyMotion — Framer Motion Wrapper for the Static Rocket Body
 *
 * Client component. Wraps LanzatitoBody paths in a `motion.g` (SVG group) so it
 * can be composed inside an `<svg>` element alongside the eye and expression layers.
 * Using `motion.g` instead of `motion.div` keeps the element tree SVG-valid.
 *
 * Three animation behaviors driven entirely by the Framer Motion `animate` prop:
 *
 *   Idle float/bob  — continuous y: [0, -6, 0] oscillation, always active
 *   Thinking tilt   — rotate: -4 when state is 'pensando', 0 otherwise
 *   Response pulse  — scale: [1, 1.06, 1] single pulse when state is 'listo'
 *                     (repeat: 0 so it fires once and holds at 1)
 *
 * No CSS @keyframes, no SVG path redraws — only Framer Motion `animate` values.
 * The transform origin is set to the rocket body center (50, 70) so rotation
 * and scale appear natural.
 */

import { motion } from 'framer-motion';

import { LanzatitoBody } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-body';
import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoBodyMotionProps {
  state: MascotState;
  flameColor?: string;
}

export function LanzatitoBodyMotion({ state, flameColor }: LanzatitoBodyMotionProps) {
  /** Rotate the body slightly when thinking; return to upright for other states. */
  const rotate = state === 'pensando' ? -4 : 0;

  /**
   * Scale keyframes for the listo pulse.
   * Array triggers a single keyframe sequence; number 1 holds static.
   */
  const scale = state === 'listo' ? [1, 1.06, 1] : 1;

  return (
    <motion.g
      animate={{
        y: [0, -6, 0],
        rotate,
        scale,
      }}
      transition={{
        y: {
          repeat: Infinity,
          duration: 2.8,
          ease: 'easeInOut',
        },
        rotate: {
          duration: 0.35,
          ease: 'easeOut',
        },
        scale:
          state === 'listo'
            ? { duration: 0.45, ease: 'easeOut', repeat: 0 }
            : { duration: 0.35 },
      }}
      style={{ originX: '50px', originY: '70px' }}
    >
      <LanzatitoBody flameColor={flameColor} />
    </motion.g>
  );
}
