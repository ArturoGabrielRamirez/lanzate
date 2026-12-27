import type { ServerResponse } from '@/features/global/types'
import type { PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

/**
 * What the request for the methods came back with (Promise.allSettled): the server's response, or a rejection.
 * `fromSavedAt` (ISO): the request got no response and this is the list saved on the device, built as a good
 * response so it is used like one; the provider keeps it as old data and asks again when it can.
 */
export type PosMethodsLoadOutcome = PromiseSettledResult<ServerResponse<BranchPaymentMethodRow[]>> & {
  fromSavedAt?: string
}

/**
 * Resolve POS Methods Load
 *
 * Turns the outcome of the payment-methods request into the checkout's state:
 * - ready: the server sent the list (it can be `[]`, which blocks the charge);
 * - error: the server answered with an error (no permission, closed store…): no
 *   methods are offered and a charge that needs one is not confirmed;
 * - offline: the request never got an answer (network, 5xx outside actionWrapper):
 *   `methods: null` makes the dialog offer all six and the server validates when charging.
 * `methods` is null in `error` and `offline`.
 */
export function resolvePosMethodsLoad(
  outcome: PosMethodsLoadOutcome,
): { status: Exclude<PosMethodsStatus, 'loading'>; methods: BranchPaymentMethodRow[] | null } {
  if (outcome.status === 'rejected') return { status: 'offline', methods: null }
  const result = outcome.value
  if (result.hasError || !result.payload) return { status: 'error', methods: null }
  return { status: 'ready', methods: result.payload }
}
