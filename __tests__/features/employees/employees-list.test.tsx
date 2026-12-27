/**
 * Employees list (operations/employees)
 *
 * Covers:
 * - the banner: nothing without invitations about to expire, `info` for one expiring within 3 days,
 *   an already expired one is not counted, the translator is applied
 * - status tones: active success, inactive muted, pending invitation warning
 * - row actions: all employee and invitation actions are separate buttons on desktop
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

describe('employee row avatars', () => {
  it('uses square, neutral, medium avatars for employees and invitations', () => {
    const expectNeutralSquareAvatar = (container: HTMLElement) => {
      const avatar = container.querySelector('[data-slot="base-card-header-icon"] > div');
      const content = avatar?.firstElementChild;

      expect(avatar?.className).toContain('h-12');
      expect(avatar?.className).toContain('w-12');
      expect(avatar?.className).toContain('rounded-xl');
      expect(content?.className).toContain('bg-background');
      expect(content?.className).not.toContain('bg-primary');
    };

    const employeeRow = render(<EmployeeCardRow employee={employee()} subdomain="shop" isOwner isSelf={false} />);
    expectNeutralSquareAvatar(employeeRow.container);
    cleanup();

    const invitationRow = render(<InvitationCardRow invitation={invitation} subdomain="shop" />);
    expectNeutralSquareAvatar(invitationRow.container);
  });
});

describe('status badges', () => {
  const classesOf = (text: string) => screen.getAllByText(text)[0].className;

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
  it('expands assigned permissions and recent cash shifts', () => {
    render(
      <EmployeeCardRow
        employee={employee()}
        summary={{
          lastLoginAt: new Date('2026-11-28T13:30:00Z'),
          recentShifts: [{
            id: 'shift-1',
            registerName: 'Caja principal',
            branchName: 'Centro',
            openedAt: new Date('2026-11-28T12:00:00Z'),
            closedAt: new Date('2026-11-28T13:00:00Z'),
            status: 'CLOSED',
          }],
        }}
        subdomain="shop"
        isOwner
        isSelf={false}
      />,
    );

    const toggle = screen.getByRole('button', { name: 'Ver detalles' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Ocultar detalles' })).not.toBeNull();
    expect(screen.getByText('Permisos asignados')).not.toBeNull();
    expect(screen.getByText('Últimos turnos en caja')).not.toBeNull();
    expect(screen.getByText('Caja principal')).not.toBeNull();
  });

  it('shows edit and remove as separate desktop buttons', () => {
    const { container } = render(<EmployeeCardRow employee={employee()} subdomain="shop" isOwner isSelf={false} />);

    const names = ariaNames(container);
    expect(names).toContain('Editar empleado');
    expect(names).toContain('Remover empleado');
    expect(names).not.toContain('Más opciones');
  });

  it('offers only "leave" to a non-owner viewing their own row', () => {
    const { container } = render(<EmployeeCardRow employee={employee()} subdomain="shop" isOwner={false} isSelf />);

    expect(ariaNames(container)).not.toContain('Editar empleado');
    expect(screen.getByRole('button', { name: 'Renunciar al equipo' })).not.toBeNull();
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
  it('expands role, status and invitation dates on mobile', () => {
    render(<InvitationCardRow invitation={invitation} subdomain="shop" />);

    const toggle = screen.getByRole('button', { name: 'Ver detalles' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Ocultar detalles' })).not.toBeNull();
    expect(screen.getAllByText('Pendiente').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Enviada el/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Vence el/).length).toBeGreaterThan(0);
  });

  it('shows resend and cancel as separate desktop buttons', () => {
    const { container } = render(<InvitationCardRow invitation={invitation} subdomain="shop" />);

    const names = ariaNames(container);
    expect(names).toContain('Reenviar invitación');
    expect(names).toContain('Cancelar invitación');
    expect(names).not.toContain('Más opciones');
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
