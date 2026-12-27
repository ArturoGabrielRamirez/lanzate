/**
 * PosPageSkeleton (`new-sale/loading.tsx`): draws the shape of the POS page with no providers and
 * no translations, from the same pieces as the real page.
 */

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'

import { PosPageSkeleton } from '@/features/sales/components/pos-page-skeleton'

afterEach(cleanup)

describe('PosPageSkeleton', () => {
  it('renders without any provider', () => {
    const { container } = render(<PosPageSkeleton />)

    expect(container.firstElementChild).not.toBeNull()
  })

  it('is made of skeletons only: the search, four result tiles and the cart', () => {
    const { container } = render(<PosPageSkeleton />)

    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(10)
    expect(container.textContent).toBe('')
  })

  it('uses the two-column grid of the POS page', () => {
    const { container } = render(<PosPageSkeleton />)

    expect(container.querySelector('.lg\\:grid-cols-\\[minmax\\(0\\,1fr\\)_420px\\]')).not.toBeNull()
  })
})
