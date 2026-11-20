/**
 * Cash registers release flag, as the unit tests see it (spec §4.18).
 *
 * `__tests__/setup.ts` (the bunfig preload) mocks
 * `cash-registers-release.constants` with these values, so no test depends on
 * the real flag: before the stage 20 PR (flag off, one preview store) and
 * after it (flag on, empty list) every test reads the same thing. A test that
 * needs the flag on mocks the constants itself, like `is-cash-registers-available.test.ts`.
 */

/** The one store that sees cash registers in the tests ("inside the release flag"). */
export const PREVIEW_STORE_ID_FOR_TESTS = 'test-preview-store-id';

export const RELEASE_FLAG_FOR_TESTS = {
  CASH_REGISTERS_RELEASED: false,
  CASH_REGISTERS_PREVIEW_STORE_IDS: [PREVIEW_STORE_ID_FOR_TESTS] as readonly string[],
};
