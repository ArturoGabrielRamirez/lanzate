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

export interface OperationsOnboardingCopy {
  branches: OnboardingStepCopy;
  employees: OnboardingStepCopy;
  products: OnboardingStepCopy;
  orders: OnboardingStepCopy;
  settings: OnboardingStepCopy;
}

export interface OnboardingProviderProps {
  children: ReactNode;
  steps: Tour[];
  userId: string;
}
