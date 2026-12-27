'use client';

import { useCallback, useContext } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { OnboardingReplayContext } from '@/features/onboarding/contexts/onboarding-replay-context';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { isOnboardingCompleted, clearOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import { usePathname, useRouter } from '@/i18n/navigation';

/**
 * Hook behind the manual "Replay tour" menu item. It picks what to replay and resolves the
 * per-user localStorage completion flag.
 *
 * `startTour`: with no store at all it brings the welcome dialog back (the account has no
 * tour to replay, its first steps are the dashboard hero); with a store it asks for the tour.
 * It never starts the tour itself: it leaves a replay request that `OnboardingAutoStart` (mounted in
 * the shell) serves once it is on /dashboard and the guide manager gives the tour the turn, so the
 * tour never opens over another guide or before its targets exist.
 */
export function useOnboardingTour() {
  const { setReplayRequested } = useContext(OnboardingReplayContext);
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
    // Every step's target lives on /dashboard (see buildOnboardingSteps). From another route, go there;
    // the request is served when the route is /dashboard (the first step retries its selector until the
    // dashboard has painted its target). From /dashboard, only ask for it.
    setReplayRequested(true);
    if (pathname !== AUTH_DASHBOARD_ROUTE) {
      router.push(AUTH_DASHBOARD_ROUTE);
    }
  }, [setReplayRequested, pathname, router, hasAnyStore, userId]);

  const isCompleted = useCallback(() => isOnboardingCompleted('dashboard', userId), [userId]);

  return { startTour, isCompleted };
}
