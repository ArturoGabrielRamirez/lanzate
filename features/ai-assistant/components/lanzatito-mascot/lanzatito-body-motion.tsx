"use client";

import { motion } from 'framer-motion';

import { LanzatitoBody } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-body';
import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoBodyMotionProps {
  state: MascotState;
}

export function LanzatitoBodyMotion({ state }: LanzatitoBodyMotionProps) {
  const isSleeping = state === 'sleeping';
  const rotate = state === 'thinking' ? -4 : isSleeping ? 3 : 0;
  const floatY = isSleeping ? [0, -3, 0] : [0, -6, 0];
  const floatDuration = isSleeping ? 4.5 : 2.8;
  const scale = state === 'ready' ? [1, 1.06, 1] : 1;

  return (
    <motion.g
      animate={{ y: floatY, rotate, scale }}
      transition={{
        y: { repeat: Infinity, duration: floatDuration, ease: 'easeInOut' },
        rotate: { duration: 0.5, ease: 'easeOut' },
        scale: state === 'ready'
          ? { duration: 0.45, ease: 'easeOut', repeat: 0 }
          : { duration: 0.35 },
      }}
      style={{ originX: '50px', originY: '67px' }}
    >
      <LanzatitoBody state={state} />
    </motion.g>
  );
}
