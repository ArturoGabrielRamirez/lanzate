'use client';

import { useStorefront } from '@/features/storefront/context/storefront-context';

/**
 * True when rendered inside the public store's layout. React context crosses portals, so it is
 * also true inside a drawer opened from the store. Lets shared overlay primitives keep their
 * original look on the public store without touching `features/storefront`.
 *
 * `useStorefront` reads the context before it throws, so the hook order is the same on every render.
 */
export function useIsInStorefront(): boolean {
  try {
    useStorefront();
    return true;
  } catch {
    return false;
  }
}
