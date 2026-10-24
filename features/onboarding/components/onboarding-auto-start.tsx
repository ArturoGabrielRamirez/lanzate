'use client';

import { useEffect, useRef } from 'react';

import { useOnboardingTour } from '@/features/onboarding/hooks/use-onboarding-tour';

interface OnboardingAutoStartProps {
  /** Whether the account already owns at least one store. */
  hasAnyStore: boolean;
}

/**
 * Auto-starts the onboarding tour exactly once for a brand-new account
 * (no store yet, no localStorage completion flag). Renders nothing.
 */
export function OnboardingAutoStart({ hasAnyStore }: OnboardingAutoStartProps) {
  const { startTour, isCompleted } = useOnboardingTour();
  const hasAttempted = useRef(false);

  useEffect(() => {
    if (hasAttempted.current || hasAnyStore || isCompleted()) return;
    hasAttempted.current = true;
    startTour();
  }, [hasAnyStore, isCompleted, startTour]);

  return null;
}
