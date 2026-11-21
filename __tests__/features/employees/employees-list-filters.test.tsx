/**
 * Employees list (/operations/employees): one list with employees and pending invitations
 *
 * Covers:
 * - filterEmployeeRows: search by name or email (an invitation by its email), role, and
 *   status (active / inactive employee, pending invitation)
 * - the page shows employees and invitations together, the invitation with "Pendiente"
 * - the Filters dialog narrows the list and the marker counts it
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { EmployeesPageContent } from '@/features/employees/components/employees-page-content'
import type { StoreEmployeeWithUser, StoreInvitationWithInviter } from '@/features/employees/types'
import { buildEmployeeListRows, filterEmployeeRows } from '@/features/employees/utils/filter-employee-rows'

afterEach(() => {
  cleanup()
})

function employee(id: string, name: string, role: 'MANAGER' | 'EMPLOYEE', isActive = true): StoreEmployeeWithUser {
  return {
    id,
    userId: `user-${id}`,
    role,
    is_active: isActive,
    hired_at: new Date('2026-01-10'),
    position: null,
    department: null,
    user: { id: `user-${id}`, displayName: name, username: null, email: `${id}@lanzate.test`, avatarUrl: null },
  } as unknown as StoreEmployeeWithUser
}

function invitation(id: string, email: string, role: 'MANAGER' | 'EMPLOYEE'): StoreInvitationWithInviter {
  return {
    id,
    email,
    role,
    createdAt: new Date('2026-11-01'),
    expiresAt: new Date('2026-11-08'),
  } as unknown as StoreInvitationWithInviter
}

const employees = [employee('ana', 'Ana', 'MANAGER'), employee('beto', 'Beto', 'EMPLOYEE', false)]
const invitations = [invitation('inv-1', 'carla@lanzate.test', 'EMPLOYEE')]
const rows = buildEmployeeListRows(employees, invitations)
const ids = (list: typeof rows) => list.map((row) => (row.kind === 'employee' ? row.employee.id : row.invitation.id))

describe('filterEmployeeRows', () => {
  it('lists employees first and then invitations, all of them with no filters', () => {
    expect(ids(filterEmployeeRows(rows, {}))).toEqual(['ana', 'beto', 'inv-1'])
  })

  it('searches employees by name or email and invitations by email', () => {
    expect(ids(filterEmployeeRows(rows, { search: ' ANA ' }))).toEqual(['ana'])
    expect(ids(filterEmployeeRows(rows, { search: 'beto@' }))).toEqual(['beto'])
    expect(ids(filterEmployeeRows(rows, { search: 'carla' }))).toEqual(['inv-1'])
  })

  it('filters by role and by status', () => {
    expect(ids(filterEmployeeRows(rows, { role: 'EMPLOYEE' }))).toEqual(['beto', 'inv-1'])
    expect(ids(filterEmployeeRows(rows, { status: 'active' }))).toEqual(['ana'])
    expect(ids(filterEmployeeRows(rows, { status: 'inactive' }))).toEqual(['beto'])
    expect(ids(filterEmployeeRows(rows, { status: 'pending' }))).toEqual(['inv-1'])
    expect(ids(filterEmployeeRows(rows, { status: 'pending', role: 'MANAGER' }))).toEqual([])
  })
})

describe('EmployeesPageContent list', () => {
  function renderPage() {
    return render(
      <EmployeesPageContent
        employees={employees}
        invitations={invitations}
        storeId="store-1"
        subdomain="tienda"
        accountType="PRO"
        isOwner
        currentUserId="user-ana"
      />,
    )
  }

  it('shows employees and pending invitations in one list', () => {
    renderPage()
    expect(screen.getByText('Ana')).toBeTruthy()
    expect(screen.getByText('carla@lanzate.test')).toBeTruthy()
    expect(screen.getByText('Pendiente')).toBeTruthy()
  })

  it('narrows the list to the pending invitations from the Filters dialog', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: /Todos los estados/ }), { button: 0, ctrlKey: false })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Invitación pendiente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))

    expect(screen.queryByText('Ana')).toBeNull()
    expect(screen.getByText('carla@lanzate.test')).toBeTruthy()
    expect(screen.getByText('1 filtro activo')).toBeTruthy()
  })
})
