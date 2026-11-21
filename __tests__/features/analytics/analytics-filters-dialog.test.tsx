/**
 * Filters of Analíticas and of the Balance (FiltersDialog)
 *
 * Covers:
 * - Analíticas: the period, its custom dates and the branch are inside the Filters dialog;
 *   "Actualizar" and the page's actions stay on the row; a period other than the default
 *   (30 days) or a branch count as active filters
 * - Balance: days, branch, register and cashier are inside the dialog; the ones set in the
 *   URL count
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { AnalyticsFilters } from '@/features/analytics/components/analytics-filters'
import { BalanceFiltersBar } from '@/features/cash-registers/components/balance/balance-filters-bar'
import type { BalanceFiltersBarProps } from '@/features/cash-registers/types/cash-registers.types'

afterEach(() => {
  cleanup()
})

const branches = [
  { id: 'b1', name: 'Centro' },
  { id: 'b2', name: 'Norte' },
]

describe('AnalyticsFilters', () => {
  it('keeps Actualizar and the actions on the row and the period inside the dialog', () => {
    render(<AnalyticsFilters branches={branches} action={<span>acciones</span>} />)

    expect(screen.getByRole('button', { name: 'Actualizar analytics' })).toBeTruthy()
    expect(screen.getByText('acciones')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Últimos 7 días' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }))
    expect(screen.getByRole('button', { name: /Últimos 30 días/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Todas las sucursales/ })).toBeTruthy()
    expect(screen.getByText('Sin filtros activos')).toBeTruthy()
  })

  it('counts a period other than the default and a branch, and shows the custom dates', () => {
    render(<AnalyticsFilters branches={branches} />, {
      nuqs: { searchParams: { period: 'custom', branchId: 'b2' } },
    })

    expect(screen.getByText('2 filtros activos')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }))
    expect(screen.getByLabelText('Desde')).toBeTruthy()
    expect(screen.getByLabelText('Hasta')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Norte/ })).toBeTruthy()
  })
})

describe('BalanceFiltersBar', () => {
  const props = {
    filters: { from: '2026-11-14', to: '2026-11-20', branchId: null, registerId: null, cashierUserId: null, rangeCapped: false },
    branches,
    registers: [],
    cashiers: [],
  } as unknown as BalanceFiltersBarProps

  it('puts the days and the selects inside the dialog', () => {
    render(<BalanceFiltersBar {...props} />)

    expect(screen.queryByLabelText('Desde')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }))
    expect(screen.getByLabelText('Desde')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Todas las sucursales/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Todas las cajas/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Todos los cajeros/ })).toBeTruthy()
  })

  it('counts the filters set in the URL', () => {
    render(<BalanceFiltersBar {...props} />, { nuqs: { searchParams: { from: '2026-11-01', branchId: 'b1' } } })
    expect(screen.getByText('2 filtros activos')).toBeTruthy()
  })
})
