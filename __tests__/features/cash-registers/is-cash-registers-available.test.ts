/**
 * isCashRegistersAvailable — release flag (spec §4.18)
 *
 * Pure: every store sees cash registers once CASH_REGISTERS_RELEASED is
 * true; before that, only the stores listed in CASH_REGISTERS_PREVIEW_STORE_IDS.
 */

import { describe, it, expect, mock } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';

describe('isCashRegistersAvailable — flag off (current state)', () => {
  it('is false for a store outside the preview list', () => {
    expect(isCashRegistersAvailable('some-real-store-id')).toBe(false);
  });

  it('is true for a store in the preview list', () => {
    // From features/cash-registers/constants/cash-registers-release.constants.ts
    expect(isCashRegistersAvailable(PREVIEW_STORE_ID_FOR_TESTS)).toBe(true);
  });
});

describe('isCashRegistersAvailable — flag on', () => {
  it('is true for every store once CASH_REGISTERS_RELEASED is true, preview list empty', async () => {
    mock.module('@/features/cash-registers/constants/cash-registers-release.constants', () => ({
      CASH_REGISTERS_RELEASED: true,
      CASH_REGISTERS_PREVIEW_STORE_IDS: [],
    }));

    const { isCashRegistersAvailable: isAvailableWithFlagOn } = await import(
      '@/features/cash-registers/utils/is-cash-registers-available'
    );

    expect(isAvailableWithFlagOn('any-store-id-at-all')).toBe(true);
  });
});
