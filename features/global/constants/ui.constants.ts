/**
 * Spring animation for the bottom nav bar show/hide transition.
 * Distinct from BOTTOM_NAV_SPRING (used for scroll threshold behavior).
 */
export const BOTTOM_NAV_BAR_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 30,
  mass: 0.8,
};

/**
 * Spring animation for the private header show/hide transition.
 */
export const PRIVATE_HEADER_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 30,
  mass: 0.8,
};
