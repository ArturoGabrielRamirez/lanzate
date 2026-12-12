'use client';

import { useNextStep } from 'nextstepjs';
import { useCallback, useContext } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { MOBILE_BREAKPOINT } from '@/features/global/hooks/use-mobile';
import { ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { isOnboardingCompleted, clearOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import { usePathname, useRouter } from '@/i18n/navigation';

/**
 * Thin wrapper around NextStep's `useNextStep` that picks the right tour
 * (desktop vs. mobile) for the current viewport and resolves the
 * per-user localStorage completion flag. Used by the manual "Replay tour"
 * menu item.
 *
 * `startTour`: with no store at all it brings the welcome dialog back (the account has no
 * tour to replay, its first steps are the dashboard hero); with a store it starts the tour.
 */
export function useOnboardingTour() {
  const { startNextStep } = useNextStep();
  const { userId, hasAnyStore } = useContext(OnboardingUserContext);
  const router = useRouter();
  const pathname = usePathname();

  const startTour = useCallback(() => {
    if (!hasAnyStore) {
      // Forget the "already seen" flag: the dialog mounted by the dashboard hero shows again.
      clearOnboardingCompleted(guideStorageId(GUIDE_IDS.welcomeDialog), userId);
      if (pathname !== AUTH_DASHBOARD_ROUTE) {
        router.push(AUTH_DASHBOARD_ROUTE);
      }
      return;
    }
    // Every step's target lives on /dashboard (see buildOnboardingSteps) —
    // navigate there first if replayed from elsewhere. The first step retries its selector
    // (selectorRetryAttempts), which gives the dashboard time to paint its target.
    if (pathname !== AUTH_DASHBOARD_ROUTE) {
      router.push(AUTH_DASHBOARD_ROUTE);
    }
    // Read the viewport directly here rather than via useIsMobile(): that
    // hook's state only resolves after its own mount effect runs, so an
    // effect firing in the same window can read a stale
    // (default-false) value and start the desktop tour on a phone. A
    // synchronous window.innerWidth check at call time is always current.
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    startNextStep(isMobile ? ONBOARDING_TOUR_NAMES.mobile : ONBOARDING_TOUR_NAMES.desktop);
  }, [startNextStep, pathname, router, hasAnyStore, userId]);

  const isCompleted = useCallback(() => isOnboardingCompleted('dashboard', userId), [userId]);

  return { startTour, isCompleted };
}
