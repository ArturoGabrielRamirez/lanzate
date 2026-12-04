import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import type { PosBranch, PosStore } from '@/features/sales/types/pos.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

/** One part of the answer: a failure of one part does not take down the others. */
export type PosSection<T> = { ok: true; value: T } | { ok: false }

export type PosStoreSectionKey = 'branches' | 'cashShift' | 'checkoutSettings' | 'nextSaleNumber'

/** What depends on the store. Only the requested parts come back. */
export interface PosStoreData {
  storeId: string
  branches?: PosSection<PosBranch[]>
  /** Absent if the store has no cash registers available (`isCashRegistersAvailable`): the client stays `unavailable`. */
  cashShift?: PosSection<GetMyCashShiftResult> & { askedReference: string | null }
  /** A row for anyone who got this far (owner or employee with `can_create_orders`); defaults if the store never saved settings. */
  checkoutSettings?: PosSection<CheckoutSettingsRow>
  nextSaleNumber?: PosSection<number>
}

export interface PosStartup {
  stores: PosStore[]
  /** The store `data` was built for; null if the user has no stores. */
  storeId: string | null
  data: PosStoreData | null
  /** true if there are stores but none gave access (employee with every store disabled). */
  dataError?: boolean
}

/** Input of the startup service (the action's validated input plus the person). */
export interface GetPosStartupServiceInput {
  userId: string
  rememberedStoreId: string | null
  localShiftReference: string | null
}
