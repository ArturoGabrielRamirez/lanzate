/**
 * ClaimableOrderCard
 *
 * The checkbox of the selective claim mode is the global CheckboxField (no native input), with the
 * order number as its accessible name, and the card texts come from the messages.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { ClaimableOrderCard } from '@/features/auth/components/claimable-order-card'
import type { ClaimableOrder } from '@/features/auth/types'

afterEach(() => {
  cleanup()
})

const order = {
  id: 'o1',
  saleNumber: 12,
  total: 1500,
  currency: 'ARS',
  createdAt: new Date('2026-11-01T12:00:00Z').toISOString(),
  itemCount: 2,
  store: { name: 'Lo de Mauri' },
  branch: { name: 'Centro' },
} as unknown as ClaimableOrder

describe('ClaimableOrderCard', () => {
  it('draws no checkbox outside the selective mode', () => {
    const { container } = render(<ClaimableOrderCard order={order} />)

    expect(container.querySelector('input[type="checkbox"]')).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('names the checkbox with the order number and reports the change', () => {
    const onCheckedChange = mock(() => {})
    const { container } = render(<ClaimableOrderCard order={order} checked={false} onCheckedChange={onCheckedChange} />)

    expect(container.querySelector('input[type="checkbox"]')).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar pedido #0012' }))
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('shows the product count from the messages', () => {
    render(<ClaimableOrderCard order={order} />)

    expect(screen.getByText(/2 productos/)).toBeTruthy()
  })
})
