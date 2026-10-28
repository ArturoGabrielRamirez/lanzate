'use client';

import { useNextStep } from 'nextstepjs';
import { useCallback, useContext } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { MOBILE_BREAKPOINT } from '@/features/global/hooks/use-mobile';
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
    // Read the viewport directly here rather than via useIsMobile(): that
    // hook's state only resolves after its own mount effect runs, so an
    // auto-start effect firing in the same window can read a stale
    // (default-false) value and start the desktop tour on a phone. A
    // synchronous window.innerWidth check at call time is always current.
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    startNextStep(isMobile ? ONBOARDING_TOUR_NAMES.mobile : ONBOARDING_TOUR_NAMES.desktop);
  }, [startNextStep, pathname, router]);

  const isCompleted = useCallback(() => isOnboardingCompleted('dashboard', userId), [userId]);

  return { startTour, isCompleted };
}
