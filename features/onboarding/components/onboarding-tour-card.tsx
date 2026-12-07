'use client';

import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';

import type { CardComponentProps } from 'nextstepjs';

const SCREEN_MARGIN_PX = 8;

/**
 * NextStep centers the card on its target ('top'/'bottom'), which pushes it off
 * the screen when the target is near an edge (the toolbar's first and last
 * icons). Returns how far to slide the card sideways to keep it fully visible.
 */
function getHorizontalShift(selector: string | undefined, cardWidth: number): number {
  if (!selector || cardWidth === 0) return 0;
  const target = document.querySelector(selector);
  if (!target) return 0;
  const rect = target.getBoundingClientRect();
  const centeredLeft = rect.left + rect.width / 2 - cardWidth / 2;
  const maxLeft = Math.max(SCREEN_MARGIN_PX, window.innerWidth - cardWidth - SCREEN_MARGIN_PX);
  return Math.min(Math.max(centeredLeft, SCREEN_MARGIN_PX), maxLeft) - centeredLeft;
}

export function OnboardingTourCard({
  step,
  currentStep,
  totalSteps,
  nextStep,
  prevStep,
  skipTour,
  arrow,
}: CardComponentProps) {
  const t = useTranslations('onboarding.controls');
  const isLastStep = currentStep === totalSteps - 1;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const centeredOnTarget = step.side === 'top' || step.side === 'bottom';

  useLayoutEffect(() => {
    if (!centeredOnTarget) {
      setShift(0);
      return;
    }
    const update = () => setShift(getHorizontalShift(step.selector, wrapperRef.current?.offsetWidth ?? 0));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [centeredOnTarget, step.selector, currentStep]);

  return (
    <div ref={wrapperRef} className="relative w-[min(90vw,22rem)]">
      {arrow}
      {/* Only the card slides; the arrow stays on the target. */}
      <div style={shift ? { transform: `translateX(${shift}px)` } : undefined}>
      <IndustrialCard
        tag={t('stepOf', { current: currentStep + 1, total: totalSteps })}
        rev={step.icon ? <span className="text-base leading-none">{step.icon}</span> : undefined}
        className="shadow-lg"
      >
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-1">
            <h3 className="font-mono text-sm font-semibold uppercase tracking-wide text-foreground">
              {step.title}
            </h3>
            <Text size="xs">{step.content}</Text>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {skipTour && !isLastStep ? (
              <Button variant="ghost" size="sm" onClick={skipTour}>
                {t('skip')}
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              {currentStep > 0 && (
                <Button variant="outline" size="sm" onClick={prevStep}>
                  {t('back')}
                </Button>
              )}
              <Button size="sm" onClick={nextStep}>
                {isLastStep ? t('done') : t('next')}
              </Button>
            </div>
          </div>
        </div>
      </IndustrialCard>
      </div>
    </div>
  );
}
