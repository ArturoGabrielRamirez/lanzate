'use client';

import { useCallback, useContext, useEffect, useSyncExternalStore } from 'react';

import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import type { UseFirstTimeGuideArgs, UseFirstTimeGuideResult } from '@/features/onboarding/guides/types/guides.types';
import {
  clearOnboardingCompleted,
  isOnboardingCompleted,
  markOnboardingCompleted,
  subscribeOnboardingCompleted,
} from '@/features/onboarding/utils/onboarding-storage';

const noopSubscribe = () => () => {};

/**
 * "Show this guide the first time" rule: `shouldShow = isReady && eligible && !dismissed &&
 * (!overlay || it has the turn in the guide manager)`.
 *
 * The flag is read with `useSyncExternalStore`; the server snapshot is "already seen" and `isReady`
 * is false until the component mounts, so nothing is drawn (and nothing flickers) before hydration.
 * `dismiss()` is the only thing that writes the flag: closing is what counts, not showing.
 */
export function useFirstTimeGuide(args: UseFirstTimeGuideArgs): UseFirstTimeGuideResult {
  const { guideId, eligible } = args;
  const overlay = args.overlay === true;
  const priority = args.overlay === true ? args.priority : 0;
  const { userId } = useContext(OnboardingUserContext);
  const { activeId, claim, release } = useGuideManager();
  const flagName = guideStorageId(guideId);

  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const isReady = mounted && userId !== '';
  const dismissed = useSyncExternalStore(
    subscribeOnboardingCompleted,
    () => isOnboardingCompleted(flagName, userId),
    () => true,
  );

  const wantsTurn = overlay && isReady && eligible && !dismissed;
  useEffect(() => {
    if (!wantsTurn) return;
    claim(guideId, priority);
    return () => release(guideId);
  }, [wantsTurn, claim, release, guideId, priority]);

  const dismiss = useCallback(() => markOnboardingCompleted(flagName, userId), [flagName, userId]);
  const reset = useCallback(() => clearOnboardingCompleted(flagName, userId), [flagName, userId]);

  const shouldShow = isReady && eligible && !dismissed && (!overlay || activeId === guideId);
  return { shouldShow, dismiss, reset, isReady };
}
