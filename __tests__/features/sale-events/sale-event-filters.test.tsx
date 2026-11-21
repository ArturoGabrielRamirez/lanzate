/**
 * SaleEventFilters (/products/promotions) — active filters marker
 *
 * Covers:
 * - no marker with the default filters
 * - search, status and a sort other than the default each count as one active filter
 * - "Limpiar" resets them in the URL
 * - status and sort live in the Filters dialog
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

  it('counts a sort other than the default', () => {
    const { getByText } = render(<SaleEventFilters />, { nuqs: { searchParams: { sort: 'name-asc' } } })
    expect(getByText('1 filtro activo')).toBeTruthy()
  })

  it('shows the status and the sort in the Filters dialog', () => {
    const { getByRole } = render(<SaleEventFilters />, { nuqs: { searchParams: { sort: 'endAt-asc' } } })
    fireEvent.click(getByRole('button', { name: 'Abrir filtros' }))
    expect(getByRole('button', { name: /Todos los estados/ })).toBeTruthy()
    expect(getByRole('button', { name: /Terminan antes/ })).toBeTruthy()
  })

  it('clears both on "Limpiar"', async () => {
    const onUrlUpdate = mock()
    const { getByLabelText } = render(<SaleEventFilters />, {
      nuqs: { searchParams: { status: 'PAUSED', sort: 'name-asc' }, onUrlUpdate },
    })

    await act(async () => {
      fireEvent.click(getByLabelText('Limpiar todos los filtros'))
    })

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled())
    const last = onUrlUpdate.mock.calls.at(-1)?.[0] as { queryString: string }
    expect(last.queryString).not.toContain('status=')
    expect(last.queryString).not.toContain('search=')
    expect(last.queryString).not.toContain('sort=')
  })
})
