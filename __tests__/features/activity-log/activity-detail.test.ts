/**
 * Activity detail helpers tests
 *
 * Verify that new entries read their translatable detail from metadata, that known
 * legacy English sentences are mapped to a key, and that unknown text is left alone.
 */

import { describe, expect, it } from 'bun:test';

import { getActivityDetail, getStoredEntityName } from '@/features/activity-log/utils/activity-detail';

describe('getActivityDetail', () => {
  it('prefers the detail stored in metadata', () => {
    const metadata = { detail: { key: 'orderCancelled', params: { reason: 'CUSTOMER' } } };
    expect(getActivityDetail('Order cancelled – reason: CUSTOMER', metadata)).toEqual({
      key: 'orderCancelled',
      params: { reason: 'CUSTOMER' },
    });
  });

  it('maps a known legacy sentence to its key', () => {
    expect(getActivityDetail('Order created via POS', null)).toEqual({ key: 'orderCreatedViaPos' });
  });

  it('returns null for text with data glued in, so the raw text is shown', () => {
    expect(getActivityDetail('Order refunded – amount: 500.00 ARS', null)).toBeNull();
  });

  it('returns null when there is no detail at all', () => {
    expect(getActivityDetail(null, {})).toBeNull();
  });
});

describe('getStoredEntityName', () => {
  it('reads metadata.entityLabel', () => {
    expect(getStoredEntityName({ entityLabel: '#0023' })).toBe('#0023');
  });

  it('returns null for missing or malformed metadata', () => {
    expect(getStoredEntityName(null)).toBeNull();
    expect(getStoredEntityName({ entityLabel: 5 })).toBeNull();
  });
});
