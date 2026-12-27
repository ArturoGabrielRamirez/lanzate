/** Option or panel item for the page the person is on. */
export const FLOATING_NAV_ACTIVE_CLASS = "bg-primary/10 text-primary-text";

/** CSS variable on <html> with the bottom room page content keeps for the full-width bar. */
export const FLOATING_NAV_SPACE_VAR = "--floating-nav-space";

/** Room the bar takes when shown (its height plus the iOS safe area). */
export const FLOATING_NAV_SPACE = "calc(5rem + env(safe-area-inset-bottom))";

/** Bottom room when the bar is away: the same 1rem as the content's side padding (px-4). */
export const FLOATING_NAV_SPACE_HIDDEN = "1rem";

/**
 * The bottom space only shrinks while at least this many px of page remain below the viewport
 * (more than the ~64px it gives up, plus the iOS safe area), so no visible content is dragged.
 */
export const FLOATING_NAV_COLLAPSE_MIN_DISTANCE = 120;

/** A bit more than the 300ms padding transition in SectionPageFrame. */
export const FLOATING_NAV_SPACE_SETTLE_MS = 400;

/** The POS shortcut: always filled with the primary color, wherever the person is. */
export const FLOATING_NAV_HIGHLIGHT_CLASS = "bg-primary text-primary-foreground hover:bg-primary/90";

/**
 * DOM id of a toolbar option. Same `bottom-nav-item-${id}` pattern as the bar it
 * replaced, so the onboarding tour's selectors (ONBOARDING_IDS) keep matching.
 */
export function floatingNavDomId(optionId: string): string {
  return `bottom-nav-item-${optionId}`;
}
