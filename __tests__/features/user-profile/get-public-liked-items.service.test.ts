/**
 * getPublicLikedItemsService
 *
 * Who may read a profile's likes is decided on the server from the viewer's session and the owner's
 * `showLikedProducts` switch. Likes keep counting after what they point at goes away, so everything
 * stays in the list; what is no longer public comes without a link.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

type Access = { id: string; email: string; profileIsPublic: boolean; showActivity: boolean; showLikedProducts: boolean } | null;

let access: Access;
let followStatus: 'ACCEPTED' | 'PENDING' | null;

const storeOpen = { name: 'Kiosco', subdomain: 'kiosco', isEnabled: true, storefrontEnabled: true, deletedAt: null };
const product = (overrides: Record<string, unknown> = {}, store: Record<string, unknown> = {}) => ({
  name: 'Remera básica',
  slug: 'remera',
  urlSlug: null,
  status: 'ACTIVE',
  deletedAt: null,
  images: [{ url: 'https://img/main.jpg' }],
  store: { ...storeOpen, ...store },
  ...overrides,
});
const variant = (overrides: Record<string, unknown> = {}, productOverrides: Record<string, unknown> = {}, store: Record<string, unknown> = {}) => ({
  id: 'v1',
  deletedAt: null,
  attributeValues: [
    { attributeValue: { value: 'Azul', attribute: { type: 'TEXT' } } },
    { attributeValue: { value: 'S', attribute: { type: 'TEXT' } } },
  ],
  product: product(productOverrides, store),
  ...overrides,
});

let liked: { variants: unknown[]; stores: unknown[]; variantTotal: number; storeTotal: number };
const getLikedItems = mock(async (_userId: string, _page: { kind: string; skip: number; take: number }) => liked);

const ALL = { kind: 'all' as const, page: 1, limit: 20 };

mock.module('@/features/user-profile/data', () =>
  mockBarrelExports('features/user-profile/data/index.ts', {
    getProfileActivityAccessData: mock(async () => access),
    getFollowStatusData: mock(async () => (followStatus ? { status: followStatus } : null)),
    getLikedItemsData: getLikedItems,
  }),
);

const { getPublicLikedItemsService } = await import('@/features/user-profile/services/get-public-liked-items.service');

const profile = { id: 'owner', email: 'o@x.com', profileIsPublic: true, showActivity: true, showLikedProducts: true };
const at = new Date('2026-12-03T10:00:00Z');

describe('getPublicLikedItemsService', () => {
  beforeEach(() => {
    access = { ...profile };
    followStatus = null;
    liked = { variants: [{ id: 'l1', createdAt: at, variant: variant() }], stores: [], variantTotal: 1, storeTotal: 0 };
    getLikedItems.mockClear();
  });

  it('lists a liked variant with its label, picture, store and a link that opens that variant', async () => {
    const result = await getPublicLikedItemsService({ profileUserId: 'owner', ...ALL });

    expect(result.variants.entries).toEqual([
      {
        id: 'l1',
        createdAt: '2026-12-03T10:00:00.000Z',
        productName: 'Remera básica',
        variantLabel: 'Azul / S',
        imageUrl: 'https://img/main.jpg',
        storeName: 'Kiosco',
        href: '/s/kiosco/products/remera?variant=v1',
      },
    ]);
  });

  it('uses the variant\'s own picture (an IMAGE attribute) over the product\'s', async () => {
    liked.variants = [
      {
        id: 'l1',
        createdAt: at,
        variant: variant({
          attributeValues: [
            { attributeValue: { value: 'https://img/blue.jpg', attribute: { type: 'IMAGE' } } },
            { attributeValue: { value: 'Azul', attribute: { type: 'TEXT' } } },
          ],
        }),
      },
    ];

    const [item] = (await getPublicLikedItemsService({ profileUserId: 'owner', ...ALL })).variants.entries;

    expect(item.imageUrl).toBe('https://img/blue.jpg');
    expect(item.variantLabel).toBe('Azul');
  });

  it('keeps what is no longer public in the list, without a link', async () => {
    liked = {
      variants: [
        { id: 'a', createdAt: at, variant: variant({ deletedAt: new Date() }) },
        { id: 'b', createdAt: at, variant: variant({}, { status: 'ARCHIVED' }) },
        { id: 'c', createdAt: at, variant: variant({}, {}, { deletedAt: new Date() }) },
        { id: 'd', createdAt: at, variant: variant({}, {}, { isEnabled: false }) },
      ],
      stores: [
        { id: 's1', createdAt: at, store: { ...storeOpen, logoUrl: null, deletedAt: new Date() } },
        { id: 's2', createdAt: at, store: { ...storeOpen, logoUrl: 'https://img/logo.png' } },
      ],
      variantTotal: 4,
      storeTotal: 2,
    };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', ...ALL });

    expect(result.variants.entries.map((v) => v.href)).toEqual([null, null, null, null]);
    expect(result.stores.entries.map((s) => s.href)).toEqual([null, '/s/kiosco']);
  });

  it('gives a visitor nothing when the owner hides their likes', async () => {
    access = { ...profile, showLikedProducts: false };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'other', ...ALL });

    expect(result).toEqual({ variants: { entries: [], hasMore: false, total: 0 }, stores: { entries: [], hasMore: false, total: 0 } });
    expect(getLikedItems).not.toHaveBeenCalled();
  });

  it('gives the owner their likes even with them hidden', async () => {
    access = { ...profile, showLikedProducts: false };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'owner', ...ALL });

    expect(result.variants.entries.length).toBe(1);
  });

  it('gives a private profile only to accepted followers', async () => {
    access = { ...profile, profileIsPublic: false };

    const visitor = await getPublicLikedItemsService({ profileUserId: 'owner', ...ALL });
    followStatus = 'PENDING';
    const pending = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'other', ...ALL });
    followStatus = 'ACCEPTED';
    const follower = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'other', ...ALL });

    expect(visitor.variants.entries).toEqual([]);
    expect(pending.variants.entries).toEqual([]);
    expect(follower.variants.entries.length).toBe(1);
  });

  it('gives nothing for an unknown or anonymized profile', async () => {
    access = null;

    expect(await getPublicLikedItemsService({ profileUserId: 'ghost', viewerId: 'ghost', ...ALL })).toEqual({ variants: { entries: [], hasMore: false, total: 0 }, stores: { entries: [], hasMore: false, total: 0 } });
  });

  it('says there is a next page when the data layer brought one row more than asked, and drops that row', async () => {
    const rows = Array.from({ length: 3 }, (_, i) => ({ id: `l${i}`, createdAt: at, variant: variant({ id: `v${i}` }) }));
    liked = { variants: rows, stores: [], variantTotal: 9, storeTotal: 0 };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', kind: 'variants', page: 1, limit: 2 });

    expect(result.variants.entries.map((e) => e.id)).toEqual(['l0', 'l1']);
    expect(result.variants.hasMore).toBe(true);
    expect(result.variants.total).toBe(9);
  });

  it('has no next page on the last one, and asks the data layer to skip the earlier pages', async () => {
    liked = { variants: [{ id: 'l9', createdAt: at, variant: variant() }], stores: [], variantTotal: 21, storeTotal: 0 };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', kind: 'variants', page: 2, limit: 20 });

    expect(result.variants.hasMore).toBe(false);
    expect(getLikedItems.mock.calls[0][1]).toEqual({ kind: 'variants', skip: 20, take: 20 });
  });

  it('gives the total of both sections whichever one is asked', async () => {
    liked = { variants: [], stores: [{ id: 's1', createdAt: at, store: { ...storeOpen, logoUrl: null } }], variantTotal: 5, storeTotal: 1 };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', kind: 'stores', page: 1, limit: 20 });

    expect(result.variants.total).toBe(5);
    expect(result.stores.total).toBe(1);
    expect(result.variants.entries).toEqual([]);
  });
});
