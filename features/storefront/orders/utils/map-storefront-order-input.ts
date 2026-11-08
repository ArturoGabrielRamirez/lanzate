import type { OrderCreationInput, PosDeliveryAddress } from '@/features/sales/types/order-creation.types'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'

/**
 * Map Storefront Order Input
 *
 * Turns the checkout input into the input of the single sale transaction
 * (createOrderTransaction, point 12): an online order is a RESERVED sale with
 * no payments. Prices are never taken from the buyer — `price` is a reference
 * field the server ignores; expectedUnitPrice / expectedTotal /
 * expectedSurchargeTotal only let it detect that a campaign ended, a price
 * changed or the chosen method's surcharge changed (M22).
 */
export function mapStorefrontOrderInput(input: CreateStorefrontOrderInput): OrderCreationInput {
  const { fulfillment } = input

  return {
    storeId: input.storeId,
    branchId: input.branchId,
    items: input.items.map((item) => ({
      variantId: item.variantId,
      productId: item.productId,
      quantity: item.quantity,
      price: 0,
      expectedUnitPrice: item.expectedUnitPrice,
      expectedSaleEventIds: item.expectedSaleEventIds,
      expectedSaleEventId: item.expectedSaleEventId,
    })),
    clientReferenceId: input.clientReferenceId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    expectedTotal: input.expectedTotal,
    expectedSurchargeTotal: input.expectedSurchargeTotal,
    storefrontPaymentMethodId: input.paymentMethodId,
    checkoutMode: 'RESERVED',
    payments: [],
    // Undefined for an all-digital cart: the sale transaction decides (fase 2)
    fulfillmentType: fulfillment?.type,
    ...(fulfillment?.type === 'DELIVERY'
      ? { deliveryAddress: fulfillment.address as unknown as PosDeliveryAddress, deliveryNotes: fulfillment.deliveryNotes }
      : {}),
    ...(fulfillment?.type === 'PICKUP' ? { pickupNotes: fulfillment.pickupNotes } : {}),
  }
}
