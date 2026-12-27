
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
 * variant points at the floating toolbar icons instead (same sections,
 * different chrome). Each toolbar icon opens a panel with the section's links,
 * so the mobile copy lists them: "Mi tienda" holds Sucursales and Empleados
 * (hence its own `home` step, no separate ones) and "Configuración" holds
 * Historial. The toolbar order is Mi tienda · Productos · Órdenes · Venta ·
 * Analíticas · Configuración.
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

  const historyStep: Tour['steps'][number] = {
    icon: '🕘',
    title: copy.history.title,
    content: copy.history.content,
    selector: `#${ONBOARDING_IDS.operationsHistoryTab}`,
    side: 'bottom',
  };

  const analyticsStep: Tour['steps'][number] = {
    icon: '📊',
    title: copy.analytics.title,
    content: copy.analytics.content,
    selector: `#${ONBOARDING_IDS.operationsAnalyticsTab}`,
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
    historyStep,
    analyticsStep,
    settingsStep,
  ];

  // Always side 'top': the toolbar sits at the bottom edge, and the tour card
  // (onboarding-tour-card.tsx) slides sideways on its own so it never leaves
  // the screen, whichever icon it points at.
  const mobileSteps: Tour['steps'] = [
    {
      icon: '🏪',
      title: copy.home.title,
      content: copy.home.content,
      selector: `#${ONBOARDING_IDS.operationsHomeBottomNav}`,
      side: 'top',
    },
    { ...productsStep, selector: `#${ONBOARDING_IDS.operationsProductsBottomNav}`, side: 'top' },
    { ...ordersStep, selector: `#${ONBOARDING_IDS.operationsOrdersBottomNav}`, side: 'top' },
    {
      icon: '🛒',
      title: copy.newSale.title,
      content: copy.newSale.content,
      selector: `#${ONBOARDING_IDS.newSaleBottomNav}`,
      side: 'top',
    },
    { ...analyticsStep, selector: `#${ONBOARDING_IDS.operationsAnalyticsBottomNav}`, side: 'top' },
    {
      ...settingsStep,
      title: copy.settingsMobile.title,
      content: copy.settingsMobile.content,
      selector: `#${ONBOARDING_IDS.operationsSettingsBottomNav}`,
      side: 'top',
    },
  ];

  return [
    { tour: OPERATIONS_TOUR_NAMES.desktop, steps: desktopSteps },
    { tour: OPERATIONS_TOUR_NAMES.mobile, steps: mobileSteps },
  ];
}
