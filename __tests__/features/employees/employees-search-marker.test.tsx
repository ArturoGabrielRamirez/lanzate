/**
 * EmployeesPageContent (/operations/employees) — active filters marker
 *
 * Covers:
 * - no marker before searching
 * - typing in the search shows "1 filtro activo" (client-side filter: no spinner)
 * - "Limpiar" empties the search and the marker goes away
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { EmployeesPageContent } from '@/features/employees/components/employees-page-content'

afterEach(() => {
  cleanup()
})

function renderPage() {
  return render(
    <EmployeesPageContent
      employees={[]}
      invitations={[]}
      storeId="store-1"
      subdomain="tienda"
      accountType="FREE"
      isOwner
      currentUserId="user-1"
    />,
  )
}

describe('EmployeesPageContent — active filters marker', () => {
  it('shows the marker while searching and clears it', () => {
    const { getByLabelText, queryByText, getByText } = renderPage()
    expect(queryByText('1 filtro activo')).toBeNull()

    const search = getByLabelText(/buscar/i)
    fireEvent.change(search, { target: { value: 'ana' } })
    expect(getByText('1 filtro activo')).toBeTruthy()

    fireEvent.click(getByLabelText('Limpiar todos los filtros'))
    expect((search as HTMLInputElement).value).toBe('')
    expect(queryByText('1 filtro activo')).toBeNull()
  })
})
