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
  /** Mobile only: the "Mi tienda" toolbar panel (Sucursales, Empleados, Cajas, Proveedores...). */
  home: OnboardingStepCopy;
  branches: OnboardingStepCopy;
  employees: OnboardingStepCopy;
  products: OnboardingStepCopy;
  orders: OnboardingStepCopy;
  /** Desktop only: on mobile "Historial" is a link inside the Configuración panel. */
  history: OnboardingStepCopy;
  newSale: OnboardingStepCopy;
  analytics: OnboardingStepCopy;
  settings: OnboardingStepCopy;
  /** Mobile only: same as `settings`, plus the Historial link that lives in that panel. */
  settingsMobile: OnboardingStepCopy;
}

export interface OnboardingProviderProps {
  children: ReactNode;
  steps: Tour[];
  userId: string;
}
