/**
 * ProductSectionFooter Tests
 *
 * The footer of the product form when it shows a single section: Cancel and Save, with Save
 * turned off while the section is incomplete and while it is being saved.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { ProductSectionFooter } from '@/features/products/components/shared/product-section-footer';

afterEach(() => {
  cleanup();
});

const labels = { cancel: 'Cerrar', save: 'Guardar cambios', saving: 'Actualizando...' };

describe('ProductSectionFooter', () => {
  it('saves and cancels from its two buttons', () => {
    const onSave = mock(() => {});
    const onCancel = mock(() => {});
    render(<ProductSectionFooter onSave={onSave} onCancel={onCancel} saveDisabled={false} isSubmitting={false} labels={labels} />);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('cannot save while the section is incomplete', () => {
    render(<ProductSectionFooter onSave={() => {}} onCancel={() => {}} saveDisabled isSubmitting={false} labels={labels} />);

    expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('while saving, says so and blocks both buttons', () => {
    render(<ProductSectionFooter onSave={() => {}} onCancel={() => {}} saveDisabled={false} isSubmitting labels={labels} />);

    expect((screen.getByRole('button', { name: /Actualizando/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Cerrar' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
