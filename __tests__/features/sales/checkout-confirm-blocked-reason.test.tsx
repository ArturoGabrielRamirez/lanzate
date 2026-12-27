/**
 * "Confirmar venta" tooltip: why the button is disabled (offline stage 4, UI fix)
 *
 * The REAL PosCheckoutFormContent with the real provider and the real texts; the data hooks (checkout data, cash shift,
 * pickup stock, branches, selected store/branch), the form body (CheckoutSingleStep) and `ActionButton` (it exposes
 * `disabled` and `tooltip` as attributes; the Radix tooltip itself is the global Button's concern) are stubs.
 * - one reason at a time, in the order customer, waitingMpQr, digitalEmail, deliveryAddress, deposit, payment;
 * - no reason when the button is enabled, nor when the cause shows a notice of its own (minimum, notes, methods error,
 *   no methods, pricing pending, submitting).
 */

import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { render } from '@/__tests__/helpers/render-with-intl'
import { Dialog } from '@/features/global/components/dialog/dialog'
import { PosCheckoutProvider } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CHECKOUT_INITIAL_VALUES } from '@/features/sales/constants/checkout-form'
import { usePosUiStore } from '@/features/sales/stores/pos-ui-store'
import type { PosCheckoutFormState, PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { CartItem } from '@/features/sales/types/pos.types'
import messages from '@/messages/es.json'

import type { ReactNode } from 'react'

// --- What the stubs answer, per test ---
interface Scenario {
  store: Record<string, unknown>
  methodsStatus: PosMethodsStatus
  branchPaymentMethods: unknown[] | null
  checkoutSettings: Record<string, unknown> | null
  branch: Record<string, unknown>
}
const BASE: Scenario = {
  store: { id: 'store-1', name: 'Tienda', customerRequirement: 'OPTIONAL', notesRequirement: 'OPTIONAL', isMpConnected: true, defaultFulfillmentType: 'PICKUP' },
  methodsStatus: 'ready',
  branchPaymentMethods: [{ method: 'CASH', customKey: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0 }],
  checkoutSettings: null,
  branch: { id: 'branch-1', name: 'Centro', supportsDelivery: true, supportsPickup: true, isMain: true },
}
let scenario: Scenario = BASE

mock.module('@/features/cash-registers/hooks/use-pos-cash-shift', () => ({
  usePosCashShift: () => ({ cashShiftId: null, cashShiftClientReferenceId: null, refresh: async () => null, requestOpenDialog: () => {} }),
}))
mock.module('@/features/sales/hooks/use-pos-checkout-data', () => ({
  usePosCheckoutData: () => ({
    checkoutSettings: scenario.checkoutSettings,
    orderNumber: 12,
    branchPaymentMethods: scenario.branchPaymentMethods,
    methodsStatus: scenario.methodsStatus,
    reloadMethods: () => {},
    usingSavedData: false,
  }),
}))
mock.module('@/features/sales/hooks/use-pickup-branch-stock', () => ({
  usePickupBranchStock: ({ cartItems }: { cartItems: CartItem[] }) => ({ items: cartItems, shortLines: [], isPending: false }),
}))
mock.module('@/features/sales/hooks/use-pos-branches', () => ({ usePosBranches: () => [] }))
mock.module('@/features/sales/hooks/use-reconcile-payment-rows', () => ({ useReconcilePaymentRows: () => {} }))
mock.module('@/features/sales/hooks/use-selected-store', () => ({
  useSelectedStore: () => ({ selectedStore: scenario.store, setSelectedStore: () => {} }),
}))
mock.module('@/features/sales/hooks/use-selected-branch', () => ({
  useSelectedBranch: () => ({ selectedBranch: scenario.branch, setSelectedBranch: () => {} }),
}))
mock.module('@/features/sales/actions', () => mockBarrelExports('features/sales/actions/index.ts'))
mock.module('@/features/sales/data/pending-orders-queue.data', () => ({ enqueuePendingOrder: mock(async () => null) }))
mock.module('@/features/sales/components/checkout-form/steps/checkout-single-step', () => ({ CheckoutSingleStep: () => null }))
mock.module('@/features/sales/components/checkout-form/checkout-confirm-view', () => ({ CheckoutConfirmView: () => null }))
mock.module('@/features/global/components/dialog/confirm-dialog', () => ({ ConfirmDialog: () => null }))
mock.module('@/features/global/components/button/action-button', () => ({
  ActionButton: ({ action, disabled, tooltip, children, onClick }: { action: string; disabled?: boolean; tooltip?: string; children?: ReactNode; onClick?: () => void }) => (
    <button type="button" data-action={action} disabled={disabled} data-tooltip={tooltip} onClick={onClick}>{children}</button>
  ),
}))

const { PosCheckoutFormContent } = await import('@/features/sales/components/checkout-form/pos-checkout-form-content')

if (typeof globalThis.requestAnimationFrame === 'undefined') {
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number) as typeof requestAnimationFrame
  globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame
}

const B = messages.store.sales.pos.checkout.blocked
const PAID_ROW = { id: 'r1', method: 'CASH' as const, amount: '1000.00' }
const LINE = { id: 'l1', productId: 'p1', variantId: 'v1', name: 'Yerba', price: 1000, cost: 500, quantity: 1 } as CartItem
const DIGITAL_LINE = { ...LINE, id: 'l2', variantId: 'v2', isDigital: true } as CartItem

function pricing(overrides: Record<string, unknown> = {}) {
  return {
    totals: { subtotal: 1000, discountTotal: 0, taxTotal: 0, shippingTotal: 0, total: 1000, belowMinimum: false },
    isStale: false,
    isEstimated: false,
    refresh: async () => null,
    ...overrides,
  } as never
}

/** Renders the dialog body and returns the confirm button */
function mount(opts: {
  values?: Partial<PosCheckoutFormState>
  cartItems?: CartItem[]
  pricingOverrides?: Record<string, unknown>
  scenarioOverrides?: Partial<Scenario>
  mpQrPaid?: boolean
} = {}) {
  scenario = { ...BASE, ...opts.scenarioOverrides }
  usePosUiStore.setState({ isMpQrPaid: opts.mpQrPaid ?? false, mpPaymentMode: 'qr' })
  const view = render(
    <PosCheckoutProvider initialValues={{ ...CHECKOUT_INITIAL_VALUES, payments: [PAID_ROW], ...opts.values }}>
      <Dialog open>
        <PosCheckoutFormContent
          cartItems={opts.cartItems ?? [LINE]}
          storeId="store-1"
          branchId="branch-1"
          pricing={pricing(opts.pricingOverrides)}
          onSuccess={() => {}}
        />
      </Dialog>
    </PosCheckoutProvider>,
  )
  const button = document.body.querySelector('button[data-action="next"]') as HTMLButtonElement
  return { view, button }
}

const requiredCustomer = { store: { ...BASE.store, customerRequirement: 'REQUIRED' } }

beforeEach(() => {
  scenario = BASE
})
afterEach(cleanup)

describe('"Confirmar venta" with nothing blocking', () => {
  it('is enabled and has no tooltip', () => {
    const { button } = mount()
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('data-tooltip')).toBeNull()
    expect(button.textContent).toContain('Confirmar venta')
  })
})

describe('"Confirmar venta" blocked: one reason', () => {
  it('customer: the store requires one and none was filled in', () => {
    const { button } = mount({ scenarioOverrides: requiredCustomer })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBe(B.customer)
  })

  it('customer required but one field filled in: enabled, no tooltip', () => {
    const { button } = mount({ scenarioOverrides: requiredCustomer, values: { customerPhone: '1155550000' } })
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })

  it('waitingMpQr: Mercado Pago row, connected store, QR not paid', () => {
    const { button } = mount({ values: { payments: [{ id: 'r1', method: 'MERCADOPAGO', amount: '1000.00' }] } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBe(B.waitingMpQr)
    expect(button.textContent).toContain('Esperando')
  })

  it('waitingMpQr goes away once the QR is paid', () => {
    const { button } = mount({ values: { payments: [{ id: 'r1', method: 'MERCADOPAGO', amount: '1000.00' }] }, mpQrPaid: true })
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })

  it('digitalEmail: a digital line and no valid email', () => {
    const { button } = mount({ cartItems: [DIGITAL_LINE], values: { customerEmail: 'sin-arroba' } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBe(B.digitalEmail)
  })

  it('deliveryAddress: delivery with no street, city and country', () => {
    const { button } = mount({ values: { fulfillmentType: 'DELIVERY' } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBe(B.deliveryAddress)
  })

  it('deposit: reservation without "pagar después" and no deposit charged', () => {
    const { button } = mount({
      values: { checkoutMode: 'RESERVED', payments: [{ ...PAID_ROW, amount: '0.00' }] },
      scenarioOverrides: { checkoutSettings: { payLaterEnabled: false, reservationsEnabled: true } },
    })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBe(B.deposit)
  })

  it('payment: the amount charged does not cover the total', () => {
    const { button } = mount({ values: { payments: [{ ...PAID_ROW, amount: '10.00' }] } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBe(B.payment)
  })

  it('payment: no payment row at all', () => {
    const { button } = mount({ values: { payments: [] } })
    expect(button.getAttribute('data-tooltip')).toBe(B.payment)
  })
})

describe('"Confirmar venta" blocked: the order of the reasons', () => {
  const MP = { id: 'r1', method: 'MERCADOPAGO' as const, amount: '1000.00' }

  it('customer wins over everything else', () => {
    const { button } = mount({
      scenarioOverrides: requiredCustomer,
      cartItems: [DIGITAL_LINE],
      values: { payments: [{ ...MP, amount: '1.00' }], fulfillmentType: 'DELIVERY' },
    })
    expect(button.getAttribute('data-tooltip')).toBe(B.customer)
  })

  it('waitingMpQr wins over digitalEmail, deliveryAddress and payment', () => {
    const { button } = mount({ cartItems: [DIGITAL_LINE], values: { payments: [{ ...MP, amount: '1.00' }], fulfillmentType: 'DELIVERY' } })
    expect(button.getAttribute('data-tooltip')).toBe(B.waitingMpQr)
  })

  it('digitalEmail wins over deliveryAddress and payment', () => {
    const { button } = mount({ cartItems: [DIGITAL_LINE], values: { payments: [{ ...PAID_ROW, amount: '1.00' }], fulfillmentType: 'DELIVERY' } })
    // an all-digital cart is a counter sale, so the address does not apply: the email is what is missing
    expect(button.getAttribute('data-tooltip')).toBe(B.digitalEmail)
  })

  it('deliveryAddress wins over deposit and payment', () => {
    const { button } = mount({
      values: { checkoutMode: 'RESERVED', fulfillmentType: 'DELIVERY', payments: [{ ...PAID_ROW, amount: '0.00' }] },
      scenarioOverrides: { checkoutSettings: { payLaterEnabled: false, reservationsEnabled: true } },
    })
    expect(button.getAttribute('data-tooltip')).toBe(B.deliveryAddress)
  })

  it('deposit wins over payment (both true: no deposit charged)', () => {
    const { button } = mount({
      values: { checkoutMode: 'RESERVED', payments: [{ ...PAID_ROW, amount: '0.00' }] },
      scenarioOverrides: { checkoutSettings: { payLaterEnabled: false, reservationsEnabled: true } },
    })
    expect(button.getAttribute('data-tooltip')).toBe(B.deposit)
  })
})

describe('"Confirmar venta" blocked by a cause that has its own notice: no tooltip', () => {
  it('below the minimum amount', () => {
    const { button } = mount({
      pricingOverrides: { totals: { subtotal: 1000, discountTotal: 0, taxTotal: 0, shippingTotal: 0, total: 1000, belowMinimum: true } },
      scenarioOverrides: { checkoutSettings: { minimumOrderAmount: 5000 } },
    })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })

  it('required notes left empty', () => {
    const { button } = mount({ scenarioOverrides: { store: { ...BASE.store, notesRequirement: 'REQUIRED' } } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })

  it('methods request failed', () => {
    const { button } = mount({ scenarioOverrides: { methodsStatus: 'error', branchPaymentMethods: null } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })

  it('the branch has no payment methods', () => {
    const { button } = mount({ scenarioOverrides: { branchPaymentMethods: [] } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })

  it('the price preview of the current cart is still pending', () => {
    const { button } = mount({ pricingOverrides: { isStale: true, isEstimated: false } })
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('data-tooltip')).toBeNull()
  })
})
