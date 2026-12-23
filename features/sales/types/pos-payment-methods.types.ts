import type { PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

export interface PosPaymentMethodsState {
  /** `${storeId}:${branchId}` the answer is for; null before the first request. */
  key: string | null
  /** 'loading' | 'ready' | 'error' | 'offline' (the 8b states, same meaning). */
  status: PosMethodsStatus
  /** Null in error / offline / while there is no answer for this key. */
  methods: BranchPaymentMethodRow[] | null
  /** Date.now() of the last answer with status 'ready' (the age of the data); null otherwise. */
  loadedAt: number | null
}

/** Why `ensureFresh` was called: the checkout is opening, or the person is about to (pointer / focus on «Cobrar»). */
export type PosCheckoutFreshReason = 'open' | 'intent'

/** What the context exposes: `status` / `methods` / `loadedAt` are ALWAYS those of the current key
 *  (another key's data is never read: it comes back as `loading`). */
export interface PosPaymentMethodsContextValue extends PosPaymentMethodsState {
  /** Called from an event handler, never from an effect: ask now what is missing, stale or failed. Never awaits. */
  ensureFresh: (reason?: PosCheckoutFreshReason) => void
  /** Ask again showing `loading` (keeps the previous list meanwhile): «Reintentar» and a rejected method. */
  reload: () => void
}
