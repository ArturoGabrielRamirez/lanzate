import { requireAuth } from '@/features/auth/utils';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

/**
 * Whether the signed-in user can edit the products of a store: its owner, or an employee with
 * `can_update_products`. The edit pencils of the product detail are only drawn for them; the
 * actions check the same permission on the server, so this is only so the page does not offer
 * what would fail.
 */
export async function getCanUpdateProductsService(subdomain: string): Promise<boolean> {
  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) return false;
  return accessContext.isOwner || accessContext.permissions.can_update_products === true;
}
