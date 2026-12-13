'use client';

import { createContext } from 'react';

export interface OnboardingReplayContextValue {
  /** "Replay tour" was asked for and the dashboard tour has not started yet. */
  replayRequested: boolean;
  setReplayRequested: (requested: boolean) => void;
}

/** Outside the provider a request goes nowhere: a loose component in a test must not break. */
const INERT_VALUE: OnboardingReplayContextValue = {
  replayRequested: false,
  setReplayRequested: () => {},
};

export const OnboardingReplayContext = createContext<OnboardingReplayContextValue>(INERT_VALUE);
