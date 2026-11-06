/**
 * The bar draws its top and bottom rules as inset shadows instead of borders, so the
 * rules live inside the bar's own box. Tabs fill the full height and their 1px box
 * lands on those same rows, so the active tab's orange edges replace the gray rules
 * instead of stacking next to them. The top rule stands in for the store banner's
 * bottom border, which is turned off at `lg` (see `store-header-visual.tsx`).
 */
export const TOP_NAV_BAR_CLASS =
  "hidden lg:block bg-card/95 backdrop-blur-sm shadow-[inset_0_1px_0_var(--color-border),inset_0_-1px_0_var(--color-border)]";
/** Same idea for the frame's vertical rules, so the first and last tab can sit on them too. */
export const TOP_NAV_INNER_CLASS =
  "relative flex items-center shadow-[inset_1px_0_0_var(--color-border),inset_-1px_0_0_var(--color-border)]";

/**
 * The sheets below (StoreSideNav and StorePageBlueprintFrame) tuck their top border
 * under this bar's bottom rule, which hides the top arm of their corner marks
 * (BlueprintFrame: 12px, primary/60). The bar redraws those arms on its rule:
 * the outer corners at the container edges, and the seam where the sidebar's
 * top-right mark (11px left of the seam) meets the content's top-left one
 * (12px from the seam on), following `--store-sidebar-w` with the grid's transition.
 */
export const TOP_NAV_CORNER_MARK_CLASS = "pointer-events-none absolute bottom-0 h-px bg-primary/60";
export const TOP_NAV_CORNER_MARK_START_CLASS = "left-0 w-3";
export const TOP_NAV_CORNER_MARK_END_CLASS = "right-0 w-3";
export const TOP_NAV_CORNER_MARK_SEAM_CLASS =
  "left-[calc(var(--store-sidebar-w)_-_11px)] w-[23px] transition-[left] duration-200 ease-out motion-reduce:transition-none";
export const TAB_CLASS = "shrink-0 whitespace-nowrap border px-3 py-3 text-sm font-medium transition-colors";
export const TAB_ACTIVE_CLASS = "border-primary text-primary";
export const TAB_INACTIVE_CLASS = "border-transparent text-muted-foreground hover:text-foreground";
