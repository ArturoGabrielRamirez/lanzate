/**
 * InlineEditField Tests
 *
 * A value of a table edited from the table: a pencil, a field in the cell (Enter saves, Escape
 * cancels), the error of the save shown in place, and no pencil for who cannot edit.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';
import { InlineEditField } from '@/features/global/components/inline-edit-field/inline-edit-field';

afterEach(() => {
  cleanup();
});

function renderField(onSave: (value: number) => Promise<string | null>, props: { canEdit?: boolean } = {}) {
  return render(
    <InlineEditField value={950} display={<span>$ 950,00</span>} label="Editar precio" title="Precio" onSave={onSave} min={0.01} max={999999.99} {...props} />,
  );
}

describe('InlineEditField', () => {
  it('shows the value and a pencil', () => {
    renderField(async () => null);

    expect(screen.getByText('$ 950,00')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Editar precio' })).toBeDefined();
  });

  it('shows only the value when the user cannot edit', () => {
    renderField(async () => null, { canEdit: false });

    expect(screen.getByText('$ 950,00')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Editar precio' })).toBeNull();
  });

  it('turns the value into a field with the current value when the pencil is pressed', () => {
    renderField(async () => null);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));

    expect((screen.getByRole('textbox', { name: 'Editar precio' }) as HTMLInputElement).value).toBe('950');
  });

  it('saves the typed value with Enter and closes the field', async () => {
    const onSave = mock(async (_value: number) => null);
    renderField(onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));
    const input = screen.getByRole('textbox', { name: 'Editar precio' });
    fireEvent.change(input, { target: { value: '1250,5' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toBe(1250.5);
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
  });

  it('cancels with Escape without saving', () => {
    const onSave = mock(async (_value: number) => null);
    renderField(onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));
    const input = screen.getByRole('textbox', { name: 'Editar precio' });
    fireEvent.change(input, { target: { value: '2000' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('does not save a value that is not a number, and says so', () => {
    const onSave = mock(async (_value: number) => null);
    renderField(onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));
    const input = screen.getByRole('textbox', { name: 'Editar precio' });
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('Ingresá un valor válido');
  });

  it('does not save a value out of the allowed range', () => {
    const onSave = mock(async (_value: number) => null);
    renderField(onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));
    const input = screen.getByRole('textbox', { name: 'Editar precio' });
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeDefined();
  });

  it('closes without saving when the value did not change', () => {
    const onSave = mock(async (_value: number) => null);
    renderField(onSave);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Editar precio' }), { key: 'Enter' });

    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('keeps the field open and shows the error when the save fails', async () => {
    renderField(async () => 'No se pudo guardar');
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));
    const input = screen.getByRole('textbox', { name: 'Editar precio' });
    fireEvent.change(input, { target: { value: '1000' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('No se pudo guardar'));
    expect(screen.getByRole('textbox', { name: 'Editar precio' })).toBeDefined();
  });
});

describe('InlineEditField on a phone', () => {
  const originalWidth = window.innerWidth;

  afterEach(() => {
    window.innerWidth = originalWidth;
  });

  it('opens a panel with Save and Cancel instead of a field in the cell', async () => {
    window.innerWidth = 500;
    renderField(async () => null);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeDefined());
    expect(screen.getByRole('textbox', { name: 'Editar precio' })).toBeDefined();
  });

  it('has a single Cancel: the panel does not add a second close button', async () => {
    window.innerWidth = 500;
    renderField(async () => null);
    fireEvent.click(screen.getByRole('button', { name: 'Editar precio' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar' })).toBeDefined());
    expect(screen.getAllByRole('button', { name: 'Cancelar' })).toHaveLength(1);
  });
});
