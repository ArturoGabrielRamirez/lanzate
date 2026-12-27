/**
 * Checkout summary items: "Pago" without connection and "Cliente" required (offline stage 4, UI fix)
 *
 * The REAL PaymentItem / CustomerItem, the real PosCheckoutProvider and the real Item; only the selected store is a stub.
 * - PaymentItem: `mpOffline` makes it blue (info), `role="status"` and "<medio> · Sin conexión"; without it
 *   it is the plain ghost item with only the method (as before). Spanish and English texts.
 * - CustomerItem: red (destructive) only when the store REQUIRES a customer and name, phone and email are empty.
 */

import { cleanup } from '@testing-library/react'
import { render as rtlRender } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'


import { render } from '@/__tests__/helpers/render-with-intl'
import { PosCheckoutProvider } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CHECKOUT_INITIAL_VALUES } from '@/features/sales/constants/checkout-form'
import type { PosCheckoutFormState } from '@/features/sales/types/checkout-form.types'
import en from '@/messages/en.json'

import type { ReactNode } from 'react'

let customerRequirement: 'NONE' | 'OPTIONAL' | 'REQUIRED' | undefined = 'OPTIONAL'

mock.module('@/features/sales/hooks/use-selected-store', () => ({
  useSelectedStore: () => ({ selectedStore: { id: 'store-1', customerRequirement }, setSelectedStore: () => {} }),
}))

const { PaymentItem } = await import('@/features/sales/components/checkout-form/item-suffixes/payment-item')
const { CustomerItem } = await import('@/features/sales/components/checkout-form/item-suffixes/customer-item')

afterEach(cleanup)

const CASH_ROW = { id: 'r1', method: 'CASH' as const, amount: '1000.00' }
const MP_ROW = { id: 'r1', method: 'MERCADOPAGO' as const, amount: '1000.00' }

function withValues(values: Partial<PosCheckoutFormState>, children: ReactNode) {
  return <PosCheckoutProvider initialValues={{ ...CHECKOUT_INITIAL_VALUES, ...values }}>{children}</PosCheckoutProvider>
}

const LABELS = { CASH: 'Efectivo', MERCADOPAGO: 'Mercado Pago' }

function paymentItem(props: { mpOffline?: boolean; row?: typeof CASH_ROW | typeof MP_ROW } = {}) {
  const { row = MP_ROW, mpOffline } = props
  return withValues(
    { payments: [row] },
    <PaymentItem
      orderTotal={1000}
      branchPaymentMethods={null}
      activeMethods={['CASH', 'MERCADOPAGO']}
      methodLabels={LABELS}
      multiplePaymentsEnabled={false}
      methodsStatus="ready"
      mpOffline={mpOffline}
    />,
  )
}

function itemEl(view: ReturnType<typeof render>) {
  return view.container.querySelector('[data-slot="item"]') as HTMLElement
}

describe('PaymentItem with Mercado Pago and no connection', () => {
  it('mpOffline: blue (info), role status and "<medio> · Sin conexión"', () => {
    const view = render(paymentItem({ mpOffline: true }))

    const status = view.getByRole('status')
    expect(status.textContent).toContain('Mercado Pago · Sin conexión')
    expect(status.className).toContain('bg-blue-500/10')
    expect(status.className).not.toContain('destructive')
  })

  it('without mpOffline: ghost item, only the method, no status role and no blue', () => {
    const view = render(paymentItem({ mpOffline: false }))

    expect(view.queryByRole('status')).toBeNull()
    const el = itemEl(view)
    expect(el.textContent).toContain('Mercado Pago')
    expect(el.textContent).not.toContain('Sin conexión')
    expect(el.className).not.toContain('bg-blue-500/10')
  })

  it('without the prop at all it is the same as false', () => {
    const view = render(paymentItem())

    expect(view.queryByRole('status')).toBeNull()
    expect(itemEl(view).textContent).not.toContain('Sin conexión')
  })

  it('mpOffline with a cash row says "Efectivo · Sin conexión" (the flag decides, the caller checks the method)', () => {
    const view = render(paymentItem({ mpOffline: true, row: CASH_ROW }))
    expect(view.getByRole('status').textContent).toContain('Efectivo · Sin conexión')
  })

  it('English: "<method> · No connection" text of offline.pos.mpOfflineShort', () => {
    const view = rtlRender(paymentItem({ mpOffline: true }), {
      wrapper: ({ children }) => (
        <NextIntlClientProvider locale="en" messages={en}>
          {children}
        </NextIntlClientProvider>
      ),
    })
    const text = view.getByRole('status').textContent ?? ''
    expect(text).toContain(` · ${en.offline.pos.mpOfflineShort}`)
    expect(text).not.toContain('Sin conexión')
  })
})

describe('CustomerItem red state', () => {
  function customerItem(values: Partial<PosCheckoutFormState> = {}) {
    return withValues(values, <CustomerItem />)
  }

  it('REQUIRED and nothing filled in: destructive', () => {
    customerRequirement = 'REQUIRED'
    const el = itemEl(render(customerItem()))
    expect(el.className).toContain('border-destructive/30')
  })

  it.each([
    ['name', { customerName: 'Ana' }],
    ['phone', { customerPhone: '1155550000' }],
    ['email', { customerEmail: 'ana@example.com' }],
  ] as const)('REQUIRED with only the %s filled in: not red', (_label, values) => {
    customerRequirement = 'REQUIRED'
    const el = itemEl(render(customerItem(values)))
    expect(el.className).not.toContain('border-destructive/30')
  })

  it('OPTIONAL and empty: not red', () => {
    customerRequirement = 'OPTIONAL'
    const el = itemEl(render(customerItem()))
    expect(el.className).not.toContain('border-destructive/30')
  })

  it('no store loaded (undefined requirement) and empty: not red', () => {
    customerRequirement = undefined
    const el = itemEl(render(customerItem()))
    expect(el.className).not.toContain('border-destructive/30')
  })

  it('NONE: the item is not shown at all', () => {
    customerRequirement = 'NONE'
    const view = render(customerItem())
    expect(view.container.querySelector('[data-slot="item"]')).toBeNull()
  })
})
