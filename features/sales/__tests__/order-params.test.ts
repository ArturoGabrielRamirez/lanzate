/**
 * Unit tests for parseOrderQueryParams (Task Group 2.1)
 *
 * Asserts that paymentStatus, dateFrom, and dateTo are correctly
 * extracted and returned (or return undefined when absent).
 */
import { describe, expect, it } from 'vitest';

import { parseOrderQueryParams } from '@/features/sales/utils/order-params';

describe('parseOrderQueryParams — new filter params', () => {
  it('correctly extracts paymentStatus from searchParams', () => {
    const result = parseOrderQueryParams({ paymentStatus: 'PAID' });
    expect(result.paymentStatus).toBe('PAID');
  });

  it('correctly extracts dateFrom and dateTo from searchParams', () => {
    const result = parseOrderQueryParams({
      dateFrom: '2024-01-01',
      dateTo: '2024-12-31',
    });
    expect(result.dateFrom).toBe('2024-01-01');
    expect(result.dateTo).toBe('2024-12-31');
  });

  it('returns undefined for paymentStatus, dateFrom and dateTo when absent', () => {
    const result = parseOrderQueryParams({});
    expect(result.paymentStatus).toBeUndefined();
    expect(result.dateFrom).toBeUndefined();
    expect(result.dateTo).toBeUndefined();
  });
});
