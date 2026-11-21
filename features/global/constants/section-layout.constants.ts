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
 * 1px left border (its right border is dropped, see StoreSideNav). The icons and
 * the toggle stay exactly where they were while the column shrinks around them.
 */
export const SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME = 'lg:[--section-sidebar-w:calc(3.75rem_+_1px)]'
