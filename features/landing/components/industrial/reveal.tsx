'use client';

import { motion } from 'motion/react';

import type { RevealProps } from '@/features/landing/types/industrial-landing.types';
import { cn } from '@/features/shadcn/utils/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

/** Fades and lifts content in once it crosses the viewport, in reading order. */
export function Reveal({ children, className, delay = 0, y = 20 }: RevealProps) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
