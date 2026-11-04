/**
 * getBatchReportState and getExpiryPermissions Tests
 *
 * Where a batch stands in the report flow (what the rows, the chip and the hint read), and what a
 * user can do with the batches: reporting and approving are separate permissions, and the owner
 * (who has no permission row) can both.
 */

import { describe, it, expect } from 'bun:test';

import { getBatchReportState } from '@/features/product-expiry/utils/get-batch-report-state';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';

const batch = (overrides: Record<string, unknown> = {}) =>
  ({ quantity: 10, holdStatus: null, expiryStatus: 'OK', adjustments: [], ...overrides }) as never;

describe('getBatchReportState', () => {
  it('asks for attention on an active batch that expired or is about to, with no report', () => {
    expect(getBatchReportState(batch({ expiryStatus: 'EXPIRED' })).needsAttention).toBe(true);
    expect(getBatchReportState(batch({ expiryStatus: 'NEAR_EXPIRY' })).needsAttention).toBe(true);
    expect(getBatchReportState(batch({ expiryStatus: 'OK' })).needsAttention).toBe(false);
  });

  it('does not ask for attention when the batch has no units, is waiting for a credit or already has a pending report', () => {
    expect(getBatchReportState(batch({ expiryStatus: 'EXPIRED', quantity: 0 })).needsAttention).toBe(false);
    expect(getBatchReportState(batch({ expiryStatus: 'EXPIRED', holdStatus: 'PENDING_CREDIT' })).needsAttention).toBe(false);
    expect(
      getBatchReportState(batch({ expiryStatus: 'EXPIRED', adjustments: [{ id: 'a1', status: 'PENDING' }] })).needsAttention,
    ).toBe(false);
  });

  it('tells a pending report from an approved one, by the latest', () => {
    const pending = getBatchReportState(batch({ adjustments: [{ id: 'a2', status: 'PENDING' }, { id: 'a1', status: 'APPROVED' }] }));
    expect(pending.pending?.id).toBe('a2');
    expect(pending.approved).toBeNull();

    const approved = getBatchReportState(batch({ adjustments: [{ id: 'a1', status: 'APPROVED' }] }));
    expect(approved.approved?.id).toBe('a1');
    expect(approved.pending).toBeNull();
  });

  it('reads a batch without units as closed and one waiting for a credit as on hold', () => {
    expect(getBatchReportState(batch({ quantity: 0 })).isClosed).toBe(true);
    expect(getBatchReportState(batch({ holdStatus: 'PENDING_CREDIT' })).isOnHold).toBe(true);
  });
});

describe('getExpiryPermissions', () => {
  it('lets the owner report and approve', () => {
    expect(getExpiryPermissions({ isOwner: true, permissions: null })).toEqual({ canReport: true, canApprove: true });
  });

  it('keeps reporting and approving apart for an employee', () => {
    expect(
      getExpiryPermissions({ isOwner: false, permissions: { can_manage_stock: true, can_approve_batch_adjustments: false } }),
    ).toEqual({ canReport: true, canApprove: false });
    expect(
      getExpiryPermissions({ isOwner: false, permissions: { can_manage_stock: false, can_approve_batch_adjustments: true } }),
    ).toEqual({ canReport: false, canApprove: true });
  });

  it('gives nothing without access', () => {
    expect(getExpiryPermissions(null)).toEqual({ canReport: false, canApprove: false });
    expect(getExpiryPermissions({ isOwner: false, permissions: null })).toEqual({ canReport: false, canApprove: false });
  });
});
