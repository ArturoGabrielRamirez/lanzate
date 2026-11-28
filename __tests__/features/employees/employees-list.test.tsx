/**
 * Employees list (operations/employees)
 *
 * Covers:
 * - the banner: nothing without invitations about to expire, `info` for one expiring within 3 days,
 *   an already expired one is not counted, the translator is applied
 * - status tones: active success, inactive muted, pending invitation warning
 * - row actions: own user "leave" in the menu, others edit + remove (remove in the menu),
 *   invitations resend + cancel (cancel in the menu)
 * - sent / expiry dates use the shared dd/MM/yyyy format
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/employees/components/edit-employee-dialog', () => ({ EditEmployeeDialog: () => null }));
mock.module('@/features/employees/actions/remove-employee.action', () => ({ removeEmployeeAction: async () => ({ hasError: false }) }));
mock.module('@/features/employees/actions/leave-store.action', () => ({ leaveStoreAction: async () => ({ hasError: false }) }));
mock.module('@/features/employees/actions/cancel-invitation.action', () => ({ cancelInvitationAction: async () => ({ hasError: false }) }));
mock.module('@/features/employees/actions/resend-invitation.action', () => ({ resendInvitationAction: async () => ({ hasError: false }) }));

const { buildEmployeesBanner } = await import('@/features/employees/utils/build-employees-banner');
const { EmployeeCardRow } = await import('@/features/employees/components/employee-card-row');
const { InvitationCardRow } = await import('@/features/employees/components/invitation-card-row');

afterEach(cleanup);

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-11-28T12:00:00Z');
const inDays = (days: number) => new Date(now.getTime() + days * DAY);

function employee(isActive = true, role: 'MANAGER' | 'EMPLOYEE' = 'EMPLOYEE') {
  return {
    id: 'e1',
    userId: 'u1',
    role,
    is_active: isActive,
    hired_at: new Date('2026-01-05T12:00:00Z'),
    position: null,
    department: null,
    storeId: 's1',
    user: { id: 'u1', displayName: 'Ana', username: null, email: 'ana@lanzate.test', avatarUrl: null },
  } as never;
}

const invitation = {
  id: 'i1',
  email: 'carla@lanzate.test',
  role: 'EMPLOYEE',
  createdAt: new Date('2026-11-01T12:00:00Z'),
  expiresAt: new Date('2026-11-08T12:00:00Z'),
} as never;

const ariaNames = (container: HTMLElement) =>
  [...container.querySelectorAll('button[aria-label]')].map((element) => element.getAttribute('aria-label'));

describe('buildEmployeesBanner', () => {
  it('returns null without invitations about to expire', () => {
    expect(buildEmployeesBanner([], now)).toBeNull();
    expect(buildEmployeesBanner([{ expiresAt: inDays(5) }], now)).toBeNull();
  });

  it('returns an info banner when an invitation expires within 3 days', () => {
    const banner = buildEmployeesBanner([{ expiresAt: inDays(2) }], now);
    expect(banner?.variant).toBe('info');
    expect(banner?.message).toBeTruthy();
  });

  it('does not count an invitation that already expired', () => {
    expect(buildEmployeesBanner([{ expiresAt: inDays(-1) }], now)).toBeNull();
  });

  it('applies the translator to the texts', () => {
    const banner = buildEmployeesBanner(
      [{ expiresAt: inDays(1) }, { expiresAt: inDays(2) }],
      now,
      (key, values) => `${key}:${values?.count}:${values?.days}`,
    );
    expect(banner?.title).toBe('bannerExpiringTitle:2:3');
    expect(banner?.message).toBe('bannerExpiringMessage:2:3');
  });
});

describe('status badges', () => {
  const classesOf = (text: string) => screen.getByText(text).className;

  it('uses different tones for active, inactive and pending', () => {
    render(<EmployeeCardRow employee={employee(true)} subdomain="shop" isOwner isSelf={false} />);
    const active = classesOf('Activo');
    cleanup();
    render(<EmployeeCardRow employee={employee(false)} subdomain="shop" isOwner isSelf={false} />);
    const inactive = classesOf('Inactivo');
    cleanup();
    render(<InvitationCardRow invitation={invitation} subdomain="shop" />);
    const pending = classesOf('Pendiente');

    expect(new Set([active, inactive, pending]).size).toBe(3);
  });

  it('maps active to success, inactive to muted and pending to warning', async () => {
    const { EMPLOYEE_STATUS_TONE } = await import('@/features/employees/constants/employee-status.constants');
    expect(EMPLOYEE_STATUS_TONE).toEqual({ active: 'success', inactive: 'muted', pending: 'warning' });
  });
});

describe('employee row actions', () => {
  it('shows edit as a button and keeps remove inside the menu', async () => {
    const { container } = render(<EmployeeCardRow employee={employee()} subdomain="shop" isOwner isSelf={false} />);

    const names = ariaNames(container);
    expect(names).toContain('Editar empleado');
    expect(names).not.toContain('Remover empleado');
    expect(names.indexOf('Editar empleado')).toBeLessThan(names.indexOf('Más opciones'));

    fireEvent.keyDown(screen.getByRole('button', { name: 'Más opciones' }), { key: 'ArrowDown' });
    expect(await screen.findByText('Remover empleado')).not.toBeNull();
  });

  it('offers only "leave" (in the menu) to a non-owner viewing their own row', async () => {
    const { container } = render(<EmployeeCardRow employee={employee()} subdomain="shop" isOwner={false} isSelf />);

    expect(ariaNames(container)).not.toContain('Editar empleado');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Más opciones' }), { key: 'ArrowDown' });
    expect(await screen.findByText('Renunciar al equipo')).not.toBeNull();
  });

  it('hides every action from a non-owner on a manager row', () => {
    const { container } = render(
      <EmployeeCardRow employee={employee(true, 'MANAGER')} subdomain="shop" isOwner={false} isSelf={false} />,
    );

    expect(ariaNames(container)).not.toContain('Editar empleado');
    expect(ariaNames(container)).not.toContain('Más opciones');
  });
});

describe('invitation row', () => {
  it('shows resend as a button and keeps cancel inside the menu', async () => {
    const { container } = render(<InvitationCardRow invitation={invitation} subdomain="shop" />);

    const names = ariaNames(container);
    expect(names).toContain('Reenviar invitación');
    expect(names).not.toContain('Cancelar invitación');

    fireEvent.keyDown(screen.getByRole('button', { name: 'Más opciones' }), { key: 'ArrowDown' });
    expect(await screen.findByText('Cancelar invitación')).not.toBeNull();
  });

  it('formats the sent and expiry dates as dd/MM/yyyy', () => {
    const { container } = render(<InvitationCardRow invitation={invitation} subdomain="shop" />);

    expect(container.textContent).toContain('Enviada el 01/11/2026');
    expect(container.textContent).toContain('Vence el 08/11/2026');
  });
});

describe('EmployeesPageContent pagination', () => {
  it('goes back to page 1 when the search changes', async () => {
    const { EmployeesPageContent } = await import('@/features/employees/components/employees-page-content');
    const employees = Array.from({ length: 25 }, (_, index) => {
      const row = employee() as unknown as Record<string, unknown>;
      const name = `Emp ${String(index + 1).padStart(2, '0')}`;
      return { ...row, id: `e${index}`, userId: `u${index}`, user: { id: `u${index}`, displayName: name, username: null, email: `e${index}@lanzate.test`, avatarUrl: null } };
    }) as never;

    render(
      <EmployeesPageContent employees={employees} invitations={[]} storeId="s1" subdomain="shop" accountType="PRO" isOwner currentUserId="nobody" />,
      { nuqs: { searchParams: { page: '2' }, hasMemory: true } },
    );
    expect(screen.queryByText('Emp 01')).toBeNull();
    expect(screen.getByText('Emp 11')).not.toBeNull();

    fireEvent.change(screen.getByLabelText(/buscar/i), { target: { value: 'emp' } });

    expect(await screen.findByText('Emp 01')).not.toBeNull();
  });
});
