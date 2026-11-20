/**
 * checkStoreAccess tests
 *
 * The page guard must keep "no permission" apart from "not found": strangers and closed
 * stores get the 404, while someone who belongs to the store but lacks the permission is
 * told so (hasPermission: false) and the page shows "Sin acceso".
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

let accessContext: unknown = null;

mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => accessContext,
  getStoreAccessContextByIdData: async () => accessContext,
}));

mock.module('next/navigation', () => ({
  notFound: () => {
    const error = new Error('NEXT_NOT_FOUND') as Error & { digest?: string };
    error.digest = 'NEXT_HTTP_ERROR_FALLBACK;404';
    throw error;
  },
}));

const { checkStoreAccess, requireStoreAccessForAction, requireStoreAccessForActionBySubdomain } = await import('@/features/stores/services/require-store-access.service');
const { STORE_ERROR_MESSAGES } = await import('@/features/stores/constants/messages');

function makeContext(overrides: Record<string, unknown> = {}) {
  return {
    isOwner: false,
    store: { id: 's1', name: 'Kiosco', deletedAt: null, isEnabled: true, ownerId: 'o1' },
    permissions: { can_manage_branches: false },
    ...overrides,
  };
}

describe('checkStoreAccess', () => {
  beforeEach(() => {
    accessContext = null;
  });

  it('shows the 404 to someone who is not part of the store', async () => {
    accessContext = null;
    await expect(checkStoreAccess('kiosco', 'u1', 'can_manage_branches')).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('shows the 404 for a closed store, even to the owner', async () => {
    accessContext = makeContext({ isOwner: true, store: { id: 's1', name: 'Kiosco', deletedAt: new Date(), isEnabled: true, ownerId: 'o1' } });
    await expect(checkStoreAccess('kiosco', 'u1', 'can_manage_branches')).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('lets an employee without the permission through, flagged so the page shows "Sin acceso"', async () => {
    accessContext = makeContext();
    const result = await checkStoreAccess('kiosco', 'u1', 'can_manage_branches');
    expect(result.hasPermission).toBe(false);
    expect(result.accessContext.store.name).toBe('Kiosco');
  });

  it('allows an employee who has the permission', async () => {
    accessContext = makeContext({ permissions: { can_manage_branches: true } });
    const result = await checkStoreAccess('kiosco', 'u1', 'can_manage_branches');
    expect(result.hasPermission).toBe(true);
  });

  it('always allows the owner', async () => {
    accessContext = makeContext({ isOwner: true });
    const result = await checkStoreAccess('kiosco', 'u1', 'can_manage_branches');
    expect(result.hasPermission).toBe(true);
  });
});

/**
 * The action guards (stage 20 manual test): an employee without the permission
 * an action asks for got "Tienda no encontrada". Now strangers keep NOT_FOUND
 * (nothing is revealed) and a member without the permission gets NO_PERMISSION.
 */
describe('requireStoreAccessForAction / requireStoreAccessForActionBySubdomain', () => {
  beforeEach(() => {
    accessContext = null;
  });

  for (const guard of ['byId', 'bySubdomain'] as const) {
    const call = (permission?: 'can_manage_branches') =>
      guard === 'byId'
        ? requireStoreAccessForAction('s1', 'u1', permission)
        : requireStoreAccessForActionBySubdomain('kiosco', 'u1', permission);

    describe(guard, () => {
      it('rejects someone who is not part of the store with NOT_FOUND', async () => {
        await expect(call('can_manage_branches')).rejects.toThrow(STORE_ERROR_MESSAGES.NOT_FOUND);
      });

      it('rejects an employee without the permission with NO_PERMISSION', async () => {
        accessContext = makeContext();
        await expect(call('can_manage_branches')).rejects.toThrow(STORE_ERROR_MESSAGES.NO_PERMISSION);
      });

      it('lets an employee with the permission through', async () => {
        accessContext = makeContext({ permissions: { can_manage_branches: true } });
        await expect(call('can_manage_branches')).resolves.toMatchObject({ isOwner: false });
      });

      it('lets the owner through without the permission flag', async () => {
        accessContext = makeContext({ isOwner: true });
        await expect(call('can_manage_branches')).resolves.toMatchObject({ isOwner: true });
      });

      it('keeps DISABLED ahead of the permission for an employee of a disabled store', async () => {
        accessContext = makeContext({ store: { id: 's1', name: 'Kiosco', deletedAt: null, isEnabled: false, ownerId: 'o1' } });
        await expect(call('can_manage_branches')).rejects.toThrow(STORE_ERROR_MESSAGES.DISABLED);
      });
    });
  }
});
