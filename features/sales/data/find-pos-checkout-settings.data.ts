import { formatCheckoutSettingsRow, CHECKOUT_SETTINGS_SELECT } from '@/features/stores/data/get-checkout-settings.data'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'
import { prisma } from '@/lib/prisma'

/**
 * Find POS Checkout Settings Data
 *
 * The store's checkout settings for the POS (minimum amount, fiado, multiple
 * payments, reservations). Reads without writing: a store that never saved its
 * settings gets the defaults (same values as the `create` of
 * getCheckoutSettingsData and the column `@default`s of StoreCheckoutSettings),
 * with `id: ''` because no row exists. Same criterion as isGuestCheckoutAllowedData.
 */
export async function findPosCheckoutSettingsData(storeId: string): Promise<CheckoutSettingsRow> {
  const row = await prisma.storeCheckoutSettings.findUnique({
    where: { storeId },
    select: CHECKOUT_SETTINGS_SELECT,
  })
  if (row) return formatCheckoutSettingsRow(row)

  return {
    id: '',
    storeId,
    multiplePaymentsEnabled: false,
    perBranchPaymentMethods: true,
    payLaterEnabled: true,
    reservationsEnabled: true,
    fiadoEnabled: false,
    allowGuestCheckout: true,
    minimumOrderAmount: null,
    maximumOrderAmount: null,
    shippingFlatRate: null,
    shippingFreeAbove: null,
    reservationMinutesMercadoPago: 30,
    reservationHoursOther: 48,
  }
}
