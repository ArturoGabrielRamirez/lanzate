import type { MapCheckoutFormToOrderInputParams } from '@/features/sales/types/checkout-form.types'
import type { PosOrderInput } from '@/features/sales/types/order-creation.types'

export function mapCheckoutFormToOrderInput({
  formState,
  cartItems,
  storeId,
  branchId,
  clientReferenceId,
  posDeviceId,
  expectedTotal,
}: MapCheckoutFormToOrderInputParams): PosOrderInput {
  const {
    checkoutMode,
    payments,
    fulfillmentType,
    scheduledFor,
    pickupBranchId,
    deliveryAddress,
    customerName,
    customerEmail,
    customerPhone,
    notes,
  } = formState

  const orderInput: PosOrderInput = {
    storeId,
    branchId,
    clientReferenceId,
    posDeviceId,
    checkoutMode,
    items: cartItems.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      price: item.price,
      // What the cashier saw — the server compares it, never charges it
      expectedUnitPrice: item.eventPrice ?? item.price,
      expectedSaleEventIds: item.saleEventIds ?? [],
    })),
    expectedTotal,
  }

  // Customer info — only include non-empty values
  if (customerName.trim()) orderInput.customerName = customerName.trim()
  if (customerEmail.trim()) orderInput.customerEmail = customerEmail.trim()
  if (customerPhone.trim()) orderInput.customerPhone = customerPhone.trim()

  // Notes
  if (notes.trim()) {
    orderInput.notes = notes.trim()
  }

  // Payments — only include for modes that require payment
  const modesWithPayment = ['PAID', 'RESERVED', 'PREORDER'] as const
  if (modesWithPayment.includes(checkoutMode as typeof modesWithPayment[number]) && payments.length > 0) {
    orderInput.payments = payments.map((row) => ({
      method: row.method as 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER' | 'ACCOUNT' | 'MERCADOPAGO',
      amount: parseFloat(row.amount) || 0,
      // Which custom "Otro" method, and the name the cashier saw (sales-bajo-custom-method-surcharge.md)
      ...(row.method === 'OTHER' && row.customKey ? { customKey: row.customKey } : {}),
      ...(row.method === 'OTHER' && row.customKey && row.customLabel ? { customLabel: row.customLabel } : {}),
      ...(row.mpPaymentId ? { mpPaymentId: row.mpPaymentId } : {}),
      ...(row.mpPreferenceId ? { mpPreferenceId: row.mpPreferenceId } : {}),
    }))
  }

  // Fulfillment
  orderInput.fulfillmentType = fulfillmentType

  if (scheduledFor) {
    orderInput.scheduledFor = new Date(scheduledFor).toISOString()
  }

  if (fulfillmentType === 'PICKUP' && pickupBranchId) {
    orderInput.pickupBranchId = pickupBranchId
  }

  if (fulfillmentType === 'DELIVERY' && deliveryAddress.street.trim()) {
    orderInput.deliveryAddress = {
      street: deliveryAddress.street.trim(),
      city: deliveryAddress.city.trim(),
      country: deliveryAddress.country.trim(),
      ...(deliveryAddress.state.trim() && { state: deliveryAddress.state.trim() }),
      ...(deliveryAddress.zipCode.trim() && { zipCode: deliveryAddress.zipCode.trim() }),
      ...(deliveryAddress.notes.trim() && { notes: deliveryAddress.notes.trim() }),
    }
  }

  return orderInput
}
