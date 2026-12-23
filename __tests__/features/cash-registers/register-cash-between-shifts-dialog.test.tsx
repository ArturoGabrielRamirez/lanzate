/**
 * RegisterCashBetweenShiftsDialog — behavior that must not change
 *
 * - withdraw: sends the register, the amount and the reason to the withdraw action; contribute
 *   sends them to the contribute action
 * - the reason is required: nothing is sent without it
 * - the dialog closes and reloads when the server accepts; it stays open and does not reload
 *   when the server refuses
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { CashRegisterScreenRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

type Answer = ServerResponse<unknown>;
let answer: Answer = { hasError: false, message: '', payload: null };
const withdrawRegisterCashAction = mock((input: Record<string, unknown>) => {
  void input;
  return Promise.resolve(answer);
});
const contributeRegisterCashAction = mock((input: Record<string, unknown>) => {
  void input;
  return Promise.resolve(answer);
});
mock.module('@/features/cash-registers/actions/withdraw-register-cash.action', () => ({ withdrawRegisterCashAction }));
mock.module('@/features/cash-registers/actions/contribute-register-cash.action', () => ({ contributeRegisterCashAction }));

mock.module('sonner', () => ({
  toast: {
    error: () => {},
    success: () => {},
    warning: () => {},
    promise: (promise: Promise<unknown>, options: { success?: (result: unknown) => unknown; error?: (error: Error) => unknown }) => {
      promise.then((result) => options.success?.(result)).catch((error) => options.error?.(error));
      return promise;
    },
  },
}));

const { RegisterCashBetweenShiftsDialog } = await import(
  '@/features/cash-registers/components/admin/register-cash-between-shifts-dialog'
);

const t = messages.store.cashRegisters.cashDialog;
const register = { id: 'register-1', name: 'Caja principal', lastClosedCash: 500 } as unknown as CashRegisterScreenRow;

const onOpenChange = mock((open: boolean) => {
  void open;
});
const onDone = mock(() => {});

beforeEach(() => {
  answer = { hasError: false, message: '', payload: null };
  withdrawRegisterCashAction.mockClear();
  contributeRegisterCashAction.mockClear();
  onOpenChange.mockClear();
  onDone.mockClear();
});
afterEach(() => cleanup());

function renderDialog(mode: 'withdraw' | 'contribute') {
  return render(<RegisterCashBetweenShiftsDialog mode={mode} register={register} onOpenChange={onOpenChange} onDone={onDone} />);
}

function fill(view: ReturnType<typeof render>, amountLabel: string, amount: string, reason: string) {
  const amountInput = view.getByLabelText(new RegExp(`^${amountLabel}`));
  fireEvent.change(amountInput, { target: { value: amount } });
  // react-aria's number input commits its value on blur
  fireEvent.blur(amountInput);
  if (reason) fireEvent.change(view.getByLabelText(new RegExp(`^${t.reasonLabel}`)), { target: { value: reason } });
}

describe('RegisterCashBetweenShiftsDialog', () => {
  it('withdraw: sends the register, the amount and the reason, then closes and reloads', async () => {
    const view = renderDialog('withdraw');

    fill(view, t.withdraw.amountLabel, '200', 'Depósito en el banco');
    fireEvent.click(view.getByText(t.withdraw.submit));

    await waitFor(() => expect(withdrawRegisterCashAction).toHaveBeenCalledTimes(1));
    expect(withdrawRegisterCashAction.mock.calls[0][0]).toEqual({ registerId: 'register-1', amount: 200, reason: 'Depósito en el banco' });
    expect(contributeRegisterCashAction).not.toHaveBeenCalled();
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('contribute: sends to the contribute action', async () => {
    const view = renderDialog('contribute');

    fill(view, t.contribute.amountLabel, '1000', 'Cambio para mañana');
    fireEvent.click(view.getByText(t.contribute.submit));

    await waitFor(() => expect(contributeRegisterCashAction).toHaveBeenCalledTimes(1));
    expect(contributeRegisterCashAction.mock.calls[0][0]).toEqual({ registerId: 'register-1', amount: 1000, reason: 'Cambio para mañana' });
    expect(withdrawRegisterCashAction).not.toHaveBeenCalled();
  });

  it('the reason is required: nothing is sent without it', async () => {
    const view = renderDialog('withdraw');

    fill(view, t.withdraw.amountLabel, '200', '');
    fireEvent.click(view.getByText(t.withdraw.submit));

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(withdrawRegisterCashAction).not.toHaveBeenCalled();
  });

  it('when the server refuses, the dialog stays open and nothing reloads', async () => {
    answer = { hasError: true, message: 'errors.cashRegisters.withdrawalExceedsAvailableCash', payload: null };
    const view = renderDialog('withdraw');

    fill(view, t.withdraw.amountLabel, '200', 'Depósito');
    fireEvent.click(view.getByText(t.withdraw.submit));

    await waitFor(() => expect(withdrawRegisterCashAction).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
