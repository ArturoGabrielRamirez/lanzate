'use client';

import { createContext } from 'react';

export interface OnboardingUserContextValue {
  userId: string;
  /** The account owns a store or has an active seat as an employee. */
  hasAnyStore: boolean;
  /** The account owns at least one store (an employee seat does not count). */
  hasOwnStore: boolean;
  /** The account was created less than `GUIDE_NEW_ACCOUNT_WINDOW_MS` ago. */
  isRecentAccount: boolean;
}

export const OnboardingUserContext = createContext<OnboardingUserContextValue>({
  userId: '',
  hasAnyStore: false,
  hasOwnStore: false,
  isRecentAccount: false,
});
