'use client';

import { motion } from 'motion/react';

import type { ConnectorLinesProps } from '@/features/onboarding/guides/types/guides.types';
import { cn } from '@/features/shadcn/utils/cn';

/** Where the trunk splits into the branches (0..40 of the drawing's height). */
const SPLIT_Y = 16;

/**
 * Dashed lines of a concept diagram: one trunk that comes down from the card above and splits into one
 * branch per card below, each landing at its own `x` (0..100 of the width). Lit lines take their color
 * and, while `moving`, their dashes run; the others stay as a quiet border-colored dash.
 */
export function ConnectorLines({ trunk, branches, moving }: ConnectorLinesProps) {
  const lines = [
    { key: 'trunk', d: `M50 0V${SPLIT_Y}`, lit: trunk.lit, stroke: trunk.stroke },
    ...branches.map((branch) => ({ key: branch.key, d: `M50 ${SPLIT_Y}H${branch.x}V40`, lit: branch.lit, stroke: branch.stroke })),
  ];

  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="block h-10 w-full" aria-hidden="true" focusable="false">
      {lines.map((line) => (
        <motion.path
          key={line.key}
          d={line.d}
          fill="none"
          strokeWidth={2}
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
          className={cn('transition-colors', line.lit ? line.stroke : 'stroke-border')}
          animate={{ strokeDashoffset: moving && line.lit ? [0, -8] : 0 }}
          transition={moving && line.lit ? { duration: 0.8, repeat: Infinity, ease: 'linear' } : { duration: 0 }}
        />
      ))}
    </svg>
  );
}
