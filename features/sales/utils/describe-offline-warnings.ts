import type { OfflineWarningMessage } from '@/features/sales/types/offline-queue.types'
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types'

/**
 * Describe Offline Warnings
 *
 * Turns the warnings the server recorded for an offline sale (CREATED event
 * metadata.offline.warnings) into i18n messages (keys under
 * store.sales.offline.warnings) the order detail shows in plain language.
 */
export function describeOfflineWarnings(warnings: OfflineSaleWarning[]): OfflineWarningMessage[] {
  return warnings.map((warning): OfflineWarningMessage => {
    switch (warning.code) {
      case 'PRICE_DIFFERENCE':
        return {
          key: 'priceDifference',
          values: { product: warning.productName, expected: warning.expected, charged: warning.charged },
        }
      case 'TOTAL_DIFFERENCE':
        return { key: 'totalDifference', values: { expected: warning.expected, charged: warning.charged } }
      case 'PAYMENT_SHORT':
        return { key: 'paymentShort', values: { missing: warning.missing } }
      case 'PAYMENT_OVER_NON_CASH':
        return { key: 'paymentOverNonCash', values: { excess: warning.excess } }
      case 'BELOW_MINIMUM':
        return { key: 'belowMinimum', values: { minimum: warning.minimum } }
      case 'METHOD_NOT_ENABLED':
        return { key: 'methodNotEnabled', values: { method: warning.method } }
      case 'QUEUED_TOO_OLD':
        return { key: 'queuedTooOld', values: { queuedAt: warning.queuedAt } }
      case 'PRODUCT_UNAVAILABLE':
        return { key: 'productUnavailable', values: { product: warning.productName } }
      case 'SURCHARGE_DIFFERENCE':
        return { key: 'surchargeDifference', values: { expected: warning.expected, charged: warning.charged } }
      case 'MP_NOT_VERIFIED':
        return { key: 'mpNotVerified', values: { mpPaymentId: warning.mpPaymentId, reason: warning.reason } }
      case 'PICKUP_BRANCH_UNAVAILABLE':
        return { key: 'pickupBranchUnavailable', values: {} }
      case 'DIGITAL_QUANTITY_ADJUSTED':
        return { key: 'digitalQuantityAdjusted', values: { product: warning.productName } }
      case 'DIGITAL_EMAIL_MISSING':
        return { key: 'digitalEmailMissing', values: {} }
      case 'CLOCK_AHEAD':
        return { key: 'clockAhead', values: { queuedAt: warning.queuedAt } }
      case 'STOCK_SHORT':
        return { key: 'stockShort', values: { product: warning.productName, count: warning.quantity } }
      case 'RESERVATIONS_UNCOVERED':
        return {
          key: 'reservationsUncovered',
          values: {
            product: warning.productName,
            count: warning.quantity,
            orders: warning.saleNumbers.map((n) => `#${n}`).join(', '),
          },
        }
      case 'PAY_LATER_NOT_ENABLED':
        return { key: 'payLaterNotEnabled', values: {} }
      case 'RESERVATION_WITHOUT_DEPOSIT':
        return { key: 'reservationWithoutDeposit', values: {} }
      case 'CASH_SHIFT_UNKNOWN':
        return { key: 'cashShiftUnknown', values: {} }
      case 'CASH_SHIFT_MISSING':
        return { key: 'cashShiftMissing', values: {} }
    }
  })
}
