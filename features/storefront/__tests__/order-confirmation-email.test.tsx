/**
 * Order confirmation email, without a database or a mail provider:
 * - buildOrderConfirmationEmailProps: lines, payment block, delivery and digital notes;
 * - OrderConfirmationEmail: renders the order, the payment block and both links;
 * - sendOrderConfirmationEmailService: who gets it, and that a failure never throws.
 */

import { render } from '@react-email/render'
import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { OrderTrackingData } from '@/features/storefront/types/tracking.types'

const state = {
  recipient: {
    customerEmail: 'ana@mail.com',
    customerName: 'Ana',
    storeName: 'Mi Tienda',
    storeSubdomain: 'mitienda',
  } as { customerEmail: string; customerName: string | null; storeName: string; storeSubdomain: string } | null,
  tracking: null as OrderTrackingData | null,
  sendError: null as Error | null,
  sent: [] as Array<{ to: string; subject: string }>,
}

mock.module('@/features/storefront/orders/data/get-order-confirmation-recipient.data', () => ({
  getOrderConfirmationRecipientData: async () => state.recipient,
}))
mock.module('@/features/storefront/orders/data/get-storefront-order-tracking.data', () => ({
  getStorefrontOrderTrackingData: async () => state.tracking,
}))
mock.module('@/features/global/services/email.service', () => ({
  sendEmail: async (params: { to: string; subject: string }) => {
    if (state.sendError) throw state.sendError
    state.sent.push(params)
  },
}))

const { buildOrderConfirmationEmailProps } = await import('@/features/storefront/orders/utils/build-order-confirmation-email-props')
const { OrderConfirmationEmail } = await import('@/features/global/components/email-templates/OrderConfirmationEmail')
const { withEmailLocale } = await import('@/features/storefront/orders/utils/with-email-locale')
const { sendOrderConfirmationEmailService } = await import('@/features/storefront/orders/services/send-order-confirmation-email.service')

function tracking(overrides: Partial<OrderTrackingData> = {}): OrderTrackingData {
  return {
    orderId: 'order-1',
    saleNumber: 12,
    lifecycleStatus: 'OPEN',
    paymentStatus: 'UNPAID',
    fulfillmentType: 'PICKUP',
    downloads: [],
    branchName: 'Sucursal Centro',
    branchPhone: '221 555 0000',
    currency: 'ARS',
    subtotal: 10000,
    discountTotal: 0,
    taxTotal: 0,
    shippingTotal: 0,
    surchargeTotal: 0,
    total: 10000,
    items: [{ productName: 'Remera roja', quantity: 2, unitPrice: 5000, lineGross: 10000, lineDiscount: 0, lineTotal: 10000, campaignName: null }],
    events: [],
    payments: [],
    paymentMethod: null,
    canClaimAccount: false,
    balanceDue: 10000,
    canPayWithMercadoPago: false,
    reservationExpiresAt: null,
    expiredUnpaid: false,
    ...overrides,
  }
}

const urls = { orderUrl: 'https://mitienda.lanzate.app/s/mitienda/orders/order-1', withdrawalUrl: 'https://mitienda.lanzate.app/s/mitienda/withdrawal?order=order-1' }
const build = (t: OrderTrackingData) => buildOrderConfirmationEmailProps({ tracking: t, customerName: 'Ana', storeName: 'Mi Tienda', ...urls })

beforeEach(() => {
  state.recipient = { customerEmail: 'ana@mail.com', customerName: 'Ana', storeName: 'Mi Tienda', storeSubdomain: 'mitienda' }
  state.tracking = tracking()
  state.sendError = null
  state.sent = []
})

describe('buildOrderConfirmationEmailProps', () => {
  it('pads the number and lists the items with their amount', () => {
    const props = build(tracking())
    expect(props.orderNumber).toBe('0012')
    expect(props.items).toHaveLength(1)
    expect(props.items[0].label).toBe('2 × Remera roja')
    expect(props.items[0].amount).toContain('10.000')
  })

  it('shows only the totals lines that apply, with the total highlighted', () => {
    const plain = build(tracking()).totals.map((row) => row.label)
    expect(plain).toEqual(['Subtotal', 'Total'])
    const full = build(tracking({ discountTotal: 500, taxTotal: 100, shippingTotal: 800, surchargeTotal: 50, total: 10450 })).totals
    expect(full.map((row) => row.label)).toEqual(['Subtotal', 'Descuento', 'Impuestos', 'Envío', 'Recargo por medio de pago', 'Total'])
    expect(full[full.length - 1].highlight).toBe(true)
  })

  it('says paid when nothing is owed', () => {
    expect(build(tracking({ paymentStatus: 'PAID', balanceDue: 0 })).payment).toEqual({ kind: 'PAID' })
  })

  it('offers Mercado Pago with the reservation deadline', () => {
    const payment = build(tracking({ canPayWithMercadoPago: true, reservationExpiresAt: '2026-11-26T15:00:00.000Z' })).payment
    expect(payment.kind).toBe('MERCADOPAGO')
    if (payment.kind === 'MERCADOPAGO') {
      expect(payment.amount).toContain('10.000')
      expect(payment.deadline).toContain('2026')
    }
  })

  it('gives the account data for a transfer, leaving out what is empty', () => {
    const payment = build(
      tracking({ paymentMethod: { type: 'TRANSFER', label: null, alias: 'mi.tienda', cbu: '000123', bank: null, accountHolder: 'Mi Tienda SRL', qrImageUrl: null, aliasMp: null } }),
    ).payment
    expect(payment.kind).toBe('TRANSFER')
    if (payment.kind === 'TRANSFER') expect(payment.rows.map((row) => row.label)).toEqual(['Alias', 'CBU', 'Titular'])
  })

  it('falls back to paying in person', () => {
    expect(build(tracking({ paymentMethod: { type: 'CASH', label: null, alias: null, cbu: null, bank: null, accountHolder: null, qrImageUrl: null, aliasMp: null } })).payment.kind).toBe(
      'ON_DELIVERY',
    )
  })

  it('writes the pickup or delivery sentence and none for a digital order', () => {
    expect(build(tracking()).fulfillmentNote).toBe('Retirás tu pedido en Sucursal Centro.')
    expect(build(tracking({ fulfillmentType: 'DELIVERY' })).fulfillmentNote).toBe('Te lo enviamos desde Sucursal Centro.')
    expect(build(tracking({ fulfillmentType: null })).fulfillmentNote).toBeNull()
  })

  it('warns about digital downloads only while the order is unpaid', () => {
    const downloads = [{ productName: 'Guía', state: 'PENDING' as const, url: null }]
    expect(build(tracking({ downloads })).digitalNote).not.toBeNull()
    expect(build(tracking({ downloads, balanceDue: 0, paymentStatus: 'PAID' })).digitalNote).toBeNull()
  })
})

describe('OrderConfirmationEmail', () => {
  it('draws the order, the payment block and both links', async () => {
    const html = await render(OrderConfirmationEmail(build(tracking({ canPayWithMercadoPago: true }))))
    expect(html).toContain('#0012')
    expect(html).toContain('Remera roja')
    expect(html).toContain('Todavía falta el pago')
    expect(html).toContain('Retirás tu pedido en Sucursal Centro.')
    expect(html).toContain(urls.orderUrl)
    expect(html).toContain(urls.withdrawalUrl)
  })

  it('shows the transfer account data', async () => {
    const html = await render(
      OrderConfirmationEmail(
        build(tracking({ paymentMethod: { type: 'TRANSFER', label: null, alias: 'mi.tienda', cbu: null, bank: null, accountHolder: null, qrImageUrl: null, aliasMp: null } })),
      ),
    )
    expect(html).toContain('mi.tienda')
    expect(html).toContain('Hacé una transferencia')
  })
})

describe('sendOrderConfirmationEmailService', () => {
  it('sends the mail to the buyer with the order number in the subject', async () => {
    const sent = await sendOrderConfirmationEmailService('order-1')
    expect(sent).toBe(true)
    expect(state.sent).toHaveLength(1)
    expect(state.sent[0]).toMatchObject({ to: 'ana@mail.com', subject: 'Recibimos tu pedido #0012 en Mi Tienda' })
  })

  it('sends nothing when the order has no email', async () => {
    state.recipient = null
    expect(await sendOrderConfirmationEmailService('order-1')).toBe(false)
    expect(state.sent).toHaveLength(0)
  })

  it('sends nothing when the tracking data cannot be read', async () => {
    state.tracking = null
    expect(await sendOrderConfirmationEmailService('order-1')).toBe(false)
    expect(state.sent).toHaveLength(0)
  })

  it('never throws when the mail provider fails', async () => {
    state.sendError = new Error('Resend down')
    await expect(sendOrderConfirmationEmailService('order-1')).resolves.toBe(false)
  })
})

describe('withEmailLocale', () => {
  it('puts the mail language in front of the path and keeps the query', () => {
    expect(withEmailLocale('https://mitienda.lanzate.app/s/mitienda/orders/order-1')).toBe('https://mitienda.lanzate.app/es/s/mitienda/orders/order-1')
    expect(withEmailLocale('http://mitienda.localhost:3000/s/mitienda/withdrawal?order=o1')).toBe('http://mitienda.localhost:3000/es/s/mitienda/withdrawal?order=o1')
  })
})
