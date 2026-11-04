import type { ReactNode } from 'react';

/**
 * What the signed-in user can do with the batches of a store, as the pages work it out and the
 * batch rows read it: `canReport` is the owner or who has `can_manage_stock` (the action that
 * creates and edits a report asks for it), `canApprove` the owner or who has
 * `can_approve_batch_adjustments` (the one that approves it asks for that).
 */
export interface ExpiryPermissions {
  canReport: boolean;
  canApprove: boolean;
}

/** What `getExpiryPermissions` reads of the access context of a store (the owner has no permission row). */
export interface ExpiryAccessContext {
  isOwner: boolean;
  permissions: { can_manage_stock?: boolean | null; can_approve_batch_adjustments?: boolean | null } | null;
}

export interface ExpiryPermissionsProviderProps extends ExpiryPermissions {
  children: ReactNode;
}
