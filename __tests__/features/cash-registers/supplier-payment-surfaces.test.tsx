/**
 * Where the supplier payment pieces show up — Unit Tests (cash registers stage 16, spec §4.8, §6.1, §6.3)
 *
 * With `render-with-intl` and the four actions mocked:
 * - cash-registers screen: "Asignar pago a proveedor" for a supervisor only, not
 *   in "Sin cajas", not on a register blocked by the plan; the "reservados" line;
 *   the table of pending payments (supervisors only) and what each of its
 *   buttons opens;
 * - POS shift panel: "Pagar" only with "Movimientos de caja" and a server shift
 *   (not a local one, `clientReferenceId`); the click hands the payment to the
 *   POS dialogs; the "reservados" line only when the cash is visible;
 * - close step 1 (checklist): "Pagar" only in the POS, on a server shift and
 *   with "Movimientos de caja"; from the cash-registers screen (`isPos` false)
 *   there is none, and in the POS it opens the pay dialog nested.
 */

import { act, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type {
  CashRegisterScreenRow,
  CashShiftMovementRow,
  CashShiftPendingSupplierPaymentRow,
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  PosCashShiftDialogsContextValue,
  StoreCashSettingsRow,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

const OK = { hasError: false, message: 'success.cashRegisters.supplierPaymentPaid', payload: null };
const paySupplierPaymentAction = mock(async (input: Record<string, unknown>) => {
  void input;
  return OK;
});
const assignSupplierPaymentAction = mock(async (input: Record<string, unknown>) => {
  void input;
  return OK;
});
const updateSupplierPaymentAction = mock(async (input: Record<string, unknown>) => {
  void input;
  return OK;
});
const cancelSupplierPaymentAction = mock(async (input: Record<string, unknown>) => {
  void input;
  return OK;
});
mock.module('@/features/cash-registers/actions/pay-supplier-payment.action', () => ({ paySupplierPaymentAction }));
mock.module('@/features/cash-registers/actions/assign-supplier-payment.action', () => ({ assignSupplierPaymentAction }));
mock.module('@/features/cash-registers/actions/update-supplier-payment.action', () => ({ updateSupplierPaymentAction }));
mock.module('@/features/cash-registers/actions/cancel-supplier-payment.action', () => ({ cancelSupplierPaymentAction }));
mock.module('@/features/cash-registers/actions/list-cash-supplier-names.action', () => ({
  listCashSupplierNamesAction: async () => ({ hasError: false, message: '', payload: [] }),
}));
mock.module('@/features/cash-registers/actions/list-cash-shifts.action', () => ({
  listCashShiftsAction: async () => ({ hasError: false, message: '', payload: { rows: [], total: 0 } }),
}));
mock.module('@/features/cash-registers/actions/get-cash-shift-for-close.action', () => ({
  getCashShiftForCloseAction: () => new Promise<never>(() => {}),
}));
mock.module('@/features/cash-registers/actions/archive-cash-register.action', () => ({ archiveCashRegisterAction: async () => ({ hasError: false }) }));
mock.module('@/features/cash-registers/components/admin/cash-register-form-dialog', () => ({ CashRegisterFormDialog: () => null }));
mock.module('@/features/cash-registers/components/admin/cash-settings-panel', () => ({ CashSettingsPanel: () => null }));
mock.module('@/features/cash-registers/components/admin/register-cash-between-shifts-dialog', () => ({ RegisterCashBetweenShiftsDialog: () => null }));
mock.module('sonner', () => ({ toast: { error: () => {}, success: () => {}, warning: () => {} } }));

// Radix Tabs (a supervisor's screen) asks for requestAnimationFrame, which happy-dom doesn't provide as a global here.
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');
const textOf = (node: HTMLElement | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

function payment(overrides: Partial<CashShiftPendingSupplierPaymentRow> = {}): CashShiftPendingSupplierPaymentRow {
  return { id: 'payment-1', supplierName: 'Arcor', assignedAmount: 90000, note: null, createdAt: new Date('2026-11-17T12:00:00Z'), ...overrides };
}

function register(overrides: Partial<CashRegisterScreenRow> = {}): CashRegisterScreenRow {
  return {
    id: 'register-1',
    name: 'Caja principal',
    branchId: 'branch-1',
    branchName: 'Centro',
    status: 'FREE',
    lastClosedCash: 0,
    openShift: null,
    pendingSupplierPayments: [],
    lastShiftOpenedAt: null,
    cashierName: null,
    ...overrides,
  };
}

beforeEach(() => {
  for (const action of [paySupplierPaymentAction, assignSupplierPaymentAction, updateSupplierPaymentAction, cancelSupplierPaymentAction]) action.mockClear();
});

afterEach(cleanup);

describe('cash-registers screen: "Asignar pago a proveedor" and the table', () => {
  async function renderScreen(options: {
    registers?: CashRegisterScreenRow[];
    mode?: StoreCashSettingsRow['mode'];
    canSupervise?: boolean;
    canRecordMovements?: boolean;
  }) {
    const { CashRegistersPageContent } = await import('@/features/cash-registers/components/admin/cash-registers-page-content');
    return render(
      <CashRegistersPageContent
        storeId="store-1"
        settings={{ mode: options.mode ?? 'OPTIONAL', closeTolerance: 0, blindClose: false, largeExpenseThreshold: null }}
        branches={[{ id: 'branch-1', name: 'Centro', isMain: true }]}
        registers={options.registers ?? [register()]}
        total={(options.registers ?? [register()]).length}
        page={1}
        pageSize={10}
        canConfigure={false}
        canSupervise={options.canSupervise ?? true}
        canRecordMovements={options.canRecordMovements ?? false}
        subdomain="tienda"
        staleShifts={[]}
      />,
    );
  }

  const ASSIGN = 'Asignar pago a proveedor en Caja principal';

  it('a supervisor in "Opcional" sees "Asignar" on a free register and on one in use', async () => {
    const free = await renderScreen({ registers: [register({ status: 'FREE' })] });
    expect(free.getByRole('button', { name: ASSIGN })).toBeTruthy();
    cleanup();

    const inUse = await renderScreen({
      registers: [register({ status: 'IN_USE', openShift: { id: 'shift-1', openedByUserId: 'u1', openedAt: new Date('2026-11-17T12:00:00Z') }, cashierName: 'Ana' })],
    });
    expect(inUse.getByRole('button', { name: ASSIGN })).toBeTruthy();
  });

  it('in "Requerida" too', async () => {
    const view = await renderScreen({ mode: 'REQUIRED' });
    expect(view.getByRole('button', { name: ASSIGN })).toBeTruthy();
  });

  it('in "Sin cajas" "Asignar" is disabled (every assignment is rejected there)', async () => {
    const view = await renderScreen({ mode: 'DISABLED' });
    expect((view.getByRole('button', { name: ASSIGN }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('without "Supervisar cajas" there is no "Asignar"', async () => {
    const view = await renderScreen({ canSupervise: false });
    expect(view.queryByRole('button', { name: ASSIGN })).toBeNull();
  });

  it('a register blocked by the plan has "Asignar" disabled', async () => {
    const view = await renderScreen({ registers: [register({ status: 'PLAN_BLOCKED' })] });
    expect((view.getByRole('button', { name: ASSIGN }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('"Asignar" opens the assign dialog for that register', async () => {
    const view = await renderScreen({});

    fireEvent.click(view.getByRole('button', { name: ASSIGN }));

    await waitFor(() => expect(view.getByText(messages.store.cashRegisters.supplierPayments.assignDialog.title)).toBeTruthy());
    expect(view.getByText(/Reservá plata en Caja principal/)).toBeTruthy();
  });

  it('a register with pending payments shows the sum as "reservados" in its row', async () => {
    const view = await renderScreen({
      registers: [register({ pendingSupplierPayments: [payment(), payment({ id: 'payment-2', supplierName: 'Quilmes', assignedAmount: 10000 })] })],
    });

    expect(view.getByText(`${money(100000)} reservados`)).toBeTruthy();
  });

  it('a register with none shows no "reservados" line and no table', async () => {
    const view = await renderScreen({});

    expect(view.queryByText(/reservados/)).toBeNull();
    expect(view.queryByText(messages.store.cashRegisters.supplierPayments.title)).toBeNull();
  });

  it('the table of pending payments shows for a supervisor, with the supplier and its register', async () => {
    const view = await renderScreen({ registers: [register({ pendingSupplierPayments: [payment()] })] });

    expect(view.getByText(messages.store.cashRegisters.supplierPayments.title)).toBeTruthy();
    expect(view.getByText('Arcor')).toBeTruthy();
  });

  it('a viewer who does not supervise gets no table (the data does not even come)', async () => {
    const view = await renderScreen({ canSupervise: false, registers: [register({ pendingSupplierPayments: [payment()] })] });

    expect(view.queryByText(messages.store.cashRegisters.supplierPayments.title)).toBeNull();
  });

  it('"Corregir" opens the edit dialog with the payment; "Cancelar" opens the cancel dialog', async () => {
    const view = await renderScreen({ registers: [register({ pendingSupplierPayments: [payment()] })] });

    fireEvent.click(view.getByRole('button', { name: 'Corregir el pago a Arcor' }));
    await waitFor(() => expect(view.getByText(messages.store.cashRegisters.supplierPayments.editDialog.title)).toBeTruthy());
    expect((view.getByLabelText(/^Proveedor/) as HTMLInputElement).value).toBe('Arcor');
    fireEvent.click(view.getByRole('button', { name: /^Cancelar$/ }));
    await waitFor(() => expect(view.queryByText(messages.store.cashRegisters.supplierPayments.editDialog.title)).toBeNull());

    fireEvent.click(view.getByRole('button', { name: 'Cancelar el pago a Arcor' }));
    await waitFor(() => expect(view.getByText('Cancelar pago a Arcor')).toBeTruthy());
  });

  it('"Pagar" in the table: only with "Movimientos de caja" and a register in use; it opens the pay dialog', async () => {
    const inUse = register({
      status: 'IN_USE',
      openShift: { id: 'shift-1', openedByUserId: 'u1', openedAt: new Date('2026-11-17T12:00:00Z') },
      cashierName: 'Ana',
      pendingSupplierPayments: [payment()],
    });

    const without = await renderScreen({ registers: [inUse], canRecordMovements: false });
    expect(without.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
    cleanup();

    const onFree = await renderScreen({ registers: [register({ pendingSupplierPayments: [payment()] })], canRecordMovements: true });
    expect(onFree.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
    cleanup();

    const view = await renderScreen({ registers: [inUse], canRecordMovements: true });
    fireEvent.click(view.getByRole('button', { name: 'Pagar a Arcor' }));
    await waitFor(() => expect(view.getByLabelText(/^Cuánto pagaste/)).toBeTruthy());
  });
});

// --- The POS panel and the close checklist ---

const tPanel = messages.store.cashRegisters.shiftPanel;

function movement(overrides: Partial<CashShiftMovementRow> = {}): CashShiftMovementRow {
  return {
    id: 'm1',
    type: 'EXPENSE',
    category: 'STORE_EXPENSE',
    amount: 1000,
    reason: 'Bolsas',
    createdAt: new Date('2026-11-12T13:00:00Z'),
    createdByUserId: 'u1',
    voidedAt: null,
    ...overrides,
  };
}

function shiftOf(overrides: Partial<VisibleCashShiftSummary> = {}): VisibleCashShiftSummary {
  return {
    shiftId: 'shift-1',
    register: { id: 'register-1', name: 'Caja principal' },
    branch: { id: 'branch-1', name: 'Centro' },
    openedAt: new Date('2026-11-12T12:12:00Z'),
    salesCount: 3,
    movements: [movement()],
    pendingSupplierPayments: [payment()],
    ...overrides,
  };
}

function answer(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return {
    settings: { mode: 'OPTIONAL', blindClose: false, closeTolerance: 0 },
    shift: shiftOf(),
    canOperate: true,
    canRecordMovements: true,
    isSupervisor: false,
    isOwner: false,
    ...overrides,
  };
}

function ctxValue(data: GetMyCashShiftResult): PosCashShiftContextValue {
  return {
    status: 'ready',
    data,
    refresh: mock(async () => null),
    mode: data.settings.mode,
    shift: data.shift,
    cashShiftId: data.shift?.shiftId ?? null,
    isSaleBlocked: false,
    isSaleGatePending: false,
    isOpenDialogOpen: false,
    setOpenDialogOpen: mock(() => {}),
    requestOpenDialog: mock(() => {}),
  };
}

describe('POS shift panel: "Pagar" next to each pending payment', () => {
  async function renderPanel(data: GetMyCashShiftResult) {
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context');
    const { PosCashShiftDialogsProvider } = await import('@/features/cash-registers/context/pos-cash-shift-dialogs-context');
    const { usePosCashShiftDialogs } = await import('@/features/cash-registers/hooks/use-pos-cash-shift-dialogs');
    const { PosCashShiftPanel } = await import('@/features/cash-registers/components/pos/pos-cash-shift-panel');
    const dialogs: { current: PosCashShiftDialogsContextValue | null } = { current: null };
    function Probe({ onValue }: { onValue: (value: PosCashShiftDialogsContextValue) => void }) {
      onValue(usePosCashShiftDialogs());
      return null;
    }
    const view = render(
      <PosCashShiftContext.Provider value={ctxValue(data)}>
        <PosCashShiftDialogsProvider>
          <Probe onValue={(value) => { dialogs.current = value; }} />
          <PosCashShiftPanel />
        </PosCashShiftDialogsProvider>
      </PosCashShiftContext.Provider>,
    );
    act(() => dialogs.current?.setPanelOpen(true));
    await waitFor(() => expect(view.getByText(tPanel.salesCount)).toBeTruthy());
    return { view, dialogs };
  }

  it('a cashier with "Movimientos de caja" on a server shift: "Pagar"; the click closes the panel and opens the pay dialog of the POS', async () => {
    const { view, dialogs } = await renderPanel(answer());

    expect(view.getByText('Arcor')).toBeTruthy();
    fireEvent.click(view.getByRole('button', { name: 'Pagar a Arcor' }));

    await waitFor(() => expect(dialogs.current?.supplierPaymentToPay).toMatchObject({ id: 'payment-1', supplierName: 'Arcor' }));
    expect(dialogs.current?.isPanelOpen).toBe(false);
  });

  it('without "Movimientos de caja": the list shows, but there is no "Pagar"', async () => {
    const { view } = await renderPanel(answer({ canRecordMovements: false }));

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
  });

  it('a shift opened without connection (clientReferenceId) cannot pay: the server does not know it yet', async () => {
    const { view } = await renderPanel(answer({ shift: shiftOf({ clientReferenceId: 'local-ref-1' }) }));

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
  });

  it('the "reservados" line appears only when the shift shows its expected cash (not under a blind close)', async () => {
    const blind = await renderPanel(answer());
    expect(blind.view.queryByText(/reservados/)).toBeNull();
    cleanup();

    const visible = await renderPanel(answer({ shift: shiftOf({ expected: { cash: 130000, otherMethods: [] } }) }));
    expect(textOf(visible.view.getByText(/reservados/))).toBe(`De los ${money(130000)} en caja, ${money(90000)} están reservados para pagos a proveedor.`);
  });
});

describe('close step 1 (checklist): "Pagar" only in the POS, on a server shift, with "Movimientos de caja"', () => {
  async function renderChecklist(options: { pos: boolean; canRecordMovements?: boolean; shift?: VisibleCashShiftSummary }) {
    const { CloseStepChecklist } = await import('@/features/cash-registers/components/pos/close-step-checklist');
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context');
    const { CloseCashShiftSourceContext } = await import('@/features/cash-registers/context/close-cash-shift-source-context');
    const shift = options.shift ?? shiftOf();
    const data = answer({ shift });
    const checklist = <CloseStepChecklist storeId="store-1" shift={shift} canRecordMovements={options.canRecordMovements ?? true} />;

    return render(
      options.pos ? (
        <PosCashShiftContext.Provider value={ctxValue(data)}>{checklist}</PosCashShiftContext.Provider>
      ) : (
        // The cash-registers screen closing someone else's shift: no `isPos`
        <CloseCashShiftSourceContext.Provider value={{ data, shift, refresh: async () => null }}>{checklist}</CloseCashShiftSourceContext.Provider>
      ),
    );
  }

  it('in the POS: "Pagar" shows and opens the pay dialog over the close dialog', async () => {
    const view = await renderChecklist({ pos: true });

    fireEvent.click(view.getByRole('button', { name: 'Pagar a Arcor' }));

    await waitFor(() => expect(view.getByLabelText(/^Cuánto pagaste/)).toBeTruthy());
    expect(view.getByText(messages.store.cashRegisters.supplierPayments.payDialog.description)).toBeTruthy();
  });

  it('from the cash-registers screen (someone else\'s shift, isPos false): the list shows, no "Pagar"', async () => {
    const view = await renderChecklist({ pos: false });

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
  });

  it('in the POS without "Movimientos de caja": no "Pagar"', async () => {
    const view = await renderChecklist({ pos: true, canRecordMovements: false });

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
  });

  it('a local shift (clientReferenceId) in the POS: no "Pagar"', async () => {
    const view = await renderChecklist({ pos: true, shift: shiftOf({ clientReferenceId: 'local-ref-1' }) });

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
  });

  it('a shift with no pending payments shows neither the section nor "Pagar"', async () => {
    const view = await renderChecklist({ pos: true, shift: shiftOf({ pendingSupplierPayments: [] }) });

    expect(view.queryByRole('button', { name: /^Pagar a/ })).toBeNull();
    expect(view.queryByLabelText(messages.store.cashRegisters.closeShiftDialog.checklist.pendingSupplierPaymentsTitle)).toBeNull();
  });
});
