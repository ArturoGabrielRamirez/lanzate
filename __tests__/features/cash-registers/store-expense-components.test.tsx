/**
 * Off-drawer expense components (cash registers stage 18, spec §4.15, §6.3)
 *
 * - `StoreExpenseDialog` ("Nuevo gasto"):
 *   - the photo field is the receipt `MediaField` in the store's folder, with
 *     the camera; the day defaults to today in Argentina and its `max` is
 *     today; the categories are the expense ones but the closing withdrawal;
 *     "Toda la tienda" plus the branches;
 *   - sends what the action expects ("Toda la tienda" → `branchId: null`,
 *     the uploaded photo's URL), calls `onDone` and closes; a server error
 *     keeps it open and doesn't call `onDone`; a future day never reaches the
 *     action;
 *   - with the photo still uploading (or `local`): neither sends nor closes
 *     (cancel), and says to wait;
 *   - closing without recording deletes the photo already uploaded
 *     (`deleteMediaFiles` with upload type `receipt`); a recorded expense
 *     closes without deleting it; with no photo, nothing to delete.
 * - `StoreExpenseList`: a voided one struck through with its badge and void
 *   reason, without "Anular"; "Toda la tienda" without a branch; the receipt
 *   button only with a photo; "Anular" calls `onVoid` with the item.
 * - `VoidStoreExpenseDialog`: the reason is required; sends `expenseId` and
 *   the reason; "ya anulado" / "no existe" reload the list and close; another
 *   error keeps it open.
 * - `BalancePageContent`: "Nuevo gasto" opens the dialog; the list shows
 *   with items and hides with a register/cashier filter or with none; "Anular"
 *   opens the void dialog.
 *
 * `MediaField` is replaced by a stand-in that writes the field value (its own
 * upload pipeline has its own tests); the actions, `deleteMediaFiles` and
 * `sonner` are spies.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout, setSystemTime } from 'bun:test';
import { useEffect } from 'react';
import { Controller } from 'react-hook-form';

import { render } from '@/__tests__/helpers/render-with-intl';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type { BalanceReport, BalanceStoreExpenseItem } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import type { MediaFieldProps, MediaItem } from '@/features/global/types/media.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

setDefaultTimeout(30000);

const STORE_ID = 'store-1';
const SUPABASE = 'https://abcref.supabase.co';
const RECEIPT_URL = `${SUPABASE}/storage/v1/object/public/receipts/${STORE_ID}/1-abc.jpg`;

let createImpl: (input: Record<string, unknown>) => Promise<ServerResponse<unknown>> = async () => ({
  hasError: false,
  message: 'success.cashRegisters.storeExpenseCreated',
  payload: null,
});
const createStoreExpenseAction = mock((input: Record<string, unknown>) => createImpl(input));
mock.module('@/features/cash-registers/actions/create-store-expense.action', () => ({ createStoreExpenseAction }));

let voidImpl: (input: Record<string, unknown>) => Promise<ServerResponse<unknown>> = async () => ({
  hasError: false,
  message: 'success.cashRegisters.storeExpenseVoided',
  payload: null,
});
const voidStoreExpenseAction = mock((input: Record<string, unknown>) => voidImpl(input));
mock.module('@/features/cash-registers/actions/void-store-expense.action', () => ({ voidStoreExpenseAction }));

const deleteMediaFiles = mock(async (files: { url: string; uploadType: string }[]) => {
  void files;
});
mock.module('@/features/global/utils/media/delete-media-files', () => ({ deleteMediaFiles }));

const toastError = mock((message: string) => {
  void message;
});
mock.module('sonner', () => ({ toast: { error: toastError, success: () => {}, warning: () => {}, promise: (p: Promise<unknown>, opts: { success?: (r: unknown) => string; error?: (e: Error) => string }) => { p.then((r) => { opts.success?.(r); }).catch((e) => { toastError(opts.error?.(e) ?? ''); }); return p }, } }));

/** What the dialog passed to the media field (written from an effect, not during render). */
const captured: { mediaFieldProps: MediaFieldProps | null } = { mediaFieldProps: null };

function mediaItem(status: MediaItem['status'], url = RECEIPT_URL): MediaItem {
  return { id: `item-${status}`, url, position: 0, isPrimary: true, status };
}

/** Stand-in for the receipt `MediaField`: three buttons that write the field value the real one would. */
function FakeMediaField(props: MediaFieldProps) {
  useEffect(() => {
    captured.mediaFieldProps = props;
  });
  return (
    <Controller
      name={props.name}
      control={props.control}
      render={({ field }) => (
        <div>
          <button type="button" onClick={() => field.onChange([mediaItem('local', 'blob:local')])}>
            fake-local
          </button>
          <button type="button" onClick={() => field.onChange([mediaItem('uploading', 'blob:local')])}>
            fake-uploading
          </button>
          <button type="button" onClick={() => field.onChange([mediaItem('uploaded')])}>
            fake-uploaded
          </button>
        </div>
      )}
    />
  );
}
mock.module('@/features/global/components/media/media-field', () => ({ MediaField: FakeMediaField }));

const { StoreExpenseDialog } = await import('@/features/cash-registers/components/balance/store-expense-dialog');
const { StoreExpenseList } = await import('@/features/cash-registers/components/balance/store-expense-list');
const { VoidStoreExpenseDialog } = await import('@/features/cash-registers/components/balance/void-store-expense-dialog');
const { BalancePageContent } = await import('@/features/cash-registers/components/balance/balance-page-content');

const t = messages.store.analytics.balance.storeExpenses;
const tCategory = messages.store.cashRegisters.categories;
const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');

beforeEach(() => {
  createStoreExpenseAction.mockClear();
  voidStoreExpenseAction.mockClear();
  deleteMediaFiles.mockClear();
  toastError.mockClear();
  captured.mediaFieldProps = null;
  createImpl = async () => ({ hasError: false, message: 'success.cashRegisters.storeExpenseCreated', payload: null });
  voidImpl = async () => ({ hasError: false, message: 'success.cashRegisters.storeExpenseVoided', payload: null });
  // 2026-11-15 23:30 in Argentina (02:30 UTC of the 16th): "today" is still the 15th
  setSystemTime(new Date('2026-11-16T02:30:00Z'));
});

afterEach(() => {
  cleanup();
  setSystemTime();
});

/** The hidden native selects Radix renders: [branch, category]. */
function nativeSelects(): HTMLSelectElement[] {
  return Array.from(document.querySelectorAll('select'));
}

function optionsOf(select: HTMLSelectElement): string[] {
  return Array.from(select.querySelectorAll('option'))
    .map((option) => option.textContent ?? '')
    .filter(Boolean);
}

describe('StoreExpenseDialog', () => {
  function renderDialog() {
    const onOpenChange = mock((open: boolean) => {
      void open;
    });
    const onDone = mock(() => {});
    const view = render(
      <StoreExpenseDialog storeId={STORE_ID} branches={[{ id: 'branch-1', name: 'Centro' }]} onOpenChange={onOpenChange} onDone={onDone} />,
    );
    return { view, onOpenChange, onDone };
  }

  function fill(view: ReturnType<typeof render>, overrides: { category?: string; amount?: string; branch?: string } = {}) {
    const [branch, category] = nativeSelects();
    if (overrides.branch) fireEvent.change(branch, { target: { value: overrides.branch } });
    fireEvent.change(category, { target: { value: overrides.category ?? 'STORE_EXPENSE' } });
    const amount = view.getByLabelText(/^Monto/);
    fireEvent.change(amount, { target: { value: overrides.amount ?? '300000' } });
    fireEvent.blur(amount);
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Alquiler de noviembre' } });
  }

  it('la foto es el MediaField de comprobantes en la carpeta de la tienda, con cámara', () => {
    renderDialog();

    expect(captured.mediaFieldProps?.name).toBe('receipt');
    expect(captured.mediaFieldProps?.config.uploadType).toBe('receipt');
    expect(captured.mediaFieldProps?.config.entityId).toBe(STORE_ID);
    expect(captured.mediaFieldProps?.enableCamera).toBe(true);
  });

  it('la fecha arranca en hoy (día argentino) y no deja elegir después de hoy', () => {
    const { view } = renderDialog();

    const date = view.getByLabelText(/^Fecha del gasto/) as HTMLInputElement;
    expect(date.value).toBe('2026-11-15');
    expect(date.getAttribute('max')).toBe('2026-11-15');
  });

  it('categorías de egreso sin el retiro al cierre; sucursal: "Toda la tienda" y las sucursales', () => {
    renderDialog();
    const [branch, category] = nativeSelects();

    expect(optionsOf(branch)).toEqual([t.wholeStore, 'Centro']);
    expect(optionsOf(category)).toEqual([
      tCategory.SUPPLIER_PAYMENT,
      tCategory.STORE_EXPENSE,
      tCategory.SALARY_ADVANCE,
      tCategory.OWNER_WITHDRAWAL,
      tCategory.OTHER_EXPENSE,
    ]);
  });

  it('registra: "Toda la tienda" → branchId null, con la URL de la foto subida; avisa y cierra sin borrar la foto', async () => {
    const { view, onOpenChange, onDone } = renderDialog();
    fill(view);
    fireEvent.click(view.getByRole('button', { name: 'fake-uploaded' }));
    fireEvent.click(view.getByRole('button', { name: t.dialog.submit }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(createStoreExpenseAction.mock.calls[0][0]).toEqual({
      storeId: STORE_ID,
      branchId: null,
      category: 'STORE_EXPENSE',
      amount: 300000,
      spentAt: '2026-11-15',
      reason: 'Alquiler de noviembre',
      description: '',
      receiptUrl: RECEIPT_URL,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(deleteMediaFiles).not.toHaveBeenCalled();
  });

  it('con sucursal y sin foto: branchId de la sucursal y receiptUrl null', async () => {
    const { view, onOpenChange } = renderDialog();
    fill(view, { branch: 'branch-1', category: 'OTHER_EXPENSE', amount: '1500,5' }); // es-AR: comma decimal
    fireEvent.click(view.getByRole('button', { name: t.dialog.submit }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(createStoreExpenseAction.mock.calls[0][0]).toMatchObject({
      branchId: 'branch-1',
      category: 'OTHER_EXPENSE',
      amount: 1500.5,
      receiptUrl: null,
    });
  });

  it('error del servidor: queda abierto, sin onDone, y muestra el error', async () => {
    createImpl = async () => ({ hasError: true, message: 'errors.branch.notFound', payload: null });
    const { view, onOpenChange, onDone } = renderDialog();
    fill(view);
    fireEvent.click(view.getByRole('button', { name: t.dialog.submit }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(onDone).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('una fecha futura no llega a la acción', async () => {
    const { view } = renderDialog();
    fill(view);
    fireEvent.change(view.getByLabelText(/^Fecha del gasto/), { target: { value: '2026-11-16' } });
    fireEvent.submit(view.getByRole('button', { name: t.dialog.submit }).closest('form') as HTMLFormElement);

    await waitFor(() => expect(view.getByText(messages.errors.cashRegisters.storeExpenseDateFuture)).toBeTruthy());
    expect(createStoreExpenseAction).not.toHaveBeenCalled();
  });

  it('con la foto subiendo: no manda, avisa que espere', async () => {
    const { view } = renderDialog();
    fill(view);
    fireEvent.click(view.getByRole('button', { name: 'fake-uploading' }));
    fireEvent.click(view.getByRole('button', { name: t.dialog.submit }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(t.dialog.receiptUploading));
    expect(createStoreExpenseAction).not.toHaveBeenCalled();
  });

  it.each(['fake-uploading', 'fake-local'])('con la foto en %s: "Cancelar" no cierra ni borra, y avisa que espere', (state) => {
    const { view, onOpenChange } = renderDialog();
    fireEvent.click(view.getByRole('button', { name: state }));
    fireEvent.click(view.getByRole('button', { name: messages.global.actions.cancel }));

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(deleteMediaFiles).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(t.dialog.receiptUploading);
  });

  it('con la foto subiendo: Escape tampoco cierra', () => {
    const { view, onOpenChange } = renderDialog();
    fireEvent.click(view.getByRole('button', { name: 'fake-uploading' }));
    fireEvent.keyDown(view.getByRole('dialog'), { key: 'Escape' });

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('cancelar con la foto ya subida: la borra (receipt) y cierra', () => {
    const { view, onOpenChange } = renderDialog();
    fireEvent.click(view.getByRole('button', { name: 'fake-uploaded' }));
    fireEvent.click(view.getByRole('button', { name: messages.global.actions.cancel }));

    expect(deleteMediaFiles).toHaveBeenCalledWith([{ url: RECEIPT_URL, uploadType: 'receipt' }]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('cancelar sin foto: cierra sin nada que borrar', () => {
    const { view, onOpenChange } = renderDialog();
    fireEvent.click(view.getByRole('button', { name: messages.global.actions.cancel }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    const deleted = deleteMediaFiles.mock.calls.flatMap((call) => call[0]);
    expect(deleted).toEqual([]);
  });
});

function expense(overrides: Partial<BalanceStoreExpenseItem> = {}): BalanceStoreExpenseItem {
  return {
    id: 'e1',
    category: 'STORE_EXPENSE',
    amount: 300000,
    reason: 'Alquiler',
    description: null,
    receiptUrl: null,
    spentDay: '2026-11-10',
    branchId: null,
    branchName: null,
    voidedAt: null,
    voidReason: null,
    ...overrides,
  };
}

describe('StoreExpenseList', () => {
  it('uno vigente: categoría, "Toda la tienda", monto, "Anular" (llama onVoid con el gasto); sin foto, sin botón de comprobante', () => {
    const onVoid = mock((item: BalanceStoreExpenseItem) => {
      void item;
    });
    const item = expense();
    const view = render(<StoreExpenseList items={[item]} onVoid={onVoid} />);

    expect(view.getByText(tCategory.STORE_EXPENSE)).toBeTruthy();
    expect(view.getByText(new RegExp(t.wholeStore))).toBeTruthy();
    expect(view.getByText(money(300000))).toBeTruthy();
    expect(view.queryByRole('button', { name: t.receipt })).toBeNull();

    fireEvent.click(view.getByRole('button', { name: `Anular el gasto ${item.reason}` }));
    expect(onVoid).toHaveBeenCalledWith(item);
  });

  it('uno anulado: tachado, con su badge y el motivo, y sin "Anular"', () => {
    const view = render(
      <StoreExpenseList
        items={[expense({ id: 'e2', voidedAt: new Date(), voidReason: 'Cargado dos veces', branchName: 'Centro', branchId: 'b1' })]}
        onVoid={() => {}}
      />,
    );

    expect(view.getByText(t.voided)).toBeTruthy();
    expect(view.getByText('Motivo de la anulación: Cargado dos veces')).toBeTruthy();
    expect(view.getByText(tCategory.STORE_EXPENSE).className).toContain('line-through');
    expect(view.getByText(money(300000)).className).toContain('line-through');
    expect(view.getByText(/Centro/)).toBeTruthy();
    expect(view.queryByRole('button', { name: /Anular el gasto/ })).toBeNull();
  });

  it('con foto: botón "Ver comprobante"', () => {
    const view = render(<StoreExpenseList items={[expense({ receiptUrl: RECEIPT_URL })]} onVoid={() => {}} />);

    expect(view.getByRole('button', { name: t.receipt })).toBeTruthy();
  });
});

describe('VoidStoreExpenseDialog', () => {
  function renderVoid() {
    const onOpenChange = mock((open: boolean) => {
      void open;
    });
    const onDone = mock(() => {});
    const view = render(<VoidStoreExpenseDialog expense={expense()} onOpenChange={onOpenChange} onDone={onDone} />);
    return { view, onOpenChange, onDone };
  }

  it('sin motivo no anula', async () => {
    const { view } = renderVoid();
    fireEvent.click(view.getByRole('button', { name: t.voidDialog.submit }));

    await waitFor(() => expect(view.getAllByText(messages.errors.required).length).toBeGreaterThan(0));
    expect(voidStoreExpenseAction).not.toHaveBeenCalled();
  });

  it('con motivo: manda el gasto y el motivo, recarga y cierra', async () => {
    const { view, onOpenChange, onDone } = renderVoid();
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'Cargado dos veces' } });
    fireEvent.click(view.getByRole('button', { name: t.voidDialog.submit }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(voidStoreExpenseAction.mock.calls[0][0]).toEqual({ expenseId: 'e1', reason: 'Cargado dos veces' });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each([CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_ALREADY_VOIDED, CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_NOT_FOUND])(
    '%s: la lista estaba vieja → recarga y cierra',
    async (message) => {
      voidImpl = async () => ({ hasError: true, message, payload: null });
      const { view, onOpenChange, onDone } = renderVoid();
      fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'x' } });
      fireEvent.click(view.getByRole('button', { name: t.voidDialog.submit }));

      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
      expect(onDone).toHaveBeenCalledTimes(1);
      expect(toastError).toHaveBeenCalled();
    },
  );

  it('otro error: queda abierto, sin recargar', async () => {
    voidImpl = async () => ({ hasError: true, message: CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN, payload: null });
    const { view, onOpenChange, onDone } = renderVoid();
    fireEvent.change(view.getByLabelText(/^Motivo/), { target: { value: 'x' } });
    fireEvent.click(view.getByRole('button', { name: t.voidDialog.submit }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('BalancePageContent con gastos fuera de caja', () => {
  const emptyResult = { withCosts: true, lines: [], total: 0, info: [], hasEstimatedCosts: false };
  function report(overrides: Partial<BalanceReport> = {}): BalanceReport {
    return {
      filters: { from: '2026-11-09', to: '2026-11-15', branchId: null, registerId: null, cashierUserId: null, rangeCapped: false },
      flow: {
        collected: [],
        collectedTotals: { REGISTER: 0, NO_REGISTER: 0, ONLINE: 0 },
        collectedTotal: 0,
        collectedByDay: [],
        refunds: [],
        refundsTotal: 0,
        movements: [],
        differences: [],
        storeExpenses: [{ category: 'STORE_EXPENSE', amount: 300000, count: 1 }],
        storeExpensesTotal: 300000,
      },
      resultWithCosts: emptyResult,
      resultWithoutCosts: { ...emptyResult, withCosts: false },
      hasCashScope: false,
      isEmpty: false,
      storeExpenseItems: [expense()],
      ...overrides,
    };
  }

  function renderPage(r: BalanceReport) {
    return render(
      <BalancePageContent report={r} subdomain="lo-de-mauri" storeId={STORE_ID} branches={[]} registers={[]} cashiers={[]} />,
    );
  }

  it('"Nuevo gasto" abre el diálogo', async () => {
    const view = renderPage(report());
    fireEvent.click(view.getByRole('button', { name: t.newButton }));

    await waitFor(() => expect(view.getByText(t.dialog.title)).toBeTruthy());
  });

  it('con gastos: muestra la lista; "Anular" abre el diálogo de anulación', async () => {
    const view = renderPage(report());
    expect(view.getByText(t.listTitle)).toBeTruthy();

    fireEvent.click(view.getByRole('button', { name: 'Anular el gasto Alquiler' }));
    await waitFor(() => expect(view.getByRole('dialog', { name: t.voidDialog.title })).toBeTruthy());
  });

  it('con filtro de caja o cajero: la lista se oculta', () => {
    const view = renderPage(report({ hasCashScope: true, filters: { ...report().filters, registerId: 'reg-1' } }));
    expect(view.queryByText(t.listTitle)).toBeNull();
  });

  it('sin gastos: no hay lista', () => {
    const view = renderPage(report({ storeExpenseItems: [] }));
    expect(view.queryByText(t.listTitle)).toBeNull();
  });
});
