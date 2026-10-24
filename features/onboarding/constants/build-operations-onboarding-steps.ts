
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
  // The sidebar sits flush against the left edge of the viewport — centering
  // a card on it would push most of the card off the left edge, so point
  // the card to its right instead, into the main content area.
  const branchesStep: Tour['steps'][number] = {
    icon: '🏪',
    title: copy.branches.title,
    content: copy.branches.content,
    selector: `#${ONBOARDING_IDS.operationsBranchesLink}`,
    side: 'right',
  };

  const employeesStep: Tour['steps'][number] = {
    icon: '👥',
    title: copy.employees.title,
    content: copy.employees.content,
    selector: `#${ONBOARDING_IDS.operationsEmployeesLink}`,
    side: 'right',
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

  // Bottom-nav icons, measured on a 468px-wide viewport (4 evenly-spaced
  // icons): "store-operations" center ≈84 (left-of-center) — top-left;
  // "store-products" ≈159 (left-of-center) — top-left; "store-orders" ≈234
  // (dead center) — plain 'top' centers cleanly; "store-settings" ≈309
  // (right-of-center) — top-right. Tapping "store-operations" opens a panel
  // that includes the Sucursales link, so that's the closest mobile
  // equivalent for the branches step.
  const mobileSteps: Tour['steps'] = [
    { ...branchesStep, selector: `#${ONBOARDING_IDS.operationsHomeBottomNav}`, side: 'top-left' },
    { ...productsStep, selector: `#${ONBOARDING_IDS.operationsProductsBottomNav}`, side: 'top-left' },
    { ...ordersStep, selector: `#${ONBOARDING_IDS.operationsOrdersBottomNav}`, side: 'top' },
    { ...settingsStep, selector: `#${ONBOARDING_IDS.operationsSettingsBottomNav}`, side: 'top-right' },
  ];

  return [
    { tour: OPERATIONS_TOUR_NAMES.desktop, steps: desktopSteps },
    { tour: OPERATIONS_TOUR_NAMES.mobile, steps: mobileSteps },
  ];
}
