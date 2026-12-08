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

let liked: { variants: unknown[]; stores: unknown[] };
const getLikedItems = mock(async () => liked);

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
    liked = { variants: [{ id: 'l1', createdAt: at, variant: variant() }], stores: [] };
    getLikedItems.mockClear();
  });

  it('lists a liked variant with its label, picture, store and a link that opens that variant', async () => {
    const result = await getPublicLikedItemsService({ profileUserId: 'owner' });

    expect(result.variants).toEqual([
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

    const [item] = (await getPublicLikedItemsService({ profileUserId: 'owner' })).variants;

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
    };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner' });

    expect(result.variants.map((v) => v.href)).toEqual([null, null, null, null]);
    expect(result.stores.map((s) => s.href)).toEqual([null, '/s/kiosco']);
  });

  it('gives a visitor nothing when the owner hides their likes', async () => {
    access = { ...profile, showLikedProducts: false };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'other' });

    expect(result).toEqual({ variants: [], stores: [] });
    expect(getLikedItems).not.toHaveBeenCalled();
  });

  it('gives the owner their likes even with them hidden', async () => {
    access = { ...profile, showLikedProducts: false };

    const result = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'owner' });

    expect(result.variants.length).toBe(1);
  });

  it('gives a private profile only to accepted followers', async () => {
    access = { ...profile, profileIsPublic: false };

    const visitor = await getPublicLikedItemsService({ profileUserId: 'owner' });
    followStatus = 'PENDING';
    const pending = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'other' });
    followStatus = 'ACCEPTED';
    const follower = await getPublicLikedItemsService({ profileUserId: 'owner', viewerId: 'other' });

    expect(visitor.variants).toEqual([]);
    expect(pending.variants).toEqual([]);
    expect(follower.variants.length).toBe(1);
  });

  it('gives nothing for an unknown or anonymized profile', async () => {
    access = null;

    expect(await getPublicLikedItemsService({ profileUserId: 'ghost', viewerId: 'ghost' })).toEqual({ variants: [], stores: [] });
  });
});
