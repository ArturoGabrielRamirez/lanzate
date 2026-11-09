import { requireAuth } from '@/features/auth/utils';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

/**
 * Whether the signed-in user can manage the employees of a store: its owner, or an employee with
 * `can_manage_employees`. A page only offers the link to the employees screen to them, so it does
 * not send anyone where the permission check would turn them away.
 */
export async function getCanManageEmployeesService(subdomain: string): Promise<boolean> {
  const { dbUser } = await requireAuth();
  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) return false;
  return accessContext.isOwner || accessContext.permissions.can_manage_employees === true;
}
