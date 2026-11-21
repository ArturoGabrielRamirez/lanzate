/**
 * SectionTopNav (horizontal tabs under the store and profile headers).
 *
 * The bar draws its top and bottom rules as inset shadows instead of borders, so the
 * rules live inside the bar's own box. Tabs fill the full height and their 1px box
 * lands on those same rows, so the active tab's orange edges replace the gray rules
 * instead of stacking next to them. The top rule stands in for the header banner's
 * bottom border, which is turned off at `lg` (see `store-header-visual.tsx` and
 * `profile-header-visual.tsx`).
 */
export const SECTION_TOP_NAV_BAR_CLASS =
  "hidden lg:block bg-card/95 backdrop-blur-sm shadow-[inset_0_1px_0_var(--color-border),inset_0_-1px_0_var(--color-border)]";
/** Same idea for the frame's vertical rules, so the first and last tab can sit on them too. */
export const SECTION_TOP_NAV_INNER_CLASS =
  "relative flex items-center shadow-[inset_1px_0_0_var(--color-border),inset_-1px_0_0_var(--color-border)]";

/**
 * The sheets below (side nav and page BlueprintFrame) tuck their top border
 * under this bar's bottom rule, which hides the top arm of their corner marks
 * (BlueprintFrame: 12px, primary/60). The bar redraws those arms on its rule:
 * the outer corners at the container edges, and the seam where the sidebar's
 * top-right mark (11px left of the seam) meets the content's top-left one
 * (12px from the seam on), following `--section-sidebar-w` with the grid's transition.
 */
export const SECTION_TOP_NAV_CORNER_MARK_CLASS = "pointer-events-none absolute bottom-0 h-px bg-primary/60";
export const SECTION_TOP_NAV_CORNER_MARK_START_CLASS = "left-0 w-3";
export const SECTION_TOP_NAV_CORNER_MARK_END_CLASS = "right-0 w-3";
/** Both arms of the seam: the sidebar sheet's top-right mark and the content sheet's top-left one. */
export const SECTION_TOP_NAV_CORNER_MARK_SEAM_CLASS =
  "left-[calc(var(--section-sidebar-w)_-_11px)] w-[23px] transition-[left] duration-200 ease-out motion-reduce:transition-none";
/** Only the content sheet's arm of the seam, for a sidebar that isn't a sheet (no corner marks of its own). */
export const SECTION_TOP_NAV_CORNER_MARK_SEAM_CONTENT_CLASS =
  "left-[var(--section-sidebar-w)] w-3 transition-[left] duration-200 ease-out motion-reduce:transition-none";
export const SECTION_TOP_NAV_TAB_CLASS = "shrink-0 whitespace-nowrap border px-3 py-3 text-sm font-medium transition-colors";
export const SECTION_TOP_NAV_TAB_ACTIVE_CLASS = "border-primary text-primary";
export const SECTION_TOP_NAV_TAB_INACTIVE_CLASS = "border-transparent text-muted-foreground hover:text-foreground";
