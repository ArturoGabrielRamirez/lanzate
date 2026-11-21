/**
 * SaleEventFilters (/products/promotions) — active filters marker
 *
 * Covers:
 * - no marker with the default filters
 * - search and status each count as one active filter
 * - "Limpiar" resets both in the URL
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { act, cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import { SaleEventFilters } from '@/features/sale-events/components/sale-event-filters'

afterEach(() => {
  cleanup()
})

describe('SaleEventFilters — active filters marker', () => {
  it('shows nothing with the default filters', () => {
    const { queryByText } = render(<SaleEventFilters />)
    expect(queryByText(/filtros? activos?/)).toBeNull()
  })

  it('counts the search and the status', () => {
    const { getByText } = render(<SaleEventFilters />, { nuqs: { searchParams: { search: 'verano', status: 'ACTIVE' } } })
    expect(getByText('2 filtros activos')).toBeTruthy()
  })

  it('clears both on "Limpiar"', async () => {
    const onUrlUpdate = mock()
    const { getByLabelText } = render(<SaleEventFilters />, {
      nuqs: { searchParams: { status: 'PAUSED' }, onUrlUpdate },
    })

    await act(async () => {
      fireEvent.click(getByLabelText('Limpiar todos los filtros'))
    })

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled())
    const last = onUrlUpdate.mock.calls.at(-1)?.[0] as { queryString: string }
    expect(last.queryString).not.toContain('status=')
    expect(last.queryString).not.toContain('search=')
  })
})
