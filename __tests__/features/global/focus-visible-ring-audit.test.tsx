/**
 * Task Group 6 — Focus-visible ring audit (3 tests)
 *
 * Verifies that POS-critical interactive elements expose focus-visible rings
 * and that the CheckoutSuccessOverlay container receives programmatic focus.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { CheckoutSuccessOverlay } from '@/features/sales/components/checkout-success-overlay'
import { buttonVariants } from '@/features/shadcn/components/ui/button'

mock.module('react-hotkeys-hook', () => ({
  useHotkeys: mock(),
}))

const result = {
  saleNumber: 1,
  total: 100,
  orderId: 'ord-1',
  itemCount: 1,
  createdAt: '',
  lifecycleStatus: 'OPEN',
  paymentStatus: 'PENDING',
  replayed: false,
}

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
})

describe('focus-visible ring audit', () => {
  it('buttonVariants base class includes focus-visible ring utility (covers checkout button)', () => {
    const defaultClasses = buttonVariants({ variant: 'default', size: 'default' })
    const ghostClasses = buttonVariants({ variant: 'ghost', size: 'icon' })
    expect(defaultClasses).toContain('focus-visible:ring')
    expect(ghostClasses).toContain('focus-visible:ring')
  })

  it('buttonVariants ghost+icon variant (dialog close X button) includes focus-visible:ring', () => {
    const classes = buttonVariants({ variant: 'ghost', size: 'icon' })
    expect(classes).toContain('focus-visible:ring')
    expect(classes).not.toContain(' focus:ring ')
  })

  it('CheckoutSuccessOverlay container receives programmatic focus on mount', () => {
    const { container } = render(<CheckoutSuccessOverlay result={result} onClose={mock()} />)
    const dialog = container.querySelector('[role="dialog"]')
    expect(document.activeElement).toBe(dialog)
  })
})
