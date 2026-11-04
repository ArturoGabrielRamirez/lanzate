import type { ExpiryAccessContext, ExpiryPermissions } from '@/features/product-expiry/types/expiry-permissions.types';

/**
 * What the user can do with the batches of a store: the owner can everything; an employee reports
 * with `can_manage_stock` and approves with `can_approve_batch_adjustments`, which are separate
 * (the server actions ask for exactly these). No access context means no permissions.
 */
export function getExpiryPermissions(accessContext: ExpiryAccessContext | null | undefined): ExpiryPermissions {
  if (!accessContext) return { canReport: false, canApprove: false };

  return {
    canReport: accessContext.isOwner || accessContext.permissions?.can_manage_stock === true,
    canApprove: accessContext.isOwner || accessContext.permissions?.can_approve_batch_adjustments === true,
  };
}
