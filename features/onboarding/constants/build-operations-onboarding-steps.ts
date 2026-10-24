
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import type { OperationsOnboardingCopy } from '@/features/onboarding/types/onboarding.types';

import type { Tour } from 'nextstepjs';

export const OPERATIONS_TOUR_NAMES = {
  desktop: 'operations-onboarding-desktop',
  mobile: 'operations-onboarding-mobile',
} as const;

/**
 * Builds the store-operations tour (sidebar's Sucursales/Empleados, topbar's
 * Productos/Órdenes/Configuración). Unlike the dashboard tour, every target
 * here lives on the single /operations page at once — the sidebar and topbar
 * render for every segment under a store, so no nextRoute/navigation is
 * needed for either variant.
 *
 * Both the sidebar and topbar are desktop-only (hidden below the lg
 * breakpoint — see store-side-nav.tsx / store-top-nav.tsx), so the mobile
 * variant points at the floating bottom-nav icons instead (same targets,
 * different chrome). "Empleados" has no mobile equivalent at all — it isn't
 * reachable from the floating toolbar, not even inside a panel — so the
 * mobile tour has 4 steps instead of 5.
 *
 * This only ever runs for store owners: the one place it's triggered from
 * (operations/page.tsx) server-redirects any non-owner away before render.
 */
export function buildOperationsOnboardingSteps(copy: OperationsOnboardingCopy): Tour[] {
  // The sidebar sits flush against the right edge of the viewport (border-l,
  // "hidden lg:flex" aside) — centering a card on it would push most of the
  // card off the right edge, so point the card to its left instead.
  const branchesStep: Tour['steps'][number] = {
    icon: '🏪',
    title: copy.branches.title,
    content: copy.branches.content,
    selector: `#${ONBOARDING_IDS.operationsBranchesLink}`,
    side: 'left',
  };

  const employeesStep: Tour['steps'][number] = {
    icon: '👥',
    title: copy.employees.title,
    content: copy.employees.content,
    selector: `#${ONBOARDING_IDS.operationsEmployeesLink}`,
    side: 'left',
  };

  const productsStep: Tour['steps'][number] = {
    icon: '📦',
    title: copy.products.title,
    content: copy.products.content,
    selector: `#${ONBOARDING_IDS.operationsProductsTab}`,
    side: 'bottom',
  };

  const ordersStep: Tour['steps'][number] = {
    icon: '🧾',
    title: copy.orders.title,
    content: copy.orders.content,
    selector: `#${ONBOARDING_IDS.operationsOrdersTab}`,
    side: 'bottom',
  };

  const settingsStep: Tour['steps'][number] = {
    icon: '⚙️',
    title: copy.settings.title,
    content: copy.settings.content,
    selector: `#${ONBOARDING_IDS.operationsSettingsTab}`,
    side: 'bottom',
  };

  const desktopSteps: Tour['steps'] = [
    branchesStep,
    employeesStep,
    productsStep,
    ordersStep,
    settingsStep,
  ];

  // Bottom-nav icons: "store-operations" (home) is the 1st of 4, evenly
  // spaced — left-of-center; "store-products" 2nd, still left-of-center;
  // "store-orders" 3rd and "store-settings" 4th/last sit right-of-center.
  // Tapping "store-operations" opens a panel that includes the Sucursales
  // link, so that's the closest mobile equivalent for the branches step.
  const mobileSteps: Tour['steps'] = [
    { ...branchesStep, selector: `#${ONBOARDING_IDS.operationsHomeBottomNav}`, side: 'top-left' },
    { ...productsStep, selector: `#${ONBOARDING_IDS.operationsProductsBottomNav}`, side: 'top-left' },
    { ...ordersStep, selector: `#${ONBOARDING_IDS.operationsOrdersBottomNav}`, side: 'top-right' },
    { ...settingsStep, selector: `#${ONBOARDING_IDS.operationsSettingsBottomNav}`, side: 'top-right' },
  ];

  return [
    { tour: OPERATIONS_TOUR_NAMES.desktop, steps: desktopSteps },
    { tour: OPERATIONS_TOUR_NAMES.mobile, steps: mobileSteps },
  ];
}
