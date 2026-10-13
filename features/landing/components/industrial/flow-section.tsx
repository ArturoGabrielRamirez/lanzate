'use client';

import { motion } from 'motion/react';

import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

const EASE = [0.16, 1, 0.3, 1] as const;

type FlowContent = IndustrialLandingContent['flow'];

export function FlowSection({ flow }: { flow: FlowContent }) {
  return (
    <SectionShell id="flujo" eyebrow={flow.eyebrow}>
      <Reveal className="mb-16 max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{flow.title}</h2>
        <p className="mt-3 text-muted-foreground">{flow.subtitle}</p>
      </Reveal>

      <div className="relative">
        <svg
          aria-hidden="true"
          className="absolute left-[16.66%] right-[16.66%] top-6 hidden h-px w-auto md:block"
          preserveAspectRatio="none"
          viewBox="0 0 100 1"
        >
          <motion.line
            x1="0"
            y1="0.5"
            x2="100"
            y2="0.5"
            stroke="var(--border)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <motion.line
            x1="0"
            y1="0.5"
            x2="100"
            y2="0.5"
            stroke="var(--primary)"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
          />
        </svg>

        <div className="grid gap-10 md:grid-cols-3">
          {flow.steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.15} className="flex flex-col gap-3">
              <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background font-mono text-sm text-primary">
                0{index + 1}
              </span>
              <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.description}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}
