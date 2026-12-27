/**
 * toggleVariantLikeService / toggleStoreLikeService
 *
 * Removing a like is always allowed; a new like needs the target to be public and the user not to be
 * staff of the store. The services only decide `canCreate` and translate a blocked write into an error.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

type Likeable = { id: string; productId?: string; storeId?: string; isAvailable: boolean; isStoreStaff: boolean } | null;

let variant: Likeable;
let store: Likeable;
let outcome: 'liked' | 'unliked' | 'blocked';

const toggleVariant = mock(async (_input: { canCreate: boolean; storeId: string; productId: string; variantId: string }) => ({ outcome, count: 7 }));
const toggleStore = mock(async (_input: { canCreate: boolean }) => ({ outcome, count: 3 }));

mock.module('@/features/likes/data', () =>
  mockBarrelExports('features/likes/data/index.ts', {
    getLikeableVariantData: mock(async () => variant),
    getLikeableStoreData: mock(async () => store),
    toggleVariantLikeData: toggleVariant,
    toggleStoreLikeData: toggleStore,
  }),
);

const { toggleVariantLikeService } = await import('@/features/likes/services/toggle-variant-like.service');
const { toggleStoreLikeService } = await import('@/features/likes/services/toggle-store-like.service');

describe('toggleVariantLikeService', () => {
  beforeEach(() => {
    variant = { id: 'v1', productId: 'p1', storeId: 's1', isAvailable: true, isStoreStaff: false };
    outcome = 'liked';
    toggleVariant.mockClear();
  });

  it('gives a like on an available variant to someone who is not staff', async () => {
    const result = await toggleVariantLikeService('u1', 'v1');

    expect(result).toEqual({ liked: true, count: 7 });
    expect(toggleVariant.mock.calls[0][0]).toMatchObject({ canCreate: true, storeId: 's1', productId: 'p1', variantId: 'v1' });
  });

  it('reports an unlike', async () => {
    outcome = 'unliked';

    expect(await toggleVariantLikeService('u1', 'v1')).toEqual({ liked: false, count: 7 });
  });

  it('still lets the data layer remove a like on a variant that is no longer available', async () => {
    variant = { id: 'v1', productId: 'p1', storeId: 's1', isAvailable: false, isStoreStaff: false };
    outcome = 'unliked';

    const result = await toggleVariantLikeService('u1', 'v1');

    expect(result.liked).toBe(false);
    expect(toggleVariant.mock.calls[0][0].canCreate).toBe(false);
  });

  it('refuses a new like on a variant that is not available', async () => {
    variant = { id: 'v1', productId: 'p1', storeId: 's1', isAvailable: false, isStoreStaff: false };
    outcome = 'blocked';

    await expect(toggleVariantLikeService('u1', 'v1')).rejects.toThrow('likes.errors.notAvailable');
  });

  it('refuses a new like from the staff of the variant\'s store', async () => {
    variant = { id: 'v1', productId: 'p1', storeId: 's1', isAvailable: true, isStoreStaff: true };
    outcome = 'blocked';

    await expect(toggleVariantLikeService('u1', 'v1')).rejects.toThrow('likes.errors.ownStore');
    expect(toggleVariant.mock.calls[0][0].canCreate).toBe(false);
  });

  it('fails for a variant that does not exist', async () => {
    variant = null;

    await expect(toggleVariantLikeService('u1', 'ghost')).rejects.toThrow('likes.errors.productNotFound');
    expect(toggleVariant).not.toHaveBeenCalled();
  });
});

describe('toggleStoreLikeService', () => {
  beforeEach(() => {
    store = { id: 's1', isAvailable: true, isStoreStaff: false };
    outcome = 'liked';
    toggleStore.mockClear();
  });

  it('gives a like on an available store', async () => {
    expect(await toggleStoreLikeService('u1', 's1')).toEqual({ liked: true, count: 3 });
    expect(toggleStore.mock.calls[0][0].canCreate).toBe(true);
  });

  it('refuses a new like on a closed or paused store', async () => {
    store = { id: 's1', isAvailable: false, isStoreStaff: false };
    outcome = 'blocked';

    await expect(toggleStoreLikeService('u1', 's1')).rejects.toThrow('likes.errors.notAvailable');
  });

  it('refuses a new like from the owner or an employee', async () => {
    store = { id: 's1', isAvailable: true, isStoreStaff: true };
    outcome = 'blocked';

    await expect(toggleStoreLikeService('u1', 's1')).rejects.toThrow('likes.errors.ownStore');
  });

  it('fails for a store that does not exist', async () => {
    store = null;

    await expect(toggleStoreLikeService('u1', 'ghost')).rejects.toThrow('likes.errors.storeNotFound');
  });
});
