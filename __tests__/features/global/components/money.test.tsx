/**
 * Money
 *
 * Covers:
 * - renders the formatMoney text
 * - mono, tabular-nums and right aligned
 * - shows the em dash for a missing amount
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { Money } from '@/features/global/components/money/money'

afterEach(() => {
  cleanup()
})

describe('Money', () => {
  it('shows the formatted amount with tabular-nums, mono and right alignment', () => {
    const { container } = render(<Money amount={1234.5} />)
    const el = container.firstElementChild as HTMLElement
    expect(el.textContent).toBe('$ 1.234,50')
    expect(el.classList.contains('tabular-nums')).toBe(true)
    expect(el.classList.contains('font-mono')).toBe(true)
    expect(el.classList.contains('text-right')).toBe(true)
  })

  it('shows an em dash when there is no amount', () => {
    const { getByText } = render(<Money amount={null} />)
    expect(getByText('—')).toBeTruthy()
  })
})
