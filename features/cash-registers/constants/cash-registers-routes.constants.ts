/**
 * Route pattern of the cash-registers screen (`operations/cash-registers`), for
 * `revalidatePath`. It is the route FILE structure, with its `[param]`
 * segments untouched, and it always goes with the `'page'` type: mixing the
 * pattern with literal values matches no route and fails silently
 * (agent-os/refactor-log.md §7).
 */
export const CASH_REGISTERS_SCREEN_ROUTE_PATTERN = '/[locale]/(private)/stores/[subdomain]/operations/cash-registers';

/**
 * Route pattern of a shift's detail (`operations/cash-registers/shifts/[shiftId]`,
 * stage 13), for `revalidatePath`. Its own pattern because the screen's one
 * with the `'page'` type doesn't reach child routes. Same rules: the file
 * structure with its `[param]` segments, always with `'page'`.
 */
export const CASH_SHIFT_DETAIL_ROUTE_PATTERN = '/[locale]/(private)/stores/[subdomain]/operations/cash-registers/shifts/[shiftId]';
