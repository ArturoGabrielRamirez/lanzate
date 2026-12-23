/**
 * Cash Shift Detail rendering (cash registers stage 13, spec §6.3, §4.6,
 * hallazgo 15)
 *
 * - "Primer conteo: $X" shows next to the counted ONLY when a blind close's
 *   first count (`revealedCountedCash`) differs from the final one; not when
 *   they match, nor without a first count.
 * - The three numbers of a closed shift (difference at the close, later
 *   adjustments, explained difference); an MP adjustment marked as
 *   informational; "Sin conteo" for a close without a count.
 * - With a correction: "Contado corregido" with the count in force and each
 *   correction as "anterior → corregido".
 * - "Corregir conteo" only for a supervisor on a closed shift; an open shift
 *   shows no close card, no differences, no "Corregir conteo" nor "Imprimir".
 * - The correction dialog sends the shift id, the new count and the reason,
 *   then refreshes; the server's error keeps it open.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { CashShiftDetail as CashShiftDetailData, CorrectCashShiftCountResult } from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

type CorrectImpl = (input: Record<string, unknown>) => Promise<ServerResponse<CorrectCashShiftCountResult>>;
let correctImpl: CorrectImpl = async () => ({
  hasError: false,
  message: 'success.cashRegisters.countCorrected',
  payload: { correctionId: 'c-1', shiftId: 'shift-1', previousCountedCash: 14000, correctedCountedCash: 15000 },
});
const correctCashShiftCountAction = mock((input: Record<string, unknown>) => correctImpl(input));
mock.module('@/features/cash-registers/actions/correct-cash-shift-count.action', () => ({ correctCashShiftCountAction }));
mock.module('@/features/cash-registers/actions/void-cash-movement.action', () => ({
  voidCashMovementAction: async () => ({ hasError: false, message: '', payload: null }),
}));
// The dialogs send through the global Form, which reports with toast.promise
mock.module('sonner', () => ({ toast: { error: () => {}, success: () => {}, warning: () => {}, promise: (promise: Promise<unknown>, options: { success?: (result: unknown) => unknown; error?: (error: Error) => unknown }) => { promise.then((result) => options.success?.(result)).catch((error) => options.error?.(error)); return promise } } }));

const t = messages.store.cashRegisters.shiftDetail;
const tDialog = messages.store.cashRegisters.correctCountDialog;
/** formatCurrency with its non-breaking space collapsed, as Testing Library's text matcher reads it. */
const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');

function detail(overrides: Partial<CashShiftDetailData> = {}): CashShiftDetailData {
  const base: CashShiftDetailData = {
    shiftId: 'shift-1',
    status: 'CLOSED',
    registerName: 'Caja 2',
    branchName: 'Centro',
    openedByUserId: 'cashier-1',
    cashierName: 'Ana',
    openedAt: new Date('2026-11-13T12:12:00Z'),
    openingExpectedCash: 5000,
    openingCountedCash: 5000,
    openingDifferenceReason: null,
    closedAt: new Date('2026-11-13T21:40:00Z'),
    closedByUserId: 'cashier-1',
    closedByName: 'Ana',
    closeKind: 'COUNTED',
    closingExpectedCash: 15000,
    closingCountedCash: 14000,
    closingDifferenceReason: 'Faltó cambio',
    closingWithdrawal: null,
    leftInRegister: 14000,
    revealedCountedCash: null,
    methodTotals: [
      { method: 'CASH', customKey: null, methodLabel: null, mpVerified: false, collected: 10000, refunded: 0, expected: 15000, declared: 14000 },
    ],
    movements: [],
    betweenShiftMovements: [],
    adjustments: [],
    corrections: [],
    payments: [],
    difference: computeExplainedDifference({ closingExpectedCash: 15000, closingCountedCash: 14000, correctedCountedCash: null, adjustments: [] }),
  };
  const merged = { ...base, ...overrides };
  // Keep the three numbers consistent with whatever the case changed
  const latest = merged.corrections.at(-1) ?? null;
  return {
    ...merged,
    difference:
      overrides.difference ??
      computeExplainedDifference({
        closingExpectedCash: merged.closingExpectedCash,
        closingCountedCash: merged.closingCountedCash,
        correctedCountedCash: latest ? latest.correctedCountedCash : null,
        adjustments: merged.adjustments.map((adjustment) => ({ method: adjustment.method, amount: adjustment.amount })),
      }),
  };
}

async function renderDetail(data: CashShiftDetailData, canSupervise = true) {
  const { CashShiftDetail } = await import('@/features/cash-registers/components/admin/cash-shift-detail');
  return render(<CashShiftDetail detail={data} subdomain="lo-de-mauri" canSupervise={canSupervise} />);
}

beforeEach(() => {
  correctCashShiftCountAction.mockClear();
  correctImpl = async () => ({
    hasError: false,
    message: 'success.cashRegisters.countCorrected',
    payload: { correctionId: 'c-1', shiftId: 'shift-1', previousCountedCash: 14000, correctedCountedCash: 15000 },
  });
});

afterEach(cleanup);

describe('CashShiftDetail: "Primer conteo"', () => {
  it('shows when the blind close\'s first count differs from the final one', async () => {
    const view = await renderDetail(detail({ revealedCountedCash: 13500, closingCountedCash: 14000 }));
    expect(view.getByText(`Primer conteo: ${money(13500)}`)).toBeTruthy();
  });

  it('does not show when the first count equals the final one', async () => {
    const view = await renderDetail(detail({ revealedCountedCash: 14000, closingCountedCash: 14000 }));
    expect(view.queryByText(/Primer conteo/)).toBeNull();
  });

  it('does not show without a first count (not a blind close, or nobody revealed)', async () => {
    const view = await renderDetail(detail({ revealedCountedCash: null }));
    expect(view.queryByText(/Primer conteo/)).toBeNull();
  });

  it('does not show on a close without a count, even if there was a first count', async () => {
    const view = await renderDetail(detail({ revealedCountedCash: 13500, closingCountedCash: null, closeKind: 'AUTO_STORE_CLOSED' }));
    expect(view.queryByText(/Primer conteo/)).toBeNull();
  });
});

describe('CashShiftDetail: the three numbers', () => {
  it('difference at the close, later cash adjustments and the explained difference; MP marked informational', async () => {
    const view = await renderDetail(
      detail({
        adjustments: [
          {
            id: 'a-1',
            groupId: 'g-1',
            kind: 'LATE_OFFLINE_SALE',
            method: 'CASH',
            customKey: null,
            methodLabel: null,
            amount: -1000,
            orderId: 'o-1',
            orderSaleNumber: 42,
            reason: null,
            actorName: null,
            createdAt: new Date('2026-11-14T10:00:00Z'),
          },
          {
            id: 'a-2',
            groupId: 'g-2',
            kind: 'MP_REVERSAL',
            method: 'MERCADOPAGO',
            customKey: null,
            methodLabel: null,
            amount: -3000,
            orderId: null,
            orderSaleNumber: null,
            reason: null,
            actorName: null,
            createdAt: new Date('2026-11-14T11:00:00Z'),
          },
        ],
      }),
    );

    expect(view.getByText(t.closingDifference)).toBeTruthy();
    // 14.000 − 15.000 = −1.000 at the close; −1.000 of cash adjustments (MP ignored); explained 0
    expect(view.getAllByText(money(-1000)).length).toBeGreaterThanOrEqual(2);
    // The explained difference is in its tile and in the summary card
    expect(view.getAllByText(money(0)).length).toBeGreaterThanOrEqual(2);
    expect(view.getByText(new RegExp(t.adjustmentInformational))).toBeTruthy();
    expect(view.getByText(t.adjustmentKinds.MP_REVERSAL)).toBeTruthy();
  });

  it('a close without a count says "Sin conteo" instead of a difference', async () => {
    const view = await renderDetail(detail({ closingCountedCash: null, closeKind: 'AUTO_STORE_CLOSED', closingDifferenceReason: null }));
    expect(view.getAllByText(messages.store.cashRegisters.receipt.notCounted).length).toBeGreaterThanOrEqual(2);
  });
});

describe('CashShiftDetail: corrections', () => {
  it('shows "Contado corregido" with the count in force and each correction with what it replaced', async () => {
    const view = await renderDetail(
      detail({
        corrections: [
          { id: 'c-1', previousCountedCash: 14000, correctedCountedCash: 14500, reason: 'primer recuento', correctedByName: 'Bruno', createdAt: new Date('2026-11-14T09:00:00Z') },
          { id: 'c-2', previousCountedCash: 14500, correctedCountedCash: 15000, reason: 'apareció un fajo', correctedByName: 'Bruno', createdAt: new Date('2026-11-14T10:00:00Z') },
        ],
      }),
    );

    // The summary card says it in the caption of the counted figure, and the closing card has its row
    expect(view.getAllByText(t.correctedCount).length).toBeGreaterThanOrEqual(2);
    expect(view.getByText(`${money(14000)} → ${money(14500)}`)).toBeTruthy();
    expect(view.getByText(`${money(14500)} → ${money(15000)}`)).toBeTruthy();
    expect(view.getByText('apareció un fajo')).toBeTruthy();
    // The original count stays on screen
    expect(view.getAllByText(money(14000)).length).toBeGreaterThan(0);
  });

  it('a correction of a close without a count shows "Sin conteo → $X"', async () => {
    const view = await renderDetail(
      detail({
        closingCountedCash: null,
        closeKind: 'AUTO_EMPLOYEE_DEACTIVATED',
        corrections: [{ id: 'c-1', previousCountedCash: null, correctedCountedCash: 14900, reason: 'contado al día siguiente', correctedByName: 'Bruno', createdAt: new Date() }],
      }),
    );
    expect(view.getByText(`${messages.store.cashRegisters.receipt.notCounted} → ${money(14900)}`)).toBeTruthy();
  });

  it('without corrections: no "Contado corregido" and the empty text', async () => {
    const view = await renderDetail(detail());
    expect(view.queryByText(t.correctedCount)).toBeNull();
    expect(view.getByText(t.noCorrections)).toBeTruthy();
  });
});

describe('CashShiftDetail: actions by permission and status', () => {
  it('a supervisor on a closed shift sees "Corregir conteo" and "Imprimir"', async () => {
    const view = await renderDetail(detail(), true);
    expect(view.getByRole('button', { name: t.correctCount })).toBeTruthy();
    expect(view.getByRole('button', { name: t.print })).toBeTruthy();
  });

  it('without supervising: no "Corregir conteo" (the page never gets here, but the component does not offer it)', async () => {
    const view = await renderDetail(detail(), false);
    expect(view.queryByRole('button', { name: t.correctCount })).toBeNull();
  });

  it('an open shift: no close card, no differences, no "Corregir conteo" nor "Imprimir"', async () => {
    const view = await renderDetail(
      detail({
        status: 'OPEN',
        closedAt: null,
        closedByUserId: null,
        closedByName: null,
        closeKind: null,
        closingExpectedCash: null,
        closingCountedCash: null,
        closingDifferenceReason: null,
        leftInRegister: null,
        methodTotals: [],
      }),
    );
    expect(view.getByText(t.status.OPEN)).toBeTruthy();
    expect(view.queryByText(t.closingDifference)).toBeNull();
    expect(view.queryByText(t.explainedDifference)).toBeNull();
    expect(view.queryByRole('button', { name: t.correctCount })).toBeNull();
    expect(view.queryByRole('button', { name: t.print })).toBeNull();
  });
});

describe('CashShiftDetail: correcting the count', () => {
  async function openDialog() {
    const view = await renderDetail(detail());
    fireEvent.click(view.getByRole('button', { name: t.correctCount }));
    await waitFor(() => expect(view.getByText(tDialog.description)).toBeTruthy());
    return view;
  }

  it('the dialog shows the count in force and sends shift, new count and reason', async () => {
    const view = await openDialog();
    expect(view.getByText(`Conteo vigente: ${money(14000)}.`)).toBeTruthy();

    const amount = view.getByLabelText(new RegExp(tDialog.amountLabel)) as HTMLInputElement;
    fireEvent.change(amount, { target: { value: '15000' } });
    fireEvent.blur(amount);
    fireEvent.change(view.getByLabelText(new RegExp(tDialog.reasonLabel)), { target: { value: 'apareció un fajo' } });
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }));

    await waitFor(() => expect(correctCashShiftCountAction).toHaveBeenCalledTimes(1));
    expect(correctCashShiftCountAction.mock.calls[0][0]).toEqual({ shiftId: 'shift-1', correctedCountedCash: 15000, reason: 'apareció un fajo' });
    await waitFor(() => expect(view.queryByText(tDialog.description)).toBeNull());
  });

  it('without a reason it does not send', async () => {
    const view = await openDialog();
    const amount = view.getByLabelText(new RegExp(tDialog.amountLabel)) as HTMLInputElement;
    fireEvent.change(amount, { target: { value: '15000' } });
    fireEvent.blur(amount);
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }));

    await waitFor(() => expect(view.getByText(messages.errors.required)).toBeTruthy());
    expect(correctCashShiftCountAction).not.toHaveBeenCalled();
  });

  it('a server error (e.g. SHIFT_NOT_CLOSED) keeps the dialog open', async () => {
    correctImpl = async () => ({ hasError: true, message: 'errors.cashRegisters.shiftNotClosed', payload: null });
    const view = await openDialog();
    const amount = view.getByLabelText(new RegExp(tDialog.amountLabel)) as HTMLInputElement;
    fireEvent.change(amount, { target: { value: '15000' } });
    fireEvent.blur(amount);
    fireEvent.change(view.getByLabelText(new RegExp(tDialog.reasonLabel)), { target: { value: 'x' } });
    fireEvent.click(view.getByRole('button', { name: tDialog.submit }));

    await waitFor(() => expect(correctCashShiftCountAction).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(view.getByText(tDialog.description)).toBeTruthy();
  });
});
