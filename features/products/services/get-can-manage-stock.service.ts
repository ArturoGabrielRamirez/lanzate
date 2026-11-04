import { requireAuth } from '@/features/auth/utils';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

/**
 * Whether the signed-in user can change the stock of a store: its owner, or an employee with
 * `can_manage_stock`. The stock pencil of the product detail is only drawn for them; the action
 * checks the same permission on the server, so this is only so the page does not offer what
 * would fail.
 */
export async function getCanManageStockService(subdomain: string): Promise<boolean> {
  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) return false;
  return accessContext.isOwner || accessContext.permissions.can_manage_stock === true;
}
