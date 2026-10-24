import type { Tour } from 'nextstepjs';
import type { ReactNode } from 'react';

export interface OnboardingStepCopy {
  title: string;
  content: string;
}

export interface OnboardingCopy {
  intro: OnboardingStepCopy;
  firstStore: OnboardingStepCopy;
  naviCard: OnboardingStepCopy;
  newSaleLink: OnboardingStepCopy;
  shortcuts: OnboardingStepCopy;
}

export interface OnboardingSteps {
  desktop: Tour[];
  mobile: Tour[];
}

export interface OnboardingProviderProps {
  children: ReactNode;
  steps: OnboardingSteps;
  userId: string;
}
