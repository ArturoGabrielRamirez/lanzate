/**
 * Cash-registers list (operations/cash-registers), filters and paging on the server
 *
 * Covers:
 * - the footer shows the page-level total ("de 12 elementos")
 * - a filter change writes the URL with `page` back at 1 and `shallow: false`
 * - row actions: all actions are visible on desktop, including archive
 * - the last-opening line under the name (never opened, opened on a date, in use)
 * - money as `$ 1.234,56` and the status tones
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import type {
  CashRegisterScreenRow,
  StoreCashSettingsRow,
} from '@/features/cash-registers/types/cash-registers.types';
import messages from '@/messages/es.json';

mock.module('@/features/cash-registers/actions/archive-cash-register.action', () => ({
  archiveCashRegisterAction: mock(async () => ({ hasError: false })),
}));
mock.module('@/features/cash-registers/components/admin/cash-register-form-dialog', () => ({ CashRegisterFormDialog: () => null }));
mock.module('@/features/cash-registers/components/admin/register-cash-between-shifts-dialog', () => ({
  RegisterCashBetweenShiftsDialog: () => null,
}));
mock.module('@/features/cash-registers/components/admin/close-foreign-cash-shift-dialog', () => ({ CloseForeignCashShiftDialog: () => null }));

// Radix pieces (the Filters dialog, menus) ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

afterEach(cleanup);

type NuqsOptions = NonNullable<Parameters<typeof render>[1]>['nuqs'];

const settings: StoreCashSettingsRow = { mode: 'OPTIONAL', closeTolerance: 0, blindClose: false, largeExpenseThreshold: null };
const BRANCHES = [{ id: 'branch-1', name: 'Centro', isMain: true }];

function register(overrides: Partial<CashRegisterScreenRow> = {}): CashRegisterScreenRow {
  return {
    id: 'register-1',
    name: 'Caja principal',
    branchId: 'branch-1',
    branchName: 'Centro',
    status: 'FREE',
    lastClosedCash: 1200,
    openShift: null,
    pendingSupplierPayments: [],
    lastShiftOpenedAt: null,
    cashierName: null,
    ...overrides,
  };
}

const IN_USE = register({
  status: 'IN_USE',
  lastClosedCash: null,
  openShift: { id: 'shift-1', openedByUserId: 'user-1', openedAt: new Date('2026-11-12T13:00:00Z') },
  cashierName: 'Ana',
});

async function renderContent(
  props: {
    registers?: CashRegisterScreenRow[];
    total?: number;
    page?: number;
    pageSize?: number;
    canSupervise?: boolean;
    canConfigure?: boolean;
  } = {},
  nuqs?: NuqsOptions,
) {
  const { CashRegistersPageContent } = await import('@/features/cash-registers/components/admin/cash-registers-page-content');
  const registers = props.registers ?? [register()];
  return render(
    <CashRegistersPageContent
      storeId="store-1"
      settings={settings}
      branches={BRANCHES}
      registers={registers}
      total={props.total ?? registers.length}
      page={props.page ?? 1}
      pageSize={props.pageSize ?? 10}
      canConfigure={props.canConfigure ?? false}
      canSupervise={props.canSupervise ?? false}
      canRecordMovements={false}
      subdomain="tienda"
      staleShifts={[]}
    />,
    { nuqs },
  );
}

const isDisabled = (name: string) => (screen.getByRole('button', { name }) as HTMLButtonElement).disabled;

async function renderRow(
  row: CashRegisterScreenRow,
  { canSupervise = true, canConfigure = true, mode = 'OPTIONAL' as 'OPTIONAL' | 'DISABLED' } = {},
  handlers: { onMoveCash?: () => void; onCloseShift?: () => void } = {},
) {
  const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
  return render(
    <CashRegisterRow
      register={row}
      mode={mode}
      showBranch
      canConfigure={canConfigure}
      canSupervise={canSupervise}
      onRename={() => {}}
      onArchive={() => {}}
      onMoveCash={handlers.onMoveCash ?? (() => {})}
      onCloseShift={handlers.onCloseShift ?? (() => {})}
      onAssignSupplierPayment={() => {}}
      subdomain="tienda"
    />,
  );
}

const ariaNames = (container: HTMLElement) =>
  [...container.querySelectorAll('[aria-label]')].map((element) => element.getAttribute('aria-label'));

describe('the footer', () => {
  it('shows the total of the whole list, not of the page', async () => {
    const registers = Array.from({ length: 10 }, (_, index) => register({ id: `r${index}`, name: `Caja ${index}` }));
    const view = await renderContent({ registers, total: 12 });

    expect((view.container.textContent ?? '').replace(/\s+/g, ' ')).toContain('de 12 elementos');
  });

  it('shows no footer when nothing matched', async () => {
    const view = await renderContent({ registers: [], total: 0 });
    expect((view.container.textContent ?? '').includes('elementos')).toBe(false);
  });
});

describe('filters write the URL', () => {
  it('a search goes back to page 1 and refetches from the server (shallow: false)', async () => {
    const updates: { queryString: string; options?: { shallow?: boolean } }[] = [];
    await renderContent({ registers: [register()], total: 25, page: 2 }, { searchParams: { page: '2' }, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });

    fireEvent.change(screen.getByLabelText(/buscar/i), { target: { value: 'norte' } });

    await waitFor(() => expect(updates.length).toBeGreaterThan(0), { timeout: 2000 });
    const last = updates[updates.length - 1];
    const params = new URLSearchParams(last.queryString);
    expect(params.get('search')).toBe('norte');
    expect(params.get('page') ?? '1').toBe('1');
    expect(last.options?.shallow).toBe(false);
  });
});

describe('row actions', () => {
  it('expands register information, shift activity and supplier payments', async () => {
    await renderRow(register({
      pendingSupplierPayments: [{
        id: 'payment-1',
        supplierName: 'Proveedor Uno',
        assignedAmount: 250,
        note: null,
        createdAt: new Date('2026-11-28T12:00:00Z'),
      }],
    }));

    const toggle = screen.getByRole('button', { name: 'Ver detalles' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Ocultar detalles' })).not.toBeNull();
    expect(screen.getByText('Actividad del turno')).not.toBeNull();
    expect(screen.getByText('Pagos pendientes a proveedor')).not.toBeNull();
    expect(screen.getByText('Proveedor Uno')).not.toBeNull();
  });

  it('a free register: the same buttons as any other, the ones that do not apply disabled', async () => {
    const { container } = await renderRow(register());

    expect(ariaNames(container)).toEqual([
      'Ver el turno abierto en Caja principal',
      'Renombrar Caja principal',
      'Cerrar el turno abierto en Caja principal',
      'Retirar efectivo de Caja principal',
      'Aportar efectivo a Caja principal',
      'Asignar pago a proveedor en Caja principal',
      'Archivar Caja principal',
      'Ver detalles',
    ]);
    expect(isDisabled('Ver el turno abierto en Caja principal')).toBe(true);
    expect(isDisabled('Cerrar el turno abierto en Caja principal')).toBe(true);
    expect(isDisabled('Retirar efectivo de Caja principal')).toBe(false);
    expect(isDisabled('Aportar efectivo a Caja principal')).toBe(false);
    expect(isDisabled('Asignar pago a proveedor en Caja principal')).toBe(false);
    expect(isDisabled('Renombrar Caja principal')).toBe(false);
  });

  it('a register in use: the same set, withdraw and contribute disabled with their reason', async () => {
    const { container } = await renderRow(IN_USE);

    expect(ariaNames(container)).toEqual([
      'Ver el turno abierto en Caja principal',
      'Renombrar Caja principal',
      'Cerrar el turno abierto en Caja principal',
      'Retirar efectivo de Caja principal',
      'Aportar efectivo a Caja principal',
      'Asignar pago a proveedor en Caja principal',
      'Archivar Caja principal',
      'Ver detalles',
    ]);
    expect(isDisabled('Cerrar el turno abierto en Caja principal')).toBe(false);
    expect(isDisabled('Retirar efectivo de Caja principal')).toBe(true);
    expect(isDisabled('Aportar efectivo a Caja principal')).toBe(true);
    expect(isDisabled('Asignar pago a proveedor en Caja principal')).toBe(false);
    const link = screen.getByRole('link', { name: 'Ver el turno abierto en Caja principal' });
    expect(link.getAttribute('href')?.endsWith('/stores/tienda/operations/cash-shifts/shift-1')).toBe(true);
  });

  it('with the store in "Sin cajas" contribute and assign are disabled (not hidden)', async () => {
    await renderRow(register(), { mode: 'DISABLED' });
    expect(isDisabled('Aportar efectivo a Caja principal')).toBe(true);
    expect(isDisabled('Asignar pago a proveedor en Caja principal')).toBe(true);
    expect(isDisabled('Retirar efectivo de Caja principal')).toBe(false);
  });

  it('shows the reason as the tooltip of a disabled action', async () => {
    await renderRow(IN_USE);

    fireEvent.focus(screen.getByRole('button', { name: 'Retirar efectivo de Caja principal' }));
    expect((await screen.findAllByText(messages.store.cashRegisters.row.withdrawInUseReason)).length).toBeGreaterThan(0);
  });

  it('plan-blocked: contribute and assign disabled, withdraw stays available with cash', async () => {
    await renderRow(register({ status: 'PLAN_BLOCKED' }));
    expect(isDisabled('Aportar efectivo a Caja principal')).toBe(true);
    expect(isDisabled('Asignar pago a proveedor en Caja principal')).toBe(true);
    expect(isDisabled('Retirar efectivo de Caja principal')).toBe(false);
  });

  it('withdraw is disabled on a free register with no cash', async () => {
    await renderRow(register({ lastClosedCash: 0 }));
    expect(isDisabled('Retirar efectivo de Caja principal')).toBe(true);
  });

  it('a disabled button does not fire its handler', async () => {
    const onMoveCash = mock(() => {});
    const onCloseShift = mock(() => {});
    await renderRow(register(), {}, { onMoveCash, onCloseShift });

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar el turno abierto en Caja principal' }));
    expect(onCloseShift).not.toHaveBeenCalled();

    cleanup();
    await renderRow(IN_USE, {}, { onMoveCash, onCloseShift });
    fireEvent.click(screen.getByRole('button', { name: 'Retirar efectivo de Caja principal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aportar efectivo a Caja principal' }));
    expect(onMoveCash).not.toHaveBeenCalled();
  });

  it('shows "Archivar" as a separate desktop button', async () => {
    const { container } = await renderRow(register());

    expect(ariaNames(container)).toContain('Archivar Caja principal');
    expect(screen.queryByRole('button', { name: 'Más opciones de Caja principal' })).toBeNull();
  });

  it('every row button is outline icon-xs (no ghost)', async () => {
    const { container } = await renderRow(register());

    const buttons = [...container.querySelectorAll('button')];
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      expect(button.className).not.toContain('hover:bg-accent/50');
      expect(button.getAttribute('data-variant') ?? 'outline').toBe('outline');
    }
  });

  it('someone who neither configures nor supervises gets no actions', async () => {
    const { container } = await renderRow(register(), { canSupervise: false, canConfigure: false });
    expect(ariaNames(container)).toEqual(['Ver detalles']);
  });
});

describe('the last-opening line under the name', () => {
  it('a free register that never had a shift says so', async () => {
    const view = await renderRow(register({ lastShiftOpenedAt: null }));
    expect(view.getAllByText('Sin turnos todavía').length).toBeGreaterThan(0);
  });

  it('a plan-blocked register that never had a shift says so too', async () => {
    const view = await renderRow(register({ status: 'PLAN_BLOCKED', lastShiftOpenedAt: null }));
    expect(view.getAllByText('Sin turnos todavía').length).toBeGreaterThan(0);
  });

  it('with a date shows it as dd/MM/yyyy HH:mm in the store time zone', async () => {
    // 28/11/2026 22:30 in Buenos Aires (UTC-3)
    const view = await renderRow(register({ lastShiftOpenedAt: new Date('2026-11-29T01:30:00Z') }));
    expect(view.getAllByText('Última apertura: 28/11/2026 22:30').length).toBeGreaterThan(0);
    expect(view.queryByText('Sin turnos todavía')).toBeNull();
  });

  it('a register in use keeps its own line and gets no new one', async () => {
    const view = await renderRow({ ...IN_USE, lastShiftOpenedAt: new Date('2026-11-12T13:00:00Z') });
    expect(view.queryByText('Sin turnos todavía')).toBeNull();
    expect(view.queryByText(/Última apertura/)).toBeNull();
    expect(view.getAllByText(/Ana · desde 12\/11\/2026 10:00/).length).toBeGreaterThan(0);
  });
});

describe('money and status', () => {
  it('shows the cash left as $ 1.234,56', async () => {
    const view = await renderRow(register({ lastClosedCash: 1234.56 }));
    expect((view.container.textContent ?? '').includes('$ 1.234,56')).toBe(true);
  });

  it('maps the statuses to tones', async () => {
    const { CASH_REGISTER_STATUS_TONE } = await import('@/features/cash-registers/constants/cash-register-status.constants');
    expect(CASH_REGISTER_STATUS_TONE).toEqual({ FREE: 'success', IN_USE: 'info', PLAN_BLOCKED: 'warning' });
  });
});
