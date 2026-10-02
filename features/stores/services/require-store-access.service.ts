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
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import {
  getStoreAccessContextByIdData,
  getStoreAccessContextData,
} from '@/features/stores/data/get-store-access-context.data';

export async function requireStoreAccess(
  subdomain: string,
  userId: string,
  requiredPermission?: keyof StoreEmployeePermissions,
): Promise<StoreAccessContext> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    notFound();
  }

  // A closed store is gone, full stop — not even a read-only archive for the
  // owner. See the business-rule note on assertNotClosed below for why.
  if (accessContext.store.deletedAt) {
    notFound();
  }

  if (requiredPermission) {
    if (!accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
      notFound();
    }
  }

  return accessContext;
}

/**
 * Require Store Access — Server Action variant
 *
 * Same access resolution as requireStoreAccess, but for use inside 'use server'
 * actions instead of page/layout rendering: throws a regular Error (caught by
 * actionWrapper and turned into a `{ hasError: true }` response) instead of
 * calling notFound(), which only makes sense during a route render.
 *
 * Also rejects non-owners when the store is disabled (Store.isEnabled === false) —
 * mirrors the dashboard layout gate so a disabled store can't be mutated via a
 * stale tab or a direct action call, even though its UI is locked out.
 *
 * @param storeId - The store ID (actions typically carry storeId, not subdomain)
 * @param userId - The authenticated user's database ID
 * @param requiredPermission - Optional permission key; employees lacking it are rejected
 * @returns The resolved StoreAccessContext
 * @throws Error(STORE_ERROR_MESSAGES.NOT_FOUND) if the user has no relation to the store
 * @throws Error(STORE_ERROR_MESSAGES.DISABLED) if the store is disabled and the user isn't the owner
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
 * Require Store Access — Server Action variant, resolved by subdomain
 *
 * Same as requireStoreAccessForAction, for the rare action that receives the
 * store's subdomain instead of its storeId.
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
  if (!accessContext) {
    throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  }

  if (!accessContext.isOwner && !accessContext.store.isEnabled) {
    throw new Error(STORE_ERROR_MESSAGES.DISABLED);
  }

  if (requiredPermission) {
    if (!accessContext.isOwner && !accessContext.permissions[requiredPermission]) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }
  }

  return accessContext;
}

/**
 * Rejects a closed store (deletedAt set) for mutating actions — no owner
 * exemption, unlike the isEnabled/disabled check above. A closed store is
 * terminal (see deleteStoreService): there's nothing left to wind down, so
 * neither the owner nor an employee can mutate it any further.
 *
 * BUSINESS RULE: a closed store is not just unwritable, it's gone — no
 * read-only "archived" view either, not even for the owner. requireStoreAccess
 * (the page/layout guard, above) also calls notFound() on a closed store, no
 * exception. This used to be an aspiration only enforced here at the action
 * layer, with pages explicitly exempted — see the full reasoning in
 * docs/account-store-branch-lifecycle.md §2.2 for why that was dropped in
 * favor of full inaccessibility.
 */
function assertNotClosed(accessContext: StoreAccessContext): StoreAccessContext {
  if (accessContext.store.deletedAt) {
    throw new Error(STORE_ERROR_MESSAGES.CLOSED);
  }
  return accessContext;
}
