import type { StorefrontBranch } from '@/features/storefront/types/storefront-branches.types'

type FulfillmentType = 'PICKUP' | 'DELIVERY'

export type CheckoutBranchSelection = {
  branchId: string | null
  fulfillmentType: FulfillmentType | null
}

export type ResolvedCheckoutBranchSelection = CheckoutBranchSelection & {
  /** True only when the buyer had chosen something and it had to change. */
  changed: boolean
}

/**
 * Picks the checkout's branch and fulfillment type after the branch list is
 * (re)loaded. Keeps what the buyer chose while it's still offered; falls back
 * to the first enabled branch and its first fulfillment type otherwise.
 */
export function resolveCheckoutBranchSelection(
  branches: StorefrontBranch[],
  current: CheckoutBranchSelection
): ResolvedCheckoutBranchSelection {
  const hadSelection = current.branchId !== null
  const currentBranch = branches.find((b) => b.branchId === current.branchId && !b.disabled)
  const branch = currentBranch ?? branches.find((b) => !b.disabled)

  if (!branch) {
    return { branchId: null, fulfillmentType: null, changed: hadSelection }
  }

  const keepsFulfillment =
    current.fulfillmentType !== null && branch.fulfillmentTypes.includes(current.fulfillmentType)
  const fulfillmentType = keepsFulfillment ? current.fulfillmentType : (branch.fulfillmentTypes[0] ?? null)

  return {
    branchId: branch.branchId,
    fulfillmentType,
    changed:
      hadSelection &&
      (branch.branchId !== current.branchId ||
        (current.fulfillmentType !== null && fulfillmentType !== current.fulfillmentType)),
  }
}
