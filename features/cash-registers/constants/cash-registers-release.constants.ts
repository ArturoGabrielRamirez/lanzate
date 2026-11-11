/**
 * Cash Registers Release Flag
 *
 * Until the whole cash registers scope is tested, no real store sees or turns
 * on cash registers (agent-os/specs/2026-11-10-cajas/spec.md §4.18). A
 * constant, not an environment variable: it is reviewed in the PR and reads
 * the same on the server and the client.
 *
 * Read it only through isCashRegistersAvailable
 * (features/cash-registers/utils/is-cash-registers-available.ts).
 */

/** Turned on by the stage 20 PR, after the full manual test. */
export const CASH_REGISTERS_RELEASED = false;

/**
 * Store ids (`stores.id`) that see cash registers while the flag is off: the
 * test stores used to try each stage on the shared database. Emptied by the
 * stage 20 PR.
 */
export const CASH_REGISTERS_PREVIEW_STORE_IDS: readonly string[] = [
  'cmva86xjc001hbsj6uowcj0t2', // lo-de-mauri (Horacio's test store)
];
