import type { ServerResponse } from '@/features/global/types'
import type { PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { PosMethodsLoadOutcome } from '@/features/sales/utils/resolve-pos-methods-load'

/**
 * To POS Methods Outcome
 *
 * Turns what `getPosStoreDataAction` came back with (asked for `paymentMethods`) into the
 * outcome `resolvePosMethodsLoad` expects, so it is reused as is:
 * - rejected promise: rejected (network, 5xx outside actionWrapper);
 * - the action failed as a whole (`hasError`, no payload): a response with an error;
 * - part `{ ok: true, value }`: a response with the list (it can be `[]`);
 * - part absent or `{ ok: false }`: a response with an error.
 */
export function toPosMethodsOutcome(settled: PromiseSettledResult<ServerResponse<PosStoreData>>): PosMethodsLoadOutcome {
  if (settled.status === 'rejected') return settled
  const response = settled.value
  const part = response.hasError ? undefined : response.payload?.paymentMethods
  if (part?.ok) return { status: 'fulfilled', value: { ...response, payload: part.value } }
  return { status: 'fulfilled', value: { ...response, hasError: true, payload: null } }
}
