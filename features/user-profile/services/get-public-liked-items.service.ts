/**
 * Get Public Liked Items Service
 *
 * Builds the Likes tab of a profile: the variants and the stores the person liked. Who may read it is
 * decided here, on the server, from the viewer's session (see canViewProfileSectionService), with the
 * owner's `showLikedProducts` switch. Anyone not allowed gets an empty answer.
 *
 * Likes keep counting after what they point at goes away, so everything stays in the list; an item that is
 * no longer public (archived variant, product not active or deleted, store closed or paused) comes with
 * `href: null` and cannot be opened.
 *
 * @param input.profileUserId - Database ID of the profile
 * @param input.viewerId      - Database ID of the viewer, or undefined for a visitor without session
 */

import { PUBLIC_LIKES_PAGE_SIZE } from '@/features/user-profile/constants';
import { getLikedItemsData, getProfileActivityAccessData } from '@/features/user-profile/data';
import { canViewProfileSectionService } from '@/features/user-profile/services/can-view-profile-section.service';
import type { PublicLikedItems } from '@/features/user-profile/types';

const EMPTY: PublicLikedItems = { variants: [], stores: [] };

export async function getPublicLikedItemsService(input: {
  profileUserId: string;
  viewerId?: string;
}): Promise<PublicLikedItems> {
  const { profileUserId, viewerId } = input;

  const profile = await getProfileActivityAccessData(profileUserId);
  if (!profile) return EMPTY;

  const allowed = await canViewProfileSectionService({
    profile,
    viewerId,
    sectionVisible: profile.showLikedProducts,
  });
  if (!allowed) return EMPTY;

  const { variants, stores } = await getLikedItemsData(profile.id, PUBLIC_LIKES_PAGE_SIZE);

  return {
    variants: variants.map(({ id, createdAt, variant }) => {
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
    stores: stores.map(({ id, createdAt, store }) => ({
      id,
      createdAt: createdAt.toISOString(),
      storeName: store.name,
      logoUrl: store.logoUrl,
      href: store.isEnabled && store.storefrontEnabled && !store.deletedAt ? `/s/${store.subdomain}` : null,
    })),
  };
}
