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
 * Page guard that keeps "no permission" apart from "not found".
 * Calls notFound() when the store does not exist, is closed, or the user is not part of it
 * (nothing is revealed to strangers). When the person does belong to the store but lacks
 * `requiredPermission`, it returns `hasPermission: false` so the page can show the
 * "Sin acceso" screen (StoreAccessDenied) instead of a misleading 404.
 *
 * @param subdomain - The store subdomain from the route params
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Permission key; owners always have it
 */
export async function checkStoreAccess(
  subdomain: string,
  userId: string,
  requiredPermission: keyof StoreEmployeePermissions,
): Promise<{ accessContext: StoreAccessContext; hasPermission: boolean }> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  return {
    accessContext,
    hasPermission: accessContext.isOwner || Boolean(accessContext.permissions[requiredPermission]),
  };
}

/**
 * Server action guard — resolves by store ID.
 * Throws Error (caught by actionWrapper) instead of notFound().
 * Also rejects mutations on disabled stores (non-owners) and closed stores (everyone).
 *
 * @param storeId - The store's ID (actions typically carry storeId, not subdomain)
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Optional permission key; employees lacking it are rejected
 *   with `errors.store.noPermission` (strangers get `errors.store.notFound`)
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

  // The person belongs to the store (it was found): say what is missing
  // instead of "Tienda no encontrada" (stage 20 manual test). Strangers still
  // get NOT_FOUND above, so nothing is revealed to them.
  if (requiredPermission && !accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
    throw new Error(STORE_ERROR_MESSAGES.NO_PERMISSION);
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
