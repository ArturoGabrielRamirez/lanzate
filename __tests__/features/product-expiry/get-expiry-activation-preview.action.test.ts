/**
 * getExpiryActivationPreviewAction Tests
 *
 * Session, store access and the service are mocked: nothing here reaches the database. It covers the
 * either-permission rule (one access call without a required permission, then both flags derived from the
 * context), that the store comes from the context, the productId validation, and that the answer is the
 * service's preview.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

type Permissions = { can_update_products?: boolean; can_manage_stock?: boolean };
type Access = { isOwner: boolean; permissions: Permissions | null } | null;

let access: Access = null;
let accessError: string | null = null;
const preview = { today: '2099-01-01', gaps: [], blockingGaps: [], tooManyGaps: false };

const requireStoreAccess = mock(async (_subdomain: string, _userId: string, _permission?: string) => {
  if (accessError) throw new Error(accessError);
  if (!access) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  return { ...access, store: { id: 'store-ctx' } };
});
const service = mock(async (args: Record<string, unknown>) => ({ ...preview, echo: args }));

mock.module('@/features/auth/utils', () => ({ requireAuth: async () => ({ dbUser: { id: 'user-1' } }) }));
mock.module('@/features/stores/services', () =>
  mockBarrelExports('features/stores/services/index.ts', { requireStoreAccessForActionBySubdomain: requireStoreAccess }),
);
mock.module('@/features/product-expiry/services/get-expiry-activation-preview.service', () => ({
  getExpiryActivationPreviewService: service,
}));

const { getExpiryActivationPreviewAction } = await import(
  '@/features/product-expiry/actions/get-expiry-activation-preview.action'
);

beforeEach(() => {
  access = { isOwner: false, permissions: {} };
  accessError = null;
  requireStoreAccess.mockClear();
  service.mockClear();
});

function serviceArgs() {
  return service.mock.calls[0][0] as Record<string, unknown>;
}

describe('getExpiryActivationPreviewAction', () => {
  it('gives the owner both flags and the orders summary', async () => {
    access = { isOwner: true, permissions: null };
    const result = await getExpiryActivationPreviewAction('shop', 'p1');
    expect(result.hasError).toBe(false);
    expect(serviceArgs()).toMatchObject({ canActivateDirect: true, canDeclareLots: true, includeOrders: true });
  });

  it('with only can_update_products: activates directly, cannot declare lots, no orders summary', async () => {
    access = { isOwner: false, permissions: { can_update_products: true, can_manage_stock: false } };
    const result = await getExpiryActivationPreviewAction('shop', 'p1');
    expect(result.hasError).toBe(false);
    expect(serviceArgs()).toMatchObject({ canActivateDirect: true, canDeclareLots: false, includeOrders: false });
  });

  it('with only can_manage_stock: declares lots with the orders summary, cannot activate directly', async () => {
    access = { isOwner: false, permissions: { can_update_products: false, can_manage_stock: true } };
    const result = await getExpiryActivationPreviewAction('shop', 'p1');
    expect(result.hasError).toBe(false);
    expect(serviceArgs()).toMatchObject({ canActivateDirect: false, canDeclareLots: true, includeOrders: true });
  });

  it('with both permissions: both flags', async () => {
    access = { isOwner: false, permissions: { can_update_products: true, can_manage_stock: true } };
    await getExpiryActivationPreviewAction('shop', 'p1');
    expect(serviceArgs()).toMatchObject({ canActivateDirect: true, canDeclareLots: true, includeOrders: true });
  });

  it('refuses an employee with neither permission, without the service', async () => {
    const result = await getExpiryActivationPreviewAction('shop', 'p1');
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION);
    expect(service).not.toHaveBeenCalled();
  });

  it('asks for the access once, with no required permission', async () => {
    access = { isOwner: true, permissions: null };
    await getExpiryActivationPreviewAction('shop', 'p1');
    expect(requireStoreAccess).toHaveBeenCalledTimes(1);
    expect(requireStoreAccess.mock.calls[0][2]).toBeUndefined();
  });

  it('passes the errors of the access through (other store, disabled, closed) without the service', async () => {
    access = null;
    expect((await getExpiryActivationPreviewAction('shop', 'p1')).message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND);
    for (const error of [STORE_ERROR_MESSAGES.DISABLED, STORE_ERROR_MESSAGES.CLOSED]) {
      accessError = error;
      expect((await getExpiryActivationPreviewAction('shop', 'p1')).message).toBe(error);
    }
    expect(service).not.toHaveBeenCalled();
  });

  it('takes the store from the access context and the product from the validated input', async () => {
    access = { isOwner: true, permissions: null };
    await getExpiryActivationPreviewAction('shop', 'p1');
    expect(serviceArgs()).toMatchObject({ storeId: 'store-ctx', productId: 'p1' });
  });

  it('rejects an empty productId without the service', async () => {
    access = { isOwner: true, permissions: null };
    const result = await getExpiryActivationPreviewAction('shop', '');
    expect(result.hasError).toBe(true);
    expect(service).not.toHaveBeenCalled();
  });

  it('answers with the preview of the service', async () => {
    access = { isOwner: true, permissions: null };
    const result = await getExpiryActivationPreviewAction('shop', 'p1');
    expect(result.payload).toMatchObject(preview);
  });
});
