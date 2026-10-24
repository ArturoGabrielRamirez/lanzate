'use client';

import { useNextStep } from 'nextstepjs';
import { useContext, useEffect, useRef } from 'react';

import { MOBILE_BREAKPOINT } from '@/features/global/hooks/use-mobile';
import { OPERATIONS_TOUR_NAMES } from '@/features/onboarding/constants/build-operations-onboarding-steps';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

/**
 * Auto-starts the store-operations tour exactly once per user (regardless of
 * how many stores they own), the first time they land on a store's
 * /operations page. Only ever rendered by operations/page.tsx, which already
 * server-redirects non-owners away — no access-level check needed here.
 */
export function OperationsOnboardingAutoStart() {
  const { startNextStep } = useNextStep();
  const { userId } = useContext(OnboardingUserContext);
  const hasAttempted = useRef(false);

  useEffect(() => {
    if (hasAttempted.current || isOnboardingCompleted('operations', userId)) return;
    hasAttempted.current = true;
    // Synchronous viewport read, not useIsMobile(): that hook's state only
    // resolves after its own mount effect, so reading it here could still be
    // stale on first render (see use-onboarding-tour.ts for the same fix).
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    startNextStep(isMobile ? OPERATIONS_TOUR_NAMES.mobile : OPERATIONS_TOUR_NAMES.desktop);
  }, [userId, startNextStep]);

  return null;
}
