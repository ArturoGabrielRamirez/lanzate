/**
 * activateExpiryWithLotsAction Tests
 *
 * Everything that touches the session, the stores' access check, the data layer, the activity log and the
 * cache is mocked: nothing here reaches the database. It covers the permission matrix (both
 * `can_update_products` and `can_manage_stock` are needed, the owner passes), the pending-deletion gate,
 * the validation (stripUnknown, a client storeId never gets to the service), and the effects that only
 * happen on success.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { BatchStockError } from '@/features/product-expiry/utils/batch-stock-error';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

type Permissions = { can_update_products?: boolean; can_manage_stock?: boolean };
type Access = { isOwner: boolean; permissions: Permissions | null; closed?: boolean; disabled?: boolean } | null;

let access: Access = null;
let pendingDeletion = false;
let serviceImpl: (args: unknown) => Promise<{ lotsCreated: number }>;

const requireStoreAccess = mock(async (_subdomain: string, _userId: string, permission?: string) => {
  // Same order as the real service: no relation, disabled, permission, closed
  if (!access) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  if (!access.isOwner && access.disabled) throw new Error(STORE_ERROR_MESSAGES.DISABLED);
  if (permission && !access.isOwner && !access.permissions?.[permission as keyof Permissions]) {
    throw new Error(STORE_ERROR_MESSAGES.NO_PERMISSION);
  }
  if (access.closed) throw new Error(STORE_ERROR_MESSAGES.CLOSED);
  return { isOwner: access.isOwner, permissions: access.permissions, store: { id: 'store-ctx' } };
});
const service = mock(async (args: unknown) => serviceImpl(args));
const fireLog = mock((_entry: unknown) => {});
const revalidatePath = mock((_path: string, _type?: string) => {});
const revalidateStorefront = mock(async (_args: unknown) => {});
const pendingDeletionData = mock(async (_storeId: string, _userId: string) => pendingDeletion);

mock.module('next/cache', () => ({ revalidatePath, revalidateTag: mock(() => {}), unstable_cache: (fn: unknown) => fn }));
mock.module('@/features/auth/utils', () => ({ requireAuth: async () => ({ dbUser: { id: 'user-1' } }) }));
mock.module('@/features/global/utils', () => mockBarrelExports('features/global/utils/index.ts', { fireLog }));
mock.module('@/features/stores/services', () =>
  mockBarrelExports('features/stores/services/index.ts', { requireStoreAccessForActionBySubdomain: requireStoreAccess }),
);
mock.module('@/features/stores/data/is-store-owner-pending-deletion.data', () => ({
  isStoreOwnerPendingDeletionData: pendingDeletionData,
}));
mock.module('@/features/product-expiry/services/activate-expiry-with-lots.service', () => ({
  activateExpiryWithLotsService: service,
}));
mock.module('@/features/storefront/services/revalidate-storefront.service', () => ({ revalidateStorefront }));

const { activateExpiryWithLotsAction } = await import(
  '@/features/product-expiry/actions/activate-expiry-with-lots.action'
);

const gap = { variantId: 'v1', branchId: 'b1', stock: 10, lots: 0 };
const lot = { variantId: 'v1', branchId: 'b1', quantity: 10, expiryDate: '2099-12-31' };
const validInput = { productId: 'p1', expectedGaps: [gap], lots: [lot] };
const both = { can_update_products: true, can_manage_stock: true };

function expectNoEffects() {
  expect(service).not.toHaveBeenCalled();
  expect(fireLog).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
  expect(revalidateStorefront).not.toHaveBeenCalled();
}

beforeEach(() => {
  access = { isOwner: false, permissions: both };
  pendingDeletion = false;
  serviceImpl = async () => ({ lotsCreated: 1 });
  for (const m of [requireStoreAccess, service, fireLog, revalidatePath, revalidateStorefront, pendingDeletionData]) m.mockClear();
});

describe('activateExpiryWithLotsAction: permissions', () => {
  it('lets the owner through', async () => {
    access = { isOwner: true, permissions: null };
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.hasError).toBe(false);
    expect(service).toHaveBeenCalledTimes(1);
  });

  it('lets an employee with both permissions through, asking for each one', async () => {
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.hasError).toBe(false);
    expect(requireStoreAccess.mock.calls.map((call) => call[2])).toEqual(['can_update_products', 'can_manage_stock']);
  });

  it('refuses an employee with only can_update_products, at the second access call, without the service', async () => {
    access = { isOwner: false, permissions: { can_update_products: true, can_manage_stock: false } };
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION);
    expect(requireStoreAccess).toHaveBeenCalledTimes(2);
    expectNoEffects();
  });

  it('refuses an employee with only can_manage_stock, at the first access call, without the service', async () => {
    access = { isOwner: false, permissions: { can_update_products: false, can_manage_stock: true } };
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION);
    expect(requireStoreAccess).toHaveBeenCalledTimes(1);
    expectNoEffects();
  });

  it('refuses an employee with neither permission', async () => {
    access = { isOwner: false, permissions: {} };
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION);
    expectNoEffects();
  });

  it('answers NOT_FOUND to someone with no relation to the store (other store or inactive employee)', async () => {
    access = null;
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND);
    expectNoEffects();
  });

  it('refuses an employee of a disabled store', async () => {
    access = { isOwner: false, permissions: both, disabled: true };
    const result = await activateExpiryWithLotsAction('shop', validInput);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED);
    expectNoEffects();
  });

  it('refuses everybody on a closed store, owner included', async () => {
    access = { isOwner: true, permissions: null, closed: true };
    expect((await activateExpiryWithLotsAction('shop', validInput)).message).toBe(STORE_ERROR_MESSAGES.CLOSED);
    access = { isOwner: false, permissions: both, closed: true };
    expect((await activateExpiryWithLotsAction('shop', validInput)).message).toBe(STORE_ERROR_MESSAGES.CLOSED);
    expectNoEffects();
  });
});

describe('activateExpiryWithLotsAction: pending deletion and validation', () => {
  it('refuses when the owner is pending deletion, before validating and before the service', async () => {
    pendingDeletion = true;
    // An invalid input: the pending-deletion message wins, so it is checked first
    const result = await activateExpiryWithLotsAction('shop', { productId: '' });
    expect(result.message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    expect(pendingDeletionData).toHaveBeenCalledWith('store-ctx', 'user-1');
    expectNoEffects();
  });

  it('does not call the service with an invalid input', async () => {
    for (const input of [
      {},
      { ...validInput, productId: '' },
      { ...validInput, lots: [{ ...lot, expiryDate: '31/12/2099' }] },
      { ...validInput, lots: [{ ...lot, quantity: 0 }] },
      { ...validInput, expectedGaps: undefined },
    ]) {
      const result = await activateExpiryWithLotsAction('shop', input as Record<string, unknown>);
      expect(result.hasError).toBe(true);
    }
    expectNoEffects();
  });

  it('strips unknown keys: a storeId sent by the client never reaches the service', async () => {
    await activateExpiryWithLotsAction('shop', { ...validInput, storeId: 'other-store', createdByUserId: 'evil', extra: 1 });
    const args = service.mock.calls[0][0] as Record<string, unknown>;
    expect(args.storeId).toBe('store-ctx');
    expect(args.createdByUserId).toBe('user-1');
    expect(Object.keys(args).sort()).toEqual(['createdByUserId', 'expectedGaps', 'lots', 'productId', 'storeId']);
  });
});

describe('activateExpiryWithLotsAction: success and failure', () => {
  it('calls the service with the context store, the product, the gaps, the lots and the user', async () => {
    await activateExpiryWithLotsAction('shop', validInput);
    expect(service).toHaveBeenCalledWith({
      storeId: 'store-ctx',
      productId: 'p1',
      expectedGaps: [gap],
      lots: [lot],
      createdByUserId: 'user-1',
    });
  });

  it('logs, revalidates the layout and the storefront, and answers with the success key and lotsCreated', async () => {
    serviceImpl = async () => ({ lotsCreated: 3 });
    const result = await activateExpiryWithLotsAction('shop', validInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe(PRODUCT_EXPIRY_SUCCESS_MESSAGES.EXPIRY_ACTIVATED_WITH_LOTS);
    expect(result.payload).toEqual({ lotsCreated: 3 });
    expect(fireLog).toHaveBeenCalledTimes(1);
    const entry = fireLog.mock.calls[0][0] as Record<string, unknown>;
    expect(entry).toMatchObject({
      userId: 'user-1',
      storeId: 'store-ctx',
      action: ACTIVITY_ACTIONS.PRODUCT_UPDATED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: 'p1',
    });
    expect(JSON.stringify(entry.detail)).toContain('tracksExpiry');
    expect(revalidatePath).toHaveBeenCalledWith('/[locale]/(private)/stores/[subdomain]/products', 'layout');
    expect(revalidateStorefront).toHaveBeenCalledWith({ storeId: 'store-ctx' });
  });

  it('on a service failure: no log, no revalidation, and the error arrives with its messageValues', async () => {
    serviceImpl = async () => {
      throw new BatchStockError('errors.productExpiry.stockLotGapChanged', { expected: 10, received: 8 });
    };
    const result = await activateExpiryWithLotsAction('shop', validInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('errors.productExpiry.stockLotGapChanged');
    expect(result.messageValues).toEqual({ expected: 10, received: 8 });
    expect(fireLog).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(revalidateStorefront).not.toHaveBeenCalled();
  });
});
