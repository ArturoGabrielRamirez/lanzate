/**
 * Get Public Liked Items Service
 *
 * One page of the likes of a profile: the variants and/or the stores the person liked, with the total of
 * each. Who may read it is decided here, on the server, from the viewer's session (see
 * canViewProfileSectionService), with the owner's `showLikedProducts` switch. Anyone not allowed gets an
 * empty answer (no totals either).
 *
 * Likes keep counting after what they point at goes away, so everything stays in the list; an item that is
 * no longer public (archived variant, product not active or deleted, store closed or paused) comes with
 * `href: null` and cannot be opened.
 *
 * @param input.profileUserId - Database ID of the profile
 * @param input.viewerId      - Database ID of the viewer, or undefined for a visitor without session
 * @param input.kind          - 'variants', 'stores', or 'all' (both, as the first load of the dialog does)
 * @param input.page          - 1-based page
 * @param input.limit         - Rows per page (the action keeps it within PUBLIC_LIKES_MAX_PAGE_SIZE)
 */

import { getLikedItemsData, getProfileActivityAccessData } from '@/features/user-profile/data';
import { canViewProfileSectionService } from '@/features/user-profile/services/can-view-profile-section.service';
import type { PublicLikedItems, PublicLikedKind } from '@/features/user-profile/types';

const NOTHING: PublicLikedItems = {
  variants: { entries: [], hasMore: false, total: 0 },
  stores: { entries: [], hasMore: false, total: 0 },
};

export async function getPublicLikedItemsService(input: {
  profileUserId: string;
  viewerId?: string;
  kind: PublicLikedKind;
  page: number;
  limit: number;
}): Promise<PublicLikedItems> {
  const { profileUserId, viewerId, kind } = input;
  const page = Math.max(1, Math.floor(input.page) || 1);
  const limit = Math.max(1, Math.floor(input.limit) || 1);

  const profile = await getProfileActivityAccessData(profileUserId);
  if (!profile) return NOTHING;

  const allowed = await canViewProfileSectionService({
    profile,
    viewerId,
    sectionVisible: profile.showLikedProducts,
  });
  if (!allowed) return NOTHING;

  const { variants, stores, variantTotal, storeTotal } = await getLikedItemsData(profile.id, {
    kind,
    skip: (page - 1) * limit,
    take: limit,
  });

  return {
    variants: {
      total: variantTotal,
      hasMore: variants.length > limit,
      entries: variants.slice(0, limit).map(({ id, createdAt, variant }) => {
        const { product } = variant;
        const storeOpen = product.store.isEnabled && product.store.storefrontEnabled && !product.store.deletedAt;
        const isAvailable = !variant.deletedAt && product.status === 'ACTIVE' && !product.deletedAt && storeOpen;
        const values = variant.attributeValues.map((av) => av.attributeValue);
        // A variant can have its own picture (an IMAGE attribute value); otherwise the product's main one
        const ownImage = values.find((value) => value.attribute.type === 'IMAGE')?.value ?? null;

        return {
          id,
          createdAt: createdAt.toISOString(),
          productName: product.name,
          variantLabel:
            values.filter((value) => value.attribute.type !== 'IMAGE').map((value) => value.value).join(' / ') || null,
          imageUrl: ownImage ?? product.images[0]?.url ?? null,
          storeName: product.store.name,
          href: isAvailable
            ? `/s/${product.store.subdomain}/products/${product.urlSlug ?? product.slug}?variant=${variant.id}`
            : null,
        };
      }),
    },
    stores: {
      total: storeTotal,
      hasMore: stores.length > limit,
      entries: stores.slice(0, limit).map(({ id, createdAt, store }) => ({
        id,
        createdAt: createdAt.toISOString(),
        storeName: store.name,
        logoUrl: store.logoUrl,
        href: store.isEnabled && store.storefrontEnabled && !store.deletedAt ? `/s/${store.subdomain}` : null,
      })),
    },
  };
}
