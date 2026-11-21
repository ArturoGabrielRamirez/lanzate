/**
 * Store admin sidebar (StoreSideNav) collapse state.
 *
 * The state lives in a cookie (not localStorage) so the store layout can read
 * it on the server and render the right column width on the first paint —
 * no flash of the expanded sidebar and no hydration mismatch.
 * One cookie for every store: the preference belongs to the person, not the store.
 */
export const STORE_SIDEBAR_COOKIE_NAME = 'store_sidebar_collapsed'

/** One year, in seconds. */
export const STORE_SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/**
 * Toggle hotkey. `mod` = Ctrl on Windows/Linux, ⌘ on macOS. A plain-letter
 * shortcut (like B = add branch) doesn't fire on Ctrl+B: react-hotkeys-hook
 * requires the modifiers to match.
 * Also listed in KEYBOARD_SHORTCUTS (help modal) and STORE_SIDEBAR_HINT (status bar).
 */
export const STORE_SIDEBAR_HOTKEY = 'mod+b'

/** How the hotkey is shown in the toggle's tooltip and inline hint badge. */
export const STORE_SIDEBAR_HOTKEY_LABEL = 'Ctrl+B'

/** `id` of the sidebar `<aside>`, referenced by the toggle's `aria-controls`. */
export const STORE_SIDEBAR_ID = 'store-side-nav'

/**
 * The grid and the expanded / collapsed column widths are shared with the
 * profile layout: see `@/features/global/constants/section-layout.constants`.
 */

/**
 * Sidebar toggle in the sheet's tag/rev bar: as wide as the rows' icon box
 * (w-7) so it lines up with the icons on the rail, and only h-4 so it fits the
 * bar's text line without making the bar taller than the content sheet's.
 * No background in any state: the ghost variant paints `bg-muted` on hover and
 * while `aria-expanded` is true (always, with the sidebar open), which drew a
 * box inside the thin tag/rev bar. Only the icon color reacts.
 */
export const STORE_SIDEBAR_TOGGLE_CLASSNAME =
  'h-4 w-7 text-muted-foreground hover:bg-transparent dark:hover:bg-transparent aria-expanded:bg-transparent hover:text-foreground'

/**
 * Nav rows keep at least this width while the column shrinks, so their labels
 * slide under the aside's clipped edge (and fade) instead of re-truncating
 * every frame of the animation.
 */
export const STORE_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME = 'min-w-56'

/**
 * Label + suffix fade of a nav row (Item's direct `item-content` / `item-suffix`
 * slots). Shorter than the column transition so the text is gone before the
 * column edge reaches it.
 */
export const STORE_SIDEBAR_ROW_FADE_CLASSNAME =
  '[&>[data-slot=item-content]]:transition-opacity [&>[data-slot=item-suffix]]:transition-opacity [&>[data-slot=item-content]]:duration-150 [&>[data-slot=item-suffix]]:duration-150 motion-reduce:[&>[data-slot=item-content]]:transition-none motion-reduce:[&>[data-slot=item-suffix]]:transition-none'

export const STORE_SIDEBAR_ROW_COLLAPSED_CLASSNAME =
  '[&>[data-slot=item-content]]:opacity-0 [&>[data-slot=item-suffix]]:opacity-0'

/** On expand, wait for the column to open a bit before the text fades back in. */
export const STORE_SIDEBAR_ROW_EXPANDED_CLASSNAME =
  '[&>[data-slot=item-content]]:delay-75 [&>[data-slot=item-suffix]]:delay-75'
