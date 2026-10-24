'use client';

import { NextStep, NextStepProvider } from 'nextstepjs';
import { useCallback } from 'react';

import { OnboardingTourCard } from '@/features/onboarding/components/onboarding-tour-card';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import type { OnboardingProviderProps } from '@/features/onboarding/types/onboarding.types';
import { markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

/**
 * Mounts the NextStep tour for the private area. `steps` always contains
 * BOTH the desktop and mobile tour definitions — useOnboardingTour.startTour()
 * picks which tour *name* to start based on viewport. The `steps` prop
 * itself must stay viewport-independent: swapping it based on useIsMobile()
 * (which only resolves after mount) could change the array out from under
 * an in-flight startNextStep() call, leaving the library looking for a tour
 * name that's no longer in the (just-swapped) array. Persists completion to
 * localStorage on both finishing and skipping the tour.
 */
export function OnboardingProvider({ children, steps, userId }: OnboardingProviderProps) {
  const handleFinish = useCallback(() => {
    markOnboardingCompleted(userId);
  }, [userId]);

  return (
    <OnboardingUserContext.Provider value={{ userId }}>
      <NextStepProvider>
        <NextStep
          steps={steps}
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
