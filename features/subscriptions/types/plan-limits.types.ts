/**
 * Plan limit overage types.
 *
 * An "overage" means a resource count that currently exceeds the active
 * plan's limit. This only happens after a downgrade/cancellation — creation
 * time checks (hasReached*Limit) already block new growth past the limit,
 * so an overage can only exist on resources created *before* the plan
 * dropped. Existing resources above the limit are intentionally
 * grandfathered, never auto-closed or deactivated
 * (docs/account-store-branch-lifecycle.md §7, #16) — these types exist only
 * to surface that state to the user, not to enforce anything.
 */

export interface LimitOverage {
  current: number;
  limit: number;
}

export interface StoreLimitOverages {
  storeId: string;
  storeName: string;
  branches?: LimitOverage;
  employees?: LimitOverage;
  products?: LimitOverage;
}

export interface PlanLimitOverages {
  stores?: LimitOverage;
  perStore: StoreLimitOverages[];
}
