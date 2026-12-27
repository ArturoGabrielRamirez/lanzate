export interface PlanOfflineLogoutInput {
  /** `null` = unknown (the queue could not be read): handled as "there may be pending work", never as none. */
  pendingCount: number | null
  online: boolean
}

export type OfflineLogoutPlan =
  | { kind: 'confirm'; keepQueue: true }
  | { kind: 'direct'; keepQueue: false }
  | { kind: 'local'; keepQueue: false }

export function planOfflineLogout({
  pendingCount,
  online,
}: PlanOfflineLogoutInput): OfflineLogoutPlan {
  // Only a known zero allows deleting the queue.
  const mayHavePending = pendingCount === null || pendingCount > 0

  // With or without a connection, pending (or unknown) work is always announced before leaving.
  if (mayHavePending) {
    return { kind: 'confirm', keepQueue: true }
  }

  if (!online) {
    return { kind: 'local', keepQueue: false }
  }

  return { kind: 'direct', keepQueue: false }
}
