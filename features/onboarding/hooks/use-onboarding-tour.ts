'use client';

import { useNextStep } from 'nextstepjs';
import { useCallback, useContext } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import { usePathname, useRouter } from '@/i18n/navigation';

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
  const router = useRouter();
  const pathname = usePathname();

  const startTour = useCallback(() => {
    // Every step's target lives on /dashboard (see buildOnboardingSteps) —
    // navigate there first if replayed from elsewhere. Safe to fire
    // alongside startNextStep: the intro step anchors on the header brand
    // logo, which is shared across every private route and stays mounted
    // through the navigation, so there's nothing to race.
    if (pathname !== AUTH_DASHBOARD_ROUTE) {
      router.push(AUTH_DASHBOARD_ROUTE);
    }
    startNextStep(isMobile ? ONBOARDING_TOUR_NAMES.mobile : ONBOARDING_TOUR_NAMES.desktop);
  }, [isMobile, startNextStep, pathname, router]);

  const isCompleted = useCallback(() => isOnboardingCompleted(userId), [userId]);

  return { startTour, isCompleted };
}
