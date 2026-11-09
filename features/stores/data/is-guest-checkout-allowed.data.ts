import { prisma } from '@/lib/prisma';

/**
 * Is Guest Checkout Allowed Data
 *
 * Whether the online store takes orders from buyers without an account
 * (StoreCheckoutSettings.allowGuestCheckout). Reads without creating the
 * settings row: a store that never saved its settings uses the column's
 * default (allowed), same as getCheckoutSettingsData would create it.
 */
export async function isGuestCheckoutAllowedData(storeId: string): Promise<boolean> {
  const settings = await prisma.storeCheckoutSettings.findUnique({
    where: { storeId },
    select: { allowGuestCheckout: true },
  });
  return settings?.allowGuestCheckout ?? true;
}
