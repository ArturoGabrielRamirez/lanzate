/**
 * CloseReportButton Tests
 *
 * Closes a pending lot report from its own dialog, built on the global Form:
 * - "reject": the reason is required (nothing is sent without it);
 * - "withdraw": the reason is optional, and an empty one goes to the action as null.
 * On success the dialog closes and `onClosed` runs.
 */

import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';

import { render, screen, cleanup, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

// toast.promise as the global Form uses it: run success() / error() with the action's result
mock.module('sonner', () => ({
  toast: {
    error: () => {},
    success: () => {},
    warning: () => {},
    promise: (p: Promise<unknown>, opts: { success?: (r: unknown) => string; error?: (e: Error) => string }) => {
      p.then((r) => opts.success?.(r)).catch((e) => opts.error?.(e));
      return p;
    },
  },
}));

const rejectAction = mock(async (_subdomain: string, _input: { adjustmentId: string; reason: string | null }) => ({
  hasError: false,
  message: '',
  payload: null,
}));
const withdrawAction = mock(async (_subdomain: string, _input: { adjustmentId: string; reason: string | null }) => ({
  hasError: false,
  message: '',
  payload: null,
}));
mock.module('@/features/product-expiry/actions/reject-batch-adjustment.action', () => ({ rejectBatchAdjustmentAction: rejectAction }));
mock.module('@/features/product-expiry/actions/withdraw-batch-report.action', () => ({ withdrawBatchReportAction: withdrawAction }));

const { CloseReportButton } = await import('@/features/product-expiry/components/close-report-button');
const { default: messages } = await import('@/messages/es.json');

const tReject = messages.store.productExpiry.reject;
const tWithdraw = messages.store.productExpiry.withdraw;

beforeEach(() => {
  rejectAction.mockClear();
  withdrawAction.mockClear();
});
afterEach(cleanup);

describe('CloseReportButton', () => {
  it('reject: asks for the reason and sends nothing without it', async () => {
    render(<CloseReportButton adjustmentId="adj1" subdomain="shop" mode="reject" />);
    fireEvent.click(screen.getByRole('button', { name: tReject.button }));
    await waitFor(() => expect(screen.getByRole('heading', { name: tReject.title })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: tReject.submit }));
    await waitFor(() => expect(screen.getByText(messages.errors.productExpiry.rejectionReasonRequired)).toBeTruthy());
    expect(rejectAction).not.toHaveBeenCalled();
  });

  it('reject: sends the trimmed reason and closes, calling onClosed', async () => {
    const onClosed = mock(() => {});
    render(<CloseReportButton adjustmentId="adj1" subdomain="shop" mode="reject" onClosed={onClosed} />);
    fireEvent.click(screen.getByRole('button', { name: tReject.button }));
    await waitFor(() => expect(screen.getByRole('heading', { name: tReject.title })).toBeTruthy());

    fireEvent.change(screen.getByLabelText(/^Motivo/), { target: { value: '  Era otro lote  ' } });
    fireEvent.click(screen.getByRole('button', { name: tReject.submit }));

    await waitFor(() => expect(rejectAction).toHaveBeenCalledTimes(1));
    expect(rejectAction.mock.calls[0]).toEqual(['shop', { adjustmentId: 'adj1', reason: 'Era otro lote' }]);
    await waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('heading', { name: tReject.title })).toBeNull());
  });

  it('withdraw: the reason is optional, an empty one goes as null', async () => {
    render(<CloseReportButton adjustmentId="adj2" subdomain="shop" mode="withdraw" />);
    fireEvent.click(screen.getByRole('button', { name: tWithdraw.button }));
    await waitFor(() => expect(screen.getByRole('heading', { name: tWithdraw.title })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: tWithdraw.submit }));

    await waitFor(() => expect(withdrawAction).toHaveBeenCalledTimes(1));
    expect(withdrawAction.mock.calls[0]).toEqual(['shop', { adjustmentId: 'adj2', reason: null }]);
    expect(rejectAction).not.toHaveBeenCalled();
  });
});
