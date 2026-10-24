'use client';

import { NextStep, NextStepProvider } from 'nextstepjs';
import { useCallback } from 'react';

import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { OnboardingTourCard } from '@/features/onboarding/components/onboarding-tour-card';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import type { OnboardingProviderProps } from '@/features/onboarding/types/onboarding.types';
import { markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

/**
 * Mounts the NextStep tour for the private area. Picks the desktop or
 * mobile step set based on viewport (same 1024px breakpoint BottomNavBar
 * itself uses to decide what's on screen), and persists completion to
 * localStorage on both finishing and skipping the tour.
 */
export function OnboardingProvider({ children, steps, userId }: OnboardingProviderProps) {
  const isMobile = useIsMobile();
  const activeSteps = isMobile ? steps.mobile : steps.desktop;

  const handleFinish = useCallback(() => {
    markOnboardingCompleted(userId);
  }, [userId]);

  return (
    <OnboardingUserContext.Provider value={{ userId }}>
      <NextStepProvider>
        <NextStep
          steps={activeSteps}
          cardComponent={OnboardingTourCard}
          onComplete={handleFinish}
          onSkip={handleFinish}
        >
          {children}
        </NextStep>
      </NextStepProvider>
    </OnboardingUserContext.Provider>
  );
}
