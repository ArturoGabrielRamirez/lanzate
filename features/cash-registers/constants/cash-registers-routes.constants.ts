/**
 * Route pattern of the cash-registers screen (`operations/cash-registers`), for
 * `revalidatePath`. It is the route FILE structure, with its `[param]`
 * segments untouched, and it always goes with the `'page'` type: mixing the
 * pattern with literal values matches no route and fails silently
 * (agent-os/refactor-log.md §7).
 */
export const CASH_REGISTERS_SCREEN_ROUTE_PATTERN = '/[locale]/(private)/stores/[subdomain]/operations/cash-registers';
