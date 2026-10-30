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

const { checkStoreAccess } = await import('@/features/stores/services/require-store-access.service');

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
