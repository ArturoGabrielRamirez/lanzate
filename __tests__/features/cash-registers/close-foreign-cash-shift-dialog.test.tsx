/**
 * Closing someone else's shift from the cash-registers screen
 * (cash registers stage 13, spec §6.3, §4.5, S2, Q1)
 *
 * `CloseForeignCashShiftDialog` reads the shift by id
 * (`useForeignCashShiftForClose` → `getCashShiftForCloseAction`) and hands it
 * to the POS's own `CloseCashShiftDialog` through
 * `CloseCashShiftSourceContext`:
 * - while the first read is on its way: a small dialog with a spinner;
 * - a failed first read (closed elsewhere, no permission): the server's
 *   message as a toast, `onOpenChange(false)` and nothing on screen;
 * - whoever closes someone else's shift always sees the expected, also
 *   under a blind close, and never reveals (S2);
 * - the close sends that shift's id, and step 5 stays after the reload
 *   answers SHIFT_NOT_OPEN (the shift is gone from the source);
 * - SHIFT_NOT_OPEN at the close (closed elsewhere meanwhile) closes the dialog.
 *
 * `useCloseCashShiftSource`: the screen's context wins over the POS's; the
 * POS's alone keeps working as before; without either it throws.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type {
  CloseCashShiftResult,
  CloseCashShiftSource,
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  VisibleCashShiftSummary,
} from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

// The first render of each block also pays the dynamic imports: slow when the runner is busy
setDefaultTimeout(30000);

type ForCloseImpl = (shiftId: string) => Promise<ServerResponse<GetMyCashShiftResult>>;
type CloseImpl = (input: Record<string, unknown>) => Promise<ServerResponse<CloseCashShiftResult>>;

const FOREIGN_SHIFT: VisibleCashShiftSummary = {
  shiftId: 'foreign-shift',
  register: { id: 'register-2', name: 'Caja 2' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 4,
  movements: [],
  pendingSupplierPayments: [],
  expected: { cash: 2500, otherMethods: [] },
  collectedByMethod: [],
  movementsTotal: { income: 0, expense: 0 },
};

/** What `getCashShiftForCloseAction` answers a supervisor under a blind close: the sums included. */
function supervisorAnswer(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return {
    settings: { mode: 'OPTIONAL', blindClose: true, closeTolerance: 0 },
    shift: FOREIGN_SHIFT,
    canOperate: false,
    canRecordMovements: false,
    isSupervisor: true,
    isOwner: false,
    ...overrides,
  };
}

let forCloseImpl: ForCloseImpl = async () => ({ hasError: false, message: '', payload: supervisorAnswer() });
const getCashShiftForCloseAction = mock((shiftId: string) => forCloseImpl(shiftId));
mock.module('@/features/cash-registers/actions/get-cash-shift-for-close.action', () => ({ getCashShiftForCloseAction }));

const CLOSED: CloseCashShiftResult = {
  shiftId: 'foreign-shift',
  closingExpectedCash: 2500,
  closingCountedCash: 2500,
  closingDifference: 0,
  closingWithdrawal: 0,
  leftInRegister: 2500,
};
let closeImpl: CloseImpl = async () => ({ hasError: false, message: 'success.cashRegisters.shiftClosed', payload: CLOSED });
const closeCashShiftAction = mock((input: Record<string, unknown>) => closeImpl(input));
mock.module('@/features/cash-registers/actions/close-cash-shift.action', () => ({ closeCashShiftAction }));

const revealCashShiftCloseAction = mock(async () => ({ hasError: false, message: '', payload: { expectedCash: 2500, difference: 0 } }));
mock.module('@/features/cash-registers/actions/reveal-cash-shift-close.action', () => ({ revealCashShiftCloseAction }));
mock.module('@/features/cash-registers/actions/create-cash-movement.action', () => ({
  createCashMovementAction: async () => ({ hasError: false, message: '', payload: null }),
}));
mock.module('@/features/cash-registers/actions/list-cash-supplier-names.action', () => ({
  listCashSupplierNamesAction: async () => ({ hasError: false, message: '', payload: [] }),
}));

const toastError = mock((message: string) => {
  void message;
});
mock.module('sonner', () => ({ toast: { error: toastError, success: () => {}, warning: () => {} } }));

const t = messages.store.cashRegisters.closeShiftDialog;
/** formatCurrency with its non-breaking space collapsed, as Testing Library's text matcher reads it. */
const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');

async function renderForeign() {
  const { CloseForeignCashShiftDialog } = await import('@/features/cash-registers/components/admin/close-foreign-cash-shift-dialog');
  const onOpenChange = mock((open: boolean) => {
    void open;
  });
  const view = render(<CloseForeignCashShiftDialog shiftId="foreign-shift" storeId="store-1" subdomain="lo-de-mauri" onOpenChange={onOpenChange} />);
  return { view, onOpenChange };
}

type View = Awaited<ReturnType<typeof renderForeign>>['view'];

async function press(view: View, name: string) {
  const button = await waitFor(() => {
    const found = view.getByRole('button', { name }) as HTMLButtonElement;
    expect(found.disabled).toBe(false);
    return found;
  });
  fireEvent.click(button);
}

function typeNumber(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

beforeEach(() => {
  getCashShiftForCloseAction.mockClear();
  closeCashShiftAction.mockClear();
  revealCashShiftCloseAction.mockClear();
  toastError.mockClear();
  forCloseImpl = async () => ({ hasError: false, message: '', payload: supervisorAnswer() });
  closeImpl = async () => ({ hasError: false, message: 'success.cashRegisters.shiftClosed', payload: CLOSED });
});

afterEach(cleanup);

describe('CloseForeignCashShiftDialog: loading and failed read', () => {
  it('while the shift loads: a dialog with the title and "Cargando el turno…"', async () => {
    forCloseImpl = () => new Promise(() => {});
    const { view } = await renderForeign();
    expect(view.getByText(t.title)).toBeTruthy();
    expect(view.getByText(t.loading)).toBeTruthy();
    expect(getCashShiftForCloseAction).toHaveBeenCalledWith('foreign-shift');
  });

  it('a shift that is not open anymore: the server\'s message as a toast, closes and renders nothing', async () => {
    forCloseImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN, payload: null });
    const { view, onOpenChange } = await renderForeign();

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.cashRegisters.shiftNotOpen);
    expect(view.queryByText(t.title)).toBeNull();
    expect(view.queryByText(t.loading)).toBeNull();
  });

  it('a rejected read (no connection) also closes, with the generic error', async () => {
    forCloseImpl = async () => {
      throw new Error('network');
    };
    const { onOpenChange } = await renderForeign();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastError).toHaveBeenCalledTimes(1);
  });
});

describe('CloseForeignCashShiftDialog: a supervisor closes someone else\'s shift', () => {
  it('under a blind close the supervisor sees the expected live and never reveals (S2)', async () => {
    const { view } = await renderForeign();
    await waitFor(() => expect(view.getByText(/Paso 1 de 5/)).toBeTruthy());

    await press(view, t.checklist.confirm);
    await waitFor(() => expect(view.getByText(/Paso 2 de 5/)).toBeTruthy());
    expect(view.getByText(`Debería haber ${money(2500)} en efectivo.`)).toBeTruthy();
    expect(view.queryByRole('button', { name: t.count.reveal })).toBeNull();

    typeNumber(view.getByLabelText(/Efectivo contado/), '2500');
    await press(view, t.next);
    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy());
    expect(revealCashShiftCloseAction).not.toHaveBeenCalled();
  });

  it('the close goes out with that shift\'s id, and step 5 stays after the reload says SHIFT_NOT_OPEN', async () => {
    const { view, onOpenChange } = await renderForeign();
    await waitFor(() => expect(view.getByText(/Paso 1 de 5/)).toBeTruthy());

    await press(view, t.checklist.confirm);
    typeNumber(view.getByLabelText(/Efectivo contado/), '2500');
    await press(view, t.next);
    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy());
    await press(view, t.next);
    await waitFor(() => expect(view.getByText(/Paso 4 de 5/)).toBeTruthy());

    // From here on the shift is closed: every reload answers SHIFT_NOT_OPEN
    forCloseImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN, payload: null });
    await press(view, t.withdrawal.submit);

    await waitFor(() => expect(view.getByText('Turno cerrado en Caja 2')).toBeTruthy());
    expect(closeCashShiftAction).toHaveBeenCalledTimes(1);
    expect(closeCashShiftAction.mock.calls[0][0]).toMatchObject({ shiftId: 'foreign-shift', countedCash: 2500, withdrawal: 0 });

    // The reload after the close fails, but the dialog keeps step 5 and does not close by itself
    await waitFor(() => expect(getCashShiftForCloseAction.mock.calls.length).toBeGreaterThanOrEqual(3));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(view.getByText(/Paso 5 de 5/)).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('SHIFT_NOT_OPEN at the close (closed elsewhere meanwhile) closes the dialog', async () => {
    closeImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN, payload: null });
    const { view, onOpenChange } = await renderForeign();
    await waitFor(() => expect(view.getByText(/Paso 1 de 5/)).toBeTruthy());

    await press(view, t.checklist.confirm);
    typeNumber(view.getByLabelText(/Efectivo contado/), '2500');
    await press(view, t.next);
    await waitFor(() => expect(view.getByText(/Paso 3 de 5/)).toBeTruthy());
    await press(view, t.next);
    await waitFor(() => expect(view.getByText(/Paso 4 de 5/)).toBeTruthy());
    await press(view, t.withdrawal.submit);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});

describe('useCloseCashShiftSource', () => {
  async function renderProbe(options: { source?: CloseCashShiftSource; pos?: PosCashShiftContextValue }) {
    const { CloseCashShiftSourceContext } = await import('@/features/cash-registers/context/close-cash-shift-source-context');
    const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context');
    const { useCloseCashShiftSource } = await import('@/features/cash-registers/hooks/use-close-cash-shift-source');

    function Probe() {
      const { shift } = useCloseCashShiftSource();
      return <span data-testid="probe">{shift?.shiftId ?? 'none'}</span>;
    }

    let ui = <Probe />;
    if (options.source) ui = <CloseCashShiftSourceContext.Provider value={options.source}>{ui}</CloseCashShiftSourceContext.Provider>;
    if (options.pos) ui = <PosCashShiftContext.Provider value={options.pos}>{ui}</PosCashShiftContext.Provider>;
    return render(ui);
  }

  const posValue = (shiftId: string): PosCashShiftContextValue => {
    const shift = { ...FOREIGN_SHIFT, shiftId };
    return {
      status: 'ready',
      data: supervisorAnswer({ shift }),
      refresh: async () => null,
      mode: 'OPTIONAL',
      shift,
      cashShiftId: shiftId,
      isSaleBlocked: false,
      isSaleGatePending: false,
      isOpenDialogOpen: false,
      setOpenDialogOpen: () => {},
      requestOpenDialog: () => {},
    };
  };

  it('in the POS (only PosCashShiftContext): the viewer\'s own shift, as before', async () => {
    const view = await renderProbe({ pos: posValue('own-shift') });
    expect(view.getByTestId('probe').textContent).toBe('own-shift');
  });

  it('the screen\'s context wins when both are mounted', async () => {
    const source: CloseCashShiftSource = { data: supervisorAnswer(), shift: FOREIGN_SHIFT, refresh: async () => null };
    const view = await renderProbe({ pos: posValue('own-shift'), source });
    expect(view.getByTestId('probe').textContent).toBe('foreign-shift');
  });

  it('without either context it throws', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      let message = '';
      try {
        await renderProbe({});
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain('useCloseCashShiftSource must be used within');
    } finally {
      console.error = originalError;
    }
  });
});
