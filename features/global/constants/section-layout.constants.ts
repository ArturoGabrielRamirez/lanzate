/**
 * Grid of the section layouts (store admin and profile): sidebar column + content column.
 *
 * The sidebar column is a plain length held in `--section-sidebar-w`, never `fr`:
 * the browser can only interpolate `grid-template-columns` track by track
 * between lengths, so `fr` ↔ `rem` would jump instead of animating.
 * SectionTopNav reads the same variable to place the seam corner mark.
 */
export const SECTION_SIDEBAR_GRID_CLASSNAME =
  'min-h-0 grid grow grid-cols-1 lg:grid-cols-[var(--section-sidebar-w)_minmax(0,1fr)] lg:transition-[grid-template-columns] lg:duration-200 lg:ease-out motion-reduce:transition-none'

/**
 * The expanded widths mirror the old `3fr_8fr` / `2fr_8fr` / `250px_1fr` columns
 * at each breakpoint's container width.
 */
export const SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME =
  'lg:[--section-sidebar-w:17.5rem] xl:[--section-sidebar-w:16rem] 2xl:[--section-sidebar-w:250px]'

/**
 * Icon rail: the BlueprintFrame's own gutter (px-4 on both sides, same in its
 * tag/rev bar and in the rows) + the `size="sm"` icon box (size-7) + the sheet's
 * 1px left border (its right border is dropped, see SectionSideNav). The icons and
 * the toggle stay exactly where they were while the column shrinks around them.
 */
export const SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME = 'lg:[--section-sidebar-w:calc(3.75rem_+_1px)]'

/**
 * Sidebar collapse state (store admin and profile).
 *
 * The state lives in a cookie (not localStorage) so each layout can read it on
 * the server and render the right column width on the first paint — no flash
 * of the expanded sidebar and no hydration mismatch.
 * One cookie for every section: the preference belongs to the person, not to a
 * store or to the profile. The name predates the profile sidebar; it is kept so
 * nobody loses the preference they already saved.
 */
export const SECTION_SIDEBAR_COOKIE_NAME = 'store_sidebar_collapsed'

/** One year, in seconds. */
export const SECTION_SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/**
 * Toggle hotkey. `mod` = Ctrl on Windows/Linux, ⌘ on macOS. A plain-letter
 * shortcut (like B = add branch) doesn't fire on Ctrl+B: react-hotkeys-hook
 * requires the modifiers to match.
 * Also listed in KEYBOARD_SHORTCUTS (help modal) and SECTION_SIDEBAR_HINT (status bar).
 */
export const SECTION_SIDEBAR_HOTKEY = 'mod+b'

/** How the hotkey is shown in the toggle's tooltip and inline hint badge. */
export const SECTION_SIDEBAR_HOTKEY_LABEL = 'Ctrl+B'

/** `id` of the sidebar `<aside>`, referenced by the toggle's `aria-controls`. */
export const SECTION_SIDEBAR_ID = 'section-side-nav'

/**
 * Sidebar toggle in the sheet's tag/rev bar: as wide as the rows' icon box
 * (w-7) so it lines up with the icons on the rail, and only h-4 so it fits the
 * bar's text line without making the bar taller than the content sheet's.
 * No background in any state: the ghost variant paints `bg-muted` on hover and
 * while `aria-expanded` is true (always, with the sidebar open), which drew a
 * box inside the thin tag/rev bar. Only the icon color reacts.
 * `text-muted-foreground!` (important): Button's ghost variant adds `text-foreground`
 * after the className, which would otherwise make the icon lighter than the rows' text.
 */
export const SECTION_SIDEBAR_TOGGLE_CLASSNAME =
  'h-4 w-7 text-muted-foreground! hover:bg-transparent dark:hover:bg-transparent aria-expanded:bg-transparent hover:text-foreground'

/**
 * Nav rows keep at least this width while the column shrinks, so their labels
 * slide under the aside's clipped edge (and fade) instead of re-truncating
 * every frame of the animation.
 */
export const SECTION_SIDEBAR_ROW_MIN_WIDTH_CLASSNAME = 'min-w-56'

/**
 * Label + suffix fade of a nav row (Item's direct `item-content` / `item-suffix`
 * slots). Shorter than the column transition so the text is gone before the
 * column edge reaches it.
 */
export const SECTION_SIDEBAR_ROW_FADE_CLASSNAME =
  '[&>[data-slot=item-content]]:transition-opacity [&>[data-slot=item-suffix]]:transition-opacity [&>[data-slot=item-content]]:duration-150 [&>[data-slot=item-suffix]]:duration-150 motion-reduce:[&>[data-slot=item-content]]:transition-none motion-reduce:[&>[data-slot=item-suffix]]:transition-none'

export const SECTION_SIDEBAR_ROW_COLLAPSED_CLASSNAME =
  '[&>[data-slot=item-content]]:opacity-0 [&>[data-slot=item-suffix]]:opacity-0'

/** On expand, wait for the column to open a bit before the text fades back in. */
export const SECTION_SIDEBAR_ROW_EXPANDED_CLASSNAME =
  '[&>[data-slot=item-content]]:delay-75 [&>[data-slot=item-suffix]]:delay-75'
