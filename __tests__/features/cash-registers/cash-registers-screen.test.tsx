/**
 * Cash-registers screen (stage 6) and its stage 13 additions (spec §6.3, §7)
 *
 * Stage 6: permissions per row (withdraw, contribute, rename, archive).
 * Stage 13:
 * - the "Cajas" / "Historial de turnos" tabs only for a supervisor (or the
 *   owner); whoever only configures sees the registers without tabs; the
 *   history tab reads `listCashShiftsAction` with the store;
 * - the card of shifts open for more than 24 h, only for a supervisor, with
 *   each shift's detail link and "Cerrar turno" (opens the foreign close);
 * - "Ver turno" / "Cerrar turno" on a register in use, only for a supervisor
 *   and only on a register in use; "Cerrar turno" opens the foreign close
 *   dialog, which reads that shift by id.
 * Stage 19 (Horacio's decision (a)): the card of unclosed "choque sin
 * conexión" shifts, only for a supervisor, with "Cerrar turno" (the foreign close).
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type {
  CashRegisterScreenRow,
  CashShiftHistoryPage,
  StaleCashShiftRow,
  StoreCashSettingsRow,
} from '@/features/cash-registers/types/cash-registers.types';
import messages from '@/messages/es.json';

const listCashShiftsAction = mock(async (input: Record<string, unknown>) => {
  void input;
  return { hasError: false, message: '', payload: { rows: [], total: 0 } as CashShiftHistoryPage };
});
mock.module('@/features/cash-registers/actions/list-cash-shifts.action', () => ({ listCashShiftsAction }));

// The foreign close dialog stays on its "loading" step: what the close does is covered by
// close-foreign-cash-shift-dialog.test.tsx, here only that the right shift is asked for.
const getCashShiftForCloseAction = mock((shiftId: string) => {
  void shiftId;
  return new Promise<never>(() => {});
});
mock.module('@/features/cash-registers/actions/get-cash-shift-for-close.action', () => ({ getCashShiftForCloseAction }));

mock.module('@/features/cash-registers/actions/archive-cash-register.action', () => ({
  archiveCashRegisterAction: mock(async () => ({ hasError: false })),
}));

mock.module('@/features/cash-registers/components/admin/cash-register-form-dialog', () => ({
  CashRegisterFormDialog: () => null,
}));

mock.module('@/features/cash-registers/components/admin/cash-settings-panel', () => ({
  CashSettingsPanel: () => <div data-testid="cash-settings-panel" />,
}));

mock.module('@/features/cash-registers/components/admin/register-cash-between-shifts-dialog', () => ({
  RegisterCashBetweenShiftsDialog: () => null,
}));

const settings: StoreCashSettingsRow = {
  mode: 'OPTIONAL',
  closeTolerance: 0,
  blindClose: false,
  largeExpenseThreshold: null,
};

afterEach(cleanup);

beforeEach(() => {
  listCashShiftsAction.mockClear();
  getCashShiftForCloseAction.mockClear();
});

// Radix pieces (the Filters dialog, menus) ask for requestAnimationFrame,
// which happy-dom doesn't provide as a global here.
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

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

describe('cash-registers screen permissions and row states', () => {
  it('lets a supervisor withdraw and contribute, but hides configuration controls', async () => {
    const { CashRegistersPageContent } = await import(
      '@/features/cash-registers/components/admin/cash-registers-page-content'
    );
    const view = render(
      <CashRegistersPageContent
        storeId="store-1"
        settings={settings}
        branches={[{ id: 'branch-1', name: 'Centro', isMain: true }]}
        registers={[register()]}
        total={[register()].length}
        page={1}
        pageSize={10}
        canConfigure={false}
        canSupervise
        canRecordMovements={false}
        subdomain="tienda"
        staleShifts={[]}
      />,
    );

    expect(view.getByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeTruthy();
    expect(view.getAllByText('Libre').length).toBeGreaterThan(0);
    // The mode badge opens a panel that says where it is changed; without the
    // permission to configure there is no link, only who can change it
    fireEvent.click(view.getByRole('button', { name: /^Modo de cajas: Opcional/ }));
    await waitFor(() => expect(view.getByText(/Lo puede cambiar el dueño/)).toBeTruthy());
    expect(view.queryByRole('link', { name: 'Ir a la configuración' })).toBeNull();
    expect(view.queryByTestId('cash-settings-panel')).toBeNull();
    expect(view.queryByRole('button', { name: 'Nueva caja' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Renombrar Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Archivar Caja principal' })).toBeNull();
  });

  it('lets a configurator manage the register but does not show supervisor cash actions', async () => {
    const { CashRegistersPageContent } = await import(
      '@/features/cash-registers/components/admin/cash-registers-page-content'
    );
    const view = render(
      <CashRegistersPageContent
        storeId="store-1"
        settings={settings}
        branches={[{ id: 'branch-1', name: 'Centro', isMain: true }]}
        registers={[register()]}
        total={[register()].length}
        page={1}
        pageSize={10}
        canConfigure
        canSupervise={false}
        canRecordMovements={false}
        subdomain="tienda"
        staleShifts={[]}
      />,
    );

    // The settings moved to settings/pos: here only the mode, as a badge whose
    // panel links to them
    expect(view.queryByTestId('cash-settings-panel')).toBeNull();
    fireEvent.click(view.getByRole('button', { name: /^Modo de cajas: Opcional/ }));
    const settingsLink = await waitFor(() => view.getByRole('link', { name: 'Ir a la configuración' }));
    expect(settingsLink.getAttribute('href')).toContain('/stores/tienda/settings/pos');
    expect(view.queryByText(/Lo puede cambiar el dueño/)).toBeNull();
    // Stage 6b: the screen is named "Punto de venta" (not "Caja / POS") in the hint above the link.
    expect(view.getByText(/Configuración › Punto de venta/)).toBeTruthy();
    expect(view.queryByText(/Caja \/ POS/)).toBeNull();
    expect(view.getByRole('button', { name: 'Nueva caja' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Renombrar Caja principal' })).toBeTruthy();
    expect(view.getByRole('button', { name: 'Archivar Caja principal' })).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Más opciones de Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Aportar efectivo a Caja principal' })).toBeNull();
  });

  it('disables contribute in “Sin cajas” mode while preserving an available withdrawal', async () => {
    const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
    const view = render(
      <CashRegisterRow
        register={register()}
        mode="DISABLED"
        canConfigure={false}
        canSupervise
        onRename={() => {}}
        onArchive={() => {}}
        onMoveCash={() => {}}
        onCloseShift={() => {}}
        onAssignSupplierPayment={() => {}}
        subdomain="tienda"
      />,
    );

    expect((view.getByRole('button', { name: 'Retirar efectivo de Caja principal' }) as HTMLButtonElement).disabled).toBe(false);
    expect((view.getByRole('button', { name: 'Aportar efectivo a Caja principal' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows plan-blocked status and allows a supervisor to withdraw, with contribute disabled', async () => {
    const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
    const view = render(
      <CashRegisterRow
        register={register({ status: 'PLAN_BLOCKED' })}
        mode="OPTIONAL"
        canConfigure={false}
        canSupervise
        onRename={() => {}}
        onArchive={() => {}}
        onMoveCash={() => {}}
        onCloseShift={() => {}}
        onAssignSupplierPayment={() => {}}
        subdomain="tienda"
      />,
    );

    expect(view.getAllByText('Bloqueada por el plan').length).toBeGreaterThan(0);
    expect((view.getByRole('button', { name: 'Retirar efectivo de Caja principal' }) as HTMLButtonElement).disabled).toBe(false);
    expect((view.getByRole('button', { name: 'Aportar efectivo a Caja principal' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('disables between-shift cash actions while a register is in use', async () => {
    const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
    const view = render(
      <CashRegisterRow
        register={register({
          status: 'IN_USE',
          lastClosedCash: null,
          openShift: { id: 'shift-1', openedByUserId: 'user-1', openedAt: new Date('2026-11-12T10:00:00Z') },
          cashierName: 'Ana',
        })}
        mode="OPTIONAL"
        canConfigure={false}
        canSupervise
        onRename={() => {}}
        onArchive={() => {}}
        onMoveCash={() => {}}
        onCloseShift={() => {}}
        onAssignSupplierPayment={() => {}}
        subdomain="tienda"
      />,
    );

    expect((view.getByRole('button', { name: 'Retirar efectivo de Caja principal' }) as HTMLButtonElement).disabled).toBe(true);
    expect((view.getByRole('button', { name: 'Aportar efectivo a Caja principal' }) as HTMLButtonElement).disabled).toBe(true);
    expect(view.getAllByText('En uso').length).toBeGreaterThan(0);
  });
});

const tCash = messages.store.cashRegisters;
const BRANCHES = [{ id: 'branch-1', name: 'Centro', isMain: true }];
const IN_USE = register({
  status: 'IN_USE',
  lastClosedCash: null,
  openShift: { id: 'shift-1', openedByUserId: 'user-1', openedAt: new Date('2026-11-12T10:00:00Z') },
  cashierName: 'Ana',
});
const STALE: StaleCashShiftRow[] = [
  { id: 'stale-1', registerName: 'Caja 3', branchName: 'Norte', cashierName: 'Beto', openedAt: new Date('2026-11-10T12:00:00Z') },
  { id: 'stale-2', registerName: 'Caja 4', branchName: 'Norte', cashierName: null, openedAt: new Date('2026-11-11T12:00:00Z') },
];

async function renderScreen(props: {
  canSupervise: boolean;
  canConfigure?: boolean;
  registers?: CashRegisterScreenRow[];
  branches?: { id: string; name: string; isMain: boolean }[];
  staleShifts?: StaleCashShiftRow[];
  conflictShifts?: StaleCashShiftRow[];
  searchParams?: Record<string, string>;
}) {
  const { CashRegistersPageContent } = await import('@/features/cash-registers/components/admin/cash-registers-page-content');
  return render(
    <CashRegistersPageContent
      storeId="store-1"
      settings={settings}
      branches={props.branches ?? BRANCHES}
      registers={props.registers ?? [register()]}
      total={(props.registers ?? [register()]).length}
      page={1}
      pageSize={10}
      canConfigure={props.canConfigure ?? false}
      canSupervise={props.canSupervise}
      canRecordMovements={false}
      subdomain="tienda"
      staleShifts={props.staleShifts ?? []}
      conflictShifts={props.conflictShifts}
    />,
    { nuqs: { searchParams: props.searchParams } },
  );
}

async function renderRow(row: CashRegisterScreenRow, canSupervise: boolean, onCloseShift: (target: CashRegisterScreenRow) => void = () => {}) {
  const { CashRegisterRow } = await import('@/features/cash-registers/components/admin/cash-register-row');
  return render(
    <CashRegisterRow
      register={row}
      mode="OPTIONAL"
      canConfigure={!canSupervise}
      canSupervise={canSupervise}
      onRename={() => {}}
      onArchive={() => {}}
      onMoveCash={() => {}}
      onCloseShift={onCloseShift}
      onAssignSupplierPayment={() => {}}
      subdomain="tienda"
    />,
  );
}

describe('the registers list: one table with a filter row', () => {
  const NORTE = { id: 'branch-2', name: 'Norte', isMain: false };
  const NORTE_REGISTER = register({ id: 'register-2', name: 'Caja Norte', branchId: 'branch-2', branchName: 'Norte' });

  it('has no tabs and never reads the shift history (it has its own page)', async () => {
    const view = await renderScreen({ canSupervise: true });
    expect(view.queryByRole('tab')).toBeNull();
    expect(view.getByRole('button', { name: 'Retirar efectivo de Caja principal' })).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(listCashShiftsAction).not.toHaveBeenCalled();
  });

  it('shows every branch in one table, each row naming its branch, without branch headings', async () => {
    const view = await renderScreen({ canSupervise: true, branches: [...BRANCHES, NORTE], registers: [register(), NORTE_REGISTER] });
    expect(view.getByText('Caja principal')).toBeTruthy();
    expect(view.getByText('Caja Norte')).toBeTruthy();
    expect(view.queryByRole('heading', { name: 'Centro' })).toBeNull();
    expect(view.getAllByText('Norte').length).toBeGreaterThan(0);
  });

  it('does not filter on the client: the server already did, so every row it sent is shown', async () => {
    const view = await renderScreen({
      canSupervise: true,
      branches: [...BRANCHES, NORTE],
      registers: [register(), NORTE_REGISTER],
      searchParams: { search: 'norte' },
    });
    expect(view.getByText('Caja Norte')).toBeTruthy();
    expect(view.getByText('Caja principal')).toBeTruthy();
  });

  it('a filter that matches nothing says so', async () => {
    const view = await renderScreen({ canSupervise: true, registers: [], searchParams: { status: 'IN_USE' } });
    expect(view.getByText(tCash.list.emptyFiltered)).toBeTruthy();
  });

  it('"Nueva caja" sits in the filter row, only for whoever configures', async () => {
    const configurator = await renderScreen({ canSupervise: false, canConfigure: true });
    expect(configurator.getAllByRole('button', { name: 'Nueva caja' })).toHaveLength(1);
    cleanup();
    const supervisor = await renderScreen({ canSupervise: true });
    expect(supervisor.queryByRole('button', { name: 'Nueva caja' })).toBeNull();
  });
});

describe('stage 13: the card of shifts open for more than 24 h', () => {
  it('a supervisor sees each stale shift with register, branch and cashier', async () => {
    const view = await renderScreen({ canSupervise: true, staleShifts: STALE });
    expect(view.getByText(tCash.staleShifts.title)).toBeTruthy();
    expect(view.getByText('Caja 3 · Norte')).toBeTruthy();
    expect(view.getByText(/^Beto · desde/)).toBeTruthy();
    // Without a name: "Cajero no disponible"
    expect(view.getByText(new RegExp(`^${tCash.staleShifts.unknownCashier} · desde`))).toBeTruthy();
    expect(view.getByText('2 turnos')).toBeTruthy();
  });

  it('nothing when there are none', async () => {
    const view = await renderScreen({ canSupervise: true, staleShifts: [] });
    expect(view.queryByText(tCash.staleShifts.title)).toBeNull();
  });

  it('whoever does not supervise never sees it, even if the list came', async () => {
    const view = await renderScreen({ canSupervise: false, canConfigure: true, staleShifts: STALE });
    expect(view.queryByText(tCash.staleShifts.title)).toBeNull();
    expect(view.queryByText('Caja 3 · Norte')).toBeNull();
  });

  it('"Cerrar turno" on the card opens the foreign close for that shift', async () => {
    const view = await renderScreen({ canSupervise: true, staleShifts: STALE });
    fireEvent.click(view.getByRole('button', { name: 'Cerrar el turno de Caja 3' }));

    await waitFor(() => expect(view.getByText(tCash.closeShiftDialog.loading)).toBeTruthy());
    expect(getCashShiftForCloseAction).toHaveBeenCalledWith('stale-1');
  });
});

describe('stage 13: "Ver turno" and "Cerrar turno" on a register in use', () => {
  it('a supervisor gets the detail link and "Cerrar turno" on a register in use', async () => {
    const onCloseShift = mock((target: CashRegisterScreenRow) => {
      void target;
    });
    const view = await renderRow(IN_USE, true, onCloseShift);

    const link = view.getByRole('link', { name: 'Ver el turno abierto en Caja principal' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')?.endsWith('/stores/tienda/operations/cash-shifts/shift-1')).toBe(true);

    fireEvent.click(view.getByRole('button', { name: 'Cerrar el turno abierto en Caja principal' }));
    expect(onCloseShift).toHaveBeenCalledTimes(1);
    expect(onCloseShift.mock.calls[0][0].openShift?.id).toBe('shift-1');
  });

  it('whoever does not supervise sees neither on a register in use', async () => {
    const view = await renderRow(IN_USE, false);
    expect(view.queryByRole('link', { name: 'Ver el turno abierto en Caja principal' })).toBeNull();
    expect(view.queryByRole('button', { name: 'Cerrar el turno abierto en Caja principal' })).toBeNull();
  });

  it('a free register has both disabled, also for a supervisor', async () => {
    const view = await renderRow(register(), true);
    expect(view.queryByRole('link', { name: 'Ver el turno abierto en Caja principal' })).toBeNull();
    expect((view.getByRole('button', { name: 'Ver el turno abierto en Caja principal' }) as HTMLButtonElement).disabled).toBe(true);
    expect((view.getByRole('button', { name: 'Cerrar el turno abierto en Caja principal' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('from the screen, "Cerrar turno" on the row opens the foreign close for that shift', async () => {
    const view = await renderScreen({ canSupervise: true, registers: [IN_USE] });
    fireEvent.click(view.getByRole('button', { name: 'Cerrar el turno abierto en Caja principal' }));

    await waitFor(() => expect(view.getByText(tCash.closeShiftDialog.loading)).toBeTruthy());
    expect(getCashShiftForCloseAction).toHaveBeenCalledWith('shift-1');
  });
});

describe('stage 19: the card of unclosed conflict shifts (decision (a))', () => {
  const CONFLICTS: StaleCashShiftRow[] = [
    { id: 'conflict-1', registerName: 'Caja 2', branchName: 'Centro', cashierName: 'Ana', openedAt: new Date('2026-11-15T09:00:00Z') },
  ];

  it('a supervisor sees each conflict shift, with its detail link', async () => {
    const view = await renderScreen({ canSupervise: true, conflictShifts: CONFLICTS });
    expect(view.getByText(tCash.conflictShifts.title)).toBeTruthy();
    expect(view.getByText(tCash.conflictShifts.description)).toBeTruthy();
    expect(view.getByText('Caja 2 · Centro')).toBeTruthy();
    expect(view.getByText(/^Ana · desde/)).toBeTruthy();
    expect(view.getByText('1 turno')).toBeTruthy();
    const hrefs = (view.getAllByRole('link') as HTMLAnchorElement[]).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining([expect.stringMatching(/\/cash-shifts\/conflict-1$/)]));
  });

  it('nothing when there are none (and nothing when the prop is not passed)', async () => {
    const view = await renderScreen({ canSupervise: true });
    expect(view.queryByText(tCash.conflictShifts.title)).toBeNull();
  });

  it('whoever does not supervise never sees it', async () => {
    const view = await renderScreen({ canSupervise: false, canConfigure: true, conflictShifts: CONFLICTS });
    expect(view.queryByText(tCash.conflictShifts.title)).toBeNull();
  });

  it('"Cerrar turno" opens the foreign close for that conflict shift', async () => {
    const view = await renderScreen({ canSupervise: true, conflictShifts: CONFLICTS });
    fireEvent.click(view.getByRole('button', { name: 'Cerrar el turno en conflicto de Caja 2' }));

    await waitFor(() => expect(view.getByText(tCash.closeShiftDialog.loading)).toBeTruthy());
    expect(getCashShiftForCloseAction).toHaveBeenCalledWith('conflict-1');
  });
});
