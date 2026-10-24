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
  /** Matches BottomNavItem's generic `bottom-nav-item-${item.id}` pattern
   *  for the "new-sale" primary item (see bottom-nav-item.tsx). */
  newSaleBottomNav: 'bottom-nav-item-new-sale',
  shortcutsToggle: 'onboarding-shortcuts-toggle',

  // Store operations tour — sidebar (StoreSideNav) and topbar (StoreTopNav)
  // targets, both desktop-only (hidden below the lg breakpoint).
  operationsBranchesLink: 'onboarding-operations-branches-link',
  operationsEmployeesLink: 'onboarding-operations-employees-link',
  operationsProductsTab: 'onboarding-operations-products-tab',
  operationsOrdersTab: 'onboarding-operations-orders-tab',
  operationsSettingsTab: 'onboarding-operations-settings-tab',
  /** Floating bottom-nav icons for the operations section (mobile). Same
   *  `bottom-nav-item-${item.id}` generic pattern as newSaleBottomNav, ids
   *  from buildStoreNavConfig (bottom-nav-store.constants.tsx). No mobile
   *  equivalent exists for "Empleados" — it isn't reachable from the
   *  floating toolbar at all, so that step is desktop-only. */
  operationsHomeBottomNav: 'bottom-nav-item-store-operations',
  operationsProductsBottomNav: 'bottom-nav-item-store-products',
  operationsOrdersBottomNav: 'bottom-nav-item-store-orders',
  operationsSettingsBottomNav: 'bottom-nav-item-store-settings',
} as const;
