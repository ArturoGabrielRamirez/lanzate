/**
 * InviteEmployeeDialog — cash permission checkboxes (stage 2 of
 * agent-os/specs/2026-11-10-cajas).
 *
 * The three cash-register checkboxes only appear for a store with cash registers
 * available (the flag or the preview list, `isCashRegistersAvailable`). "Seleccionar
 * todos" must only toggle the visible checkboxes: the hidden cash permissions keep
 * travelling with the submit at their role-preset value.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { render, screen, fireEvent, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';

const inviteAction = mock(async (
  _storeId: string,
  _subdomain: string,
  _data: Record<string, unknown>,
) => ({ hasError: false, payload: {}, message: 'ok' }));
mock.module('@/features/employees/actions/invite-employee.action', () => ({ inviteEmployeeAction: inviteAction }));

const { InviteEmployeeDialog } = await import('@/features/employees/components/invite-employee-dialog');

// Preview store id from CASH_REGISTERS_PREVIEW_STORE_IDS (cash registers available while
// CASH_REGISTERS_RELEASED is false, spec §4.18).
const AVAILABLE_STORE_ID = PREVIEW_STORE_ID_FOR_TESTS;
const UNAVAILABLE_STORE_ID = 'store-without-cash-registers';

afterEach(() => {
  cleanup();
  inviteAction.mockClear();
});

function renderDialog(storeId: string) {
  render(
    <InviteEmployeeDialog storeId={storeId} subdomain="tienda-prueba" open onOpenChange={() => {}} />,
  );
}

describe('InviteEmployeeDialog — cash permission checkboxes', () => {
  it('shows the three cash checkboxes for a store with cash registers available', () => {
    renderDialog(AVAILABLE_STORE_ID);

    expect(screen.getByRole('checkbox', { name: 'Operar caja' })).toBeDefined();
    expect(screen.getByRole('checkbox', { name: 'Movimientos de caja' })).toBeDefined();
    expect(screen.getByRole('checkbox', { name: 'Supervisar cajas' })).toBeDefined();
  });

  it('hides the three cash checkboxes for a store without cash registers available', () => {
    renderDialog(UNAVAILABLE_STORE_ID);

    expect(screen.queryByRole('checkbox', { name: 'Operar caja' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Movimientos de caja' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Supervisar cajas' })).toBeNull();

    // the rest of the permissions (non-cash) are still there
    expect(screen.getByRole('checkbox', { name: 'Crear órdenes' })).toBeDefined();
  });

  it('"Seleccionar todos" only toggles the visible checkboxes; the submit still carries the hidden cash defaults', async () => {
    renderDialog(UNAVAILABLE_STORE_ID);

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'nuevo@ejemplo.com' } });

    // role defaults to EMPLOYEE: not every visible permission is checked yet
    expect(screen.getByRole('button', { name: 'Seleccionar todos' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Seleccionar todos' }));

    // every visible permission is now checked
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Crear productos' }).getAttribute('aria-checked')).toBe('true'),
    );
    expect(screen.getByRole('button', { name: 'Quitar todos' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar invitación' }));

    await waitFor(() => expect(inviteAction).toHaveBeenCalledTimes(1));
    const sentData = inviteAction.mock.calls[0][2] as Record<string, unknown>;
    // visible permission turned on by "Seleccionar todos"
    expect(sentData.can_create_products).toBe(true);
    // hidden cash permissions untouched by "Seleccionar todos": still the EMPLOYEE preset
    expect(sentData.can_operate_cash_register).toBe(true);
    expect(sentData.can_record_cash_movements).toBe(true);
    expect(sentData.can_supervise_cash_registers).toBe(false);
  });
});
