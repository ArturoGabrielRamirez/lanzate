'use client';

import { AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import * as motion from 'motion/react-client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { Container } from '@/features/global/components/container';
import { HeroText } from '@/features/global/components/typography/hero-text/hero-text';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { GlowOrbs } from '@/features/landing/components/glow-orbs';
import type { HeroSectionClientProps, SectionContent } from '@/features/landing/types/hero-section.types';
import { LAYOUT_ABOUT_ROUTE } from '@/features/layout/constants/routes';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

const AUTO_ADVANCE_MS = 4000;

export function HeroSectionClient({ sections, primaryCta, secondaryCta }: HeroSectionClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoAdvanceProgress, setAutoAdvanceProgress] = useState(0);
  const isThrottled = useRef(false);
  const touchStartY = useRef(0);

  useEffect(() => {
    let rafId: number;
    let startTime: number | null = null;

    const tick = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / AUTO_ADVANCE_MS, 1);
      setAutoAdvanceProgress(progress);

      if (progress >= 1) {
        setActiveIndex((prev) => (prev + 1) % sections.length);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    setAutoAdvanceProgress(0);
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [activeIndex, sections.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (isThrottled.current) return;
      isThrottled.current = true;

      setActiveIndex((prev) => {
        if (e.deltaY > 0) return Math.min(prev + 1, sections.length - 1);
        if (e.deltaY < 0) return Math.max(prev - 1, 0);
        return prev;
      });

      setTimeout(() => { isThrottled.current = false; }, 900);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [sections.length]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isThrottled.current) return;
    const delta = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(delta) < 40) return;

    isThrottled.current = true;
    setActiveIndex((prev) => {
      if (delta > 0) return Math.min(prev + 1, sections.length - 1);
      return Math.max(prev - 1, 0);
    });
    setTimeout(() => { isThrottled.current = false; }, 900);
  };

  const section: SectionContent = sections[activeIndex];

  const renderIndicators = (dotClassName?: string) =>
    sections.map((s, i) => {
      const isActive = i === activeIndex;
      return (
        <div key={s.id} className="relative w-2.5 h-2.5">
          <Badge
            shape="circle"
            size="sm"
            variant="outline"
            onClick={() => setActiveIndex(i)}
            className={cn('cursor-pointer w-2.5 h-2.5', dotClassName)}
            role="button"
            tabIndex={0}
            aria-label={s.id}
            tooltip={s.overlay.title}
          />
          {isActive && (
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                background: `conic-gradient(var(--primary) ${autoAdvanceProgress * 360}deg, transparent ${autoAdvanceProgress * 360}deg)`,
              }}
            />
          )}
        </div>
      );
    });

  return (
    <div
      ref={containerRef}
      className="self-stretch w-full"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <Container
        as="section"
        innerClassName="flex flex-col-reverse gap-6 md:grid md:grid-cols-[1fr_2fr] lg:grid-cols-[auto_1fr] md:gap-12 items-end"
        className="w-full self-stretch flex py-8 h-full"
      >
        {/* LEFT COLUMN */}
        <div className="flex flex-1 flex-col gap-8 text-center md:text-left w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={section.id}
              className="flex flex-col gap-4 max-w-lg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <motion.div
                initial={{ opacity: 0, y: 75 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -75 }}
                transition={{ duration: 0.3, ease: 'easeOut', delay: 0 }}
              >
                <HeroText size="lg" as="h2" className="leading-tight text-foreground md:text-5xl lg:text-7xl">
                  {section.titleBefore}{section.titleBefore ? ' ' : ''}
                  <span className="text-primary">{section.titleHighlight}</span>
                  {section.titleAfter ? ' ' : ''}{section.titleAfter}
                </HeroText>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -40 }}
                transition={{ duration: 0.3, ease: 'easeOut', delay: 0.09 }}
              >
                <Typography variant="lead">{section.subtitle}</Typography>
              </motion.div>
            </motion.div>
          </AnimatePresence>

          <BaseSurface grainy className="h-full p-6 md:p-12 dark:bg-zinc-900/60 bg-zinc-900/5 backdrop-blur-2xl border-white/10 relative w-full md:hidden ">
            <div className="relative h-full overflow-hidden flex flex-col justify-end">
              <AnimatePresence mode="wait">
                {(!section.content || section.imageWithContent) && (
                  <motion.figure
                    key={`img-${section.id}`}
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 mask-[linear-gradient(to_right,transparent,black_40%),linear-gradient(to_top,transparent,black_40%)] mask-intersect"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.3 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: 'easeInOut' }}
                  >
                    <Image src={section.image} alt="" className="drop-shadow-md" priority />
                  </motion.figure>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {section.content && (
                  <motion.div
                    key={`content-${section.id}`}
                    className="absolute inset-0 flex items-start justify-center"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: 'easeInOut' }}
                  >
                    {section.content}
                  </motion.div>
                )}
              </AnimatePresence>

              <GlowOrbs />
            </div>

            {/* SECTION INDICATORS */}
            <div className="absolute z-10 flex flex-col gap-2 top-8 right-8 md:top-12 md:right-12">
              {renderIndicators()}
            </div>

            <div className="absolute z-10 max-w-[calc(100%-3rem)] md:max-w-md flex flex-col items-start bottom-12 text-white pointer-events-none">
              <AnimatePresence mode="wait">
                <motion.div key={`overlay-${section.id}`}>
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ duration: 0.25, ease: 'easeOut', delay: 0 }}
                  >
                    <Title size="lg" className="border-none mb-0 pb-0 md:block hidden">
                      {section.overlay.title}
                    </Title>
                    <Title size="md" className="border-none mb-0 pb-0 md:hidden">
                      {section.overlay.title}
                    </Title>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.25, ease: 'easeOut', delay: 0.1 }}
                  >
                    <Typography variant="large" className="opacity-50 hidden md:block">
                      {section.overlay.subtitle}
                    </Typography>
                    <Typography variant="muted" className="opacity-50 md:hidden">
                      {section.overlay.subtitle}
                    </Typography>
                  </motion.div>

                  {section.overlay.body && (
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.25, ease: 'easeOut', delay: 0.2 }}
                    >
                      <Typography variant="lead" className="opacity-40 mt-2 hidden md:block">
                        {section.overlay.body}
                      </Typography>
                    </motion.div>
                  )}

                  {section.overlay.action && (
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.25, ease: 'easeOut' as const, delay: 0.25 }}
                    >
                      <div className="mt-3 pointer-events-auto">{section.overlay.action}</div>
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </BaseSurface>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Button size="lg" variant="default" canGlow>
              <Link href={AUTH_DASHBOARD_ROUTE} className="flex items-center gap-2">
                {primaryCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href={LAYOUT_ABOUT_ROUTE}>{secondaryCta}</Link>
            </Button>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <BaseSurface grainy className="h-full p-6 md:p-12 bg-card/10 backdrop-blur-2xl relative w-full hidden md:block dark:shadow-2xl shadow-xl">
          <div className="relative h-full overflow-hidden flex flex-col justify-end">
            <AnimatePresence mode="wait">
              {(!section.content || section.imageWithContent) && (
                <motion.figure
                  key={`img-${section.id}`}
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 mask-[linear-gradient(to_right,transparent,black_40%),linear-gradient(to_top,transparent,black_40%),linear-gradient(to_bottom,transparent,black_40%)] mask-intersect"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: 'easeInOut' }}
                >
                  <Image src={section.image} alt="" className="drop-shadow-md" priority />
                </motion.figure>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {section.content && (
                <motion.div
                  key={`content-${section.id}`}
                  className="absolute inset-0 flex items-center justify-center p-4 md:p-0 md:self-start"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: 'easeInOut' }}
                >
                  {section.content}
                </motion.div>
              )}
            </AnimatePresence>

            <GlowOrbs />
          </div>

          {/* SECTION INDICATORS */}
          <div className="absolute z-10 flex flex-col gap-2 top-12 right-12">
            {renderIndicators('border-primary/30')}
          </div>

          <div className="absolute z-10 max-w-[calc(100%-3rem)] md:max-w-md flex flex-col items-start bottom-12 text-white pointer-events-none">
            <AnimatePresence mode="wait">
              <motion.div key={`overlay-${section.id}`}>
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -30 }}
                  transition={{ duration: 0.25, ease: 'easeOut', delay: 0 }}
                >
                  <Title size="lg" className="border-none mb-0 pb-0 md:block hidden text-primary">
                    {section.overlay.title}
                  </Title>
                  <Title size="md" className="border-none mb-0 pb-0 md:hidden text-primary">
                    {section.overlay.title}
                  </Title>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.25, ease: 'easeOut', delay: 0.1 }}
                >
                  <Typography variant="large" className="opacity-50 hidden md:block">
                    {section.overlay.subtitle}
                  </Typography>
                  <Typography variant="muted" className="opacity-50 md:hidden">
                    {section.overlay.subtitle}
                  </Typography>
                </motion.div>

                {section.overlay.body && (
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.25, ease: 'easeOut', delay: 0.2 }}
                  >
                    <Typography variant="muted" className="mt-2 hidden md:block">
                      {section.overlay.body}
                    </Typography>
                  </motion.div>
                )}

              </motion.div>
            </AnimatePresence>
          </div>
        </BaseSurface>
      </Container>
    </div>
  );
}
