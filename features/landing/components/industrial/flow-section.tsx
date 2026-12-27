'use client';

import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';

import { Text } from '@/features/global/components/typography/text/text';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { FlowSectionProps } from '@/features/landing/types/industrial-landing.types';
import { cn } from '@/features/shadcn/utils/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

// How many steps are lit (progressively, 0-3) and whether the "all done" green
// state is active. Cycles forever: light 1, hold, light 2, hold, light 3,
// hold, go green, hold, reset, repeat.
const PHASES = [
  { activeCount: 1, done: false, holdMs: 3000 },
  { activeCount: 2, done: false, holdMs: 3000 },
  { activeCount: 3, done: false, holdMs: 1200 },
  { activeCount: 3, done: true, holdMs: 2200 },
  { activeCount: 0, done: false, holdMs: 700 },
] as const;

function useFlowPhase(paused: boolean) {
  const [phaseIndex, setPhaseIndex] = useState(0);

  useEffect(() => {
    if (paused) return;

    const timeout = setTimeout(() => {
      setPhaseIndex((i) => (i + 1) % PHASES.length);
    }, PHASES[phaseIndex].holdMs);

    return () => clearTimeout(timeout);
  }, [phaseIndex, paused]);

  return PHASES[phaseIndex];
}

export function FlowSection({ flow }: FlowSectionProps) {
  const [paused, setPaused] = useState(false);
  const { activeCount, done } = useFlowPhase(paused);

  return (
    <SectionShell id="flujo" eyebrow={flow.eyebrow}>
      <Reveal className="mb-16 max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{flow.title}</h2>
        <Text size="inherit" tone="muted" className="mt-3">{flow.subtitle}</Text>
      </Reveal>

      <div
        className="grid gap-10 md:grid-cols-3"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {flow.steps.map((step, index) => {
          const lit = done || index < activeCount;

          return (
            <Reveal key={step.title} delay={index * 0.1} className="relative flex flex-col gap-3">
              {index > 0 && <Connector lit={lit} done={done} />}
              <StepCircle index={index} lit={lit} done={done} />
              <h3 className={cn('text-lg font-semibold text-foreground transition-opacity duration-500', lit ? 'opacity-100' : 'opacity-40')}>
                {step.title}
              </h3>
              <Text size="xs" className={cn('transition-opacity duration-500', lit ? 'opacity-100' : 'opacity-40')}>
                {step.description}
              </Text>
            </Reveal>
          );
        })}
      </div>
    </SectionShell>
  );
}

function StepCircle({ index, lit, done }: { index: number; lit: boolean; done: boolean }) {
  return (
    <span
      className={cn(
        'relative z-10 flex h-12 w-12 items-center justify-center rounded-full border font-mono text-sm transition-colors duration-500',
        done
          ? 'border-emerald-500 bg-emerald-500 text-white'
          : lit
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-background text-muted-foreground',
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.span
            key="check"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <Check className="h-5 w-5" strokeWidth={3} />
          </motion.span>
        ) : (
          <motion.span
            key="num"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            0{index + 1}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/**
 * Runs from the center of the previous step's circle to the center of this
 * one. The circles sit flush at the left edge of their own (equal-width)
 * grid column, so center-to-center distance is exactly one column width
 * (100%, relative to this wrapper) plus one gap-10 (2.5rem) — not just the
 * gap itself, which is what made the line land next to the circles instead
 * of through their middle. `left` walks back a full column + gap from this
 * circle's own center (1.5rem, half of h-12/w-12).
 */
function Connector({ lit, done }: { lit: boolean; done: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="absolute left-[calc(-100%-1rem)] top-6 hidden h-px w-[calc(100%+2.5rem)] overflow-hidden bg-border md:block"
    >
      <motion.div
        className={cn('h-full w-full origin-left transition-colors duration-500', done ? 'bg-emerald-500' : 'bg-primary')}
        initial={false}
        animate={{ scaleX: lit ? 1 : 0 }}
        transition={{ duration: 0.6, ease: EASE }}
      />
    </div>
  );
}
