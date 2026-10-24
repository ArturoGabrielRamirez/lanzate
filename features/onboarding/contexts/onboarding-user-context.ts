'use client';

import { createContext } from 'react';

export interface OnboardingUserContextValue {
  userId: string;
}

export const OnboardingUserContext = createContext<OnboardingUserContextValue>({ userId: '' });
