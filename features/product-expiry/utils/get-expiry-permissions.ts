import type { ExpiryPermissions } from '@/features/product-expiry/types/expiry-permissions.types';

interface AccessContextLike {
  isOwner: boolean;
  /** Null for the owner, who has no permission row. */
  permissions: { can_manage_stock?: boolean | null; can_approve_batch_adjustments?: boolean | null } | null;
}

/**
 * What the user can do with the batches of a store: the owner can everything; an employee reports
 * with `can_manage_stock` and approves with `can_approve_batch_adjustments`, which are separate
 * (the server actions ask for exactly these). No access context means no permissions.
 */
export function getExpiryPermissions(accessContext: AccessContextLike | null | undefined): ExpiryPermissions {
  if (!accessContext) return { canReport: false, canApprove: false };

  return {
    canReport: accessContext.isOwner || accessContext.permissions?.can_manage_stock === true,
    canApprove: accessContext.isOwner || accessContext.permissions?.can_approve_batch_adjustments === true,
  };
}
