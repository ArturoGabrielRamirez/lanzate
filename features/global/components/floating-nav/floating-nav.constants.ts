/** Option or panel item for the page the person is on. */
export const FLOATING_NAV_ACTIVE_CLASS = "bg-primary/10 text-primary-text";

/** The POS shortcut: always filled with the primary color, wherever the person is. */
export const FLOATING_NAV_HIGHLIGHT_CLASS = "bg-primary text-primary-foreground hover:bg-primary/90";

/**
 * DOM id of a toolbar option. Same `bottom-nav-item-${id}` pattern as the bar it
 * replaced, so the onboarding tour's selectors (ONBOARDING_IDS) keep matching.
 */
export function floatingNavDomId(optionId: string): string {
  return `bottom-nav-item-${optionId}`;
}
