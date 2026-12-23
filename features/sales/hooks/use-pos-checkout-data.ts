'use client'

import { usePosPaymentMethods } from '@/features/sales/hooks/use-pos-payment-methods'
import { usePosStartup } from '@/features/sales/hooks/use-pos-startup'

/**
 * Use POS Checkout Data
 *
 * What the checkout dialog reads: the payment methods (from the provider, tied to the till's
 * branch) and the settings and next sale number (from the startup state, never another store's).
 * Read only: no effects, no requests. Fast-load spec 4.7.
 */
export function usePosCheckoutData(storeId: string) {
  const methods = usePosPaymentMethods()
  const { storeData, savedAt } = usePosStartup()
  const startupData = storeData && storeData.storeId === storeId ? storeData : null
  return {
    checkoutSettings: startupData?.checkoutSettings ?? null,
    orderNumber: startupData?.nextSaleNumber ?? null,
    branchPaymentMethods: methods.methods,
    methodsStatus: methods.status,
    reloadMethods: methods.reload,
    // Something on screen comes from the copy saved on the device (no connection)
    usingSavedData: !!savedAt,
  }
}
