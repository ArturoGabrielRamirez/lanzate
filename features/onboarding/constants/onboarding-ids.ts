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
} as const;
