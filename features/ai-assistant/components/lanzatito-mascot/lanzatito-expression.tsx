"use client";

/**
 * LanzatitoExpression — Per-state Brow and Mouth
 *
 * sleeping: droopy gray brow + tiny content smile
 * searching: alternates :O circle ↔ / smirk every 1.5s
 * thinking: arch brow (blue) + flat line
 * error:    V-anger brow (red) + frown
 * ready:    double-arch brow (green) + smile
 */

import { useEffect, useState } from 'react';

import { AnimatePresence, motion } from 'framer-motion';

import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

interface LanzatitoExpressionProps {
  state: MascotState;
}

const BROW_COLOR: Record<MascotState, string> = {
  thinking: '#38bdf8',
  searching: '#38bdf8',
  error: '#ef4444',
  ready: '#22c55e',
  sleeping: '#94a3b8',
};

const FADE = { duration: 0.2, ease: 'easeOut' } as const;

type SearchingMouth = 'circle' | 'smirk';

function Brow({ state }: { state: MascotState }) {
  const stroke = BROW_COLOR[state];
  const sw = '2';

  if (state === 'sleeping') {
    return <path d="M43,50 Q50,52 57,50" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
  }
  if (state === 'error') {
    return (
      <>
        <path d="M41,50 L49,45" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
        <path d="M51,45 L59,50" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
      </>
    );
  }
  if (state === 'ready') {
    return <path d="M41,49 Q46,45 50,48 M50,48 Q54,45 59,49" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
  }
  if (state === 'searching') {
    return <path d="M42,49 Q48,43 58,51" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
  }
  // thinking
  return <path d="M42,47 Q50,43 58,47" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
}

function Mouth({ state, searchingVariant }: { state: MascotState; searchingVariant: SearchingMouth }) {
  const stroke = '#f2673f';
  const sw = '2.5';

  if (state === 'sleeping') {
    return <path d="M47,82 Q50,84 53,82" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />;
  }
  if (state === 'searching') {
    return searchingVariant === 'circle'
      ? <circle cx="50" cy="83" r="1.8" fill="none" stroke={stroke} strokeWidth={sw} />
      : <line x1="44" y1="84" x2="56" y2="80" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
  }
  if (state === 'error') {
    return <path d="M45,84 Q50,80 55,84" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
  }
  if (state === 'ready') {
    return <path d="M44,81 Q50,87 56,81" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
  }
  // thinking
  return <line x1="46" y1="81" x2="54" y2="81" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />;
}

export function LanzatitoExpression({ state }: LanzatitoExpressionProps) {
  const [searchingVariant, setSearchingVariant] = useState<SearchingMouth>('circle');

  useEffect(() => {
    if (state !== 'searching') { setSearchingVariant('circle'); return; }
    const id = setInterval(() => setSearchingVariant((v) => v === 'circle' ? 'smirk' : 'circle'), 1500);
    return () => clearInterval(id);
  }, [state]);

  return (
    <AnimatePresence mode="wait">
      <motion.g
        key={state === 'searching' ? `searching-${searchingVariant}` : state}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={FADE}
        data-testid={`lanzatito-expression-${state}`}
      >
        <Brow state={state} />
        <Mouth state={state} searchingVariant={searchingVariant} />
      </motion.g>
    </AnimatePresence>
  );
}
