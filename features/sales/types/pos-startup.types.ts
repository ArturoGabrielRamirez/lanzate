import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import type { PosBranch, PosBranchesStatus, PosStore } from '@/features/sales/types/pos.types'
import type { PosMethodsLoadOutcome } from '@/features/sales/utils/resolve-pos-methods-load'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

/** One part of the answer: a failure of one part does not take down the others. */
export type PosSection<T> = { ok: true; value: T } | { ok: false }

export type PosStoreSectionKey = 'branches' | 'cashShift' | 'checkoutSettings' | 'nextSaleNumber' | 'paymentMethods'

/** What depends on the store. Only the requested parts come back. */
export interface PosStoreData {
  storeId: string
  branches?: PosSection<PosBranch[]>
  /** Absent if the store has no cash registers available (`isCashRegistersAvailable`): the client stays `unavailable`. */
  cashShift?: PosSection<GetMyCashShiftResult> & { askedReference: string | null }
  /** A row for anyone who got this far (owner or employee with `can_create_orders`); defaults if the store never saved settings. */
  checkoutSettings?: PosSection<CheckoutSettingsRow>
  nextSaleNumber?: PosSection<number>
  /** Only when asked for (never by the startup): the enabled methods of the `branchId` that was sent, `internalNote` stripped. */
  paymentMethods?: PosSection<BranchPaymentMethodRow[]>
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

/** `'loading'` until the startup answered; `'error'` if it failed as a whole (no store is chosen). */
export type PosStartupStatus = 'loading' | 'ready' | 'error'

/** What the client holds of the chosen store (provider state, fast-load spec 6.1). */
export interface PosStoreDataState {
  storeId: string
  /** `'loading'` while the store's data is on its way; `'error'` if it failed (the shift seed then is `result: null`). */
  status: 'loading' | 'ready' | 'error'
  branches: PosBranch[]
  branchesStatus: Exclude<PosBranchesStatus, 'idle'>
  checkoutSettings: CheckoutSettingsRow | null
  nextSaleNumber: number | null
  /** The startup's answer for the cash shift; `result: null` if that part failed or was not available. */
  shiftSeed: { result: GetMyCashShiftResult | null; askedReference: string | null }
}

export interface RefreshCheckoutDataInput {
  storeId: string
  /** The till's branch: the answer carries the payment methods of this branch. */
  branchId: string
  /** true: also ask for the settings and the sale number (a refresh); false: only the methods (the preload). */
  withCheckoutData: boolean
}

export interface PosStartupContextValue {
  startup: PosStartupStatus
  stores: PosStore[]
  /** Supabase user of the local session: the key of the remembered store and branch. */
  ownerId: string | null
  /** The data of the chosen store; null before the first answer. A state of another store is never read as the current one. */
  storeData: PosStoreDataState | null
  /** Asks for the branches of the chosen store again (after an `error`). */
  reloadBranches: () => void
  /** Asks for the next sale number again (after a sale). */
  refreshSaleNumber: () => Promise<void>
  /**
   * One `getPosStoreDataAction`: the payment methods (returned to the caller) and, with
   * `withCheckoutData`, the settings and the sale number (applied to `storeData`).
   * `null`: nothing was asked (no data for that store).
   */
  refreshCheckoutData: (input: RefreshCheckoutDataInput) => Promise<PosMethodsLoadOutcome | null>
}
