/**
 * ReasonDialog Tests
 *
 * The shared dialog that asks for a reason and sends it (voiding a payment, cancelling a supplier
 * payment...), built on the global Form:
 * - a required reason blocks the submit until something is written; an optional one does not;
 * - the action gets the trimmed reason; a successful answer runs `onSuccess` and closes;
 * - an error answer keeps it open and does not run `onSuccess`;
 * - `children` render above the field.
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

const { ReasonDialog } = await import('@/features/global/components/dialog/reason-dialog');
const { default: messages } = await import('@/messages/es.json');

afterEach(cleanup);

type Answer = { hasError: boolean; message: string; payload: null };
const ok: Answer = { hasError: false, message: '', payload: null };
const failed: Answer = { hasError: true, message: 'errors.unexpected', payload: null };

let answer: Answer = ok;
const onSubmit = mock(async (_reason: string) => answer);
const onSuccess = mock(() => {});
const onOpenChange = mock((_open: boolean) => {});

beforeEach(() => {
  answer = ok;
  onSubmit.mockClear();
  onSuccess.mockClear();
  onOpenChange.mockClear();
});

function renderDialog(props: Partial<React.ComponentProps<typeof ReasonDialog>> = {}) {
  return render(
    <ReasonDialog
      open
      onOpenChange={onOpenChange}
      title="Anular pago"
      description="Se anula el pago."
      reasonLabel="Motivo"
      submitLabel="Anular"
      onSubmit={onSubmit}
      onSuccess={onSuccess}
      {...props}
    />,
  );
}

describe('ReasonDialog', () => {
  it('shows the title, the description and the children above the field', () => {
    renderDialog({ children: <p>Aviso del turno cerrado</p> });
    expect(screen.getByRole('heading', { name: 'Anular pago' })).toBeTruthy();
    expect(screen.getByText('Se anula el pago.')).toBeTruthy();
    const notice = screen.getByText('Aviso del turno cerrado');
    const field = screen.getByLabelText(/^Motivo/);
    // the notice comes before the field in the document
    expect(notice.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('required: sends nothing while the reason is empty', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }));
    await waitFor(() => expect(screen.getByText(messages.errors.required)).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the trimmed reason, then runs onSuccess and closes', async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText(/^Motivo/), { target: { value: '  Duplicado  ' } });
    await waitFor(() => expect(screen.queryByText(messages.errors.required)).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toBe('Duplicado');
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('optional: an empty reason is sent as an empty string', async () => {
    renderDialog({ required: false });
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toBe('');
  });

  it('an error answer keeps the dialog open and does not run onSuccess', async () => {
    answer = failed;
    renderDialog({ required: false });
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('maxLength builds a limit for the typed reason', async () => {
    renderDialog({ maxLength: 5 });
    const field = screen.getByLabelText(/^Motivo/) as HTMLTextAreaElement;
    expect(field.maxLength).toBe(5);
  });
});
