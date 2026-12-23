'use client';

import { useNextStep } from 'nextstepjs';
import { useContext, useEffect, useRef, useSyncExternalStore } from 'react';

import { MOBILE_BREAKPOINT } from '@/features/global/hooks/use-mobile';
import { OPERATIONS_TOUR_NAMES } from '@/features/onboarding/constants/build-operations-onboarding-steps';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_PRIORITY, TOUR_CLAIM_IDS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { isOnboardingCompleted, subscribeOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

/**
 * Auto-starts the store-operations tour exactly once per user (regardless of
 * how many stores they own), the first time they land on a store's
 * /operations page. Only ever rendered by operations/page.tsx, which already
 * server-redirects non-owners away — no access-level check needed here.
 *
 * It goes through the guide manager (priority 30, the last one): it claims its place and starts only
 * when the manager gives it the turn, so it never opens over "store ready", the welcome dialog or the
 * dashboard tour. The claim is withdrawn when the page unmounts; `finish` in OnboardingTourHost releases
 * it when the tour ends.
 */
export function OperationsOnboardingAutoStart() {
  const { startNextStep } = useNextStep();
  const { userId } = useContext(OnboardingUserContext);
  const { activeId, claim, release } = useGuideManager();
  const startedRef = useRef(false);

  const isCompleted = useSyncExternalStore(
    subscribeOnboardingCompleted,
    () => isOnboardingCompleted('operations', userId),
    // Server snapshot = "already seen", so nothing is claimed before mounting.
    () => true,
  );

  // Claim effect (depends only on the condition) and start effect (depends on the turn) are separate for the
  // same reason as in OnboardingAutoStart: the cleanup must not run when `activeId` changes.
  useEffect(() => {
    if (isCompleted) return;
    claim(TOUR_CLAIM_IDS.operationsTour, GUIDE_PRIORITY.operationsTour);
    return () => release(TOUR_CLAIM_IDS.operationsTour);
  }, [isCompleted, claim, release]);

  useEffect(() => {
    if (activeId !== TOUR_CLAIM_IDS.operationsTour) {
      startedRef.current = false;
      return;
    }
    // Guard against Strict Mode running the effect twice.
    if (startedRef.current) return;
    startedRef.current = true;
    // Synchronous viewport read, not useIsMobile(): that hook's state only
    // resolves after its own mount effect, so reading it here could still be
    // stale on first render (see use-onboarding-tour.ts for the same fix).
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    startNextStep(isMobile ? OPERATIONS_TOUR_NAMES.mobile : OPERATIONS_TOUR_NAMES.desktop);
  }, [activeId, startNextStep]);

  return null;
}
