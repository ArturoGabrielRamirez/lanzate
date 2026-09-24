"use client";

/**
 * LanzatitoOverlays — State-specific Animated Overlays
 *
 * Client component. Uses Framer Motion AnimatePresence + motion.g to animate
 * state-specific decorations in/out with opacity + y translation.
 *
 * Overlays per state:
 *   pensando → three ascending blue circles, staggered, upper-left of body
 *   buscando → magnifying glass (SVG path) to the right of the body
 *   listo    → two four-pointed sparkle stars flanking the body, staggered
 *   error    → no overlay; error is expressed entirely by eye color + expression
 *
 * Each overlay group:
 *   initial={{ opacity: 0, y: 8 }}
 *   animate={{ opacity: 1, y: 0 }}
 *   exit={{ opacity: 0, y: 8 }}
 */

import { AnimatePresence, motion } from 'framer-motion';

import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoOverlaysProps {
  state: MascotState;
}

const OVERLAY_TRANSITION = { duration: 0.3, ease: 'easeOut' } as const;
const OVERLAY_INITIAL = { opacity: 0, y: 8 };
const OVERLAY_ANIMATE = { opacity: 1, y: 0 };
const OVERLAY_EXIT = { opacity: 0, y: 8 };

/** Three ascending blue dots for the pensando state, upper-left of the body. */
function PensandoDots() {
  return (
    <motion.g
      key="pensando-dots"
      initial={OVERLAY_INITIAL}
      animate={OVERLAY_ANIMATE}
      exit={OVERLAY_EXIT}
      transition={OVERLAY_TRANSITION}
      data-testid="overlay-pensando"
    >
      {/* Bottom dot — smallest */}
      <motion.circle
        cx="18"
        cy="32"
        r="2.5"
        fill="#60BFFF"
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ repeat: Infinity, duration: 1.2, delay: 0, ease: 'easeInOut' }}
      />
      {/* Middle dot */}
      <motion.circle
        cx="13"
        cy="22"
        r="3.5"
        fill="#60BFFF"
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ repeat: Infinity, duration: 1.2, delay: 0.2, ease: 'easeInOut' }}
      />
      {/* Top dot — largest */}
      <motion.circle
        cx="8"
        cy="12"
        r="4.5"
        fill="#60BFFF"
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ repeat: Infinity, duration: 1.2, delay: 0.4, ease: 'easeInOut' }}
      />
    </motion.g>
  );
}

/**
 * Magnifying glass SVG path for the buscando state, positioned right of the body.
 * The circle of the glass sits near (95, 62) and the handle extends lower-right.
 */
function BuscandoGlass() {
  return (
    <motion.g
      key="buscando-glass"
      initial={OVERLAY_INITIAL}
      animate={OVERLAY_ANIMATE}
      exit={OVERLAY_EXIT}
      transition={OVERLAY_TRANSITION}
      data-testid="overlay-buscando"
    >
      {/* Lens circle */}
      <circle
        cx="93"
        cy="60"
        r="8"
        fill="none"
        stroke="#E86A2E"
        strokeWidth="3"
      />
      {/* Handle */}
      <line
        x1="99"
        y1="66"
        x2="107"
        y2="74"
        stroke="#E86A2E"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </motion.g>
  );
}

/**
 * Four-pointed sparkle star shape at a given (cx, cy) center.
 * Drawn as two crossed narrow diamonds.
 */
function SparkleStar({ cx, cy, size = 7 }: { cx: number; cy: number; size?: number }) {
  const h = size;
  const v = size;
  const s = size * 0.35; // narrow width of cross arms
  return (
    <path
      d={`
        M ${cx},${cy - h}
        C ${cx - s},${cy - s} ${cx - s},${cy - s} ${cx - v * 0.7},${cy}
        C ${cx - s},${cy + s} ${cx - s},${cy + s} ${cx},${cy + h}
        C ${cx + s},${cy + s} ${cx + s},${cy + s} ${cx + v * 0.7},${cy}
        C ${cx + s},${cy - s} ${cx + s},${cy - s} ${cx},${cy - h}
        Z
      `}
      fill="#4ADE80"
    />
  );
}

/** Two sparkle stars flanking the body for the listo state. */
function ListoSparkles() {
  return (
    <motion.g
      key="listo-sparkles"
      initial={OVERLAY_INITIAL}
      animate={OVERLAY_ANIMATE}
      exit={OVERLAY_EXIT}
      transition={OVERLAY_TRANSITION}
      data-testid="overlay-listo"
    >
      {/* Left sparkle — staggered entry handled by parent transition.delay */}
      <motion.g
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, delay: 0.05 }}
      >
        <SparkleStar cx={14} cy={50} size={7} />
      </motion.g>

      {/* Right sparkle */}
      <motion.g
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, delay: 0.15 }}
      >
        <SparkleStar cx={88} cy={72} size={6} />
      </motion.g>
    </motion.g>
  );
}

export function LanzatitoOverlays({ state }: LanzatitoOverlaysProps) {
  return (
    <AnimatePresence>
      {state === 'pensando' && <PensandoDots />}
      {state === 'buscando' && <BuscandoGlass />}
      {state === 'listo' && <ListoSparkles />}
      {/* error state: no overlay — changes are in eye + expression + flame */}
    </AnimatePresence>
  );
}
