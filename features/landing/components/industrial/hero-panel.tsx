'use client';

import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import Image from 'next/image';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { Button } from '@/features/global/components/button/button';
import HeroWatermark from '@/features/landing/assets/hero-section.svg';
import { Counter } from '@/features/landing/components/industrial/counter';
import { HeroMockup } from '@/features/landing/components/industrial/hero-mockup';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';
import { LAYOUT_ABOUT_ROUTE } from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

const EASE = [0.16, 1, 0.3, 1] as const;

export function HeroPanel({ hero }: { hero: IndustrialLandingContent['hero'] }) {
  return (
    <div className="relative z-0 grid gap-12 overflow-hidden px-4 py-16 md:grid-cols-2 md:items-center md:px-10 md:py-24 lg:px-16">
      <Image
        src={HeroWatermark}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-1/2 -z-10 hidden w-[620px] max-w-none -translate-y-1/2 grayscale opacity-[0.06] md:block dark:opacity-[0.05]"
      />
      <div className="flex flex-col gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="inline-flex w-fit items-center gap-2 border border-border px-3 py-1 font-mono text-xs tracking-wide text-muted-foreground"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          {hero.eyebrow}
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          className="text-balance text-5xl font-bold leading-tight text-foreground md:text-6xl lg:text-7xl"
        >
          {hero.titleBefore}
          {hero.titleBefore ? ' ' : ''}
          <span className="text-primary">{hero.titleHighlight}</span>
          {hero.titleAfter ? ' ' : ''}
          {hero.titleAfter}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.16, ease: EASE }}
          className="max-w-md text-lg text-muted-foreground"
        >
          {hero.subtitle}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.22, ease: EASE }}
          className="flex flex-col gap-4 sm:flex-row sm:items-center"
        >
          <Button size="lg" variant="default" className="rounded-sm">
            <Link href={AUTH_DASHBOARD_ROUTE} className="flex items-center gap-2">
              {hero.ctaPrimary}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="rounded-sm" asChild>
            <Link href={LAYOUT_ABOUT_ROUTE}>{hero.ctaSecondary}</Link>
          </Button>
        </motion.div>

        <motion.dl
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3, ease: EASE }}
          className="grid grid-cols-3 gap-4 border-t border-border pt-6"
        >
          <div className="flex flex-col gap-1">
            <dt className="font-mono text-4xl font-semibold text-foreground">
              <Counter value={4} />
            </dt>
            <dd className="text-xs text-muted-foreground">{hero.readout.modulesLabel}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="font-mono text-4xl font-semibold text-foreground">
              <Counter value={100} suffix="%" />
            </dt>
            <dd className="text-xs text-muted-foreground">{hero.readout.syncLabel}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="font-mono text-4xl font-semibold text-foreground">
              <Counter value={24} suffix="h" />
            </dt>
            <dd className="text-xs text-muted-foreground">{hero.readout.responseLabel}</dd>
          </div>
        </motion.dl>
      </div>

      <HeroMockup title={hero.mockup.title} tags={hero.mockup.tags} />
    </div>
  );
}
