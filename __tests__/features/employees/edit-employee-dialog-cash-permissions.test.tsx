/**
 * EditEmployeeDialog — cash permission checkboxes (stage 2 of
 * agent-os/specs/2026-11-10-cajas).
 *
 * Same rule as InviteEmployeeDialog: the three cash checkboxes only render for a
 * store with cash registers available, "Seleccionar todos" only touches the visible
 * ones, and saving without touching anything must not change any permission
 * (criterio de terminado de la etapa).
 */

import { StoreEmployeeRole } from '@prisma/client';
import { describe, it, expect, mock, afterEach } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { render, screen, fireEvent, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';
import type { StoreEmployeeWithUser } from '@/features/employees/types/employee.types';

const editAction = mock(async (
  _employeeId: string,
  _subdomain: string,
  _data: Record<string, unknown>,
) => ({ hasError: false, payload: {}, message: 'ok' }));
mock.module('@/features/employees/actions/edit-employee.action', () => ({ editEmployeeAction: editAction }));

const { EditEmployeeDialog } = await import('@/features/employees/components/edit-employee-dialog');

// Preview store id from CASH_REGISTERS_PREVIEW_STORE_IDS (cash registers available while
// CASH_REGISTERS_RELEASED is false, spec §4.18).
const AVAILABLE_STORE_ID = PREVIEW_STORE_ID_FOR_TESTS;
const UNAVAILABLE_STORE_ID = 'store-without-cash-registers';

afterEach(() => {
  cleanup();
  editAction.mockClear();
});

function buildEmployee(storeId: string): StoreEmployeeWithUser {
  return {
    id: 'emp-1',
    storeId,
    userId: 'user-1',
    role: StoreEmployeeRole.EMPLOYEE,
    can_create_orders: true,
    can_update_orders: true,
    can_create_products: false,
    can_update_products: false,
    can_manage_stock: false,
    can_approve_batch_adjustments: false,
    can_process_refunds: false,
    can_view_reports: false,
    can_manage_employees: false,
    can_manage_branches: false,
    can_manage_store: false,
    can_manage_promotions: false,
    // mixed cash values, on purpose: not the same as any role preset, so a silent
    // reset to a preset would be caught by the "save without touching" test below.
    can_operate_cash_register: true,
    can_record_cash_movements: false,
    can_supervise_cash_registers: true,
    is_active: true,
    position: 'Cajera',
    department: null,
    salary: null,
    hired_at: new Date('2026-01-01'),
    fired_at: null,
    notes: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    user: {
      id: 'user-1',
      displayName: 'Ana Test',
      username: 'ana',
      email: 'ana@test.com',
    },
  } as unknown as StoreEmployeeWithUser;
}

function renderDialog(storeId: string) {
  const employee = buildEmployee(storeId);
  render(<EditEmployeeDialog employee={employee} subdomain="tienda-prueba" open onOpenChange={() => {}} />);
  return employee;
}

describe('EditEmployeeDialog — cash permission checkboxes', () => {
  it('shows the three cash checkboxes, pre-checked from the employee, for a store with cash registers available', () => {
    renderDialog(AVAILABLE_STORE_ID);

    const operate = screen.getByRole('checkbox', { name: 'Operar caja' });
    const movements = screen.getByRole('checkbox', { name: 'Movimientos de caja' });
    const supervise = screen.getByRole('checkbox', { name: 'Supervisar cajas' });

    expect(operate.getAttribute('aria-checked')).toBe('true');
    expect(movements.getAttribute('aria-checked')).toBe('false');
    expect(supervise.getAttribute('aria-checked')).toBe('true');
  });

  it('hides the three cash checkboxes for a store without cash registers available', () => {
    renderDialog(UNAVAILABLE_STORE_ID);

    expect(screen.queryByRole('checkbox', { name: 'Operar caja' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Movimientos de caja' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Supervisar cajas' })).toBeNull();
  });

  it('"Seleccionar todos" only toggles the visible checkboxes; the hidden cash permissions are unaffected', async () => {
    renderDialog(UNAVAILABLE_STORE_ID);

    fireEvent.click(screen.getByRole('button', { name: 'Seleccionar todos' }));
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Crear productos' }).getAttribute('aria-checked')).toBe('true'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(editAction).toHaveBeenCalledTimes(1));
    const sentData = editAction.mock.calls[0][2] as Record<string, unknown>;
    expect(sentData.can_create_products).toBe(true);
    // hidden cash permissions: unchanged from the employee's original (mixed) values
    expect(sentData.can_operate_cash_register).toBe(true);
    expect(sentData.can_record_cash_movements).toBe(false);
    expect(sentData.can_supervise_cash_registers).toBe(true);
  });

  it('saving without touching anything sends the same cash permissions the employee already had', async () => {
    renderDialog(AVAILABLE_STORE_ID);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(editAction).toHaveBeenCalledTimes(1));
    const sentData = editAction.mock.calls[0][2] as Record<string, unknown>;
    expect(sentData.can_operate_cash_register).toBe(true);
    expect(sentData.can_record_cash_movements).toBe(false);
    expect(sentData.can_supervise_cash_registers).toBe(true);
  });
});
