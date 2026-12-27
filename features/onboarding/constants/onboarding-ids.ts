/**
 * DOM `id`s targeted by the onboarding tour steps. Shared between the step
 * config and the components that render the actual anchor elements so the
 * selector strings can't drift out of sync.
 */
export const ONBOARDING_IDS = {
  /** Brand logo in the private header — present on every private route, so
   *  the tour can always anchor its first step regardless of where it starts
   *  (auto-start on /dashboard, or a manual replay from any other page). */
  introAnchor: 'onboarding-intro-anchor',
  firstStoreButton: 'onboarding-first-store-button',
  naviCardDesktop: 'onboarding-navi-card-desktop',
  naviBottomNav: 'onboarding-navi-bottom-nav',
  newSaleDesktopLink: 'onboarding-new-sale-desktop-link',
  /** Matches the floating nav's generic `bottom-nav-item-${id}` pattern
   *  for the "new-sale" item (see floating-nav.constants.ts). */
  newSaleBottomNav: 'bottom-nav-item-new-sale',
  shortcutsToggle: 'onboarding-shortcuts-toggle',

  // Store operations tour — sidebar (StoreSideNav) and topbar (StoreTopNav)
  // targets, both desktop-only (hidden below the lg breakpoint).
  operationsBranchesLink: 'onboarding-operations-branches-link',
  operationsEmployeesLink: 'onboarding-operations-employees-link',
  operationsProductsTab: 'onboarding-operations-products-tab',
  operationsOrdersTab: 'onboarding-operations-orders-tab',
  operationsSettingsTab: 'onboarding-operations-settings-tab',
  operationsHistoryTab: 'onboarding-operations-history-tab',
  operationsAnalyticsTab: 'onboarding-operations-analytics-tab',
  /** Floating bottom-nav icons for the operations section (mobile). Same
   *  `bottom-nav-item-${item.id}` generic pattern as newSaleBottomNav, ids
   *  from the store's floating toolbar config. "Sucursales" and "Empleados"
   *  live inside the "Mi tienda" panel, so the mobile tour covers them in that
   *  one step; "Historial" lives inside the "Configuración" panel. */
  operationsHomeBottomNav: 'bottom-nav-item-store-operations',
  operationsProductsBottomNav: 'bottom-nav-item-store-products',
  operationsOrdersBottomNav: 'bottom-nav-item-store-orders',
  operationsSettingsBottomNav: 'bottom-nav-item-store-settings',
  operationsAnalyticsBottomNav: 'bottom-nav-item-store-analytics',
} as const;
