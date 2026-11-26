import type { OrderConfirmationEmailProps, OrderConfirmationPayment } from '@/features/global/types/email.types'
import { formatCurrency } from '@/features/global/utils/format-currency'
import {
  ORDER_CONFIRMATION_ACCOUNT_LABELS,
  ORDER_CONFIRMATION_DEADLINE_LOCALE,
  ORDER_CONFIRMATION_DEADLINE_TIME_ZONE,
  ORDER_CONFIRMATION_DIGITAL_NOTE,
  ORDER_CONFIRMATION_FULFILLMENT_NOTES,
  ORDER_CONFIRMATION_TOTAL_LABELS,
} from '@/features/storefront/orders/constants/order-confirmation-email.constants'
import type { BuildOrderConfirmationEmailInput } from '@/features/storefront/orders/types/order-confirmation-email.types'
import type { OrderTrackingData } from '@/features/storefront/types/tracking.types'

function formatDeadline(iso: string | null): string | null {
  if (!iso) return null
  return new Intl.DateTimeFormat(ORDER_CONFIRMATION_DEADLINE_LOCALE, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: ORDER_CONFIRMATION_DEADLINE_TIME_ZONE,
  })
    .format(new Date(iso))
    .replace(/\s/g, ' ')
}

function buildPayment(tracking: OrderTrackingData): OrderConfirmationPayment {
  if (tracking.balanceDue <= 0) return { kind: 'PAID' }

  const amount = formatCurrency(tracking.balanceDue, 'es-AR', tracking.currency)
  const deadline = formatDeadline(tracking.reservationExpiresAt)

  if (tracking.canPayWithMercadoPago) return { kind: 'MERCADOPAGO', amount, deadline }

  const method = tracking.paymentMethod
  // Typed wide on purpose: the labels are literals and the values can be null until the empty ones are filtered out
  const accountRows: { label: string; value: string | null }[] = method
    ? [
        { label: ORDER_CONFIRMATION_ACCOUNT_LABELS.alias, value: method.alias },
        { label: ORDER_CONFIRMATION_ACCOUNT_LABELS.cbu, value: method.cbu },
        { label: ORDER_CONFIRMATION_ACCOUNT_LABELS.bank, value: method.bank },
        { label: ORDER_CONFIRMATION_ACCOUNT_LABELS.accountHolder, value: method.accountHolder },
      ]
    : []
  const rows = accountRows.filter((row): row is { label: string; value: string } => Boolean(row.value))
  if (rows.length > 0) return { kind: 'TRANSFER', amount, deadline, rows }

  return { kind: 'ON_DELIVERY', amount }
}

function buildTotals(tracking: OrderTrackingData): OrderConfirmationEmailProps['totals'] {
  const money = (amount: number) => formatCurrency(amount, 'es-AR', tracking.currency)
  return [
    { label: ORDER_CONFIRMATION_TOTAL_LABELS.subtotal, value: money(tracking.subtotal) },
    ...(tracking.discountTotal > 0 ? [{ label: ORDER_CONFIRMATION_TOTAL_LABELS.discount, value: `- ${money(tracking.discountTotal)}` }] : []),
    ...(tracking.taxTotal > 0 ? [{ label: ORDER_CONFIRMATION_TOTAL_LABELS.tax, value: money(tracking.taxTotal) }] : []),
    ...(tracking.shippingTotal > 0 ? [{ label: ORDER_CONFIRMATION_TOTAL_LABELS.shipping, value: money(tracking.shippingTotal) }] : []),
    ...(tracking.surchargeTotal > 0 ? [{ label: ORDER_CONFIRMATION_TOTAL_LABELS.surcharge, value: money(tracking.surchargeTotal) }] : []),
    { label: ORDER_CONFIRMATION_TOTAL_LABELS.total, value: money(tracking.total), highlight: true },
  ]
}

function buildFulfillmentNote(tracking: OrderTrackingData): string | null {
  if (tracking.fulfillmentType === 'PICKUP') return ORDER_CONFIRMATION_FULFILLMENT_NOTES.pickup(tracking.branchName)
  if (tracking.fulfillmentType === 'DELIVERY') return ORDER_CONFIRMATION_FULFILLMENT_NOTES.delivery(tracking.branchName)
  return null
}

/**
 * The content of the order confirmation email, from the same data the order's
 * tracking page shows (so the mail and the page never disagree). Amounts and
 * dates come already formatted: the template only draws.
 */
export function buildOrderConfirmationEmailProps({ tracking, customerName, storeName, orderUrl, withdrawalUrl }: BuildOrderConfirmationEmailInput): OrderConfirmationEmailProps {
  return {
    customerName,
    storeName,
    orderNumber: String(tracking.saleNumber).padStart(4, '0'),
    items: tracking.items.map((item) => ({
      label: `${item.quantity} × ${item.productName}`,
      amount: formatCurrency(item.lineTotal, 'es-AR', tracking.currency),
    })),
    totals: buildTotals(tracking),
    payment: buildPayment(tracking),
    fulfillmentNote: buildFulfillmentNote(tracking),
    digitalNote: tracking.downloads.length > 0 && tracking.balanceDue > 0 ? ORDER_CONFIRMATION_DIGITAL_NOTE : null,
    contactPhone: tracking.branchPhone,
    orderUrl,
    withdrawalUrl,
  }
}
