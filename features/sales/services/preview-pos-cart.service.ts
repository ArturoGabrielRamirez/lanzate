import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getPosBranchDeliveryRatesData } from '@/features/sales/data/get-pos-branch-delivery-rates.data'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { pricePosCartService } from '@/features/sales/services/price-pos-cart.service'
import type { PosCartPreview, PreviewPosCartInput } from '@/features/sales/types/pos-cart-pricing.types'

/**
 * Preview POS Cart Service
 *
 * Prices the cart exactly like the sale transaction will (pricePosCartService,
 * same store configuration, campaigns evaluated now) without writing anything.
 * The POS screen shows these numbers everywhere: cart, summary, payment prefill,
 * MP QR amount and confirmation.
 *
 * @throws Error(NOT_FOUND) when the branch or a variant does not belong to the store
 */
export async function previewPosCartService({
  storeId,
  branchId,
  items,
  fulfillmentType,
  checkoutMode,
}: PreviewPosCartInput): Promise<PosCartPreview> {
  const [branch, context] = await Promise.all([
    getPosBranchDeliveryRatesData(branchId, storeId),
    getPosOrderContextData(storeId, branchId),
  ])
  if (!branch) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

  const { lines, totals } = await pricePosCartService({
    storeId,
    items,
    fulfillmentType,
    checkoutMode,
    branchFlatRate: branch.deliveryFlatRate,
    branchFreeAbove: branch.deliveryFreeAbove,
    context,
    at: new Date(),
  })

  return {
    lines: lines.map((line) => ({
      variantId: line.item.variantId,
      productId: line.item.productId,
      listPrice: line.listPrice,
      effectivePrice: line.effectivePrice,
      saleEventIds: line.saleEventIds,
      eventName: line.eventName,
    })),
    totals,
    minimumOrderAmount: checkoutMode === 'QUOTE' ? null : context.settings.minimumOrderAmount,
  }
}
