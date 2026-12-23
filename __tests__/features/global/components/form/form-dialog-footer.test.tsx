/**
 * Form footer="dialog" Tests
 *
 * The global Form is used everywhere (login, profile, the public store...). With footer="dialog"
 * it ends with the shared dialog footer [Cancelar] [submit] instead of its lone submit button.
 * These tests check both: that without the option nothing changes, and that with it Cancel closes
 * the dialog (or runs onCancel), the submit sends the form with the contentButton text and the
 * destructive variant is kept.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import { Dialog, DialogContent, DialogTitle } from '@/features/global/components/dialog/dialog';
import { Form } from '@/features/global/components/form/Form';

import type { ComponentProps } from 'react';

afterEach(() => {
  cleanup();
});

type TestFormProps = Partial<ComponentProps<typeof Form<{ name?: string }>>>;

function DialogWithForm({ onOpenChange = () => {}, ...formProps }: TestFormProps & { onOpenChange?: (open: boolean) => void }) {
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Título</DialogTitle>
        <Form<{ name?: string }> contentButton="Registrar pago" {...formProps}>
          <p>campos</p>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

describe('Form footer', () => {
  it('without footer="dialog" it keeps its lone submit button (no Cancel, no shared footer)', () => {
    render(<DialogWithForm />);

    expect(screen.getByRole('button', { name: 'Registrar pago' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    expect(document.querySelector('[data-layout="actions"]')).toBeNull();
  });

  it('footer="dialog" draws [Cancelar] [contentButton] in the shared footer', () => {
    render(<DialogWithForm footer="dialog" />);

    const footer = document.querySelector('[data-layout="actions"]') as HTMLElement;
    expect(within(footer).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar', 'Registrar pago']);
  });

  it('Cancel closes the dialog', () => {
    const onOpenChange = mock(() => {});
    render(<DialogWithForm footer="dialog" onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('onCancel runs instead when given', () => {
    const onCancel = mock(() => {});
    render(<DialogWithForm footer="dialog" onCancel={onCancel} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('the submit sends the form (formAction runs)', async () => {
    const formAction = mock(async () => ({ hasError: false, message: 'ok', payload: null }));
    render(<DialogWithForm footer="dialog" formAction={formAction as never} />);

    fireEvent.click(screen.getByRole('button', { name: 'Registrar pago' }));

    await waitFor(() => expect(formAction).toHaveBeenCalledTimes(1));
  });

  it('keeps the destructive variant and the action icon', () => {
    render(<DialogWithForm footer="dialog" submitButtonVariant="destructive" submitAction="confirm" />);

    const submit = screen.getByRole('button', { name: 'Registrar pago' });
    expect(submit.className).toContain('text-destructive');
    expect(submit.querySelector('svg.lucide-check')).not.toBeNull();
  });

  it('disabled keeps the submit disabled', () => {
    render(<DialogWithForm footer="dialog" disabled />);

    expect((screen.getByRole('button', { name: 'Registrar pago' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
