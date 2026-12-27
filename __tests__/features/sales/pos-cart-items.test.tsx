/**
 * PosCartItems
 *
 * The quantity of each line is the global NumberStepper (display only, so the POS keeps the keyboard):
 * - + and − call the cart's own handlers, also at the limits (the cart shows the stock notice and removes
 *   the line on the last unit)
 * - an out-of-stock line cannot be changed
 * - pressing the stepper does not select the row
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { PosCartItems } from '@/features/sales/components/pos-cart-items'
import type { CartItem } from '@/features/sales/types/pos.types'

// The stepper hands focus back on the next frame, which this test environment lacks
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame

afterEach(() => {
  cleanup()
})

const line = (patch: Partial<CartItem> = {}) =>
  ({
    id: 'line-1',
    variantId: 'variant-1',
    name: 'Remera azul',
    price: 1000,
    cost: 400,
    quantity: 2,
    ...patch,
  }) as unknown as CartItem

function renderCart(items: CartItem[], handlers: Partial<React.ComponentProps<typeof PosCartItems>> = {}) {
  const props = {
    onIncrease: mock(() => {}),
    onDecrease: mock(() => {}),
    onRemove: mock(() => {}),
    onSelectIndex: mock(() => {}),
    ...handlers,
  }
  render(<PosCartItems cartItems={items} {...props} />)
  return props
}

describe('PosCartItems quantity stepper', () => {
  it('shows the quantity and names the input with the product', () => {
    renderCart([line()])

    expect((screen.getByLabelText('Cantidad de Remera azul') as HTMLInputElement).value).toBe('2')
  })

  it('+ calls onIncrease with the line id', () => {
    const { onIncrease } = renderCart([line()])

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }))
    expect(onIncrease).toHaveBeenCalledWith('line-1')
  })

  it('− calls onDecrease, also on the last unit (the cart removes the line there)', () => {
    const { onDecrease } = renderCart([line({ quantity: 1 })])

    fireEvent.click(screen.getByRole('button', { name: 'Disminuir' }))
    expect(onDecrease).toHaveBeenCalledWith('line-1')
  })

  it('does not change an out-of-stock line', () => {
    const { onIncrease, onDecrease } = renderCart([line({ outOfStock: true })])

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Disminuir' }))
    expect(onIncrease).not.toHaveBeenCalled()
    expect(onDecrease).not.toHaveBeenCalled()
  })

  it('does not select the row when the stepper is pressed', () => {
    const { onSelectIndex } = renderCart([line()])

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }))
    expect(onSelectIndex).not.toHaveBeenCalled()
  })

  it('takes no focus: the POS shortcuts keep working after pressing +', () => {
    renderCart([line()])

    expect((screen.getByLabelText('Cantidad de Remera azul') as HTMLInputElement).tabIndex).toBe(-1)
  })
})
