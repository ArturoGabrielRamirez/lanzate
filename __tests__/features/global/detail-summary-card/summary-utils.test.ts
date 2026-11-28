/**
 * Summary card utilities
 *
 * formatSummaryDate (dd.MM.yy for the strip of the card) and splitCurrencyDecimals
 * (the figure keeps the decimals as a small suffix).
 */

import { describe, expect, it } from 'bun:test';

import { formatSummaryDate } from '@/features/global/utils/format-summary-date';
import { splitCurrencyDecimals } from '@/features/global/utils/split-currency-decimals';

describe('formatSummaryDate', () => {
  it('formats a date as dd.MM.yy', () => {
    expect(formatSummaryDate(new Date('2026-09-12T15:00:00Z'))).toBe('12.09.26');
  });

  it('accepts an ISO string', () => {
    expect(formatSummaryDate('2026-11-26T15:00:00.000Z')).toBe('26.11.26');
  });

  it('uses the Argentina day, whatever the time zone of the machine (a sale at 23:00 is not tomorrow)', () => {
    // 2026-11-26 02:00 UTC is still the 25th at 23:00 in Argentina
    expect(formatSummaryDate('2026-11-26T02:00:00Z')).toBe('25.11.26');
  });

  it('keeps the Argentina day just after UTC midnight and just before it', () => {
    expect(formatSummaryDate('2026-11-26T02:59:00Z')).toBe('25.11.26');
    expect(formatSummaryDate('2026-11-26T03:00:00Z')).toBe('26.11.26');
  });
});

describe('splitCurrencyDecimals', () => {
  it('separates the decimals of an ARS amount', () => {
    expect(splitCurrencyDecimals('$ 4.100,00')).toEqual({ main: '$ 4.100', decimals: ',00' });
  });

  it('returns no decimals when the amount has none', () => {
    expect(splitCurrencyDecimals('$ 4.100')).toEqual({ main: '$ 4.100', decimals: '' });
  });

  it('works with another currency symbol', () => {
    expect(splitCurrencyDecimals('US$ 1.250,50')).toEqual({ main: 'US$ 1.250', decimals: ',50' });
  });
});
