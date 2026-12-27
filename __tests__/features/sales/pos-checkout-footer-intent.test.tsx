/**
 * PosCheckoutFooter: the «Cobrar» intent (fast-load stage 9b)
 *
 * The REAL footer and the REAL `Button`; only the selected store and branch hooks are replaced.
 * A pointer reaching «Cobrar» or the focus landing on it calls `onCheckoutIntent` (the page uses
 * it to refresh the checkout data before the click). With the button disabled (empty cart,
 * below the minimum) nothing is asked, and without the prop nothing fails.
 */

import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import type { PosCheckoutFooterProps } from '@/features/sales/types/components'
import type { CartItem } from '@/features/sales/types/pos.types'

mock.module('@/features/sales/hooks/use-selected-branch', () => ({
  useSelectedBranch: () => ({
    selectedBranch: { id: 'branch-1', name: 'Centro', isMain: true, supportsDelivery: false, supportsPickup: true },
    setSelectedBranch: () => {},
  }),
}))
mock.module('@/features/sales/hooks/use-selected-store', () => ({
  useSelectedStore: () => ({ selectedStore: { id: 'store-1', defaultFulfillmentType: 'PICKUP' }, setSelectedStore: () => {} }),
}))

const { PosCheckoutFooter } = await import('@/features/sales/components/pos-checkout-footer')

afterEach(cleanup)

const LINE = { id: 'line-1', productId: 'p1', variantId: 'v1', name: 'Yerba', price: 100, cost: 50, quantity: 1 } as CartItem
const TOTALS = {
  subtotal: 100, discountTotal: 0, taxTotal: 0, shippingTotal: 0, total: 100, belowMinimum: false,
} as unknown as PosCheckoutFooterProps['totals']

function renderFooter(overrides: Partial<PosCheckoutFooterProps> = {}) {
  const props: PosCheckoutFooterProps = {
    cartItems: [LINE],
    taxRate: 0,
    fulfillmentType: 'PICKUP',
    totals: TOTALS,
    isEstimated: false,
    minimumOrderAmount: null,
    onFulfillmentToggle: () => {},
    onCheckout: () => {},
    onToolbarAction: () => {},
    ...overrides,
  }
  const view = render(<PosCheckoutFooter {...props} />)
  // The checkout button is the last one (after the toolbar's four)
  const button = view.getAllByRole('button').at(-1) as HTMLButtonElement
  return { view, button }
}

/**
 * A disabled button gets no intent in a browser: it cannot take the focus, and the button's
 * `disabled:pointer-events-none` (shadcn) means no pointer event reaches it. The test DOM applies no
 * CSS, so it would deliver a synthetic `pointerenter`; what is checked is the class that stops it
 * (the real check is in the manual steps).
 */
function expectNoIntentFromDisabled(button: HTMLButtonElement) {
  expect(button.disabled).toBe(true)
  expect(button.className).toContain('disabled:pointer-events-none')
}

describe('PosCheckoutFooter: onCheckoutIntent', () => {
  it('onPointerEnter on «Cobrar» calls onCheckoutIntent once', () => {
    const onCheckoutIntent = mock(() => {})
    const { button } = renderFooter({ onCheckoutIntent })

    fireEvent.pointerEnter(button)

    expect(onCheckoutIntent).toHaveBeenCalledTimes(1)
  })

  it('onFocus on «Cobrar» calls onCheckoutIntent once', () => {
    const onCheckoutIntent = mock(() => {})
    const { button } = renderFooter({ onCheckoutIntent })

    fireEvent.focus(button)

    expect(onCheckoutIntent).toHaveBeenCalledTimes(1)
  })

  it('the click still calls onCheckout and not the intent', () => {
    const onCheckoutIntent = mock(() => {})
    const onCheckout = mock(() => {})
    const { button } = renderFooter({ onCheckoutIntent, onCheckout })

    fireEvent.click(button)

    expect(onCheckout).toHaveBeenCalledTimes(1)
    expect(onCheckoutIntent).not.toHaveBeenCalled()
  })

  it('with an empty cart (button disabled) the pointer is cut off (disabled, no pointer events)', () => {
    const onCheckoutIntent = mock(() => {})
    const { button } = renderFooter({ cartItems: [], onCheckoutIntent })
    expect(button.textContent).toContain('Agregar ítems para cobrar')
    expect(button.disabled).toBe(true)

    expectNoIntentFromDisabled(button)
  })

  it('below the minimum amount (button disabled) the pointer is cut off (disabled, no pointer events)', () => {
    const onCheckoutIntent = mock(() => {})
    const { button } = renderFooter({
      onCheckoutIntent,
      totals: { ...TOTALS, belowMinimum: true } as PosCheckoutFooterProps['totals'],
      minimumOrderAmount: 5000,
    })
    expect(button.disabled).toBe(true)

    expectNoIntentFromDisabled(button)
  })

  it('without the prop the pointer and the focus do not fail', () => {
    const { button } = renderFooter()

    expect(() => {
      fireEvent.pointerEnter(button)
      fireEvent.focus(button)
    }).not.toThrow()
  })
})
