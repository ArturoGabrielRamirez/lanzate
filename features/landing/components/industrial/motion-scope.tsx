'use client';

import { MotionConfig } from 'motion/react';

import type { ReactNode } from 'react';

/** Lets Reveal's entrance animations honor the user's reduced-motion preference, for pages that aren't already under the home page's MotionConfig. */
export function MotionScope({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
