/**
 * autoBatchCodeFromDate
 *
 * The automatic code of a lot: LOT-YYYY-MM-DD from its expiry date, empty while there is no date.
 * "Cargar como lote" (declare-untracked-stock-dialog) uses this same function and used to build
 * `LOT-${date}` inline, so the code it generates has to stay identical.
 */

import { describe, expect, it } from 'bun:test';

import { autoBatchCodeFromDate } from '@/features/product-expiry/utils/auto-batch-code';

describe('autoBatchCodeFromDate', () => {
  it('prefixes the date with LOT-', () => {
    expect(autoBatchCodeFromDate('2026-12-31')).toBe('LOT-2026-12-31');
    expect(autoBatchCodeFromDate('2027-01-05')).toBe('LOT-2027-01-05');
  });

  it('is empty while there is no date', () => {
    expect(autoBatchCodeFromDate('')).toBe('');
  });

  it('is identical to the original inline code of "Cargar como lote" for every date', () => {
    // Original in declare-untracked-stock-dialog.tsx: dateStr ? `LOT-${dateStr}` : ''
    const original = (dateStr: string) => (dateStr ? `LOT-${dateStr}` : '');
    for (const date of ['', '2026-12-31', '2028-02-29', '2099-01-01', '0001-01-01']) {
      expect(autoBatchCodeFromDate(date)).toBe(original(date));
    }
  });

  it('does not validate: an odd value is just prefixed (the date field and validateInitialLots do that)', () => {
    expect(autoBatchCodeFromDate('2026-02-30')).toBe('LOT-2026-02-30');
    expect(autoBatchCodeFromDate('not-a-date')).toBe('LOT-not-a-date');
  });
});
