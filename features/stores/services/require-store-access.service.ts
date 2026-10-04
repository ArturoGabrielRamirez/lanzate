/**
 * Require Store Access Service
 *
 * Guards store admin pages and server actions by verifying the current user
 * has access to the store. Optionally checks a specific permission for employees.
 *
 * Uses the React cache()-wrapped data functions so calling from both the layout
 * and an individual page/action incurs only one DB query per request.
 */

import { notFound } from 'next/navigation';

import type {
  StoreAccessContext,
  StoreEmployeePermissions,
} from '@/features/employees/types/employee.types';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import {
  getStoreAccessContextByIdData,
  getStoreAccessContextData,
} from '@/features/stores/data/get-store-access-context.data';

/**
 * Page/layout guard — resolves by subdomain.
 * Calls notFound() on no access or closed store. Suitable for RSC renders.
 *
 * @param subdomain - The store subdomain from the route params
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Optional permission key; employees lacking it get notFound()
 */
export async function requireStoreAccess(
  subdomain: string,
  userId: string,
  requiredPermission?: keyof StoreEmployeePermissions,
): Promise<StoreAccessContext> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) notFound();

  // A closed store is gone — not even a read-only archive for the owner.
  if (accessContext.store.deletedAt) notFound();

  if (requiredPermission && !accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
    notFound();
  }

  return accessContext;
}

/**
 * Server action guard — resolves by store ID.
 * Throws Error (caught by actionWrapper) instead of notFound().
 * Also rejects mutations on disabled stores (non-owners) and closed stores (everyone).
 *
 * @param storeId - The store's ID (actions typically carry storeId, not subdomain)
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Optional permission key; employees lacking it are rejected
 */
export async function requireStoreAccessForAction(
  storeId: string,
  userId: string,
  requiredPermission?: keyof StoreEmployeePermissions,
): Promise<StoreAccessContext> {
  const accessContext = await getStoreAccessContextByIdData(storeId, userId);
  return assertNotClosed(assertActionAccess(accessContext, requiredPermission));
}

/**
 * Server action guard — resolves by subdomain.
 * Same as requireStoreAccessForAction for the rare action that receives subdomain
 * instead of storeId.
 *
 * @param subdomain - The store's subdomain
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Optional permission key; employees lacking it are rejected
 */
export async function requireStoreAccessForActionBySubdomain(
  subdomain: string,
  userId: string,
  requiredPermission?: keyof StoreEmployeePermissions,
): Promise<StoreAccessContext> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);
  return assertNotClosed(assertActionAccess(accessContext, requiredPermission));
}

function assertActionAccess(
  accessContext: StoreAccessContext | null,
  requiredPermission?: keyof StoreEmployeePermissions,
): StoreAccessContext {
  if (!accessContext) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

  // Non-owners cannot mutate a disabled store (mirrors the dashboard layout gate).
  if (!accessContext.isOwner && !accessContext.store.isEnabled) {
    throw new Error(STORE_ERROR_MESSAGES.DISABLED);
  }

  if (requiredPermission && !accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
    throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  }

  return accessContext;
}

/**
 * Rejects any mutating action on a closed store — no owner exemption.
 * A closed store is terminal: nothing can be mutated further.
 */
function assertNotClosed(accessContext: StoreAccessContext): StoreAccessContext {
  if (accessContext.store.deletedAt) throw new Error(STORE_ERROR_MESSAGES.CLOSED);
  return accessContext;
}
