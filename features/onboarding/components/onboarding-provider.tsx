'use client';

import { NextStep, NextStepProvider } from 'nextstepjs';
import { useCallback, useMemo, useState } from 'react';

import { OnboardingPointerSync } from '@/features/onboarding/components/onboarding-pointer-sync';
import { OnboardingTourCard } from '@/features/onboarding/components/onboarding-tour-card';
import { OnboardingReplayContext } from '@/features/onboarding/contexts/onboarding-replay-context';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { TOUR_CLAIM_IDS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider, useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { StoreCreatedGuideProvider } from '@/features/onboarding/guides/providers/store-created-guide-provider';
import type { OnboardingProviderProps } from '@/features/onboarding/types/onboarding.types';
import { markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

import type { ReactNode } from 'react';

interface OnboardingTourHostProps {
  children: ReactNode;
  steps: OnboardingProviderProps['steps'];
  userId: string;
}

/**
 * Renders the NextStep tour. It is a child of the provider (not the provider itself) because
 * `finish` has to read the guide manager, and a component cannot read a context it provides.
 */
function OnboardingTourHost({ children, steps, userId }: OnboardingTourHostProps) {
  const { release } = useGuideManager();

  const finish = useCallback((tourName: string | null) => {
    if (!tourName) return;
    // Both tours' names are namespaced by prefix (see build-onboarding-steps.ts
    // / build-operations-onboarding-steps.ts) — derive which independent
    // completion flag to set from whichever tour just finished.
    const isOperations = tourName.startsWith('operations-onboarding');
    markOnboardingCompleted(isOperations ? 'operations' : 'dashboard', userId);
    // The tour is over: give the turn back so the next guide can take it.
    release(isOperations ? TOUR_CLAIM_IDS.operationsTour : TOUR_CLAIM_IDS.dashboardTour);
  }, [userId, release]);

  // onComplete and onSkip have different signatures (onSkip's first arg is
  // the step index, not the tour name) — can't share one callback directly.
  const handleComplete = useCallback((tourName: string | null) => finish(tourName), [finish]);
  const handleSkip = useCallback((_step: number, tourName: string | null) => finish(tourName), [finish]);

  return (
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
  );
}

/**
 * Mounts the guides (the guide manager and the "store ready" screen) and the NextStep tour for the private area. `steps` always contains
 * BOTH the desktop and mobile tour definitions — useOnboardingTour.startTour()
 * picks which tour *name* to start based on viewport. The `steps` prop
 * itself must stay viewport-independent: swapping it based on useIsMobile()
 * (which only resolves after mount) could change the array out from under
 * an in-flight startNextStep() call, leaving the library looking for a tour
 * name that's no longer in the (just-swapped) array. Persists completion to
 * localStorage on both finishing and skipping the tour.
 */
export function OnboardingProvider({
  children,
  steps,
  userId,
  hasAnyStore = false,
  hasOwnStore = false,
  isRecentAccount = false,
}: OnboardingProviderProps) {
  const userValue = useMemo(
    () => ({ userId, hasAnyStore, hasOwnStore, isRecentAccount }),
    [userId, hasAnyStore, hasOwnStore, isRecentAccount],
  );
  // "Replay tour" request: set by startTour, consumed by OnboardingAutoStart once the tour starts.
  const [replayRequested, setReplayRequested] = useState(false);
  const replayValue = useMemo(() => ({ replayRequested, setReplayRequested }), [replayRequested]);

  return (
    <OnboardingUserContext.Provider value={userValue}>
      <OnboardingReplayContext.Provider value={replayValue}>
        <GuideManagerProvider>
          <StoreCreatedGuideProvider>
            <OnboardingTourHost steps={steps} userId={userId}>
              {children}
            </OnboardingTourHost>
          </StoreCreatedGuideProvider>
        </GuideManagerProvider>
      </OnboardingReplayContext.Provider>
    </OnboardingUserContext.Provider>
  );
}
