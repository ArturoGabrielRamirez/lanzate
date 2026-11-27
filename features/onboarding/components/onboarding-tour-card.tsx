'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Text } from '@/features/global/components/typography/text/text';

import type { CardComponentProps } from 'nextstepjs';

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

  return (
    <div className="relative w-[min(90vw,22rem)]">
      {arrow}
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
  );
}
