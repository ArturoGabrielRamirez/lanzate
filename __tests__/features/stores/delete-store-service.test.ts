/**
 * Delete Store Service Tests — closing a store
 *
 * Unit tests for deleteStoreService with all external dependencies mocked. The service no longer
 * deletes anything: it soft-closes the store inside a transaction, behind a row lock and a few
 * guards, and then archives its branches, deactivates its employees and cancels its invitations.
 * Store media is left untouched.
 *
 * Tests cover:
 * - The guards: store not found or not owned, already closed, open orders, owner with a pending account deletion
 * - A successful close runs every step inside the same transaction, in order, and nothing before the guards pass
 * - What the caller gets back (subdomain, name and the batch items left unresolved)
 * - MercadoPago is disconnected after the close, and a failure there does not fail the close
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// ── The transaction: every step receives the same `tx` ───────────────────────

const tx = {
  $executeRaw: mock(async () => 0),
  store: { findUnique: mock(async () => ({ deletedAt: null as Date | null })) },
};

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  },
}));

// ── Data and service layer: nothing here should hit a database ───────────────

const calls: string[] = [];
const track = <T>(name: string, value: T) =>
  mock(async (..._args: unknown[]) => {
    calls.push(name);
    return value;
  });

const UNRESOLVED = { pendingHoldBatchIds: ['batch-1'], pendingAdjustmentIds: ['adjustment-1'] };

const mockGetOwnedStore = mock(async (..._args: unknown[]): Promise<unknown> => ({
  id: 'store-id-123',
  name: 'Test Store',
  subdomain: 'test-store',
  ownerId: 'user-id-456',
}));
const mockHasOpenOrders = track('hasOpenOrders', false);
const mockOwnerPendingDeletion = track('ownerPendingDeletion', false);
const mockGetUnresolved = track('getUnresolved', UNRESOLVED);
const mockDeleteStoreData = track('deleteStoreData', undefined);
const mockArchiveBranches = track('archiveBranches', undefined);
const mockDeactivateEmployees = track('deactivateEmployees', undefined);
const mockCancelInvitations = track('cancelInvitations', undefined);
const mockDisconnectMp = mock(async (..._args: unknown[]) => {
  calls.push('disconnectMp');
});

mock.module('@/features/stores/data/get-owned-store-by-id.data', () => ({ getOwnedStoreByIdData: mockGetOwnedStore }));
mock.module('@/features/stores/data/has-open-orders-at-store.data', () => ({ hasOpenOrdersAtStoreData: mockHasOpenOrders }));
mock.module('@/features/stores/data/is-store-owner-pending-deletion.data', () => ({
  isStoreOwnerPendingDeletionData: mockOwnerPendingDeletion,
}));
mock.module('@/features/product-expiry/data/get-unresolved-batch-items-by-store.data', () => ({
  getUnresolvedBatchItemsByStoreData: mockGetUnresolved,
}));
mock.module('@/features/stores/data/delete-store.data', () => ({ deleteStoreData: mockDeleteStoreData }));
mock.module('@/features/stores/data/archive-store-branches.data', () => ({ archiveStoreBranchesData: mockArchiveBranches }));
mock.module('@/features/employees/data/deactivate-store-employees.data', () => ({
  deactivateStoreEmployeesByStoreData: mockDeactivateEmployees,
}));
mock.module('@/features/employees/data/cancel-store-invitations.data', () => ({
  cancelPendingStoreInvitationsByStoreData: mockCancelInvitations,
}));
mock.module('@/features/marketplace/services/disconnect-mercadopago.service', () => ({
  disconnectMercadoPagoService: mockDisconnectMp,
}));

import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { deleteStoreService } from '@/features/stores/services/delete-store.service';

beforeEach(() => {
  calls.length = 0;
  for (const fn of [
    mockHasOpenOrders,
    mockOwnerPendingDeletion,
    mockGetUnresolved,
    mockDeleteStoreData,
    mockArchiveBranches,
    mockDeactivateEmployees,
    mockCancelInvitations,
    mockDisconnectMp,
    tx.$executeRaw,
    tx.store.findUnique,
  ]) {
    fn.mockClear();
  }

  mockGetOwnedStore.mockImplementation(async () => ({
    id: 'store-id-123',
    name: 'Test Store',
    subdomain: 'test-store',
    ownerId: 'user-id-456',
  }));
  mockHasOpenOrders.mockImplementation(async () => {
    calls.push('hasOpenOrders');
    return false;
  });
  mockOwnerPendingDeletion.mockImplementation(async () => {
    calls.push('ownerPendingDeletion');
    return false;
  });
  tx.store.findUnique.mockImplementation(async () => ({ deletedAt: null }));
  mockDisconnectMp.mockImplementation(async () => {
    calls.push('disconnectMp');
  });
});

/** Nothing that changes data may have run. */
function expectNothingClosed() {
  expect(mockDeleteStoreData).not.toHaveBeenCalled();
  expect(mockArchiveBranches).not.toHaveBeenCalled();
  expect(mockDeactivateEmployees).not.toHaveBeenCalled();
  expect(mockCancelInvitations).not.toHaveBeenCalled();
  expect(mockDisconnectMp).not.toHaveBeenCalled();
}

describe('deleteStoreService - guards', () => {
  it('throws when the store is not found or the user does not own it', async () => {
    mockGetOwnedStore.mockImplementation(async () => null);

    await expect(deleteStoreService('store-id-123', 'wrong-user-id')).rejects.toThrow(STORE_ERROR_MESSAGES.NOT_FOUND);

    // Not even the transaction starts
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expectNothingClosed();
  });

  it('throws when the store is already closed', async () => {
    tx.store.findUnique.mockImplementation(async () => ({ deletedAt: new Date() }));

    await expect(deleteStoreService('store-id-123', 'user-id-456')).rejects.toThrow(STORE_ERROR_MESSAGES.ALREADY_CLOSED);

    expectNothingClosed();
  });

  it('throws when the store has open orders', async () => {
    mockHasOpenOrders.mockImplementation(async () => true);

    await expect(deleteStoreService('store-id-123', 'user-id-456')).rejects.toThrow(STORE_ERROR_MESSAGES.HAS_OPEN_ORDERS);

    expectNothingClosed();
  });

  it('throws when the owner has an account deletion pending', async () => {
    mockOwnerPendingDeletion.mockImplementation(async () => true);

    await expect(deleteStoreService('store-id-123', 'user-id-456')).rejects.toThrow(
      STORE_ERROR_MESSAGES.OWNER_PENDING_DELETION,
    );

    expectNothingClosed();
  });
});

describe('deleteStoreService - closing', () => {
  it('locks the store row, checks the guards and then closes everything in the same transaction', async () => {
    await deleteStoreService('store-id-123', 'user-id-456');

    // SET LOCAL lock_timeout (the pooler ignores the connection-level one) and then the row lock
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(calls.slice(0, 7)).toEqual([
      'hasOpenOrders',
      'ownerPendingDeletion',
      'getUnresolved',
      'deleteStoreData',
      'archiveBranches',
      'deactivateEmployees',
      'cancelInvitations',
    ]);

    // Every step runs on the transaction client, so they commit or roll back together
    expect(mockDeleteStoreData).toHaveBeenCalledWith('store-id-123', tx);
    expect(mockArchiveBranches).toHaveBeenCalledWith('store-id-123', tx);
    expect(mockDeactivateEmployees).toHaveBeenCalledWith('store-id-123', tx);
    expect(mockCancelInvitations).toHaveBeenCalledWith('store-id-123', tx);
  });

  it('returns the subdomain, the name and the batch items left unresolved', async () => {
    await expect(deleteStoreService('store-id-123', 'user-id-456')).resolves.toEqual({
      subdomain: 'test-store',
      name: 'Test Store',
      unresolvedBatchItems: UNRESOLVED,
    });
  });

  it('disconnects MercadoPago after the close', async () => {
    await deleteStoreService('store-id-123', 'user-id-456');

    expect(mockDisconnectMp).toHaveBeenCalledWith('store-id-123');
    expect(calls.indexOf('disconnectMp')).toBeGreaterThan(calls.indexOf('cancelInvitations'));
  });

  it('still closes the store when the MercadoPago disconnect fails', async () => {
    mockDisconnectMp.mockImplementation(async () => {
      throw new Error('MercadoPago unavailable');
    });

    await expect(deleteStoreService('store-id-123', 'user-id-456')).resolves.toMatchObject({
      subdomain: 'test-store',
    });

    expect(mockDeleteStoreData).toHaveBeenCalledTimes(1);
  });
});
