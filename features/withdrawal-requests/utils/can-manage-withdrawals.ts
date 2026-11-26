/**
 * Who sees and handles the withdrawal requests: the owner and the employees who
 * can update orders, the same ones the new-request alert goes to.
 */
export function canManageWithdrawals(accessContext: { isOwner: boolean; permissions: { can_update_orders?: boolean } | null }): boolean {
  return accessContext.isOwner || Boolean(accessContext.permissions?.can_update_orders)
}
