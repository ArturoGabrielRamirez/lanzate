/**
 * Filters of Analíticas and of the Balance (FiltersDialog)
 *
 * Covers:
 * - Analíticas: the period, its custom dates and the branch are inside the Filters dialog;
 *   "Actualizar" and the page's actions stay on the row; a period other than the default
 *   (30 days) or a branch count as active filters; the active period is written next to
 *   the Filters button (a preset by name, a custom range by its days)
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

    const refreshButton = screen.getByRole('button', { name: 'Actualizar analytics' })
    expect(refreshButton).toBeTruthy()
    expect(refreshButton.classList.contains('ml-auto')).toBe(true)
    const refreshIcon = refreshButton.querySelector('svg')
    expect(refreshIcon?.parentElement?.classList.contains('max-md:mr-0')).toBe(true)
    expect(
      Array.from(refreshButton.querySelectorAll('span')).some((span) => span.classList.contains('max-md:hidden')),
    ).toBe(true)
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

    expect(screen.getByRole('button', { name: 'Actualizar analytics' }).classList.contains('md:ml-0')).toBe(true)
    expect(screen.getByText('2 filtros activos')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }))
    expect(screen.getByLabelText('Desde')).toBeTruthy()
    expect(screen.getByLabelText('Hasta')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Norte/ })).toBeTruthy()
  })
})

describe('AnalyticsFilters — active period next to the button', () => {
  const periodText = () => screen.getByTestId('analytics-active-period').textContent

  it('names the default period and a preset from the URL', () => {
    render(<AnalyticsFilters branches={branches} />)
    expect(periodText()).toBe('Últimos 30 días')
    cleanup()

    render(<AnalyticsFilters branches={branches} />, { nuqs: { searchParams: { period: '7d' } } })
    expect(periodText()).toBe('Últimos 7 días')
  })

  it('writes a custom range by its days, and "Personalizado" with no days', () => {
    render(<AnalyticsFilters branches={branches} />, {
      nuqs: { searchParams: { period: 'custom', dateFrom: '2026-11-01', dateTo: '2026-11-20' } },
    })
    expect(periodText()).toBe('01/11/2026 – 20/11/2026')
    cleanup()

    render(<AnalyticsFilters branches={branches} />, { nuqs: { searchParams: { period: 'custom', dateFrom: '2026-11-01' } } })
    expect(periodText()).toBe('Desde el 01/11/2026')
    cleanup()

    render(<AnalyticsFilters branches={branches} />, { nuqs: { searchParams: { period: 'custom' } } })
    expect(periodText()).toBe('Personalizado')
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
