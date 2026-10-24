'use client';

import { useNextStep } from 'nextstepjs';
import { useCallback, useContext } from 'react';

import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

/**
 * Thin wrapper around NextStep's `useNextStep` that picks the right tour
 * (desktop vs. mobile) for the current viewport and resolves the
 * per-user localStorage completion flag. Used by both the auto-start
 * component and the manual "Replay tour" menu item.
 */
export function useOnboardingTour() {
  const { startNextStep } = useNextStep();
  const isMobile = useIsMobile();
  const { userId } = useContext(OnboardingUserContext);

  const startTour = useCallback(() => {
    startNextStep(isMobile ? ONBOARDING_TOUR_NAMES.mobile : ONBOARDING_TOUR_NAMES.desktop);
  }, [isMobile, startNextStep]);

  const isCompleted = useCallback(() => isOnboardingCompleted(userId), [userId]);

  return { startTour, isCompleted };
}
