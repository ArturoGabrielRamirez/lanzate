import type { Store } from '@prisma/client';

/**
 * Is Storefront Public
 *
 * A store is visible when it is open (`deletedAt` empty) and its public
 * storefront is on (`storefrontEnabled`). The one rule the public storefront
 * uses to show a store or a 404, shared with the store session handoff.
 */
export function isStorefrontPublic(store: Pick<Store, 'storefrontEnabled' | 'deletedAt'>): boolean {
  return store.storefrontEnabled && !store.deletedAt;
}
