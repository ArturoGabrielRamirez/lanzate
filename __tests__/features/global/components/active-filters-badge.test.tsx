/**
 * ActiveFiltersBadge (the one marker of every filter bar)
 *
 * Covers:
 * - renders nothing when no filter is on and nothing is loading (no empty row)
 * - shows the count with the plural text and a clear button that calls onClear
 * - it always sits at the right end of its row (md:ml-auto), desktop only
 * - while loading: spinner instead of the filter icon, and "Actualizando" when
 *   no filter is on (the old rounded "Cargando" pill is gone)
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge'
import { ACTIVE_FILTERS_SLOT_CLASSNAME } from '@/features/global/constants/active-filters.constants'

afterEach(() => {
  cleanup()
})

describe('ActiveFiltersBadge', () => {
  it('renders nothing with no filters and nothing loading', () => {
    const { container } = render(<ActiveFiltersBadge count={0} onClear={() => {}} />)
    expect(container.innerHTML).toBe('')
  })

  it('shows the count and clears on click', () => {
    const onClear = mock()
    const one = render(<ActiveFiltersBadge count={1} onClear={onClear} />)
    expect(one.getByText('1 filtro activo')).toBeTruthy()
    cleanup()

    const two = render(<ActiveFiltersBadge count={2} onClear={onClear} />)
    expect(two.getByText('2 filtros activos')).toBeTruthy()
    fireEvent.click(two.getByLabelText('Limpiar todos los filtros'))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('shows the loading state in the same badge', () => {
    const withFilters = render(<ActiveFiltersBadge count={2} onClear={() => {}} isPending />)
    const badge = withFilters.getByText('2 filtros activos').parentElement as HTMLElement
    expect(badge.getAttribute('aria-busy')).toBe('true')
    expect(badge.querySelector('[role="status"], .animate-spin')).toBeTruthy()
    cleanup()

    const noFilters = render(<ActiveFiltersBadge count={0} onClear={() => {}} isPending />)
    expect(noFilters.getByText('Actualizando')).toBeTruthy()
    expect(noFilters.queryByLabelText('Limpiar todos los filtros')).toBeNull()
  })
})

describe('ActiveFiltersBadge placement', () => {
  /** The same slot everywhere, so no screen puts it next to the filters button by accident. */
  it('wraps the badge in the right-end, desktop-only slot', () => {
    const { container } = render(<ActiveFiltersBadge count={1} onClear={() => {}} />)
    const slot = container.firstElementChild as HTMLElement

    expect(ACTIVE_FILTERS_SLOT_CLASSNAME.split(' ').every((c) => slot.classList.contains(c))).toBe(true)
    expect(slot.classList.contains('md:ml-auto')).toBe(true)
  })
})
