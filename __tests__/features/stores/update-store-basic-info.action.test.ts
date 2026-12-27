/**
 * updateStoreBasicInfoAction (settings reorganization, stage 7, spec 4.3)
 *
 * The real guard (requireStoreAccessForAction) runs on top of a mocked access context, so each
 * role gets the error the app gives: owner and employee with can_manage_store pass; employee
 * without it NO_PERMISSION; stranger NOT_FOUND; closed store CLOSED; employee on a paused store
 * DISABLED. Session, data layer, activity log and revalidatePath are mocked: nothing reaches a database.
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const revalidated: Array<[string, string | undefined]> = [];
mock.module('next/cache', () => ({
  revalidatePath: (path: string, type?: string) => {
    revalidated.push([path, type]);
  },
}));

let hasSession = true;
mock.module('@/features/auth/utils', () => ({
  requireAuth: async (message?: string) => {
    if (!hasSession) throw new Error(message ?? 'no session');
    return { dbUser: { id: 'user-1', email: 'u@test.com' } };
  },
}));

const logs: Array<Record<string, unknown>> = [];
mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: async (entry: Record<string, unknown>) => {
    logs.push(entry);
  },
}));

let accessContext: unknown = null;
const accessLookups: Array<[string, string]> = [];
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => accessContext,
  getStoreAccessContextByIdData: async (storeId: string, userId: string) => {
    accessLookups.push([storeId, userId]);
    return accessContext;
  },
}));

const writes: Array<[string, { name: string; description: string | null }]> = [];
let writeError: Error | null = null;
const updateStoreBasicInfoData = mock(async (storeId: string, data: { name: string; description: string | null }) => {
  writes.push([storeId, data]);
  if (writeError) throw writeError;
});
mock.module('@/features/stores/data', () => mockBarrelExports('features/stores/data/index.ts', { updateStoreBasicInfoData }));

const { updateStoreBasicInfoAction } = await import('@/features/stores/actions/update-store-basic-info.action');
const { STORE_ERROR_MESSAGES, STORE_SUCCESS_MESSAGES } = await import('@/features/stores/constants/messages');

type Overrides = {
  isOwner?: boolean;
  permissions?: Record<string, boolean>;
  store?: Record<string, unknown>;
};

function makeContext({ isOwner = false, permissions = { can_manage_store: true }, store = {} }: Overrides = {}) {
  return {
    isOwner,
    store: {
      id: 'store-1',
      name: 'Kiosco',
      description: 'Vendemos de todo',
      subdomain: 'kiosco',
      deletedAt: null,
      isEnabled: true,
      ownerId: 'owner-1',
      ...store,
    },
    permissions,
  };
}

const VALID = { storeId: 'store-1', name: 'Kiosco Nuevo', description: 'Otra descripcion' };

beforeEach(() => {
  revalidated.length = 0;
  logs.length = 0;
  writes.length = 0;
  accessLookups.length = 0;
  updateStoreBasicInfoData.mockClear();
  writeError = null;
  hasSession = true;
  accessContext = makeContext();
});

describe('updateStoreBasicInfoAction - permissions', () => {
  it('the owner can save', async () => {
    accessContext = makeContext({ isOwner: true, permissions: {} });
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(false);
    expect(writes).toHaveLength(1);
  });

  it('an employee with can_manage_store can save', async () => {
    accessContext = makeContext({ permissions: { can_manage_store: true } });
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(false);
    expect(result.message).toBe(STORE_SUCCESS_MESSAGES.BASIC_INFO_UPDATED);
    expect(writes).toHaveLength(1);
  });

  it('an employee without can_manage_store gets NO_PERMISSION and nothing is written or logged', async () => {
    accessContext = makeContext({ permissions: { can_manage_store: false, can_manage_branches: true } });
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION);
    expect(writes).toHaveLength(0);
    expect(logs).toHaveLength(0);
    expect(revalidated).toHaveLength(0);
  });

  it('a stranger gets NOT_FOUND', async () => {
    accessContext = null;
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND);
    expect(writes).toHaveLength(0);
  });

  it('a closed store gets CLOSED, even for the owner', async () => {
    accessContext = makeContext({ isOwner: true, store: { deletedAt: new Date() } });
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.CLOSED);
    expect(writes).toHaveLength(0);
  });

  it('an employee on a paused store gets DISABLED', async () => {
    accessContext = makeContext({ store: { isEnabled: false } });
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED);
    expect(writes).toHaveLength(0);
  });

  it('the owner can still save on a paused store', async () => {
    accessContext = makeContext({ isOwner: true, store: { isEnabled: false } });
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(false);
    expect(writes).toHaveLength(1);
  });

  it('without a session it returns NOT_AUTHENTICATED and never looks the store up', async () => {
    hasSession = false;
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);
    expect(accessLookups).toHaveLength(0);
    expect(writes).toHaveLength(0);
  });
});

describe('updateStoreBasicInfoAction - validation', () => {
  it('an empty name returns the validation key and does not touch auth, guard or data', async () => {
    const result = await updateStoreBasicInfoAction({ ...VALID, name: '   ' });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe('validation.store.name.required');
    expect(accessLookups).toHaveLength(0);
    expect(writes).toHaveLength(0);
  });

  it('a name of 101 characters is rejected', async () => {
    const result = await updateStoreBasicInfoAction({ ...VALID, name: 'a'.repeat(101) });
    expect(result.message).toBe('validation.store.name.max');
    expect(writes).toHaveLength(0);
  });

  it('a description of 501 characters is rejected', async () => {
    const result = await updateStoreBasicInfoAction({ ...VALID, description: 'b'.repeat(501) });
    expect(result.message).toBe('validation.store.description.max');
    expect(writes).toHaveLength(0);
  });

  it('trims the name and the description before writing', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: '  Nuevo  ', description: '  Algo  ' });
    expect(writes[0]![1]).toEqual({ name: 'Nuevo', description: 'Algo' });
  });
});

describe('updateStoreBasicInfoAction - writing', () => {
  it('an empty description is stored as null', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco', description: '' });
    expect(writes).toEqual([['store-1', { name: 'Kiosco', description: null }]]);
  });

  it('a missing or null description is stored as null', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco', description: null });
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco' });
    expect(writes.map(([, data]) => data.description)).toEqual([null, null]);
  });

  it('writes with the store id the guard returned, not the one from the input', async () => {
    accessContext = makeContext({ store: { id: 'store-from-guard' } });
    await updateStoreBasicInfoAction({ ...VALID, storeId: 'store-from-input' });
    expect(accessLookups).toEqual([['store-from-input', 'user-1']]);
    expect(writes[0]![0]).toBe('store-from-guard');
    expect(logs[0]!.storeId).toBe('store-from-guard');
  });

  it('ignores a subdomain sent in the input', async () => {
    const input = { ...VALID, subdomain: 'hackeado' } as unknown as Parameters<typeof updateStoreBasicInfoAction>[0];
    await updateStoreBasicInfoAction(input);
    expect(writes[0]![1]).toEqual({ name: 'Kiosco Nuevo', description: 'Otra descripcion' });
    expect(Object.keys(writes[0]![1]).sort()).toEqual(['description', 'name']);
    // The revalidated storefront path is the store's own subdomain.
    expect(revalidated.some(([path]) => path === '/s/kiosco')).toBe(true);
    expect(revalidated.some(([path]) => path.includes('hackeado'))).toBe(false);
  });

  it('a data error (closed store raced with the write) comes back as the CLOSED error, with no log or revalidation', async () => {
    writeError = new Error(STORE_ERROR_MESSAGES.CLOSED);
    const result = await updateStoreBasicInfoAction(VALID);
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.CLOSED);
    expect(logs).toHaveLength(0);
    expect(revalidated).toHaveLength(0);
  });
});

describe('updateStoreBasicInfoAction - no changes', () => {
  it('same name and description: success without writing, logging or revalidating', async () => {
    const result = await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco', description: 'Vendemos de todo' });
    expect(result.hasError).toBe(false);
    expect(result.message).toBe(STORE_SUCCESS_MESSAGES.BASIC_INFO_UPDATED);
    expect(updateStoreBasicInfoData).not.toHaveBeenCalled();
    expect(logs).toHaveLength(0);
    expect(revalidated).toHaveLength(0);
  });

  it('same values with extra spaces count as no change (trimmed first)', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: '  Kiosco ', description: ' Vendemos de todo  ' });
    expect(updateStoreBasicInfoData).not.toHaveBeenCalled();
  });

  it('an empty description on a store with a null description is no change', async () => {
    accessContext = makeContext({ store: { description: null } });
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco', description: '' });
    expect(updateStoreBasicInfoData).not.toHaveBeenCalled();
    expect(logs).toHaveLength(0);
  });
});

describe('updateStoreBasicInfoAction - activity log (metadata.changed)', () => {
  it('only the name changed', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Otro nombre', description: 'Vendemos de todo' });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      userId: 'user-1',
      storeId: 'store-1',
      action: 'STORE_UPDATED',
      entityType: 'STORE',
      entityId: 'store-1',
      metadata: { changed: ['name'] },
    });
  });

  it('only the description changed', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco', description: 'Nueva' });
    expect(logs[0]!.metadata).toEqual({ changed: ['description'] });
  });

  it('clearing the description counts as a description change', async () => {
    await updateStoreBasicInfoAction({ storeId: 'store-1', name: 'Kiosco', description: '' });
    expect(logs[0]!.metadata).toEqual({ changed: ['description'] });
  });

  it('both changed', async () => {
    await updateStoreBasicInfoAction(VALID);
    expect(logs[0]!.metadata).toEqual({ changed: ['name', 'description'] });
  });

  it('the log is attributed to the employee who saved, not the owner', async () => {
    accessContext = makeContext({ permissions: { can_manage_store: true } });
    await updateStoreBasicInfoAction(VALID);
    expect(logs[0]!.userId).toBe('user-1');
  });
});

describe('updateStoreBasicInfoAction - revalidation', () => {
  it('revalidates the stores layout, the dashboard and the public storefront of the store subdomain', async () => {
    await updateStoreBasicInfoAction(VALID);
    expect(revalidated).toEqual([
      ['/[locale]/stores', 'layout'],
      ['/[locale]/dashboard', 'page'],
      ['/s/kiosco', 'layout'],
    ]);
  });
});
