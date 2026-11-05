import { requireAuth } from '@/features/auth/utils';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

/**
 * The gate of what the expiry pages show: the owner, or an employee who can report
 * (`can_manage_stock`) or approve (`can_approve_batch_adjustments`). Throws when the user has no
 * access to the store or neither permission; otherwise gives the id of the store.
 */
export async function requireExpiryViewAccessService(subdomain: string): Promise<{ storeId: string }> {
  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  const { canReport, canApprove } = getExpiryPermissions(accessContext);

  if (!accessContext || (!canReport && !canApprove)) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  return { storeId: accessContext.store.id };
}
