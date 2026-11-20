/**
 * Cash Registers Release Flag
 *
 * Released by the stage 20 PR, after the full manual test
 * (agent-os/specs/2026-11-10-cajas/reviews/stage-20-manual-checklist.md): every
 * store sees cash registers and starts in "Sin cajas" until its owner picks
 * another mode (spec §4.18). A constant, not an environment variable: it is
 * reviewed in the PR and reads the same on the server and the client. Setting
 * it back to `false` (and listing a store in the preview list) hides cash
 * registers again for every store outside the list.
 *
 * Read it only through isCashRegistersAvailable
 * (features/cash-registers/utils/is-cash-registers-available.ts).
 */

/** Turned on by the stage 20 PR, after the full manual test. */
export const CASH_REGISTERS_RELEASED = true;

/**
 * Store ids (`stores.id`) that see cash registers while the flag is off: the
 * test stores used to try each stage on the shared database. Emptied by the
 * stage 20 PR; only needed again if the flag goes back to `false`.
 */
export const CASH_REGISTERS_PREVIEW_STORE_IDS: readonly string[] = [];
