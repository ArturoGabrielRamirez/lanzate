"use client";

/**
 * LanzatitoOverlays — State-specific Animated Decorations
 *
 * sleeping  → ascending Z letters (gray) upper-right
 * thinking  → three ascending blue thought-bubbles upper-right
 * searching → orange magnifying glass to the right
 * ready     → two green sparkle stars flanking the body
 * error     → no overlay
 */

import { AnimatePresence, motion } from 'framer-motion';

import {
  MASCOT_OVERLAY_HIDDEN,
  MASCOT_OVERLAY_TRANSITION,
  MASCOT_OVERLAY_VISIBLE,
} from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { LanzatitoOverlaysProps } from '@/features/ai-assistant/types/ai-assistant.types';

function ZShape({ x, cy, s }: { x: number; cy: number; s: number }) {
  return (
    <path
      d={`M${x},${cy - s} L${x + s * 2},${cy - s} L${x},${cy + s} L${x + s * 2},${cy + s}`}
      fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
    />
  );
}

function SleepingZs() {
  return (
    <motion.g key="sleeping" initial={MASCOT_OVERLAY_HIDDEN} animate={MASCOT_OVERLAY_VISIBLE} exit={MASCOT_OVERLAY_HIDDEN} transition={MASCOT_OVERLAY_TRANSITION} data-testid="overlay-sleeping">
      {[
        { x: 66, cy: 30, s: 3, delay: 0 },
        { x: 73, cy: 18, s: 4, delay: 0.5 },
        { x: 80, cy: 6,  s: 5, delay: 1.0 },
      ].map(({ x, cy, s, delay }) => (
        <motion.g key={x} animate={{ opacity: [0.4, 1, 0.4], y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 2.2, delay, ease: 'easeInOut' }}>
          <ZShape x={x} cy={cy} s={s} />
        </motion.g>
      ))}
    </motion.g>
  );
}

function ThinkingBubbles() {
  return (
    <motion.g key="thinking" initial={MASCOT_OVERLAY_HIDDEN} animate={MASCOT_OVERLAY_VISIBLE} exit={MASCOT_OVERLAY_HIDDEN} transition={MASCOT_OVERLAY_TRANSITION} data-testid="overlay-thinking">
      {[
        { cx: 70, cy: 22, r: 2.5, delay: 0 },
        { cx: 77, cy: 14, r: 3.5, delay: 0.2 },
        { cx: 84, cy: 4,  r: 4.5, delay: 0.4 },
      ].map(({ cx, cy, r, delay }) => (
        <motion.circle key={cx} cx={cx} cy={cy} r={r} fill="#38bdf8" animate={{ opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 1.2, delay, ease: 'easeInOut' }} />
      ))}
    </motion.g>
  );
}

function SearchingGlass() {
  return (
    <motion.g key="searching" initial={MASCOT_OVERLAY_HIDDEN} animate={MASCOT_OVERLAY_VISIBLE} exit={MASCOT_OVERLAY_HIDDEN} transition={MASCOT_OVERLAY_TRANSITION} data-testid="overlay-searching">
      <circle cx="94" cy="68" r="9" fill="none" stroke="#f2673f" strokeWidth="3" />
      <line x1="100" y1="74" x2="109" y2="83" stroke="#f2673f" strokeWidth="3" strokeLinecap="round" />
    </motion.g>
  );
}

function ReadySparkles() {
  return (
    <motion.g key="ready" initial={MASCOT_OVERLAY_HIDDEN} animate={MASCOT_OVERLAY_VISIBLE} exit={MASCOT_OVERLAY_HIDDEN} transition={MASCOT_OVERLAY_TRANSITION} data-testid="overlay-ready">
      <motion.path d="M16,48 l1.8,3.6 3.6,0.9 -3.6,0.9 -1.8,3.6 -1.8,-3.6 -3.6,-0.9 3.6,-0.9 Z" fill="#22c55e" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, delay: 0.05 }} />
      <motion.path d="M86,88 l1.3,2.6 2.6,0.9 -2.6,0.9 -1.3,2.6 -1.3,-2.6 -2.6,-0.9 2.6,-0.9 Z" fill="#22c55e" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, delay: 0.15 }} />
    </motion.g>
  );
}

export function LanzatitoOverlays({ state }: LanzatitoOverlaysProps) {
  return (
    <AnimatePresence>
      {state === 'sleeping'  && <SleepingZs />}
      {state === 'thinking'  && <ThinkingBubbles />}
      {state === 'searching' && <SearchingGlass />}
      {state === 'ready'     && <ReadySparkles />}
    </AnimatePresence>
  );
}
