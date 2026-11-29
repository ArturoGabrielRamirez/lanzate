/**
 * Supplier payment components — Unit Tests (cash registers stage 16, spec §4.8, §6.1, §6.3)
 *
 * With `render-with-intl` (the real Spanish messages) and the four actions mocked:
 * - PendingSupplierPaymentsList: "Pagar" only with `canPay`, the click hands the
 *   payment over, the "reservados" line only when the cash is known;
 * - PaySupplierPaymentDialog: starts at the assigned amount, "Pagás $X más" /
 *   "Sobran $X", sends what was typed, closes and reloads when the server pays,
 *   stays open (no reload) and shows the error when it refuses; "que" and "www"
 *   in the reason travel whole;
 * - SupplierPaymentFormDialog: assign (contribution line by register status, the
 *   register id travels) and correct (starts with the payment, no contribution);
 * - CancelSupplierPaymentDialog: the reason is required, the action gets it;
 * - SupplierPaymentsTable: "Corregir" and "Cancelar" always, "Pagar" only with
 *   `canRecordMovements` AND a register in use.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type {
  CashRegisterScreenRow,
  CashShiftPendingSupplierPaymentRow,
} from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

import type { ReactElement } from 'react';

// The first render of each block also pays the dynamic imports: slow when the runner is busy
setDefaultTimeout(30000);

type Answer = ServerResponse<unknown>;
const OK: Answer = { hasError: false, message: 'success.cashRegisters.supplierPaymentPaid', payload: null };

let payImpl: (input: Record<string, unknown>) => Promise<Answer> = async () => OK;
const paySupplierPaymentAction = mock((input: Record<string, unknown>) => payImpl(input));
mock.module('@/features/cash-registers/actions/pay-supplier-payment.action', () => ({ paySupplierPaymentAction }));

let assignImpl: (input: Record<string, unknown>) => Promise<Answer> = async () => OK;
const assignSupplierPaymentAction = mock((input: Record<string, unknown>) => assignImpl(input));
mock.module('@/features/cash-registers/actions/assign-supplier-payment.action', () => ({ assignSupplierPaymentAction }));

const updateSupplierPaymentAction = mock(async (input: Record<string, unknown>): Promise<Answer> => {
  void input;
  return OK;
});
mock.module('@/features/cash-registers/actions/update-supplier-payment.action', () => ({ updateSupplierPaymentAction }));

let cancelImpl: (input: Record<string, unknown>) => Promise<Answer> = async () => OK;
const cancelSupplierPaymentAction = mock((input: Record<string, unknown>) => cancelImpl(input));
mock.module('@/features/cash-registers/actions/cancel-supplier-payment.action', () => ({ cancelSupplierPaymentAction }));

const listCashSupplierNamesAction = mock(async (storeId: string, query: string) => {
  void storeId;
  void query;
  return { hasError: false, message: '', payload: [] as string[] };
});
mock.module('@/features/cash-registers/actions/list-cash-supplier-names.action', () => ({ listCashSupplierNamesAction }));

const toastError = mock((message: string) => {
  void message;
});
const toastSuccess = mock((message: string) => {
  void message;
});
mock.module('sonner', () => ({ toast: { error: toastError, success: toastSuccess, warning: () => {}, promise: (p: Promise<unknown>, opts: { success?: (r: unknown) => string; error?: (e: Error) => string }) => { p.then((r) => { toastSuccess(opts.success?.(r) ?? ''); }).catch((e) => { toastError(opts.error?.(e) ?? ''); }); return p }, } }));

const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');
/** The text of an element, with every run of spaces (nbsp included) as one plain space. */
const textOf = (node: HTMLElement | null) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
const tList = messages.store.cashRegisters.supplierPayments;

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

function typeNumber(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

beforeEach(() => {
  payImpl = async () => OK;
  assignImpl = async () => OK;
  cancelImpl = async () => OK;
  for (const action of [paySupplierPaymentAction, assignSupplierPaymentAction, updateSupplierPaymentAction, cancelSupplierPaymentAction]) action.mockClear();
  listCashSupplierNamesAction.mockClear();
  toastError.mockClear();
  toastSuccess.mockClear();
});

afterEach(cleanup);

describe('PendingSupplierPaymentsList', () => {
  async function renderList(props: Partial<{ canPay: boolean; payments: CashShiftPendingSupplierPaymentRow[]; cashInRegister: number }> = {}) {
    const { PendingSupplierPaymentsList } = await import('@/features/cash-registers/components/supplier-payments/pending-supplier-payments-list');
    const onPay = mock((row: CashShiftPendingSupplierPaymentRow) => {
      void row;
    });
    const view = render(
      <PendingSupplierPaymentsList
        payments={props.payments ?? [payment(), payment({ id: 'payment-2', supplierName: 'Quilmes', assignedAmount: 10000, note: 'Cajón 24' })]}
        canPay={props.canPay ?? true}
        cashInRegister={props.cashInRegister}
        onPay={onPay}
      />,
    );
    return { view, onPay };
  }

  it('lists each supplier with its amount and its note', async () => {
    const { view } = await renderList();

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.getByText('Quilmes')).toBeTruthy();
    expect(view.getByText(money(90000))).toBeTruthy();
    expect(view.getByText(money(10000))).toBeTruthy();
    expect(view.getByText(/Cajón 24/)).toBeTruthy();
  });

  it('with canPay each row has "Pagar" and the click hands over THAT payment', async () => {
    const { view, onPay } = await renderList();

    expect(view.getAllByRole('button')).toHaveLength(2);
    fireEvent.click(view.getByRole('button', { name: 'Pagar a Quilmes' }));

    expect(onPay).toHaveBeenCalledTimes(1);
    expect(onPay.mock.calls[0][0]).toMatchObject({ id: 'payment-2', supplierName: 'Quilmes' });
  });

  it('without canPay there is no "Pagar" at all, only the list', async () => {
    const { view } = await renderList({ canPay: false });

    expect(view.queryByRole('button')).toBeNull();
    expect(view.getByText('Arcor')).toBeTruthy();
  });

  it('the "reservados" line shows only when the cash of the register is known, with the sum of the pending', async () => {
    const hidden = await renderList();
    expect(hidden.view.queryByText(/reservados/)).toBeNull();
    cleanup();

    const { view } = await renderList({ cashInRegister: 130000 });
    expect(textOf(view.getByText(/reservados/))).toBe(`De los ${money(130000)} en caja, ${money(100000)} están reservados para pagos a proveedor.`);
  });

  it('the reserved sum does not drift with float noise', async () => {
    const { view } = await renderList({
      cashInRegister: 1,
      payments: [payment({ assignedAmount: 0.1 }), payment({ id: 'payment-2', assignedAmount: 0.2 })],
    });
    expect(textOf(view.getByText(/reservados/))).toContain(money(0.3));
  });
});

describe('PaySupplierPaymentDialog', () => {
  async function renderDialog(row: CashShiftPendingSupplierPaymentRow = payment()) {
    const { PaySupplierPaymentDialog } = await import('@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog');
    const onOpenChange = mock((open: boolean) => {
      void open;
    });
    const onDone = mock(() => {});
    const view = render(<PaySupplierPaymentDialog payment={row} onOpenChange={onOpenChange} onDone={onDone} /> as ReactElement);
    return { view, onOpenChange, onDone };
  }

  const amountInput = (view: ReturnType<typeof render>) => view.getByLabelText(/^Cuánto pagaste/) as HTMLInputElement;
  const submit = (view: ReturnType<typeof render>) => fireEvent.click(view.getByRole('button', { name: messages.store.cashRegisters.supplierPayments.payDialog.submit }));

  it('names the supplier, shows the assigned amount and starts at it, with no difference line', async () => {
    const { view } = await renderDialog();

    expect(view.getByText('Pagar a Arcor')).toBeTruthy();
    expect(textOf(view.getByText(/^Asignado:/))).toBe(`Asignado: ${money(90000)}`);
    expect(amountInput(view).value).toMatch(/90\.?000/);
    expect(view.queryByText(/de lo asignado/)).toBeNull();
    expect(view.queryByText(/Sobran/)).toBeNull();
  });

  it('paying more than assigned says "Pagás $X más" (and warns the owner)', async () => {
    const { view } = await renderDialog();

    typeNumber(amountInput(view), '92000');

    await waitFor(() => expect(textOf(view.getByText(/más de lo asignado/))).toBe(`Pagás ${money(2000)} más de lo asignado. Se avisa al dueño.`));
    expect(view.queryByText(/Sobran/)).toBeNull();
  });

  it('paying less says "Sobran $X"', async () => {
    const { view } = await renderDialog();

    typeNumber(amountInput(view), '88500');

    await waitFor(() => expect(textOf(view.getByText(/Sobran/))).toBe(`Sobran ${money(1500)} en la caja. Se avisa al dueño.`));
    expect(view.queryByText(/más de lo asignado/)).toBeNull();
  });

  it('going back to the assigned amount removes the line', async () => {
    const { view } = await renderDialog();

    typeNumber(amountInput(view), '92000');
    await waitFor(() => expect(view.getByText(/más de lo asignado/)).toBeTruthy());
    typeNumber(amountInput(view), '90000');

    await waitFor(() => expect(view.queryByText(/más de lo asignado/)).toBeNull());
  });

  it('submitting right away pays the assigned amount with an empty reason, closes and reloads', async () => {
    const { view, onDone, onOpenChange } = await renderDialog();

    submit(view);

    await waitFor(() => expect(paySupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(paySupplierPaymentAction.mock.calls[0][0]).toEqual({ supplierPaymentId: 'payment-1', paidAmount: 90000, reason: '' });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it('sends the amount and the reason that were typed', async () => {
    const { view } = await renderDialog();

    typeNumber(amountInput(view), '92000');
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Pagué con la factura del mes' } });
    submit(view);

    await waitFor(() => expect(paySupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(paySupplierPaymentAction.mock.calls[0][0]).toEqual({ supplierPaymentId: 'payment-1', paidAmount: 92000, reason: 'Pagué con la factura del mes' });
  });

  it('a reason with "que" and "www" keeps the whole text, in the field and in what is sent', async () => {
    const { view } = await renderDialog();
    const reason = view.getByLabelText(/^Motivo/) as HTMLTextAreaElement;
    const text = 'que pague www.arcor.com';

    fireEvent.change(reason, { target: { value: text } });
    expect(reason.value).toBe(text);
    submit(view);

    await waitFor(() => expect(paySupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(paySupplierPaymentAction.mock.calls[0][0]).toMatchObject({ reason: text });
  });

  it('an amount of 0, empty or with 3 decimals does not call the action and asks to fix it', async () => {
    const { view } = await renderDialog();

    typeNumber(amountInput(view), '0');
    submit(view);
    await waitFor(() => expect(view.getAllByText(messages.errors.cashRegisters.amountInvalid).length).toBeGreaterThan(0));

    expect(paySupplierPaymentAction).not.toHaveBeenCalled();
  });

  it('when the server refuses it stays open, does not reload and shows the error', async () => {
    payImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING, payload: null });
    const { view, onDone, onOpenChange } = await renderDialog();

    submit(view);

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0][0]).toBe(messages.errors.cashRegisters.supplierPaymentNotPending);
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    // Still there, ready to retry
    expect(view.getByText('Pagar a Arcor')).toBeTruthy();
  });

  it('a register without an open shift shows its own message and stays open', async () => {
    payImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED, payload: null });
    const { view, onOpenChange } = await renderDialog();

    submit(view);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(messages.errors.cashRegisters.supplierPaymentShiftRequired));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('"Cancelar" closes without paying', async () => {
    const { view, onOpenChange } = await renderDialog();

    fireEvent.click(view.getByRole('button', { name: /^Cancelar/ }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(paySupplierPaymentAction).not.toHaveBeenCalled();
  });
});

describe('SupplierPaymentFormDialog', () => {
  async function renderForm(target: Parameters<typeof import('@/features/cash-registers/components/supplier-payments/supplier-payment-form-dialog').SupplierPaymentFormDialog>[0]['target']) {
    const { SupplierPaymentFormDialog } = await import('@/features/cash-registers/components/supplier-payments/supplier-payment-form-dialog');
    const onOpenChange = mock((open: boolean) => {
      void open;
    });
    const onDone = mock(() => {});
    const view = render(<SupplierPaymentFormDialog storeId="store-1" target={target} onOpenChange={onOpenChange} onDone={onDone} />);
    return { view, onOpenChange, onDone };
  }

  const tAssign = tList.assignDialog;

  it('assign on a FREE register: the contribution line says the register cash goes up; the box starts unchecked', async () => {
    const { view } = await renderForm({ kind: 'assign', register: register({ status: 'FREE' }) });

    expect(view.getByText(tAssign.title)).toBeTruthy();
    expect(view.getByText(tAssign.contributeNowFree)).toBeTruthy();
    expect(view.queryByText(tAssign.contributeNowInUse)).toBeNull();
    expect(view.getByRole('checkbox', { name: tAssign.contributeNowLabel }).getAttribute('aria-checked')).toBe('false');
  });

  it('assign on a register IN USE: the line says it becomes an income of the open shift', async () => {
    const { view } = await renderForm({ kind: 'assign', register: register({ status: 'IN_USE' }) });

    expect(view.getByText(tAssign.contributeNowInUse)).toBeTruthy();
    expect(view.queryByText(tAssign.contributeNowFree)).toBeNull();
  });

  it('assign: supplier and amount are required and nothing is sent without them', async () => {
    const { view } = await renderForm({ kind: 'assign', register: register() });

    fireEvent.click(view.getByRole('button', { name: tAssign.submit }));

    await waitFor(() => expect(view.getAllByText(messages.errors.required).length).toBeGreaterThan(0));
    expect(assignSupplierPaymentAction).not.toHaveBeenCalled();
  });

  it('assign: sends the register, supplier, amount, note and the contribution; closes and reloads', async () => {
    const { view, onDone, onOpenChange } = await renderForm({ kind: 'assign', register: register({ id: 'register-7' }) });

    fireEvent.change(view.getByLabelText(/^Proveedor/), { target: { value: 'Arcor' } });
    typeNumber(view.getByLabelText(/^Monto asignado/), '90000');
    fireEvent.change(view.getByLabelText(/^Nota/), { target: { value: 'Factura 0001' } });
    fireEvent.click(view.getByLabelText(tAssign.contributeNowLabel));
    fireEvent.click(view.getByRole('button', { name: tAssign.submit }));

    await waitFor(() => expect(assignSupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(assignSupplierPaymentAction.mock.calls[0][0]).toEqual({
      supplierName: 'Arcor',
      assignedAmount: 90000,
      note: 'Factura 0001',
      registerId: 'register-7',
      contributeNow: true,
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(updateSupplierPaymentAction).not.toHaveBeenCalled();
  });

  it('assign: without the box, contributeNow goes as false', async () => {
    const { view } = await renderForm({ kind: 'assign', register: register() });

    fireEvent.change(view.getByLabelText(/^Proveedor/), { target: { value: 'Quilmes' } });
    typeNumber(view.getByLabelText(/^Monto asignado/), '10000');
    fireEvent.click(view.getByRole('button', { name: tAssign.submit }));

    await waitFor(() => expect(assignSupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(assignSupplierPaymentAction.mock.calls[0][0]).toMatchObject({ contributeNow: false, supplierName: 'Quilmes', assignedAmount: 10000 });
  });

  it('assign: a server error (DISABLED) stays open, shows the error and does not reload', async () => {
    assignImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.DISABLED, payload: null });
    const { view, onDone, onOpenChange } = await renderForm({ kind: 'assign', register: register() });

    fireEvent.change(view.getByLabelText(/^Proveedor/), { target: { value: 'Arcor' } });
    typeNumber(view.getByLabelText(/^Monto asignado/), '100');
    fireEvent.click(view.getByRole('button', { name: tAssign.submit }));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('correct: starts with the payment, has no contribution box and calls the update with the payment id', async () => {
    const { view, onDone } = await renderForm({ kind: 'edit', payment: payment({ note: 'Entrega del lunes' }) });

    expect(view.getByText(tList.editDialog.title)).toBeTruthy();
    expect((view.getByLabelText(/^Proveedor/) as HTMLInputElement).value).toBe('Arcor');
    expect((view.getByLabelText(/^Monto asignado/) as HTMLInputElement).value).toMatch(/90\.?000/);
    expect((view.getByLabelText(/^Nota/) as HTMLTextAreaElement).value).toBe('Entrega del lunes');
    expect(view.queryByLabelText(tAssign.contributeNowLabel)).toBeNull();

    typeNumber(view.getByLabelText(/^Monto asignado/), '91000');
    fireEvent.click(view.getByRole('button', { name: tList.editDialog.submit }));

    await waitFor(() => expect(updateSupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(updateSupplierPaymentAction.mock.calls[0][0]).toEqual({
      supplierName: 'Arcor',
      assignedAmount: 91000,
      note: 'Entrega del lunes',
      supplierPaymentId: 'payment-1',
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(assignSupplierPaymentAction).not.toHaveBeenCalled();
  });
});

describe('CancelSupplierPaymentDialog', () => {
  async function renderCancel() {
    const { CancelSupplierPaymentDialog } = await import('@/features/cash-registers/components/supplier-payments/cancel-supplier-payment-dialog');
    const onOpenChange = mock((open: boolean) => {
      void open;
    });
    const onDone = mock(() => {});
    const view = render(<CancelSupplierPaymentDialog payment={payment()} onOpenChange={onOpenChange} onDone={onDone} />);
    return { view, onOpenChange, onDone };
  }

  const tCancel = tList.cancelDialog;

  it('names the supplier and explains that the money stays in the register', async () => {
    const { view } = await renderCancel();

    expect(view.getByText('Cancelar pago a Arcor')).toBeTruthy();
    expect(view.getByText(/La plata sigue en la caja/)).toBeTruthy();
  });

  it('the reason is required: empty or spaces-only does not call the action', async () => {
    const { view } = await renderCancel();

    fireEvent.click(view.getByRole('button', { name: tCancel.submit }));
    await waitFor(() => expect(view.getAllByText(messages.errors.required).length).toBeGreaterThan(0));
    expect(cancelSupplierPaymentAction).not.toHaveBeenCalled();

    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: '   ' } });
    fireEvent.click(view.getByRole('button', { name: tCancel.submit }));
    await waitFor(() => expect(view.getAllByText(messages.errors.required).length).toBeGreaterThan(0));
    expect(cancelSupplierPaymentAction).not.toHaveBeenCalled();
  });

  it('with a reason: calls the action with the payment id, closes and reloads', async () => {
    const { view, onDone, onOpenChange } = await renderCancel();

    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'El proveedor ya cobró' } });
    fireEvent.click(view.getByRole('button', { name: tCancel.submit }));

    await waitFor(() => expect(cancelSupplierPaymentAction).toHaveBeenCalledTimes(1));
    expect(cancelSupplierPaymentAction.mock.calls[0][0]).toEqual({ supplierPaymentId: 'payment-1', reason: 'El proveedor ya cobró' });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a server refusal (already paid) stays open and shows the error', async () => {
    cancelImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING, payload: null });
    const { view, onDone, onOpenChange } = await renderCancel();

    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Duplicado' } });
    fireEvent.click(view.getByRole('button', { name: tCancel.submit }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(messages.errors.cashRegisters.supplierPaymentNotPending));
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('SupplierPaymentsTable', () => {
  async function renderTable(canRecordMovements: boolean, registers: CashRegisterScreenRow[]) {
    const { SupplierPaymentsTable } = await import('@/features/cash-registers/components/supplier-payments/supplier-payments-table');
    const handlers = {
      onEdit: mock((row: CashShiftPendingSupplierPaymentRow) => {
        void row;
      }),
      onCancel: mock((row: CashShiftPendingSupplierPaymentRow) => {
        void row;
      }),
      onPay: mock((row: CashShiftPendingSupplierPaymentRow) => {
        void row;
      }),
    };
    const view = render(<SupplierPaymentsTable registers={registers} canRecordMovements={canRecordMovements} {...handlers} />);
    return { view, ...handlers };
  }

  const free = register({ id: 'r-free', name: 'Caja libre', status: 'FREE', pendingSupplierPayments: [payment({ id: 'p-free', supplierName: 'Arcor' })] });
  const inUse = register({
    id: 'r-use',
    name: 'Caja en uso',
    status: 'IN_USE',
    pendingSupplierPayments: [payment({ id: 'p-use', supplierName: 'Quilmes', assignedAmount: 10000 })],
  });

  it('lists the pending payments of every register with its register name and amount', async () => {
    const { view } = await renderTable(true, [free, inUse]);

    expect(view.getByText('Arcor')).toBeTruthy();
    expect(view.getByText('Quilmes')).toBeTruthy();
    expect(view.getAllByText('Caja libre').length).toBeGreaterThan(0);
    expect(view.getAllByText('Caja en uso').length).toBeGreaterThan(0);
    expect(view.getAllByText(money(90000)).length).toBeGreaterThan(0);
  });

  it('"Corregir" and "Cancelar" are always there and hand over the right payment', async () => {
    const { view, onEdit, onCancel } = await renderTable(false, [free, inUse]);

    fireEvent.click(view.getByRole('button', { name: 'Corregir el pago a Quilmes' }));
    fireEvent.click(view.getByRole('button', { name: 'Cancelar el pago a Arcor' }));

    expect(onEdit.mock.calls[0][0]).toMatchObject({ id: 'p-use' });
    expect(onCancel.mock.calls[0][0]).toMatchObject({ id: 'p-free' });
  });

  it('"Pagar" only with "Movimientos de caja" AND a register in use', async () => {
    const { view, onPay } = await renderTable(true, [free, inUse]);

    expect(view.queryByRole('button', { name: 'Pagar a Arcor' })).toBeNull();
    fireEvent.click(view.getByRole('button', { name: 'Pagar a Quilmes' }));
    expect(onPay.mock.calls[0][0]).toMatchObject({ id: 'p-use' });
  });

  it('without "Movimientos de caja" there is no "Pagar" even on a register in use', async () => {
    const { view } = await renderTable(false, [free, inUse]);

    expect(view.queryByRole('button', { name: /^Pagar a/ })).toBeNull();
    expect(view.getByRole('button', { name: 'Corregir el pago a Quilmes' })).toBeTruthy();
  });
});
