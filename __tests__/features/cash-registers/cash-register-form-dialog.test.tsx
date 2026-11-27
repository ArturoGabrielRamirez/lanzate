/**
 * CashRegisterFormDialog — behavior that must not change
 *
 * - create: sends store, branch and name; closes and reloads when the server accepts
 * - rename: sends the register id and the new name
 * - with several branches the create form asks for the branch, with one it does not
 * - a name is required: nothing is sent without it
 * - when the server refuses, the dialog stays open and nothing reloads
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { CashRegisterScreenRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

type Answer = ServerResponse<unknown>;
let createImpl: (input: Record<string, unknown>) => Promise<Answer> = async () => ({ hasError: false, message: '', payload: null });
const createCashRegisterAction = mock((input: Record<string, unknown>) => createImpl(input));
mock.module('@/features/cash-registers/actions/create-cash-register.action', () => ({ createCashRegisterAction }));

const renameCashRegisterAction = mock(async (input: Record<string, unknown>): Promise<Answer> => {
  void input;
  return { hasError: false, message: '', payload: null };
});
mock.module('@/features/cash-registers/actions/rename-cash-register.action', () => ({ renameCashRegisterAction }));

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

const { CashRegisterFormDialog } = await import('@/features/cash-registers/components/admin/cash-register-form-dialog');

const t = messages.store.cashRegisters.formDialog;
const branches = [
  { id: 'branch-1', name: 'Centro', isMain: true },
  { id: 'branch-2', name: 'Norte', isMain: false },
];
const register = { id: 'register-1', name: 'Caja principal', branchId: 'branch-1', branchName: 'Centro' } as unknown as CashRegisterScreenRow;

const onOpenChange = mock((open: boolean) => {
  void open;
});
const onDone = mock(() => {});

beforeEach(() => {
  createImpl = async () => ({ hasError: false, message: '', payload: null });
  createCashRegisterAction.mockClear();
  renameCashRegisterAction.mockClear();
  onOpenChange.mockClear();
  onDone.mockClear();
});
afterEach(() => cleanup());

function typeName(view: ReturnType<typeof render>, name: string) {
  fireEvent.change(view.getByLabelText(new RegExp(t.nameLabel)), { target: { value: name } });
}

describe('CashRegisterFormDialog', () => {
  it('create: sends the store, the branch and the name, then closes and reloads', async () => {
    const view = render(
      <CashRegisterFormDialog storeId="store-1" target={{ kind: 'create', branchId: 'branch-1' }} branches={[branches[0]]} onOpenChange={onOpenChange} onDone={onDone} />,
    );

    expect(view.getByText(t.createTitle)).toBeTruthy();
    typeName(view, 'Mostrador 2');
    fireEvent.click(view.getByRole('button', { name: t.createSubmit }));

    await waitFor(() => expect(createCashRegisterAction).toHaveBeenCalledTimes(1));
    expect(createCashRegisterAction.mock.calls[0][0]).toEqual({ storeId: 'store-1', branchId: 'branch-1', name: 'Mostrador 2' });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('create: asks for the branch only when the store has more than one', () => {
    const one = render(
      <CashRegisterFormDialog storeId="store-1" target={{ kind: 'create', branchId: 'branch-1' }} branches={[branches[0]]} onOpenChange={onOpenChange} onDone={onDone} />,
    );
    expect(one.queryByText(t.branchLabel)).toBeNull();
    one.unmount();

    const many = render(
      <CashRegisterFormDialog storeId="store-1" target={{ kind: 'create', branchId: 'branch-1' }} branches={branches} onOpenChange={onOpenChange} onDone={onDone} />,
    );
    expect(many.getByText(t.branchLabel)).toBeTruthy();
  });

  it('rename: starts with the current name and sends the register id and the new name', async () => {
    const view = render(
      <CashRegisterFormDialog storeId="store-1" target={{ kind: 'rename', register }} branches={branches} onOpenChange={onOpenChange} onDone={onDone} />,
    );

    expect((view.getByLabelText(new RegExp(t.nameLabel)) as HTMLInputElement).value).toBe('Caja principal');
    typeName(view, 'Mostrador 1');
    fireEvent.click(view.getByRole('button', { name: t.renameSubmit }));

    await waitFor(() => expect(renameCashRegisterAction).toHaveBeenCalledTimes(1));
    expect(renameCashRegisterAction.mock.calls[0][0]).toEqual({ registerId: 'register-1', name: 'Mostrador 1' });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('without a name it does not send', async () => {
    const view = render(
      <CashRegisterFormDialog storeId="store-1" target={{ kind: 'create', branchId: 'branch-1' }} branches={[branches[0]]} onOpenChange={onOpenChange} onDone={onDone} />,
    );

    fireEvent.click(view.getByRole('button', { name: t.createSubmit }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(createCashRegisterAction).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('when the server refuses it stays open and does not reload', async () => {
    createImpl = async () => ({ hasError: true, message: 'errors.cashRegisters.shiftNotClosed', payload: null });
    const view = render(
      <CashRegisterFormDialog storeId="store-1" target={{ kind: 'create', branchId: 'branch-1' }} branches={[branches[0]]} onOpenChange={onOpenChange} onDone={onDone} />,
    );

    typeName(view, 'Mostrador 2');
    fireEvent.click(view.getByRole('button', { name: t.createSubmit }));

    await waitFor(() => expect(createCashRegisterAction).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(view.getByText(t.createTitle)).toBeTruthy();
  });
});
