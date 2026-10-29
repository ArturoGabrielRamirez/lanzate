/**
 * Receipt Lines Tests (point 7)
 *
 * - getLineCampaigns: reads, from the order's CREATED event, the campaign name
 *   applied to each order line (snapshot at sale time).
 * - buildReceiptLines: each line at list price (gross) with its discount below,
 *   so the lines add up to the subtotal and subtotal − discount + tax + shipping
 *   = total. Orders that do not add up are shown as stored and flagged.
 * - getCashTendered: what the customer handed over in cash (change kept apart).
 */

import { describe, expect, it } from 'bun:test'

import { getLineCampaigns } from '@/features/sales/utils/line-campaigns'
import { getCashTendered } from '@/features/sales/utils/payment-metadata.utils'
import { buildReceiptLines } from '@/features/sales/utils/receipt-lines'

const created = (metadata: unknown) => ({ type: 'CREATED', metadata })

describe('getLineCampaigns', () => {
  it('maps order line ids to the campaign name saved at sale time', () => {
    const campaigns = getLineCampaigns([
      created({ channel: 'POS', lineCampaigns: { 'item-1': [{ saleEventId: 'e-20', name: 'Finde 20%' }] } }),
    ])
    expect(campaigns.get('item-1')).toBe('Finde 20%')
    expect(campaigns.has('item-2')).toBe(false)
  })

  it('joins the names of chained campaigns (D1)', () => {
    const campaigns = getLineCampaigns([
      created({
        channel: 'POS',
        lineCampaigns: { 'item-1': [{ saleEventId: 'e-10', name: 'Tienda 10%' }, { saleEventId: 'e-20', name: 'Remera 20%' }] },
      }),
    ])
    expect(campaigns.get('item-1')).toBe('Tienda 10% + Remera 20%')
  })

  it('reads the single-object snapshot of orders created before D1', () => {
    const campaigns = getLineCampaigns([
      created({ channel: 'POS', lineCampaigns: { 'item-1': { saleEventId: 'e-20', name: 'Finde 20%' } } }),
    ])
    expect(campaigns.get('item-1')).toBe('Finde 20%')
  })

  it('is empty for legacy orders without lineCampaigns', () => {
    expect(getLineCampaigns([created({ channel: 'POS', saleEventIds: ['e-20'] })]).size).toBe(0)
  })

  it('is empty when there is no CREATED event', () => {
    expect(getLineCampaigns([{ type: 'PAYMENT_UPDATED', metadata: null }]).size).toBe(0)
  })
})

describe('buildReceiptLines', () => {
  const order = {
    items: [
      { id: 'item-1', quantity: 1, unitPrice: 1000, lineDiscount: 200, lineTotal: 800 },
      { id: 'item-2', quantity: 2, unitPrice: 300, lineDiscount: 0, lineTotal: 600 },
    ],
    subtotal: 1600,
    discountTotal: 200,
    taxTotal: 294,
    shippingTotal: 500,
    total: 2194,
  }

  it('shows each line at list price with its discount and campaign below', () => {
    const { lines } = buildReceiptLines(order, new Map([['item-1', 'Finde 20%']]))
    expect(lines[0]).toEqual({ id: 'item-1', quantity: 1, unitPrice: 1000, lineGross: 1000, lineDiscount: 200, lineNet: 800, campaignName: 'Finde 20%' })
    expect(lines[1]).toEqual({ id: 'item-2', quantity: 2, unitPrice: 300, lineGross: 600, lineDiscount: 0, lineNet: 600, campaignName: null })
  })

  it('adds up: lines = subtotal and subtotal − discount + tax + shipping = total', () => {
    expect(buildReceiptLines(order, new Map()).isConsistent).toBe(true)
  })

  it('flags a legacy order whose subtotal was stored already discounted, without changing numbers', () => {
    const legacy = { ...order, subtotal: 1400, total: 1994 }
    const result = buildReceiptLines(legacy, new Map())
    expect(result.isConsistent).toBe(false)
    expect(result.lines[0].lineGross).toBe(1000)
  })
})

describe('getCashTendered', () => {
  it('returns what the customer handed over', () => {
    expect(getCashTendered({ tendered: 1500, change: 500 })).toBe(1500)
  })

  it('is undefined for payments without change metadata', () => {
    expect(getCashTendered(null)).toBeUndefined()
    expect(getCashTendered({ aliasSnapshot: 'mi.alias' })).toBeUndefined()
  })
})
