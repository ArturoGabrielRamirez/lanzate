import { variantDisplaySku } from '@/features/products/utils/variant-display-sku'
import type { OrderRefundLine } from '@/features/sales/types/order-detail.types'
import type { SerializedOrderDetail } from '@/features/sales/utils/serialize-order-detail'

/** The order's lines as the refund dialog lists them, with what was already returned (audit A1). */
export function getOrderRefundLines(order: SerializedOrderDetail): OrderRefundLine[] {
  return order.items.map((item) => {
    const attributeValues = item.variant?.attributeValues.map((av) => av.attributeValue.value) ?? []
    return {
      orderItemId: item.id,
      productId: item.productId,
      productName: item.productNameSnapshot,
      variantLabel: attributeValues.length > 0 ? attributeValues.join(' / ') : null,
      sku: item.variantSkuSnapshot ?? (item.variant ? variantDisplaySku(item.variant) : null),
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
      lineTotal: item.lineTotal,
      canReturnToStock:
        !!item.variantId &&
        !item.isDigitalSnapshot &&
        (item.product?.trackInventory ?? false) &&
        (item.variant?.trackInventory ?? false),
    }
  })
}
