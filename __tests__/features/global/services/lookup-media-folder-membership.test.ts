/**
 * lookupMediaFolderMembership tests
 *
 * The first folder of a storage path is a store id (store files and the create form's product
 * images) or a product id (the edit form's product images). Product images of the edit form were
 * rejected by the ownership check because their folder is not a store.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

let storeExists = false;
let productStoreId: string | null = null;
let access: { isOwner: boolean } | Error = { isOwner: true };
const accessCalls: string[] = [];

mock.module('@/features/stores/data/store-exists.data', () => ({
  storeExistsData: async () => storeExists,
}));
mock.module('@/features/products/data/get-product-store-id.data', () => ({
  getProductStoreIdData: async () => productStoreId,
}));
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async (storeId: string) => {
    accessCalls.push(storeId);
    if (access instanceof Error) throw access;
    return access;
  },
}));

const { lookupMediaFolderMembership } = await import(
  '@/features/global/services/lookup-media-folder-membership.service'
);

describe('lookupMediaFolderMembership', () => {
  beforeEach(() => {
    storeExists = false;
    productStoreId = null;
    access = { isOwner: true };
    accessCalls.length = 0;
  });

  it('checks the access to the store when the folder is a store id', async () => {
    storeExists = true;

    expect(await lookupMediaFolderMembership('store-1', 'u')).toEqual({ exists: true, isOwner: true, isMember: true });
    expect(accessCalls).toEqual(['store-1']);
  });

  it('checks the access to the store of the product when the folder is a product id', async () => {
    productStoreId = 'store-of-product';
    access = { isOwner: false };

    expect(await lookupMediaFolderMembership('product-1', 'u')).toEqual({ exists: true, isOwner: false, isMember: true });
    expect(accessCalls).toEqual(['store-of-product']);
  });

  it('is "not a member" when the store access guard throws', async () => {
    storeExists = true;
    access = new Error('not found');

    expect(await lookupMediaFolderMembership('store-1', 'u')).toEqual({ exists: true, isOwner: false, isMember: false });
  });

  it('says the folder does not exist when it is neither a store nor a product', async () => {
    expect(await lookupMediaFolderMembership('uuid-before-store', 'u')).toEqual({ exists: false });
    expect(accessCalls).toEqual([]);
  });
});
