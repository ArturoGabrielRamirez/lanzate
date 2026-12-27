import { getMyCashShiftService } from '@/features/cash-registers/services/get-my-cash-shift.service'
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available'
import type { StoreAccessContext } from '@/features/employees/types/employee.types'
import { findPosCheckoutSettingsData } from '@/features/sales/data/find-pos-checkout-settings.data'
import { getLastSaleNumberData } from '@/features/sales/data/get-last-sale-number.data'
import { getPosPaymentMethodsSectionData } from '@/features/sales/data/get-pos-payment-methods-section.data'
import { getPosStoreBranchesData } from '@/features/sales/data/get-pos-store-branches.data'
import { POS_STORE_SECTION_KEYS } from '@/features/sales/schemas/pos-startup.schema'
import type { PosSection, PosStoreData, PosStoreSectionKey } from '@/features/sales/types/pos-startup.types'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/** The errors `requireStoreAccessForAction` throws when the person has no access to a store. */
const ACCESS_ERROR_MESSAGES: readonly string[] = [
  STORE_ERROR_MESSAGES.NOT_FOUND,
  STORE_ERROR_MESSAGES.DISABLED,
  STORE_ERROR_MESSAGES.NO_PERMISSION,
  STORE_ERROR_MESSAGES.CLOSED,
]

/**
 * Resolve POS Store Access
 *
 * The access context to sell in a store (owner, or employee with `can_create_orders`),
 * or null when the person has no access. Only the four access errors become null:
 * anything else (a database failure) is rethrown, so it is never disguised as "no access".
 */
export async function resolvePosStoreAccess(storeId: string, userId: string): Promise<StoreAccessContext | null> {
  try {
    return await requireStoreAccessForAction(storeId, userId, 'can_create_orders')
  } catch (error) {
    if (error instanceof Error && ACCESS_ERROR_MESSAGES.includes(error.message)) return null
    throw error
  }
}

/** Runs one part; a failure is logged on the server and turned into `{ ok: false }`. */
function toSection<T>(key: PosStoreSectionKey, result: PromiseSettledResult<T>): PosSection<T> {
  if (result.status === 'fulfilled') return { ok: true, value: result.value }
  console.error(`[loadPosStoreSections] ${key} failed:`, result.reason)
  return { ok: false }
}

/**
 * Load POS Store Sections
 *
 * The store's data the POS needs, one part per key, all in parallel. Read-only: no
 * transaction, no writes (the checkout settings are read without `upsert`). The caller
 * has already checked the access that `accessContext` proves, so no part repeats it.
 * A failed part does not fail the others. `localShiftReference` only affects `cashShift`,
 * and `branchId` only `paymentMethods`.
 */
export async function loadPosStoreSections(
  accessContext: StoreAccessContext,
  userId: string,
  sections: readonly PosStoreSectionKey[] = POS_STORE_SECTION_KEYS,
  localShiftReference: string | null = null,
  branchId: string | null = null,
): Promise<PosStoreData> {
  const storeId = accessContext.store.id
  const wants = (key: PosStoreSectionKey) => sections.includes(key)
  const result: PosStoreData = { storeId }

  const tasks: Promise<void>[] = []

  if (wants('branches')) {
    tasks.push(
      Promise.allSettled([getPosStoreBranchesData(storeId)]).then(([r]) => {
        result.branches = toSection('branches', r)
      }),
    )
  }

  // Without cash registers available the client stays `unavailable`: the part is absent.
  if (wants('cashShift') && isCashRegistersAvailable(storeId)) {
    tasks.push(
      Promise.allSettled([getMyCashShiftService(storeId, userId, accessContext, localShiftReference)]).then(([r]) => {
        result.cashShift = { ...toSection('cashShift', r), askedReference: localShiftReference }
      }),
    )
  }

  if (wants('checkoutSettings')) {
    tasks.push(
      Promise.allSettled([findPosCheckoutSettingsData(storeId)]).then(([r]) => {
        result.checkoutSettings = toSection('checkoutSettings', r)
      }),
    )
  }

  if (wants('nextSaleNumber')) {
    tasks.push(
      Promise.allSettled([getLastSaleNumberData(storeId)]).then(([r]) => {
        result.nextSaleNumber = toSection('nextSaleNumber', r)
      }),
    )
  }

  // Only when asked for (never by the startup). Without a branch (the schema already forbids it) the part is `{ ok: false }`.
  if (wants('paymentMethods')) {
    tasks.push(
      Promise.allSettled([
        branchId ? getPosPaymentMethodsSectionData(storeId, branchId) : Promise.reject(new Error('branchId is required for paymentMethods')),
      ]).then(([r]) => {
        result.paymentMethods = toSection('paymentMethods', r)
      }),
    )
  }

  await Promise.all(tasks)
  return result
}
