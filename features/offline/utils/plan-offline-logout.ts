export interface PlanOfflineLogoutInput {
  pendingCount: number
  online: boolean
}

export type OfflineLogoutPlan =
  | { kind: 'confirm'; keepQueue: true }
  | { kind: 'direct'; keepQueue: false }
  | { kind: 'local'; keepQueue: boolean }

export function planOfflineLogout({
  pendingCount,
  online,
}: PlanOfflineLogoutInput): OfflineLogoutPlan {
  if (!online) {
    return { kind: 'local', keepQueue: pendingCount > 0 }
  }

  if (pendingCount > 0) {
    return { kind: 'confirm', keepQueue: true }
  }

  return { kind: 'direct', keepQueue: false }
}
