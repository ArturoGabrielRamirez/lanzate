/**
 * Require Store Access Service
 *
 * Guards store admin pages by verifying the current user has access to the store.
 * Calls notFound() if the user has no access (not owner, not active employee).
 * Optionally checks a specific permission for employees.
 *
 * Uses the React cache()-wrapped getStoreAccessContextData so calling this
 * from both the layout and an individual page incurs only one DB query.
 *
 * @param subdomain - The store subdomain from the route params
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Optional permission key; employees lacking it get notFound()
 * @returns The resolved StoreAccessContext
 */

import { notFound } from 'next/navigation';

import type {
  StoreAccessContext,
  StoreEmployeePermissions,
} from '@/features/employees/types/employee.types';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function requireStoreAccess(
  subdomain: string,
  userId: string,
  requiredPermission?: keyof StoreEmployeePermissions,
): Promise<StoreAccessContext> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    notFound();
  }

  if (requiredPermission) {
    if (!accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
      notFound();
    }
  }

  return accessContext;
}
