'use client';

import { MotionConfig } from 'motion/react';

import type { ReactNode } from 'react';

/** Lets the Reveal-based entrance animations on auth pages honor the user's reduced-motion preference. */
export function MotionScope({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
