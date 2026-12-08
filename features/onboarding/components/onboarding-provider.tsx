'use client';

import { NextStep, NextStepProvider } from 'nextstepjs';
import { useCallback } from 'react';

import { OnboardingPointerSync } from '@/features/onboarding/components/onboarding-pointer-sync';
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
  const finish = useCallback((tourName: string | null) => {
    if (!tourName) return;
    // Both tours' names are namespaced by prefix (see build-onboarding-steps.ts
    // / build-operations-onboarding-steps.ts) — derive which independent
    // completion flag to set from whichever tour just finished.
    const tourId = tourName.startsWith('operations-onboarding') ? 'operations' : 'dashboard';
    markOnboardingCompleted(tourId, userId);
  }, [userId]);

  // onComplete and onSkip have different signatures (onSkip's first arg is
  // the step index, not the tour name) — can't share one callback directly.
  const handleComplete = useCallback((tourName: string | null) => finish(tourName), [finish]);
  const handleSkip = useCallback((_step: number, tourName: string | null) => finish(tourName), [finish]);

  return (
    <OnboardingUserContext.Provider value={{ userId }}>
      <NextStepProvider>
        <NextStep
          steps={steps}
          cardComponent={OnboardingTourCard}
          onComplete={handleComplete}
          onSkip={handleSkip}
          // Default overlay is a faint 0.2 opacity — darkened so the
          // spotlighted element stands out more clearly against the rest
          // of the page.
          shadowOpacity="0.65"
          // The default also scrolls a target that is already on screen, and
          // for the sticky tabs that scroll lands in the wrong place.
          noInViewScroll
        >
          <OnboardingPointerSync />
          {children}
        </NextStep>
      </NextStepProvider>
    </OnboardingUserContext.Provider>
  );
}
